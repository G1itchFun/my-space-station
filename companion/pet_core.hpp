#pragma once
#include <algorithm>
#include <array>
#include <cctype>
#include <cstdint>
#include <cstdlib>
#include <string>
#include <string_view>
#include <vector>
#include "reset_core.hpp"

namespace orbit {
constexpr int W=28,H=34;
constexpr uint32_t color(uint32_t rgb,uint8_t a=255){return (uint32_t(a)<<24)|((((rgb>>16)&255)*a/255)<<16)|((((rgb>>8)&255)*a/255)<<8)|((rgb&255)*a/255);}
constexpr uint32_t Ink=color(0x1b2435),Dark=color(0x323e53),Gray=color(0x92a1b1),Light=color(0xd9e0df),White=color(0xfff9e9),Visor=color(0x173655),Blue=color(0x4176a7),Ice=color(0xa0e3ee),Red=color(0xc9514f),Gold=color(0xf2c450);
enum class Motion{Idle,Walk,Celebrate,Repair};
enum class Event{None,Dock,Fault,Repair,Upgrade,Celebrate,Idle};
struct Frame{std::array<uint32_t,W*H> px{};void put(int x,int y,uint32_t c){if(x>=0&&x<W&&y>=0&&y<H)px[y*W+x]=c;}void rect(int x,int y,int w,int h,uint32_t c){for(int j=y;j<y+h;j++)for(int i=x;i<x+w;i++)put(i,j,c);}void line(int x0,int y0,int x1,int y1,uint32_t c){int dx=std::abs(x1-x0),sx=x0<x1?1:-1,dy=-std::abs(y1-y0),sy=y0<y1?1:-1,err=dx+dy;for(;;){put(x0,y0,c);if(x0==x1&&y0==y1)break;int q=2*err;if(q>=dy){err+=dy;x0+=sx;}if(q<=dx){err+=dx;y0+=sy;}}}};
inline Frame sprite(Motion m,int frame,int dir){Frame f;const int phase=frame%4;int bob=0,leg=0;if(m==Motion::Walk){bob=phase%2;leg=phase<2?-2:2;}if(m==Motion::Celebrate)bob=phase==1||phase==2?4:1;if(m==Motion::Repair)bob=-1;auto R=[&](int x,int y,int w,int h,uint32_t c){f.rect(x,y-bob,w,h,c);};auto P=[&](int x,int y,uint32_t c){f.put(x,y-bob,c);};auto L=[&](int x,int y,int X,int Y,uint32_t c){f.line(x,y-bob,X,Y-bob,c);};
 f.rect(7,32,14,1,color(0x1c2333,92));f.rect(8,31,12,1,color(0x1c2333,56));
 R(5,17,5,10,Ink);R(5,18,4,8,Gray);R(6,19,2,6,Light);R(5,21,2,2,Red);
 R(10-leg,24,5,7,Ink);R(11-leg,25,3,5,White);R(10-leg,29,6,3,Ink);R(11-leg,30,4,1,Gray);
 R(15+leg,24,5,7,Ink);R(16+leg,25,3,5,Light);R(15+leg,29,6,3,Ink);R(16+leg,30,4,1,Gray);
 R(9,16,12,10,Ink);R(10,17,10,8,Light);R(11,17,8,7,White);R(10,23,10,2,Gray);R(12,18,5,4,Dark);R(13,19,3,2,Blue);P(13,19,Ice);P(16,19,Red);P(16,20,Gold);R(12,23,5,1,Gold);
 if(m==Motion::Celebrate){R(7,12,4,9,Ink);R(8,13,2,7,White);R(19,12,4,9,Ink);R(20,13,2,7,Light);R(6,10,4,4,Ink);R(7,11,2,2,White);R(20,10,4,4,Ink);R(21,11,2,2,White);if(phase==0||phase==2){f.rect(3,7,3,1,Gold);f.rect(4,6,1,3,Gold);f.rect(23,5,3,1,Ice);f.rect(24,4,1,3,Ice);}else{f.rect(7,3,3,1,Ice);f.rect(8,2,1,3,Ice);f.rect(22,7,3,1,Gold);f.rect(23,6,1,3,Gold);}}
 else if(m==Motion::Repair){R(7,18,4,6,Ink);R(8,19,2,4,Light);R(19,19,5,5,Ink);R(20,20,3,3,White);R(22,18,3,3,Ink);L(23,19,25,15,Gray);P(25,15,Ink);P(26,15,Gray);P(25,14,Gray);if(phase==0||phase==2){P(26,12,Gold);P(24,13,Gold);P(27,14,Ice);}else{P(25,13,Gold);P(27,12,Gold);}}
 else{int a=m==Motion::Walk?leg/2:0;R(7,17+a,4,7,Ink);R(8,18+a,2,5,Light);R(19,17-a,4,7,Ink);R(20,18-a,2,5,White);P(20,22-a,Gray);}
 R(9,5,11,2,Ink);R(7,7,15,9,Ink);R(9,4,11,2,Ink);R(8,6,13,10,White);R(9,5,10,2,Light);R(7,10,2,5,Gray);R(9,8,12,7,Dark);R(10,9,11,5,Visor);R(11,9,7,2,Blue);R(12,9,4,1,Ice);P(11,10,Ice);R(18,10,2,3,Blue);R(8,15,13,2,Gray);R(11,16,8,1,Ink);R(8,6,2,2,Light);P(20,7,Red);P(21,11,Gold);if(m==Motion::Idle&&frame%12==11){R(11,12,9,1,Ink);}if(dir<0){for(int y=0;y<H;y++)for(int x=0;x<W/2;x++)std::swap(f.px[y*W+x],f.px[y*W+W-1-x]);}return f;}
inline Motion eventMotion(Event e){switch(e){case Event::Dock:case Event::Upgrade:case Event::Celebrate:return Motion::Celebrate;case Event::Fault:case Event::Repair:return Motion::Repair;default:return Motion::Idle;}}
inline Event eventValue(std::string_view s){if(s=="dock"||s=="docking"||s=="docked")return Event::Dock;if(s=="fault")return Event::Fault;if(s=="repair")return Event::Repair;if(s=="upgrade")return Event::Upgrade;if(s=="celebrate")return Event::Celebrate;if(s=="idle")return Event::Idle;return Event::None;}
inline std::string trim(std::string_view x){while(!x.empty()&&(x.front()==' '||x.front()=='\t'||x.front()=='\r'||x.front()=='\n'))x.remove_prefix(1);while(!x.empty()&&(x.back()==' '||x.back()=='\t'||x.back()=='\r'||x.back()=='\n'))x.remove_suffix(1);return std::string(x);}
inline std::string lower(std::string s){for(char&c:s)c=char(std::tolower(static_cast<unsigned char>(c)));return s;}
inline bool localOrigin(std::string_view s){
 if(s.empty()||s=="null")return true;
 if(s.substr(0,7)=="http://")s.remove_prefix(7);
 else if(s.substr(0,8)=="https://")s.remove_prefix(8);
 else return false;
 const size_t colon=s.find(':');const auto host=s.substr(0,colon);
 if(colon!=std::string_view::npos){
  const auto p=s.substr(colon+1);if(p.empty()||p.size()>5)return false;
  unsigned n=0;for(char c:p){if(c<'0'||c>'9')return false;n=n*10+unsigned(c-'0');}if(n==0||n>65535)return false;
 }
 if(host=="127.0.0.1"||host=="localhost")return true;
 constexpr std::string_view suffix=".localhost";
 if(host.size()<=suffix.size()||host.size()>suffix.size()+63||host.substr(host.size()-suffix.size())!=suffix)return false;
 const auto prefix=host.substr(0,host.size()-suffix.size());
 return std::all_of(prefix.begin(),prefix.end(),[](char c){return (c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F');});
}
enum class EventMode{Off,Low,Normal,High};
struct CommandState{uint64_t seq=0;int speedIndex=2;bool paused=false;EventMode eventMode=EventMode::Normal;};
constexpr const char* speedText(int i){return i==3?"2":i==4?"4":"1";}
constexpr const char* modeText(EventMode m){return m==EventMode::Off?"off":m==EventMode::Low?"low":m==EventMode::High?"high":"normal";}
inline std::string commandJSON(const CommandState&s){return "{\"seq\":"+std::to_string(s.seq)+",\"speed\":"+speedText(s.speedIndex)+",\"paused\":"+(s.paused?"true":"false")+",\"eventMode\":\""+modeText(s.eventMode)+"\",\"progressProtocol\":1}";}
struct CommandResult{bool valid=false,changed=false;std::string text;};
inline CommandResult command(std::string_view input,CommandState&s){std::string cmd=lower(trim(input));CommandResult r;bool chinese=std::any_of(cmd.begin(),cmd.end(),[](unsigned char c){return c>=128;});auto status=[&](){return chinese?std::string("速度 ")+speedText(s.speedIndex)+" 倍；建造"+(s.paused?"暂停":"进行中")+"；事件 "+modeText(s.eventMode):std::string("Speed ")+speedText(s.speedIndex)+"x; construction "+(s.paused?"paused":"running")+"; events "+modeText(s.eventMode);};int speed=std::clamp(s.speedIndex,2,4);bool paused=s.paused;EventMode mode=s.eventMode;
 if(cmd=="status"||cmd=="状态"||cmd=="当前状态"){r.valid=true;r.text=status();return r;}
 if(cmd=="pause"||cmd=="暂停"||cmd=="暂停建造"||cmd=="停止建造")paused=true;
 else if(cmd=="resume"||cmd=="start"||cmd=="继续"||cmd=="继续建造"||cmd=="恢复建造")paused=false;
 else if(cmd=="faster"||cmd=="speed up"||cmd=="加速"||cmd=="快一点")speed=std::min(4,speed+1);
 else if(cmd=="slower"||cmd=="slow down"||cmd=="减速"||cmd=="慢一点")speed=std::max(2,speed-1);
 else if(cmd=="events off"||cmd=="event off"||cmd=="关闭事件"||cmd=="事件关闭"||cmd=="事件 off")mode=EventMode::Off;
 else if(cmd=="events low"||cmd=="event low"||cmd=="事件低"||cmd=="低频事件"||cmd=="事件 low")mode=EventMode::Low;
 else if(cmd=="events normal"||cmd=="event normal"||cmd=="事件正常"||cmd=="正常事件"||cmd=="事件 normal")mode=EventMode::Normal;
 else if(cmd=="events high"||cmd=="event high"||cmd=="事件高"||cmd=="高频事件"||cmd=="事件 high")mode=EventMode::High;
 else{std::string value;for(const std::string prefix:{"speed ","speed=","速度 ","速度","建造速度 "})if(cmd.rfind(prefix,0)==0){value=trim(std::string_view(cmd).substr(prefix.size()));break;}if(value.size()>=3&&value.substr(value.size()-3)=="倍")value=trim(std::string_view(value).substr(0,value.size()-3));if(!value.empty()&&value.back()=='x')value.pop_back();if(value=="0.25"||value=="0.5"||value=="1")speed=2;else if(value=="2")speed=3;else if(value=="4")speed=4;else{r.text=chinese?"可用：速度 2、暂停、继续、事件低、状态。":"Commands: speed 2, pause, resume, events low, status.";return r;}}
 r.valid=true;r.changed=speed!=s.speedIndex||paused!=s.paused||mode!=s.eventMode;if(r.changed){s.speedIndex=speed;s.paused=paused;s.eventMode=mode;if(s.seq<9007199254740991ULL)s.seq++;}r.text=status();return r;}
inline bool validKey(std::string_view key){if(key.size()!=32)return false;for(char c:key)if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F')))return false;return true;}
inline bool equalKey(std::string_view a,std::string_view b){if(!validKey(a)||!validKey(b))return false;unsigned diff=0;for(size_t i=0;i<32;i++)diff|=unsigned(static_cast<unsigned char>(a[i])^static_cast<unsigned char>(b[i]));return diff==0;}
inline bool applyForm(std::string_view form,CommandState&s){if(form.empty()||form.size()>128)return false;int speed=std::clamp(s.speedIndex,2,4);bool paused=s.paused;EventMode mode=s.eventMode;unsigned seen=0;while(!form.empty()){size_t sep=form.find('&');auto item=form.substr(0,sep);size_t eq=item.find('=');if(eq==std::string_view::npos)return false;auto k=item.substr(0,eq),v=item.substr(eq+1);if(k=="speed"){if(seen&1)return false;seen|=1;if(v=="0.25"||v=="0.5"||v=="1")speed=2;else if(v=="2")speed=3;else if(v=="4")speed=4;else return false;}else if(k=="paused"){if(seen&2)return false;seen|=2;if(v=="true")paused=true;else if(v=="false")paused=false;else return false;}else if(k=="eventMode"){if(seen&4)return false;seen|=4;if(v=="off")mode=EventMode::Off;else if(v=="low")mode=EventMode::Low;else if(v=="normal")mode=EventMode::Normal;else if(v=="high")mode=EventMode::High;else return false;}else return false;if(sep==std::string_view::npos)break;form.remove_prefix(sep+1);if(form.empty())return false;}if(!seen)return false;if(speed!=s.speedIndex||paused!=s.paused||mode!=s.eventMode){s.speedIndex=speed;s.paused=paused;s.eventMode=mode;if(s.seq<9007199254740991ULL)s.seq++;}return true;}
enum class FaultStatus{Normal,Fault,Impact,Depart,Replace};
struct Telemetry{double fuel=0,fuelCapacity=0,generation=0,load=0,bufferCapacity=0,cargoDelivered=0;uint32_t kitsUsed=0,installed=0;FaultStatus status=FaultStatus::Normal;bool hasElapsed=false;uint64_t elapsedSeconds=0;};
inline bool parseTelemetryNumber(std::string_view s,double&out,bool integer=false){
 if(s.empty()||s.size()>14)return false;
 uint64_t whole=0,fraction=0,scale=1;size_t digits=0;bool dot=false;
 for(char c:s){
  if(c=='.'&&!integer&&!dot&&digits>0){dot=true;digits=0;continue;}
  if(c<'0'||c>'9')return false;
  if(dot){if(++digits>3)return false;fraction=fraction*10+unsigned(c-'0');scale*=10;}
  else{if(++digits>10)return false;whole=whole*10+unsigned(c-'0');if(whole>1000000000ULL)return false;}
 }
 if(digits==0||(whole==1000000000ULL&&fraction>0))return false;
 out=double(whole)+double(fraction)/double(scale);return true;
}
inline bool parseElapsed(std::string_view s,uint64_t&out){if(s.empty()||s.size()>16)return false;uint64_t value=0;for(char c:s){if(c<'0'||c>'9')return false;value=value*10+unsigned(c-'0');if(value>9007199254740991ULL)return false;}out=value;return true;}
inline bool parseTelemetry(std::string_view body,Telemetry&out,bool v2=false){
 if(body.empty()||body.size()>(v2?288u:256u))return false;
 Telemetry t;unsigned seen=0;
 constexpr std::array<std::string_view,10> fields={"fuel","fuelCapacity","generation","load","bufferCapacity","cargoDelivered","kitsUsed","installed","status","elapsedSeconds"};
 while(!body.empty()){
  const size_t sep=body.find('&');const auto item=body.substr(0,sep);const size_t eq=item.find('=');
  if(eq==std::string_view::npos)return false;
  const auto name=item.substr(0,eq),value=item.substr(eq+1);const auto it=std::find(fields.begin(),fields.end(),name);
  if(it==fields.end())return false;
  const unsigned index=unsigned(it-fields.begin()),mask=1u<<index;
  if(seen&mask)return false;
  seen|=mask;
  if(index==9){if(!v2||!parseElapsed(value,t.elapsedSeconds))return false;t.hasElapsed=true;}else if(index==8){
   if(value=="normal")t.status=FaultStatus::Normal;
   else if(value=="fault")t.status=FaultStatus::Fault;
   else if(value=="impact")t.status=FaultStatus::Impact;
   else if(value=="depart")t.status=FaultStatus::Depart;
   else if(value=="replace")t.status=FaultStatus::Replace;
   else return false;
  }else{
   double d=0;if(!parseTelemetryNumber(value,d,index>=6))return false;
   switch(index){case 0:t.fuel=d;break;case 1:t.fuelCapacity=d;break;case 2:t.generation=d;break;case 3:t.load=d;break;case 4:t.bufferCapacity=d;break;case 5:t.cargoDelivered=d;break;case 6:t.kitsUsed=uint32_t(d);break;case 7:t.installed=uint32_t(d);break;}
  }
  if(sep==std::string_view::npos)break;
  body.remove_prefix(sep+1);if(body.empty())return false;
 }
 if(seen!=(v2?1023u:511u)||t.fuel>t.fuelCapacity+.001||double(t.kitsUsed)>t.cargoDelivered+.001||t.installed>100000)return false;
 out=t;return true;
}
inline bool allowTelemetryTick(uint64_t now,uint64_t&last,bool&seen){if(seen&&now>=last&&now-last<1000)return false;last=now;seen=true;return true;}
struct Request{int status=0;Event event=Event::None;std::string origin,key,form;bool resetSync=false;orbitreset::Form resetForm;std::string resetBody;bool options=false,command=false,commandWrite=false,safeStatus=false,telemetryWrite=false,telemetryV2=false;Telemetry snapshot;};
inline int applyAuthorized(const Request&r,std::string_view key,CommandState&s){if(!r.commandWrite||r.status!=200)return 400;if(!equalKey(r.key,key))return 401;return applyForm(r.form,s)?200:400;}
inline Request parseRequest(std::string_view s){Request r;if(s.size()>4388){r.status=413;return r;}size_t end=s.find("\r\n\r\n");if(end==std::string_view::npos){if(s.size()>4096)r.status=413;return r;}if(end>4096){r.status=413;return r;}size_t eol=s.find("\r\n");if(eol==std::string_view::npos||eol>end){r.status=400;return r;}std::string_view first=s.substr(0,eol);bool post=first=="POST /event HTTP/1.1"||first=="POST /event HTTP/1.0";r.telemetryV2=first=="POST /telemetry/v2 HTTP/1.1"||first=="POST /telemetry/v2 HTTP/1.0";r.telemetryWrite=r.telemetryV2||first=="POST /telemetry HTTP/1.1"||first=="POST /telemetry HTTP/1.0";if(!r.telemetryV2&&s.size()>4356){r.status=413;return r;}r.resetSync=first=="POST /reset-sync HTTP/1.1"||first=="POST /reset-sync HTTP/1.0";r.commandWrite=first=="POST /command HTTP/1.1"||first=="POST /command HTTP/1.0";r.command=r.commandWrite||first=="GET /command HTTP/1.1"||first=="GET /command HTTP/1.0"||first=="OPTIONS /command HTTP/1.1"||first=="OPTIONS /command HTTP/1.0";r.safeStatus=first=="GET /status HTTP/1.1"||first=="GET /status HTTP/1.0"||first=="OPTIONS /status HTTP/1.1"||first=="OPTIONS /status HTTP/1.0";r.options=first=="OPTIONS /reset-sync HTTP/1.1"||first=="OPTIONS /reset-sync HTTP/1.0"||first=="OPTIONS /telemetry/v2 HTTP/1.1"||first=="OPTIONS /telemetry/v2 HTTP/1.0"||first=="OPTIONS /telemetry HTTP/1.1"||first=="OPTIONS /telemetry HTTP/1.0"||first=="OPTIONS /event HTTP/1.1"||first=="OPTIONS /event HTTP/1.0"||first=="OPTIONS /command HTTP/1.1"||first=="OPTIONS /command HTTP/1.0"||first=="OPTIONS /status HTTP/1.1"||first=="OPTIONS /status HTTP/1.0";if(!post&&!r.options&&!r.command&&!r.safeStatus&&!r.telemetryWrite&&!r.resetSync){r.status=404;return r;}bool hasLen=false,hasOrigin=false,hasKey=false;size_t len=0,at=eol+2;while(at<end){size_t lineEnd=s.find("\r\n",at);if(lineEnd==std::string_view::npos||lineEnd>end){r.status=400;return r;}auto line=s.substr(at,lineEnd-at);auto c=line.find(':');if(c==std::string_view::npos){r.status=400;return r;}std::string key=lower(trim(line.substr(0,c))),val=trim(line.substr(c+1));if(key=="x-orbit-key"){if(hasKey||!validKey(val)){r.status=400;return r;}hasKey=true;r.key=val;}if(key=="transfer-encoding"){r.status=400;return r;}if(key=="origin"){if(hasOrigin){r.status=400;return r;}hasOrigin=true;r.origin=val;if(!localOrigin(val)){r.origin.clear();r.status=403;return r;}}if(key=="content-length"){if(hasLen||val.empty()||val.size()>3){r.status=400;return r;}hasLen=true;for(char d:val){if(d<'0'||d>'9'){r.status=400;return r;}len=len*10+size_t(d-'0');}if(len>(r.telemetryWrite?(r.telemetryV2?288u:256u):r.resetSync?256u:r.commandWrite?128u:32u)){r.status=413;return r;}}at=lineEnd+2;}
 if(r.options||(r.command&&!r.commandWrite)||r.safeStatus){if(len!=0||s.size()!=end+4){r.status=400;return r;}r.status=r.options?204:200;return r;}if(!hasLen){r.status=411;return r;}size_t bodyStart=end+4;if(s.size()<bodyStart+len)return r;if(s.size()>bodyStart+len){r.status=400;return r;}if(r.resetSync){if(!hasOrigin||!localOrigin(r.origin)){r.status=403;return r;}r.status=orbitreset::parse(s.substr(bodyStart,len),r.resetForm)?200:400;return r;}if(r.telemetryWrite){r.status=parseTelemetry(s.substr(bodyStart,len),r.snapshot,r.telemetryV2)?204:400;return r;}if(r.commandWrite){r.form=std::string(s.substr(bodyStart,len));CommandState probe;if(!applyForm(r.form,probe)){r.status=400;return r;}r.status=200;return r;}r.event=eventValue(trim(s.substr(bodyStart,len)));r.status=r.event==Event::None?400:204;return r;}
inline std::string reply(const Request&r,const CommandState&state={}){int c=r.status?r.status:400;std::string msg=c==200?"OK":c==204?"No Content":c==401?"Unauthorized":c==403?"Forbidden":c==404?"Not Found":c==411?"Length Required":c==413?"Payload Too Large":c==429?"Too Many Requests":"Bad Request";std::string body=c==200&&r.command?commandJSON(state):"";if(c==200&&r.resetSync)body=r.resetBody;if(c==200&&r.safeStatus)body="{\"apiVersion\":1,\"bridge\":true,\"writeRequiresKey\":true,\"telemetry\":true,"+commandJSON(state).substr(1);std::string out="HTTP/1.1 "+std::to_string(c)+" "+msg+"\r\nContent-Length: "+std::to_string(body.size())+"\r\nConnection: close\r\nCache-Control: no-store\r\n";if(!body.empty())out+="Content-Type: application/json; charset=utf-8\r\n";if(!r.origin.empty()&&localOrigin(r.origin)){out+="Access-Control-Allow-Origin: "+r.origin+"\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type, X-Orbit-Key\r\nAccess-Control-Allow-Private-Network: true\r\n";}return out+"\r\n"+body;}
}
