#include "pet_core.hpp"
#include <iostream>
int main(){
 orbitreset::State state;
 uint64_t now=100; std::string line;
 while(std::getline(std::cin,line)){
  now+=100;
  if(line=="queue"){std::cout<<(state.queue(std::string(32,'c'),state.client,state.runId,now)?"OK":"BLOCKED")<<std::endl;continue;}
  if(line=="status"){std::cout<<state.notice<<" "<<state.runId<<std::endl;continue;}
  orbit::Request r=orbit::parseRequest("POST /reset-sync HTTP/1.1\r\nOrigin: null\r\nContent-Length: "+std::to_string(line.size())+"\r\n\r\n"+line);
  if(r.status==200)r.resetBody=state.sync(r.resetForm,now);
  std::cout<<r.status<<" "<<r.resetBody<<std::endl;
 }
}
