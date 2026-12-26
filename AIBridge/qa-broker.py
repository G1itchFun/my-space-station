import os
import pathlib
import subprocess
import sys
import threading
from broker import Broker

source = pathlib.Path(sys.argv[1]).resolve()
with Broker(0) as broker:
    thread = threading.Thread(target=broker.serve_forever, daemon=True)
    thread.start()
    try:
        env = dict(os.environ, ORBIT_TEST_PORT=str(broker.server_port), ORBIT_TEST_AI=broker.keys['ai'], ORBIT_TEST_WALLPAPER=broker.keys['wallpaper'])
        subprocess.run(['node', str(pathlib.Path(__file__).with_name('qa-broker.cjs')), str(source)],env=env,check=True,timeout=30)
    finally:
        broker.shutdown()
        thread.join()
