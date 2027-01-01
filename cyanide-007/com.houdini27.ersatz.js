// 全局文本替换 · Ersatz 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Ersatz — text replacement port. Keep rules specific to avoid expensive global matches.
let enabled=true, originals=[];
function parseRules(){let raw=String(pref("rules")||"");let out=[];for(const line of raw.split("\n")){let i=line.indexOf("=>");if(i<0)continue;let a=line.slice(0,i).trim(),b=line.slice(i+2).trim();if(a.length>=Math.max(1,Number(pref("minimumLength"))||3))out.push([a,b])}return out.sort((a,b)=>b[0].length-a[0].length)}
function replace(s){if(!enabled||typeof s!=="string"||!s)return s;let rules=parseRules();for(const [a,b] of rules){try{if(pref("caseSensitive"))s=s.split(a).join(b);else s=s.replace(new RegExp(a.replace(/[.*+?^{}()|[\]\\]/g,"\\$&"),"gi"),b)}catch(e){}}return s}
function hookSetter(name){try{if(cls("UILabel"))hook("UILabel",name,(self,orig,value)=>orig(replace(String(value||""))))}catch(e){}}
hookSetter("setText:");
try{if(cls("UITextField"))hook("UITextField","setPlaceholder:",(self,orig,value)=>orig(replace(String(value||""))))}catch(e){}
try{if(cls("UITextView"))hook("UITextView","setText:",(self,orig,value)=>orig(replace(String(value||""))))}catch(e){}
onSwitch(s=>{enabled=s});onPrefs(()=>{});
