#include "pet_core.hpp"
#include <cassert>
#include <iostream>
using namespace orbit;
int main(){
 const std::string base="fuel=10.000&fuelCapacity=12.000&generation=24.000&load=3.500&bufferCapacity=18.000&cargoDelivered=32.000&kitsUsed=6&installed=29&status=normal";
 auto post=[](std::string path,std::string body,std::string origin="null"){return parseRequest("POST "+path+" HTTP/1.1\r\nOrigin: "+origin+"\r\nContent-Length: "+std::to_string(body.size())+"\r\n\r\n"+body);};
 auto old=post("/telemetry",base);assert(old.status==204&&!old.snapshot.hasElapsed);
 assert(post("/telemetry",base+"&elapsedSeconds=92720").status==400);
 auto v=post("/telemetry/v2",base+"&elapsedSeconds=92720");assert(v.status==204&&v.telemetryWrite&&v.telemetryV2&&v.snapshot.hasElapsed&&v.snapshot.elapsedSeconds==92720);
 assert(post("/telemetry/v2",base).status==400);
 for(auto x:{"","-1","1.2","1e8","9007199254740992","12345678901234567","0&elapsedSeconds=1"})assert(post("/telemetry/v2",base+"&elapsedSeconds="+x).status==400);
 assert(post("/telemetry/v2",base+"&elapsedSeconds=9007199254740991").snapshot.elapsedSeconds==9007199254740991ULL);
 assert(post("/telemetry/v2",base+"&elapsedSeconds=1","https://example.com").status==403);
 assert(post("/telemetry/v2",std::string(289,'a')).status==413);
 auto pre=parseRequest("OPTIONS /telemetry/v2 HTTP/1.1\r\nOrigin: null\r\n\r\n");assert(pre.status==204&&pre.options);
 auto get=parseRequest("GET /command HTTP/1.1\r\nOrigin: null\r\n\r\n");assert(reply(get).find("\"progressProtocol\":1")!=std::string::npos);
 assert(post("/reset",base).status==404);
 std::cout<<"PASS: old 9-field and negotiated v2 elapsed, strict safe integer bounds, malformed/duplicate/remote rejection, reset endpoint absent\n";
}
