// Isolated browser fixtures: never connects to poker or modifies real balances.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve('public/cenb'),out=path.resolve('artifacts');
fs.mkdirSync(out,{recursive:true});
const fixture={guard:{returnPercent:25,dailyLimit:50,weeklyLimit:0,monthlyLimit:0,maxBB:0,maxPerTable:2,today:0,week:0,month:0},bots:[{id:'b',name:'Demo',status:'Stopped',enabled:false,style:'Balanced',mode:'play',tableId:'auto',buyinBB:100,stopLoss:50,equity:120,total:20,session:20,hands:10,rakePaid:0,house:20,returned:5,returnAvailable:15}],tables:[],players:[],decisions:[],catalog:[],log:[],centerBalance:1000};
fixture.bots.push({...fixture.bots[0],id:'b2',name:'SecondBot',enabled:true,status:'Looking for a table'});
fixture.fill={settings:{emptySeats:1,buyinMinPercent:35,buyinMaxPercent:90,budgetPercent:200,stopLossPercent:100,stopWinPercent:0,risk:'mix',mode:'play'},names:['FillName_01','FillName_02'],tables:{}};
fixture.catalog=[{id:'small',name:'Test Small',size:2,free:2,min:10,max:100,bb:1,sb:.5},{id:'large',name:'Test Large',size:6,free:6,min:100,max:1000,bb:10,sb:5}];
const bonusRequests=[],bonusFixture={players:[{id:"h1",name:"Ardit"},{id:"h2",name:"Besnik"}],agents:[{id:"a1",name:"Agjenti Tirana"}],bonuses:[{id:"one",scope:"user",target:"h1",bonus:50,spent:12,remaining:38,enabled:true,humanStyle:true},{id:"two",scope:"agent",target:"a1",bonus:100,spent:60,remaining:40,enabled:false,humanStyle:false}]};
let settings=[],configurations=[],fillRequests=[],nameRequests=[];
const server=http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/')){let raw='';for await(const c of req)raw+=c;let value=fixture;
  if(req.url==='/api/cenb/bots/bonuses')value=bonusFixture;
  if(req.url==='/api/cenb/bots/bonus'){bonusRequests.push(JSON.parse(raw));value=bonusFixture;}
  if(req.url==='/api/cenb/status')value={ready:true};
  if(req.url==='/api/cenb/bots/settings'){const body=JSON.parse(raw);settings.push(body);fixture.guard.returnPercent=body.returnPercent;value=fixture.guard;}
  if(req.url==='/api/cenb/bots/configure'){const body=JSON.parse(raw);configurations.push(body);Object.assign(fixture.bots.find(b=>b.id===body.id),body);value={ok:true};}
  if(req.url==='/api/cenb/bots/names'){const body=JSON.parse(raw);nameRequests.push(body);fixture.fill.names=body.names.split(/\s+/).filter(Boolean);value={ok:true,names:fixture.fill.names};}
  if(req.url==='/api/cenb/bots/fill'){const body=JSON.parse(raw);fillRequests.push(body);value={ok:true,added:1,funded:100,tables:[{id:body.tableId,name:'Test Small',added:1,emptySeats:Number(body.emptySeats)}]};}
  res.setHeader('content-type','application/json');res.end(JSON.stringify(value));return;
 }
 req.url=req.url.split('?')[0];const name=req.url==='/'?'index.html':req.url.slice(1).replace(/^cenb\//,'');if(!['index.html','cenb.js','cenb.css','logo.webp','icon.png'].includes(name)){res.writeHead(404);res.end();return;}
 res.setHeader('content-type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.html')?'text/html':'image/webp');res.end(name==='cenb.js'?fs.readFileSync(path.join(root,name),'utf8')+'\nwindow.__refresh=refresh;':fs.readFileSync(path.join(root,['logo.webp','icon.png'].includes(name)?'../'+name:name)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9235','--user-data-dir='+path.join(out,'cenb-bonus-browser'),'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let target;for(let i=0;i<60;i++){try{target=await(await fetch('http://127.0.0.1:9235/json/new?about:blank',{method:'PUT'})).json();break;}catch{await sleep(200);}}
 assert.ok(target,'Chrome started');socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener('open',r,{once:true}));
 let seq=0;const pending=new Map(),errors=[];
 socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"sessionStorage.setItem('cenbToken','isolated-test')"});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await cdp('Page.navigate',{url:origin});
 for(let i=0;i<60;i++){if(await ev("document.querySelector('#returnPercent')?.value==='25'"))break;await sleep(100);}

 await ev("document.querySelector('[data-tab=bonus]').click()");await sleep(250);
 assert.equal(await ev("document.querySelectorAll('.bonusItem').length"),2);
 await cdp('Page.captureScreenshot').then(r=>fs.writeFileSync(path.join(out,'cenb-bonus-desktop.png'),Buffer.from(r.data,'base64')));
 await ev("document.querySelector('[data-bonus-edit=one]').click()");
 assert.equal(await ev("document.querySelector('#bonusForm [name=id]').value"),'one');
 await ev("document.querySelector('[data-bonus-amount=\"25\"]').click()");
 assert.equal(await ev("document.querySelector('#bonusForm [name=bonus]').value"),'75');
 await ev("document.querySelector('#bonusForm').requestSubmit()");await sleep(150);
 assert.equal(bonusRequests[0].bonus,'75');assert.equal(bonusRequests[0].target,'h1');
 await ev("document.querySelector('[data-bonus-toggle=one]').click()");await sleep(150);assert.equal(bonusRequests[1].action,'toggle');
 await ev("document.querySelector('[data-bonus-scope=agent]').click()");
 assert.equal(await ev("document.querySelector('#bonusForm [name=target] option:last-child').value"),'a1');
 await ev("document.querySelector('#bonusSearch').value='missing';document.querySelector('#bonusSearch').dispatchEvent(new Event('input'))");
 assert.equal(await ev("document.querySelectorAll('.bonusItem').length"),0);
 await ev("document.querySelector('#bonusSearch').value='';document.querySelector('#bonusSearch').dispatchEvent(new Event('input'))");
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"),'mobile has no horizontal overflow');
 await ev("window.scrollTo(0,0)");await cdp('Page.captureScreenshot').then(r=>fs.writeFileSync(path.join(out,'cenb-bonus-mobile.png'),Buffer.from(r.data,'base64')));
 assert.deepEqual(errors,[]);console.log('PASS: bonus cards, edit, fund presets, save, pause, agent selection, search, desktop and mobile.');
 await cdp('Browser.close');
}finally{socket?.close();chrome.kill();server.close();}
