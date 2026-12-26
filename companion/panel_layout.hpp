#pragma once
#include <algorithm>
#include <cmath>
#include <cwchar>
#include <string>
#include <vector>
namespace orbitpanel{
constexpr int Width=308,Height=379;
constexpr int Speed=100,Mode=110,Pause=120,Bridge=121,Close=122,Exit=123,Walk=124,CopyKey=126,Reset=127;
struct Rect{int x=0,y=0,w=0,h=0;bool contains(int X,int Y)const{return X>=x&&Y>=y&&X<x+w&&Y<y+h;}};
struct Button{int id;Rect rect;};
struct Layout{double scale=1;int width=Width,height=Height;Rect status;Rect statusDot;Rect metrics[7],keys[7],values[7],meters[7];Rect speedLabel,eventLabel;std::vector<Button> buttons;};
inline Layout make(int dpi,int maxW,int maxH){
 Layout a;const double requested=std::max(.75,double(dpi)/96.0);a.scale=std::max(.25,std::min({requested,double(std::max(1,maxW))/Width,double(std::max(1,maxH))/Height}));
 auto u=[&](int n){return int(std::lround(n*a.scale));};auto r=[&](int x,int y,int w,int h){return Rect{u(x),u(y),std::max(1,u(x+w)-u(x)),std::max(1,u(y+h)-u(y))};};
 a.width=u(Width);a.height=u(Height);a.statusDot=r(12,15,7,7);a.status=r(25,8,241,24);
 a.buttons.push_back({Close,r(274,7,24,24)});
 for(int i=0;i<7;i++){int y=36+i*20;a.metrics[i]=r(10,y,288,20);a.keys[i]=r(13,y,100,20);a.values[i]=r(116,y,i<2?134:179,20);a.meters[i]=r(253,y+7,40,6);}
 a.speedLabel=r(12,180,284,16);for(int i=0;i<3;i++)a.buttons.push_back({Speed+i+2,r(10+i*97,198,i==2?94:93,26)});
 a.eventLabel=r(12,230,284,16);for(int i=0;i<4;i++)a.buttons.push_back({Mode+i,r(10+i*73,248,69,26)});
 a.buttons.push_back({Pause,r(10,280,93,26)});a.buttons.push_back({Walk,r(107,280,93,26)});a.buttons.push_back({Bridge,r(204,280,94,26)});
 a.buttons.push_back({CopyKey,r(10,312,142,25)});a.buttons.push_back({Exit,r(156,312,142,25)});
 a.buttons.push_back({Reset,r(10,344,288,26)});
 return a;
}
inline int hit(const Layout& l,int x,int y){for(const auto&b:l.buttons)if(b.rect.contains(x,y))return b.id;return 0;}
inline std::wstring compact(double n,bool en){
 if(!std::isfinite(n)||n<0)return L"—";
 double value=n;const wchar_t*unit=L"";
 if(en){if(n>=1e9){value=n/1e9;unit=L"B";}else if(n>=1e6){value=n/1e6;unit=L"M";}else if(n>=1e4){value=n/1e3;unit=L"k";}}
 else{if(n>=1e8){value=n/1e8;unit=L"亿";}else if(n>=1e4){value=n/1e4;unit=L"万";}}
 wchar_t out[32];std::swprintf(out,32,L"%.1f",value);std::wstring v=out;if(v.size()>2&&v.substr(v.size()-2)==L".0")v.resize(v.size()-2);return v+unit;
}
inline std::wstring pair(double a,double b,bool en){return compact(a,en)+L" / "+compact(b,en);}
inline std::wstring elapsedText(unsigned long long n,bool en){unsigned long long d=n/86400,h=n%86400/3600,m=n%3600/60;wchar_t out[64];if(en)std::swprintf(out,64,L"%llud %02lluh %02llum",d,h,m);else std::swprintf(out,64,L"%llu天 %llu时 %llu分",d,h,m);return out;}
}
