#pragma once
#include <algorithm>
#include <cstdint>
#include <string>
#include <string_view>
namespace orbitreset{
inline bool token(std::string_view v){return v.size()==32&&std::all_of(v.begin(),v.end(),[](char c){return (c>='0'&&c<='9')||(c>='a'&&c<='f');});}
inline bool run(std::string_view v){return v=="legacy"||token(v);}
struct Form{std::string client,runId,request,result,phase,challenge,proof;};
inline bool parse(std::string_view s,Form& f){
 unsigned seen=0;f={};
 while(!s.empty()){
  auto sep=s.find('&');auto part=s.substr(0,sep);auto eq=part.find('=');
  if(eq==std::string_view::npos)return false;auto k=part.substr(0,eq),v=part.substr(eq+1);unsigned bit=0;
  if(k=="clientId"&&token(v)){bit=1;f.client=v;}
  else if(k=="runId"&&run(v)){bit=2;f.runId=v;}
  else if(k=="requestId"&&token(v)){bit=4;f.request=v;}
  else if(k=="result"&&(v=="applied"||v=="rejected")){bit=8;f.result=v;}
  else if(k=="phase"&&(v=="offer"||v=="verify"||v=="receipt")){bit=16;f.phase=v;}
  else if(k=="challenge"&&token(v)){bit=32;f.challenge=v;}
  else if(k=="proof"&&token(v)){bit=64;f.proof=v;}
  else return false;
  if(seen&bit)return false;seen|=bit;
  if(sep==std::string_view::npos)break;s.remove_prefix(sep+1);if(s.empty())return false;
 }
 return (f.phase=="offer"&&seen==51)||(f.phase=="verify"&&seen==55)||(f.phase=="receipt"&&((f.result=="applied"&&seen==127)||(f.result=="rejected"&&seen==63)));
}
struct State{
 std::string client,runId,request,expectedRun,notice,lastRequest,lastChallenge,verifiedChallenge,offerChallenge;
 uint64_t last=0,conflictAt=0,issued=0,noticeAt=0,verifiedAt=0;
 bool ambiguous=false;
 bool fresh(uint64_t now)const{return !client.empty()&&now>=last&&now-last<=5500;}
 bool conflicted(uint64_t now)const{return ambiguous&&now>=conflictAt&&now-conflictAt<=5500;}
 bool ready(uint64_t now)const{return fresh(now)&&!conflicted(now)&&request.empty();}
 void clear(){request.clear();expectedRun.clear();verifiedChallenge.clear();offerChallenge.clear();verifiedAt=0;}
 void tick(uint64_t now){if(request.empty()&&noticeAt&&now>=noticeAt&&now-noticeAt>8000)notice.clear();if(!request.empty()&&(verifiedChallenge.empty()?(now<issued||now-issued>20000):(now<verifiedAt||now-verifiedAt>10000))){clear();notice="expired";noticeAt=now;}}
 bool queue(std::string_view id,std::string_view boundClient,std::string_view boundRun,uint64_t now){
  tick(now);if(!token(id)||id==lastRequest||!ready(now)||boundClient!=client||boundRun!=runId)return false;
  request=id;lastRequest=id;expectedRun=runId;issued=now;notice="pending";return true;
 }
 std::string sync(const Form&f,uint64_t now){
  tick(now);
  if(f.phase=="offer"&&!fresh(now)&&request.empty()){if(client!=f.client)lastChallenge.clear();client=f.client;runId=f.runId;last=now;}
  if(client!=f.client){if(f.phase=="offer"){ambiguous=true;conflictAt=now;if(!request.empty()){clear();notice="conflict";noticeAt=now;}}return "{}";}
  if(f.challenge==lastChallenge||f.challenge==offerChallenge||f.challenge==verifiedChallenge)return "{}";
  lastChallenge=f.challenge;last=now;
  if(f.phase=="receipt"){
   bool applied=f.result=="applied"&&f.runId!=expectedRun&&!verifiedChallenge.empty()&&f.proof==verifiedChallenge&&now>=verifiedAt&&now-verifiedAt<=10000;
   bool rejected=f.result=="rejected"&&f.runId==expectedRun;
   if(!request.empty()&&f.request==request&&(applied||rejected)){
    notice=f.result;noticeAt=now;clear();runId=f.runId;
    return "{\"receipt\":\""+f.result+"\",\"requestId\":\""+f.request+"\",\"challenge\":\""+f.challenge+"\"}";
   }
   return "{}";
  }
  if(f.runId!=runId){if(!request.empty()){clear();notice="stale";noticeAt=now;}if(f.phase=="offer")runId=f.runId;}
  if(request.empty()||conflicted(now)||expectedRun!=runId||f.runId!=expectedRun)return "{}";
  if(f.phase=="verify"){
   if(f.request!=request||offerChallenge.empty()||!verifiedChallenge.empty())return "{}";
   verifiedChallenge=f.challenge;verifiedAt=now;
  }else{if(!verifiedChallenge.empty())return "{}";offerChallenge=f.challenge;}
  return "{\"requestId\":\""+request+"\",\"expectedRunId\":\""+expectedRun+"\",\"clientId\":\""+client+"\",\"challenge\":\""+f.challenge+"\",\"confirmed\":true}";
 }
};
}
