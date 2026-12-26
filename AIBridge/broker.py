import argparse
import collections
import hmac
import json
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

PATHS = {'/v1/build-state': 'GET', '/v1/preview': 'POST', '/v1/commands': 'POST'}
POLL = '/v1/wallpaper/poll'
RESULT = '/v1/wallpaper/result'
MAX_REPLY = 1100000
TTL = 8.0

def reject_constants(value):
    raise ValueError(value)

def unique_object(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError('duplicate key')
        result[k] = v
    return result

def parse(raw):
    return json.loads(raw, object_pairs_hook=unique_object, parse_constant=reject_constants)

class Broker(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    request_queue_size = 8
    def __init__(self, port):
        super().__init__(('127.0.0.1', port), Handler)
        self.keys = {k: secrets.token_urlsafe(32) for k in ('ai', 'wallpaper')}
        self.host = f'127.0.0.1:{self.server_port}'
        self.cv = threading.Condition()
        self.job = None
        self.last_poll = -1000
        self.ticks = collections.defaultdict(collections.deque)
        self.slots = threading.BoundedSemaphore(12)
    def process_request(self, request, address):
        if not self.slots.acquire(False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except BaseException:
            self.slots.release()
            raise
    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()
    def permit(self, key, maximum):
        now = time.monotonic()
        with self.cv:
            q = self.ticks[key]
            while q and q[0] <= now - 1:
                q.popleft()
            if len(q) >= maximum:
                return False
            q.append(now)
            return True

class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'
    def setup(self):
        super().setup()
        self.connection.settimeout(3)
    def log_message(self, fmt, *args):
        pass
    def reply(self, status, payload, cors=False):
        raw = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
        if len(raw) > MAX_REPLY:
            status, raw = 503, b'{"ok":false,"code":"RESPONSE_LIMIT"}'
        try:
            self.send_response(status)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(raw)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if cors and self.headers.get('Origin') == 'null':
                self.send_header('Access-Control-Allow-Origin', 'null')
                self.send_header('Vary', 'Origin')
            if status == 429:
                self.send_header('Retry-After', '1')
            self.end_headers()
            self.wfile.write(raw)
        except (OSError, TimeoutError):
            pass
    def fail(self, status, code, cors=False):
        self.reply(status, {'ok': False, 'code': code}, cors)
    def local(self, role):
        origin = self.headers.get('Origin')
        return (self.client_address[0] == '127.0.0.1'
                and self.headers.get_all('Host') == [self.server.host]
                and len(self.headers.get_all('Origin') or []) <= 1
                and (origin is None or role == 'wallpaper' and origin == 'null'))
    def do_OPTIONS(self):
        if self.path not in (POLL, RESULT) or not self.local('wallpaper') or self.headers.get('Origin') != 'null':
            return self.fail(403, 'ORIGIN')
        if not self.server.permit('preflight', 12):
            return self.fail(429, 'RATE')
        method = 'GET' if self.path == POLL else 'POST'
        headers = {x.strip().lower() for x in self.headers.get('Access-Control-Request-Headers', '').split(',') if x.strip()}
        if self.headers.get('Access-Control-Request-Method') != method or not headers <= {'authorization', 'content-type'} or 'authorization' not in headers:
            return self.fail(403, 'PREFLIGHT')
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', 'null')
        self.send_header('Access-Control-Allow-Methods', method)
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Max-Age', '60')
        if self.headers.get('Access-Control-Request-Private-Network') == 'true':
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Length', '0')
        self.send_header('Vary', 'Origin')
        self.end_headers()
    def do_GET(self):
        self.dispatch()
    def do_POST(self):
        self.dispatch()
    def dispatch(self):
        s = self.server
        role = 'wallpaper' if self.path in (POLL, RESULT) else 'ai'
        cors = role == 'wallpaper'
        if not self.local(role):
            return self.fail(403, 'LOOPBACK_OR_ORIGIN')
        if not s.permit('auth', 24):
            return self.fail(429, 'AUTH_RATE', cors)
        auth = self.headers.get_all('Authorization') or []
        if len(auth) != 1 or len(auth[0]) > 135 or not hmac.compare_digest(auth[0].encode(), ('Bearer ' + s.keys[role]).encode()):
            return self.fail(401, 'AUTH', cors)
        if not s.permit(role, 12):
            return self.fail(429, 'RATE', cors)
        method = PATHS.get(self.path) or ({POLL:'GET',RESULT:'POST'}.get(self.path))
        if not method:
            return self.fail(404, 'PATH', cors)
        if method != self.command:
            return self.fail(405, 'METHOD', cors)
        if self.headers.get_all('Transfer-Encoding'):
            return self.fail(400, 'ENCODING', cors)
        lengths = self.headers.get_all('Content-Length') or ['0']
        if len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit() or len(lengths[0]) > 8:
            return self.fail(400, 'LENGTH', cors)
        size = int(lengths[0])
        if size > (MAX_REPLY if self.path == RESULT else 2048):
            return self.fail(413, 'BODY_LIMIT', cors)
        if self.command == 'GET' and size:
            return self.fail(400, 'BODY', cors)
        text = ''
        if self.command == 'POST':
            types = self.headers.get_all('Content-Type') or []
            if len(types) != 1 or types[0].lower().strip() not in ('application/json','application/json; charset=utf-8'):
                return self.fail(415, 'CONTENT_TYPE', cors)
            try:
                raw = self.rfile.read(size)
                if len(raw) != size:
                    raise ValueError('length')
                text = raw.decode('utf-8')
                data = parse(text)
                if not isinstance(data,dict):
                    raise ValueError('object')
            except (ValueError, OSError, RecursionError):
                return self.fail(400, 'JSON', cors)
        if self.path == POLL:
            with s.cv:
                s.last_poll = time.monotonic()
                j = s.job
                value = None
                if j and not j['claimed'] and j['deadline'] > time.monotonic():
                    j['claimed'] = True
                    value = {k:j[k] for k in ('ticket','method','path','body')}
            return self.reply(200, {'job':value}, True)
        if self.path == RESULT:
            if set(data) != {'ticket','status','body'} or type(data['status']) is not int or data['status'] not in (200,202,400,403,404,405,409,413,415,422,429,503) or not isinstance(data['body'],str):
                return self.fail(400,'RESULT_SCHEMA',True)
            try:
                value = parse(data['body'])
                if not isinstance(value,dict) or value.get('protocol') != 1:
                    raise ValueError('protocol')
            except (ValueError, RecursionError):
                return self.fail(400,'RESULT_JSON',True)
            with s.cv:
                j=s.job
                if not j or j['ticket'] != data['ticket'] or not j['claimed'] or j['result'] is not None or j['deadline'] <= time.monotonic():
                    return self.fail(409,'STALE_TICKET',True)
                j['result']=(data['status'],value)
                s.cv.notify_all()
            return self.reply(200,{'ok':True},True)
        if self.path == '/v1/commands' and not s.permit('submit',3):
            return self.fail(429,'SUBMIT_RATE')
        with s.cv:
            if time.monotonic()-s.last_poll>2.5:
                return self.fail(503,'WALLPAPER_OFFLINE')
            if s.job is not None:
                return self.fail(429,'BUSY')
            j={'ticket':secrets.token_hex(16),'method':self.command,'path':self.path,'body':text,'claimed':False,'result':None,'deadline':time.monotonic()+TTL}
            s.job=j
            try:
                s.cv.wait_for(lambda:j['result'] is not None,TTL)
                result=j['result']
            finally:
                s.job=None
        if result is None:
            return self.reply(504,{'ok':False,'code':'OUTCOME_UNKNOWN' if j['claimed'] else 'WALLPAPER_OFFLINE','retry':'Reuse the identical command ID and body.'})
        self.reply(*result)

def main():
    parser=argparse.ArgumentParser(description='Local My Space Station structured construction broker')
    parser.add_argument('--port',type=int,default=37642)
    args=parser.parse_args()
    if not 1024<=args.port<=65535:
        parser.error('port must be 1024..65535')
    if not sys.stdin.isatty():
        parser.error('interactive terminal required for explicit authorization')
    if input('Enable local AI construction broker for this session? Type ENABLE: ') != 'ENABLE':
        return
    with Broker(args.port) as broker:
        print('Loopback: http://'+broker.host)
        print('AI client token: '+broker.keys['ai'])
        print('Wallpaper token: '+broker.keys['wallpaper'])
        print('Keep these separate and private. Ctrl+C revokes both.')
        try:
            broker.serve_forever(poll_interval=.2)
        except KeyboardInterrupt:
            pass

if __name__=='__main__':
    main()
