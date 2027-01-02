// 隐藏底部横条 · 小豆包 1.0.0 - 小豆包
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 隐藏底部横条 - kolbicz Cyanide hide_home_bar logic: MTLumaDodgePillSettings heights=0
try{const s=cls("MTLumaDodgePillSettings").sharedInstance();s.setPhoneHeight_(0);s.setPadHeight_(0);log("隐藏底部横条 on");}catch(e){log("隐藏底部横条 error",String(e));}
