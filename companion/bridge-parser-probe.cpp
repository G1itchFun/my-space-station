#include "pet_core.hpp"
#include <iostream>
#include <iterator>
int main(){std::string raw((std::istreambuf_iterator<char>(std::cin)),{});const auto r=orbit::parseRequest(raw);if(r.telemetryWrite&&r.status==204)std::cerr<<"telemetryV2="<<r.telemetryV2<<" hasElapsed="<<r.snapshot.hasElapsed<<" elapsed="<<r.snapshot.elapsedSeconds;std::cout<<orbit::reply(r);}
