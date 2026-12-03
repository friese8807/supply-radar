// 가짜 Apps Script로 streakWatch_ 시험: 3일째 알림, 4일째는 안 알림, 오늘 자료 없으면 다시 시도, 같은 날 한 번만
const fs=require('fs'),assert=require('assert');const src=fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8');
const P={},pushes=[];let trendDate='20261203';
const day=(d,f,o)=>({bizdate:d,foreignerPureBuyQuant:String(f),organPureBuyQuant:String(o),individualPureBuyQuant:'0',closePrice:'100,000'});
const T={'005930':[[1,1],[1,-1],[1,1],[-1,1]],'000660':[[1,1],[1,1],[1,1],[1,1]]};   // 삼성: 외국인 3일째(+기관1) / 하이닉스: 4일째 → 안 알림
const mk=c=>T[c].map((x,i)=>day(String(+trendDate-i),x[0]*1e5,x[1]*1e5));
const g={PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in P?P[k]:null,setProperty:(k,v)=>{P[k]=String(v)},getKeys:()=>Object.keys(P),deleteProperty:k=>delete P[k]})},
 UrlFetchApp:{fetchAll:rs=>rs.map(r=>{const u=r.url;let m=u.match(/stock\/(\d+)\/trend/);const body=m?mk(m[1]):{datas:Object.keys(T).map(c=>({itemCode:c,stockName:c==='005930'?'삼성전자':'SK하이닉스',closePrice:'100,000'}))};return{getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)}})},
 Logger:{log:x=>{}},CacheService:{},Utilities:{}};
const f=new Function(...Object.keys(g),src+';return {streakWatch_, setPush:(fn)=>{pushTo_=fn}}')(...Object.values(g));
f.setPush((m,t,b)=>pushes.push(t+' | '+b));
P.watch='005930,000660';
trendDate='20261202'; f.streakWatch_({date:'20261203',t:'15:40'}); assert.equal(pushes.length,0); assert.equal(P.streakPush,undefined,'오늘 자료 없으면 다시 시도');
trendDate='20261203'; f.streakWatch_({date:'20261203',t:'15:45'}); f.streakWatch_({date:'20261203',t:'15:46'});
console.log(pushes); assert.equal(pushes.length,1); assert.match(pushes[0],/삼성전자 외국인 3일 연속 순매수 \(\+300억 추정\)/); assert.doesNotMatch(pushes[0],/SK하이닉스|기관/);
console.log('ok');
