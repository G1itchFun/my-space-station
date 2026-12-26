#include "pet_core.hpp"
#include <cassert>
#include <iostream>
using namespace orbit;
using namespace orbitreset;
int main(){
 const std::string a(32,'a'),b(32,'b'),r(32,'c'),next(32,'d'),ch1(32,'1'),ch2(32,'2'),ch3(32,'3'),ch4(32,'4'),ch5(32,'5');
 auto form=[&](const std::string& c,const std::string& run,const std::string& phase,const std::string& challenge){return "clientId="+c+"&runId="+run+"&phase="+phase+"&challenge="+challenge;};
 auto req=[&](const std::string& body,const std::string& origin="null"){return parseRequest("POST /reset-sync HTTP/1.1\r\nOrigin: "+origin+"\r\nContent-Length: "+std::to_string(body.size())+"\r\n\r\n"+body);};
 State s;auto q=req(form(a,"legacy","offer",ch1));assert(q.status==200&&q.resetSync);assert(!s.ready(100));assert(s.sync(q.resetForm,100)=="{}");assert(s.ready(100));
 assert(!s.queue(r,a,next,110));assert(s.queue(r,a,"legacy",111));assert(!s.queue(next,a,"legacy",112));assert(s.sync(q.resetForm,200)=="{}");
 auto offer=req(form(a,"legacy","offer",ch2));auto resp=s.sync(offer.resetForm,201);assert(resp.find(r)!=std::string::npos&&resp.find(ch2)!=std::string::npos&&resp.find("confirmed\":true")!=std::string::npos);
 auto wrong=req(form(b,"legacy","offer",ch3));assert(s.sync(wrong.resetForm,202)=="{}"&&!s.ready(202)&&s.notice=="conflict");
 s={};s.sync(q.resetForm,100);assert(s.queue(r,a,"legacy",101));assert(s.sync(offer.resetForm,102).find(r)!=std::string::npos);
 auto early=req(form(a,next,"receipt",ch3)+"&requestId="+r+"&result=applied&proof="+ch2);assert(early.status==200);assert(s.sync(early.resetForm,103)=="{}"&&s.request==r);
 auto verify=req(form(a,"legacy","verify",ch4)+"&requestId="+r);assert(verify.status==200);assert(s.sync(verify.resetForm,104).find(ch4)!=std::string::npos);assert(s.sync(verify.resetForm,105)=="{}");
 auto ack=req(form(a,next,"receipt",ch5)+"&requestId="+r+"&result=applied&proof="+ch4);assert(ack.status==200);assert(s.sync(ack.resetForm,106).find("receipt\":\"applied")!=std::string::npos);assert(s.request.empty()&&s.runId==next&&s.notice=="applied");assert(s.sync(ack.resetForm,107)=="{}");assert(!s.queue(r,a,"legacy",108));
 s={};s.sync(q.resetForm,100);assert(s.queue(r,a,"legacy",101));s.tick(20102);assert(s.request.empty()&&s.notice=="expired");
 s={};s.sync(q.resetForm,100);assert(s.queue(r,a,"legacy",101));assert(s.sync(offer.resetForm,19100).find(r)!=std::string::npos);assert(s.sync(verify.resetForm,20000).find(ch4)!=std::string::npos);assert(s.sync(ack.resetForm,22100).find("receipt")!=std::string::npos&&s.notice=="applied");
 assert(req(form(a,"legacy","offer",ch1),"https://bad.example").status==403);assert(req(form(a,"legacy","offer",ch1)+"&requestId="+r).status==400);assert(req(form(a,"legacy","offer",ch1)+"&runId=evil").status==400);assert(req(form(a,"legacy","offer",ch1)+"&command=reset").status==400);
 assert(req("clientId="+a+"&runId=legacy").status==400);
 assert(parseRequest("POST /reset-sync HTTP/1.1\r\nContent-Length: 0\r\n\r\n").status==403);
 CommandState control;assert(!command("reset",control).valid);assert(!applyForm("reset=true",control));assert(req(form(a,"legacy","offer",ch1),"https://ab12.localhost").status==200);
 std::cout<<"PASS native reset offer/verify/receipt, challenge freshness, owner-only queue, target, ambiguity, stale, replay, expiry, HTTP bounds and no general command reset\n";
}
