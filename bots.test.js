import test from 'node:test';import {sitDeep} from './test-helpers.js';
import assert from 'node:assert/strict';
import {createEngine,LIVE} from './game.js';
import {createBots,botDecision,botView,handStrength,preflopRank,rangeEquity,bonusHasWinningChance,bonusReceived} from './bots.js';
import {distribute} from './poker.js';
import {createCenb} from './cenb.js';

const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
function world(opts={}){
 const center={id:'center',username:'center',role:'CENTER',balance:1000000},db={users:[center],ledger:[],rakePercent:0};
 const runtime=new Map(),engine=createEngine({db}),t=engine.makeTable('1','Test',100,200,'holdem',opts.size||6);runtime.set('1',t);
 const manager=createBots({db,runtime,engine,save:()=>{},random:opts.random||Math.random});
 // These tests cover bots joining real players; that behaviour is an option, off by default.
 if(opts.joinPlayers!==false)manager.route('/api/bots/settings',{joinPlayers:1},center);
 // CENB funds its bots from its own credit wallet: the test world credits it from the centre first.
 if(opts.credit!==false)manager.route('/api/bots/wallet',{action:'credit',amount:center.balance/100},center);
 const human=(i,cents=50000)=>{const u={id:'h'+i,username:'human'+i,role:'USER',balance:cents};db.users.push(u);return u;};
 const total=()=>db.users.reduce((n,u)=>n+u.balance,0)+(db.cenbWallet?.credit||0)+(db.cenbWallet?.profit||0)+(db.cenbRake||0)+[...runtime.values()].reduce((m,x)=>m+x.seats.reduce((n,s)=>n+(s?s.stack:0),0)+(LIVE.includes(x.phase)?x.pot:0),0);
 return {center,db,runtime,engine,t,manager,human,total};
}
// Plays one hand: humans call or check (or follow "policy"), bots decide from the server.
function playHand(engine,manager,t,botIds,policy){
 for(let k=0;k<300&&LIVE.includes(t.phase);k++){
  if(t.runout){engine.tickTable(t,t.runout.at+1);continue;}
  const s=t.seats[t.turn];if(botIds.has(s.userId)){manager.tick(t.turnStartedAt+10000);continue;}
  const owe=t.currentBet-s.roundBet;const action=policy?policy(s,owe):owe?(Math.random()<.7?'call':'fold'):'check';engine.act(t,s.userId,action,action==='raise'?(t.currentBet+t.minRaise)/100:undefined);}
 for(const s of t.seats)if(s)s.lastSeen=Date.now();t.lastActionAt=0;
}

test('bot budgets, permissions, configuration and refunds conserve credit',()=>{
 const {center,db,manager}=world();
 assert.throws(()=>manager.route('/api/bots',{},{role:'AGENT'}),/Only the center/);
 assert.throws(()=>manager.route('/api/bots/create',{name:'NoTable',budget:100,tableId:'x',stopLoss:10},center),/valid table/);assert.equal(db.cenbWallet.credit,1000000);
 manager.route('/api/bots/create',{name:'TestBot',budget:100,tableId:'1',buyin:40,stopLoss:30,stopWin:10},center);const b=db.users[1];
 assert.equal(b.username,'TestBot');assert.ok(b.isBot);assert.equal(db.cenbWallet.credit,990000);assert.equal(b.balance,10000);assert.deepEqual([b.bot.buyin,b.bot.stopLoss,b.bot.stopWin],[4000,3000,1000]);
 assert.throws(()=>manager.route('/api/bots/configure',{id:b.id,tableId:'1',risk:'crazy',buyin:40,stopLoss:30},center),/Invalid style/);
 manager.route('/api/bots/configure',{id:b.id,tableId:'auto',buyinBB:50,maxBB:1,stopLoss:30,stopWin:0},center);assert.deepEqual([b.bot.tableId,b.bot.buyinBB,b.bot.maxBB,b.bot.stopWin],['auto',50,100,0]);
 manager.route('/api/bots/topup',{id:b.id,amount:5},center);assert.equal(b.balance,10500);assert.equal(db.cenbWallet.credit,989500);
 manager.route('/api/bots/delete',{id:b.id},center);assert.equal(db.cenbWallet.credit,1000000);assert.equal(center.balance,0,'the centre gave its credit to CENB');
 assert.throws(()=>manager.route('/api/bots/create',{name:'TooBig',budget:20000,tableId:'1',buyin:40,stopLoss:30},center),/Kreditoje CENB nga qendra/);assert.equal(db.users.length,1);
 const made=manager.route('/api/bots/bulk',{count:5,budget:20,tableId:'auto',buyinBB:100,stopLoss:20,risk:'mix'},center);assert.equal(made.ids.length,5);
 const names=db.users.filter(u=>u.isBot).map(u=>u.username);assert.equal(new Set(names.map(n=>n.toLowerCase())).size,5);assert.ok(names.every(n=>/^[a-zA-Z0-9_]{3,18}$/.test(n)));
 assert.deepEqual([...new Set(db.users.filter(u=>u.isBot).map(u=>u.bot.risk))].sort(),['high','low','medium']);assert.equal(db.cenbWallet.credit,990000);
});

test('bots only fill thin tables: a real player is needed, a seat stays free, crowded tables are left to people',()=>{
 const {center,db,engine,t,manager,human}=world();
 for(const n of ['A','B','C','D'])manager.route('/api/bots/create',{name:'Bot'+n,budget:200,tableId:'1',buyin:40,stopLoss:100},center);
 for(const b of db.users.filter(u=>u.isBot))manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 manager.tick();assert.equal(t.seats.filter(Boolean).length,0,'no bot sits at an empty table');
 engine.sit(t,human(1),0,100,[t]);for(let i=0;i<5;i++)manager.tick();
 assert.equal(t.seats.filter(s=>s?.isBot).length,2,'two bots per table by default');
 manager.route('/api/bots/settings',{maxPerTable:3},center);for(let i=0;i<5;i++)manager.tick();assert.equal(t.seats.filter(s=>s?.isBot).length,3);
 engine.sit(t,human(2),t.seats.findIndex(s=>!s),100,[t]);manager.tick();
 assert.ok(t.seats.filter(s=>!s).length>=1,'a seat stays free for real players');
 engine.sit(t,human(3),t.seats.findIndex(s=>!s),100,[t]);manager.tick();
 assert.ok(t.seats.filter(s=>s?.isBot).length<=2,'four real players on six seats: bots make room');
 for(const id of ['h1','h2','h3'])engine.leave(t,db.users.find(u=>u.id===id));manager.tick();
 manager.tick(Date.now()+180001);manager.tick(Date.now()+360002);
 assert.equal(t.seats.filter(Boolean).length,0,'when the real players leave, the bots stand up too');
});

test('a lone bot stays three minutes, then stops and does not return when a player sits',()=>{
 const {center,db,engine,t,manager,human}=world({random:()=>0});
 const {id}=manager.route('/api/bots/create',{name:'LoneBot',budget:300,tableId:'1',buyin:100,stopLoss:300,waitForPlayers:true},center);
 manager.route('/api/bots/status',{id,enabled:true},center);
 const now=Date.now();manager.tick(now);manager.tick(now);
 manager.tick(now+179999);assert.equal(t.seats.filter(Boolean).length,1);
 manager.tick(now+180000);assert.equal(t.seats.filter(Boolean).length,0);
 const bot=db.users.find(u=>u.id===id);assert.equal(bot.bot.enabled,false);
 engine.sit(t,human(1),0,100,[t]);manager.tick(now+181000);
 assert.ok(!t.seats.some(s=>s?.userId===id));
 manager.route('/api/bots/status',{id,enabled:true},center);manager.tick(now+182000);
 assert.ok(t.seats.some(s=>s?.userId===id),'CENB can start it again explicitly');
});

test('direct seating bots wait alone, play with other bots and preserve credit',()=>{
 for(const tableId of ['1','auto']){
  const {center,db,engine,t,manager,human,total}=world({random:()=>0});
  const initial=total();
  for(const name of ['WaitingOne','WaitingTwo']){
   const {id}=manager.route('/api/bots/create',{name,budget:300,tableId,buyin:100,buyinBB:50,stopLoss:300,waitForPlayers:'true',botClash:'off'},center);
   manager.route('/api/bots/status',{id,enabled:true},center);
   if(name==='WaitingOne'){
    manager.tick();assert.equal(t.seats.filter(Boolean).length,1);
    assert.equal(engine.startHand(t),false,'one bot waits alone');
    const waiting=t.seats.find(Boolean);waiting.idleSince=Date.now()-11*60*1000;
    engine.tickTable(t);assert.ok(t.seats.includes(waiting),'waiting bot stays beyond the idle-table timeout');
   }
  }
  manager.tick();manager.tick();
  assert.equal(t.seats.filter(Boolean).length,2,'two bots can sit without a human');
  assert.equal(engine.startHand(t),true,'bots can play against each other');
  playHand(engine,manager,t,new Set(db.users.filter(u=>u.isBot).map(u=>u.id)));
  assert.equal(manager.route('/api/bots',{},center)[0].waitForPlayers,true);
  const h=human(1);engine.sit(t,h,t.seats.findIndex(s=>!s),100,[t]);manager.tick();
  assert.equal(t.seats.filter(s=>s?.isBot).length,2,'another bot may join once a human sits');
  assert.equal(engine.startHand(t),true,'play begins with a human');
  playHand(engine,manager,t,new Set(db.users.filter(u=>u.isBot).map(u=>u.id)),()=> 'fold');
  engine.leave(t,h);
  manager.tick();manager.tick();assert.equal(t.seats.filter(Boolean).length,2,'bots remain after the human leaves');
  assert.equal(engine.startHand(t),true,'bots continue playing without humans');
  playHand(engine,manager,t,new Set(db.users.filter(u=>u.isBot).map(u=>u.id)));
  for(const b of db.users.filter(u=>u.isBot))manager.route('/api/bots/status',{id:b.id,enabled:false},center);
  assert.equal(t.seats.filter(Boolean).length,0,'stopping returns waiting bots to their wallets');
  assert.equal(total(),initial+50000,'only the fixture human adds credit');
 }
});

test('actual runout controls decisions without revealing hidden cards',()=>{
 const {engine,t,human}=world();engine.sit(t,human(1),0,100,[t]);engine.sit(t,human(2),1,100,[t]);engine.startHand(t);
 const bot=t.seats[0],opponent=t.seats[1];bot.cards=['As','Ah'];opponent.cards=['Ks','Kh'];
 t.board=[];t.deck=['2c','3d','4c','5d','7c','8d','9c','Td'].reverse();
 const saved=JSON.stringify({deck:t.deck,board:t.board});
 const v=botView(t,bot);assert.equal(v.outcome,'win');assert.equal(JSON.stringify({deck:t.deck,board:t.board}),saved);
 for(const card of opponent.cards)assert.ok(!JSON.stringify(v).includes('"'+card+'"'));
 for(const style of ['low','medium','high']){
  assert.equal(botDecision({...v,toCall:200,stack:1000},style,()=>.99).type,'call');
  assert.equal(botDecision({...v,toCall:1000,stack:1000},style).type,'call');
  for(const outcome of ['loss','tie','unknown']){
   assert.equal(botDecision({...v,outcome,phase:'flop',toCall:200},style).type,'fold');
   assert.equal(botDecision({...v,outcome,toCall:0},style).type,'check');
  }
 }
 opponent.cards=['Ts','Th'];assert.equal(botView(t,bot).outcome,'loss');
 t.board=['2c','3c','4c','5c','6c'];assert.equal(botView(t,bot).outcome,'tie');
});

test('winning outcome follows bets and sometimes raises within legal limits',()=>{
 const v={outcome:'win',phase:'flop',toCall:200,stack:5000,roundBet:0,pot:1000,currentBet:200,minRaiseTo:400,maxRaiseTo:5000,canRaise:true};
 for(const style of ['low','medium','high']){
  assert.equal(botDecision(v,style,()=>.99).type,'call');
  assert.deepEqual(botDecision(v,style,()=>0),{type:'raise',amount:8,equity:1});
  assert.equal(botDecision({...v,toCall:0,currentBet:0,minRaiseTo:200},style,()=>.99).type,'check');
  assert.equal(botDecision({...v,toCall:0,currentBet:0,minRaiseTo:200},style,()=>0).type,'raise');
  assert.equal(botDecision({...v,canRaise:false},style,()=>0).type,'call');
  assert.equal(botDecision({...v,maxRaiseTo:600},style,()=>0).amount,6,'pot-limit cap applies');
  assert.equal(botDecision({...v,stack:400},style,()=>0).type,'call','minimum raise would require all-in');
  assert.equal(botDecision({...v,stack:200},style,()=>0).type,'call','winning hand calls all-in');
  assert.equal(botDecision({...v,stack:100},style,()=>0).type,'call','winning hand can make a short all-in call');
  for(const outcome of ['loss','tie','unknown'])assert.equal(botDecision({...v,outcome},style,()=>0).type,'fold');
 }
 assert.equal(botDecision(v,'low',()=>.15).type,'call');
 assert.equal(botDecision(v,'medium',()=>.15).type,'raise');
 assert.equal(botDecision(v,'medium',()=>.25).type,'call');
 assert.equal(botDecision(v,'high',()=>.25).type,'raise');
});

test('first winning flop sometimes raises 20–40 percent of the table stack',()=>{
 const v={outcome:'win',phase:'flop',firstFlopAction:true,toCall:0,stack:10000,roundBet:0,pot:1000,currentBet:0,minRaiseTo:200,maxRaiseTo:10000,canRaise:true};
 for(const style of ['low','medium','high']){
  assert.equal(botDecision(v,style,()=>.99).type,'check');
  const low=botDecision(v,style,()=>0);assert.equal(low.type,'raise');assert.equal(low.amount,20);
  let draws=[0,.999999];assert.equal(botDecision(v,style,()=>draws.shift()).amount,40);
  assert.equal(botDecision({...v,toCall:100},style,()=>.99).type,'call');
  assert.equal(botDecision({...v,toCall:10000},style,()=>.99).type,'call');
  assert.equal(botDecision({...v,maxRaiseTo:1500},style,()=>0).type,'check','skip if pot limit prevents a 20 percent bet');
  assert.equal(botDecision({...v,minRaiseTo:4500},style,()=>0).type,'check','skip if minimum exceeds 40 percent');
  assert.equal(botDecision({...v,roundBet:500,currentBet:600,minRaiseTo:700},style,()=>0).amount,25,'size measures extra stack committed');
 }
 const rng=seeded(19);let raised=0;
 for(let i=0;i<10000;i++){const d=botDecision(v,'medium',rng);if(d.type==='raise'){raised++;assert.ok(d.amount>=20&&d.amount<=40);}}
 assert.ok(raised>2000&&raised<2500,'roughly one in 4–5 winning flops');
});

test('winning bot falls back to call when a raise is rejected and marks its first flop action once',()=>{
 let roll=.99;
 const {manager,center,engine,t,db,human}=world({size:2,random:()=>roll});
 manager.route('/api/bots/create',{name:'WinningFallback',budget:500,tableId:'1',buyin:100,stopLoss:100},center);
 const b=db.users.find(u=>u.isBot),h=human(1);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
 engine.startHand(t);const s=t.seats.find(s=>s?.userId===b.id);
 s.cards=['As','Ah'];t.seats[0].cards=['2c','3d'];t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 engine.act(t,h.id,'call');manager.tick(t.turnStartedAt+10000);
 assert.equal(botView(t,s).firstFlopAction,true);
 manager.tick(t.turnStartedAt+10000);
 assert.equal(botView(t,s).firstFlopAction,false,'later flop decisions cannot retry the opening offer');
 engine.act(t,h.id,'raise',4);roll=0;
 const act=engine.act;let rejected=0;
 engine.act=(table,id,type,amount)=>{if(id===b.id&&type==='raise'){rejected++;throw Error('Simulated raise rejection');}return act(table,id,type,amount);};
 manager.tick(t.turnStartedAt+10000);
 assert.equal(rejected,1);assert.equal(s.folded,false);assert.equal(t.phase,'turn');
 assert.equal(manager.route('/api/bots/overview',{},center).decisions[0].action,'call','audit shows the actual fallback action');
});

test('bots pay the unraised preflop entry even when losing, but fold to extra bets',()=>{
 const base={outcome:'loss',phase:'preflop',raisesPreflop:0,currentBet:200,bb:200,toCall:200,stack:1000};
 for(const outcome of ['loss','tie','unknown','win']){
  assert.equal(botDecision({...base,outcome}).type,'call');
  assert.equal(botDecision({...base,outcome,toCall:100,roundBet:100}).type,'call');
  assert.equal(botDecision({...base,outcome,toCall:0}).type,'check');
  assert.equal(botDecision({...base,outcome,stack:200}).type,outcome==='win'?'call':'fold','winning entry can call all-in');
 }
 assert.equal(botDecision({...base,raisesPreflop:1,currentBet:400,toCall:400}).type,'fold');
 assert.equal(botDecision({...base,currentBet:400,toCall:400}).type,'fold');
 assert.equal(botDecision({...base,phase:'flop'}).type,'fold');
 assert.equal(botDecision({...base,phase:'turn'}).type,'fold');
 assert.equal(botDecision({...base,phase:'river'}).type,'fold');
 assert.equal(botDecision({...base,outcome:'win',raisesPreflop:1,currentBet:400,toCall:400}).type,'call');
});

test('center controls the net-profit return percentage; ordinary users cannot change it',()=>{
 const {manager,center}=world();
 assert.equal(manager.route('/api/bots/guard',{},center).returnPercent,0);
 assert.throws(()=>manager.route('/api/bots/settings',{returnPercent:20},{role:'USER'}),/Only the center/);
 for(const returnPercent of [-1,101,'invalid'])assert.throws(()=>manager.route('/api/bots/settings',{returnPercent},center),/percentage/);
 assert.equal(manager.route('/api/bots/settings',{returnPercent:25},center).returnPercent,25);
 assert.equal(manager.route('/api/bots/settings',{dailyLimit:200},center).returnPercent,25);
});

test('profit-funded losing calls settle once to humans and conserve all credit',()=>{
 const {manager,center,engine,t,db,human,total}=world({size:2,random:()=>0});
 manager.route('/api/bots/create',{name:'Returner',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot),h=human(1);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
 // Existing earned profit, not an extra funding transfer.
 b.balance+=10000;center.balance-=10000;
 manager.route('/api/bots/settings',{returnPercent:50},center);
 const original=total();engine.startHand(t);
 const s=t.seats.find(s=>s?.userId===b.id);s.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];
 t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 // Bot completes its blind. Human raises, and the losing bot pays from profit.
 manager.tick(t.turnStartedAt+10000);
 engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(t.phase,'flop');assert.equal(b.bot.returnHand.paid,200);
 assert.equal(b.bot.returnHand.limit,3000,'60 percent of the 5000-cent available return budget');
 manager.tick(t.turnStartedAt+10000); // Bot checks first after the flop.
 engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(b.bot.returnHand.paid,600);
 manager.tick(t.turnStartedAt+10000); // Check on the turn before the human bets.
 engine.act(t,h.id,'raise',25);manager.tick(t.turnStartedAt+10000);
 assert.equal(s.folded,true,'2500 more would exceed the remaining 2400-cent hand limit');
 manager.tick();
 assert.equal(b.bot.returned,600);assert.equal(b.bot.returnHand,undefined);
 assert.equal(db.ledger.filter(x=>x.type==='BOT_RETURN').length,1);
 manager.tick();assert.equal(b.bot.returned,600,'settlement is idempotent');
 assert.equal(total(),original,'no credits minted or destroyed');
 assert.equal(manager.list()[0].returnAvailable,43,'entry cost reduces net profit before the return target');
});

test('live hand calls 50 cents, 1 euro and a final 50-cent all-in',()=>{
 for(const winning of [true,false]){
  let roll=.99;
  const {manager,center,engine,t,db,human,total}=world({size:2,random:()=>roll});
  t.sb=5;t.bb=10;
  manager.route('/api/bots/create',{name:'SmallAllin',budget:500,tableId:'1',buyin:2.1,stopLoss:100},center);
  const b=db.users.find(u=>u.isBot),h=human(1);
  engine.sit(t,h,0,2.1,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
  b.balance+=10000;center.balance-=10000;
  manager.route('/api/bots/settings',{returnPercent:50},center);
  const initial=total();engine.startHand(t);
  const s=t.seats.find(s=>s?.userId===b.id),hs=t.seats.find(s=>s?.userId===h.id);
  s.cards=winning?['As','Ah']:['2c','3d'];hs.cards=winning?['2c','3d']:['As','Ah'];
  t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
  engine.act(t,h.id,'call');manager.tick(t.turnStartedAt+10000);
  for(const bet of [.5,1,.5]){
   manager.tick(t.turnStartedAt+10000); // Bot checks, human bets.
   engine.act(t,h.id,'raise',bet);
   roll=!winning&&bet===.5&&t.phase==='flop'?0:.99;
   manager.tick(t.turnStartedAt+10000);
   assert.equal(s.folded,false,'bot follows each affordable bet');
   roll=.99;
  }
  assert.equal(s.stack,0,'last 50 cents call the all-in');
  playHand(engine,manager,t,new Set([b.id]));manager.tick();
  assert.equal(total(),initial,'all-in settlement conserves credit');
  assert.equal(b.bot.returned||0,winning?0:200,'only losing return calls are counted');
 }
});

test('starting hands are ranked sensibly and equity follows the cards',()=>{
 assert.ok(preflopRank(['As','Ad'])<preflopRank(['Ks','Kd']));assert.ok(preflopRank(['Ks','Kd'])<preflopRank(['As','Kh']));
 assert.ok(preflopRank(['As','Ks'])<preflopRank(['As','Kd']));assert.ok(preflopRank(['7c','2d'])>.9);assert.ok(preflopRank(['As','Ad'])<.01);
 const r=seeded(3),opp=[{actions:[]}];
 const nuts=rangeEquity({game:'holdem',cards:['Ah','Kh'],board:['Qh','Jh','Th']},opp,300,r),air=rangeEquity({game:'holdem',cards:['2c','7d'],board:['Ah','Kh','Qs','9c','4s']},opp,300,r);
 assert.equal(nuts,1);assert.ok(air<.15,'seven-high on the river rarely wins: '+air);
 // A player who raised three times holds a strong range: a middle pair is worth less against it.
 const vsAny=rangeEquity({game:'holdem',cards:['8s','8d'],board:[]},[{actions:[]}],400,seeded(1)),vsTight=rangeEquity({game:'holdem',cards:['8s','8d'],board:[]},[{actions:[{street:'preflop',type:'RAISE'},{street:'preflop',type:'RAISE'},{street:'preflop',type:'RAISE'}]}],400,seeded(1));
 assert.ok(vsTight<vsAny-.1,`tight range ${vsTight} vs any ${vsAny}`);
 assert.ok(handStrength({game:'holdem',cards:['As','Ah'],board:['Ad','7c','2s']})>handStrength({game:'holdem',cards:['Ks','Qh'],board:['Ad','7c','2s']}));
});

test('strong hands play, weak hands give up, legal sizes only',()=>{
 const base={game:'holdem',phase:'flop',pot:1000,currentBet:0,toCall:0,minRaiseTo:200,maxRaiseTo:20000,stack:20000,roundBet:0,committed:500,bb:200,canRaise:true,dealt:2,playersBehind:0,inPosition:true,raisesPreflop:1,opponents:[{id:'o',stack:20000,roundBet:0,committed:500,actions:[{street:'preflop',type:'CALL'}]}]};
 let bets=0;for(let i=0;i<20;i++){const d=botDecision({...base,cards:['As','Ah'],board:['Ad','7c','2s']},'medium',seeded(i));if(d.type==='raise'){bets++;assert.ok(d.amount*100>=200&&d.amount*100<=20000);}else assert.equal(d.type,'check');}
 assert.ok(bets>=12,'a set bets most of the time ('+bets+'/20)');
 const facing={...base,phase:'river',board:['Ad','Kc','Qs','9h','4d'],cards:['2c','3d'],currentBet:3000,toCall:3000,opponents:[{...base.opponents[0],roundBet:3000,actions:[{street:'preflop',type:'RAISE'},{street:'flop',type:'BET'},{street:'turn',type:'BET'},{street:'river',type:'BET'}]}]};
 assert.equal(botDecision(facing,'high',seeded(1)).type,'fold','nothing against a big river bet: fold');
 assert.equal(botDecision({...facing,toCall:0,currentBet:0},'low',seeded(2)).type!=='fold',true,'a free check is never folded');
 const pre={...base,phase:'preflop',board:[],pot:300,currentBet:200,toCall:200,minRaiseTo:400,roundBet:0,committed:0,raisesPreflop:0,playersBehind:3,opponents:[{id:'o',stack:20000,roundBet:200,committed:200,actions:[]},{id:'p',stack:20000,roundBet:100,committed:100,actions:[]}]};
 assert.equal(botDecision({...pre,cards:['As','Ad']},'medium',seeded(1)).type,'raise','aces open');
 assert.equal(botDecision({...pre,cards:['7c','2d']},'medium',seeded(1)).type,'fold','seven-deuce folds');
 const plo={...base,game:'omaha',cards:['As','Ah','Ks','Kh'],board:['Ad','7c','2s'],maxRaiseTo:3000};for(let i=0;i<10;i++){const d=botDecision(plo,'high',seeded(i));if(d.type==='raise')assert.ok(d.amount*100<=3000,'pot limit is respected');}
});

test('bots and real players play many hands: money is conserved and limits stop the bot',()=>{
 const {center,db,engine,t,manager,human,total}=world();
 manager.route('/api/bots/create',{name:'Lucky',budget:300,tableId:'1',buyin:50,stopLoss:30,stopWin:15,risk:'medium'},center);const b=db.users[1];
 manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 const h1=human(1,500000),h2=human(2,500000);sitDeep(engine,t,h1,0,500);sitDeep(engine,t,h2,3,500);const start=total();
 let stopped=false;
 for(let hand=0;hand<600&&!stopped;hand++){manager.tick();if(!engine.startHand(t))break;playHand(engine,manager,t,new Set([b.id]));manager.tick();stopped=!b.bot.enabled;assert.equal(total(),start,'no money created or lost');}
 assert.ok(stopped,'the win or loss limit ends the session');assert.match(b.bot.error,/Win limit|Loss limit|House daily limit/);
 assert.ok(b.bot.hands>0,'hands are counted');
});

test('players never learn which seat is a bot',()=>{
 const {center,db,engine,t,manager,human}=world();
 manager.route('/api/bots/create',{name:'Marco',budget:200,tableId:'1',buyin:40,stopLoss:100},center);const b=db.users[1];
 manager.route('/api/bots/status',{id:b.id,enabled:true},center);const h=human(1);engine.sit(t,h,0,100,[t]);manager.tick();
 const view=engine.snapshot(t,h.id,false),seat=view.seats.find(s=>s?.username==='Marco');
 assert.ok(seat,'the bot is seated under a normal name');assert.ok(!JSON.stringify(view).match(/isBot|"bot"|BOT/),'nothing in the player view marks a bot');
 assert.throws(()=>manager.route('/api/bots/create',{name:'human1',budget:10,tableId:'1',stopLoss:5},center),/already taken/);
});

test('bot rake is not revenue: reports count real players only, the house result includes it',async()=>{
 const {revenueReport,rakeReport}=await import('./rake.js');
 const {center,db,engine,t,manager}=world();db.rakePercent=5;db.tables=[{id:'1',name:'Test',sb:100,bb:200}];
 const admin={id:'ad',username:'admin1',role:'ADMIN',parentId:'center',balance:0,share:40},agent={id:'ag',username:'agent1',role:'AGENT',parentId:'ad',balance:0,share:20};
 const h1={id:'h1',username:'human1',role:'USER',parentId:'ag',balance:500000},h2={id:'h2',username:'human2',role:'USER',parentId:'ag',balance:500000};db.users.push(admin,agent,h1,h2);
 manager.route('/api/bots/create',{name:'Marco',budget:2000,tableId:'1',buyin:200,stopLoss:2000},center);const b=db.users.find(u=>u.isBot);
 manager.route('/api/bots/status',{id:b.id,enabled:true},center);sitDeep(engine,t,h1,0,500);sitDeep(engine,t,h2,3,500);
 for(let hand=0;hand<150;hand++){manager.tick();if(!engine.startHand(t))break;playHand(engine,manager,t,new Set([b.id]),(s,owe)=>owe?'call':'check');}
 const rakes=db.ledger.filter(x=>x.type==='RAKE');assert.ok(rakes.length>0);
 const botPaid=rakes.flatMap(x=>x.allocations).filter(a=>a.userId===b.id).reduce((n,a)=>n+a.amount,0),humanPaid=rakes.flatMap(x=>x.allocations).filter(a=>a.userId!==b.id).reduce((n,a)=>n+a.amount,0);
 assert.ok(botPaid>0&&humanPaid>0);
 const rev=revenueReport(db,center,{from:'all'});assert.equal(rev.totals.rake,humanPaid,'revenue = rake of real players');assert.equal(rev.totals.botRake,botPaid,'bot rake shown apart');
 assert.equal(rakeReport(db,center).total,humanPaid);assert.equal(rakeReport(db,center).botTotal,botPaid);
 const row=manager.list().find(x=>x.id===b.id);assert.equal(Math.round(row.rakePaid*100),botPaid);assert.equal(Math.round(row.total*100),Math.round(row.house*100),'the total counts the rake back (it stays in CENB)');assert.equal(Math.round(row.net*100),Math.round(row.total*100)-botPaid);
});

test('seat-only bots fill a seat and never lose a cent',()=>{
 const {center,db,engine,t,manager,human}=world();
 manager.route('/api/bots/create',{name:'Filler',budget:200,tableId:'1',buyin:50,stopLoss:100,mode:'seat'},center);const b=db.users.find(u=>u.isBot);
 manager.route('/api/bots/status',{id:b.id,enabled:true},center);const h1=human(1,500000),h2=human(2,500000);sitDeep(engine,t,h1,0,500);sitDeep(engine,t,h2,3,500);
 manager.tick();assert.ok(t.seats.some(s=>s?.userId===b.id),'the bot sits');const start=b.balance+t.seats.find(s=>s?.userId===b.id).stack;
 for(let hand=0;hand<80;hand++){manager.tick();if(!engine.startHand(t))break;assert.ok(!t.seats.find(s=>s?.userId===b.id)?.inHand,'never dealt in');playHand(engine,manager,t,new Set(),(s,owe)=>owe?'call':'check');}
 const seat=t.seats.find(s=>s?.userId===b.id);assert.ok(seat,'still seated after many hands');assert.equal(b.balance+seat.stack,start,'not one cent lost');
});

test('house limits: daily and weekly limits stop every bot; stop-all and start-all work',()=>{
 const {center,db,engine,t,manager,human}=world();
 for(const n of ['A','B'])manager.route('/api/bots/create',{name:'Bot'+n,budget:300,tableId:'1',buyin:50,stopLoss:300},center);
 manager.route('/api/bots/settings',{dailyLimit:20},center);for(const b of db.users.filter(u=>u.isBot))manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 engine.sit(t,human(1),0,100,[t]);manager.tick();assert.equal(manager.route('/api/bots/guard',{},center).today,0);
 db.users.find(u=>u.username==='BotA').balance-=1500;db.users.find(u=>u.username==='BotB').balance-=1000;manager.tick();
 const g=manager.route('/api/bots/guard',{},center);assert.equal(g.today,-25);assert.equal(g.week,-25);assert.deepEqual(g.stopped,['House daily limit reached']);
 assert.ok(db.users.filter(u=>u.isBot).every(b=>!b.bot.enabled&&b.bot.error==='House daily limit reached'));
 assert.ok(!t.seats.some(s=>s&&db.users.find(u=>u.id===s.userId)?.isBot),'the bots left the table');
 assert.throws(()=>manager.route('/api/bots/status',{id:db.users.find(u=>u.isBot).id,enabled:true},center),/house limit/);
 assert.throws(()=>manager.route('/api/bots/settings',{dailyLimit:-1},center),/0 or more/);assert.throws(()=>manager.route('/api/bots/settings',{maxPerTable:9},center),/1–4/);
 // Raising the limit and starting again; then the weekly limit catches it.
 manager.route('/api/bots/settings',{dailyLimit:0,weeklyLimit:30},center);for(const b of db.users.filter(u=>u.isBot))b.bot.error=null;
 assert.equal(manager.route('/api/bots/startall',{},center).started,2);manager.tick();
 db.users.find(u=>u.username==='BotA').balance-=600;manager.tick();assert.ok(db.users.filter(u=>u.isBot).every(b=>b.bot.error==='House weekly limit reached'));
 manager.route('/api/bots/settings',{weeklyLimit:0},center);for(const b of db.users.filter(u=>u.isBot))b.bot.error=null;manager.route('/api/bots/startall',{},center);manager.tick();
 assert.equal(manager.route('/api/bots/stopall',{},center).stopped,2);assert.ok(db.users.filter(u=>u.isBot).every(b=>!b.bot.enabled));
});

test('auto mode: a bot finds the table where a real player sits alone, within the stake ceiling',()=>{
 const {center,db,engine,runtime,manager,human}=world();
 const low=engine.makeTable('2','Low',5,10,'holdem',6),high=engine.makeTable('3','High',500,1000,'holdem',6),empty=engine.makeTable('4','Empty',5,10,'holdem',6);for(const x of [low,high,empty])runtime.set(x.id,x);runtime.delete('1');
 manager.route('/api/bots/create',{name:'Roamer',budget:50,tableId:'auto',buyinBB:100,maxBB:1,stopLoss:50},center);const b=db.users.find(u=>u.isBot);manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 engine.sit(high,human(1,500000),0,1000,[...runtime.values()]);manager.tick();assert.ok(!high.seats.some(s=>s?.userId===b.id),'above its big blind ceiling');
 engine.sit(low,human(2),0,10,[...runtime.values()]);manager.tick();
 const seat=low.seats.find(s=>s?.userId===b.id);assert.ok(seat,'sits with the lone player');assert.equal(seat.stack,1000,'100 big blinds');assert.ok(!empty.seats.some(Boolean));
});

test('bots learn players\' habits from public actions only',()=>{
 const {center,db,engine,t,manager,human}=world();
 manager.route('/api/bots/create',{name:'Scout',budget:500,tableId:'1',buyin:100,stopLoss:500},center);const b=db.users.find(u=>u.isBot);manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 // The caller is deep enough that a winning bot never empties the stack in this test.
 const h1=human(1,5000000),h2=human(2,500000);sitDeep(engine,t,h1,0,50000);sitDeep(engine,t,h2,3,500);
 for(let hand=0;hand<40;hand++){manager.tick();if(!engine.startHand(t))break;playHand(engine,manager,t,new Set([b.id]),(s,owe)=>{manager.tick();return s.userId==='h1'?(owe?'call':'raise'):(owe?'fold':'check');});manager.tick();}
 const p1=manager.profileOf('h1'),p2=manager.profileOf('h2');assert.ok(p1&&p2);assert.ok(p1.hands>=20,'hands seen: '+p1.hands);
 assert.ok(p1.vpip>p2.vpip,'the caller plays more hands than the folder');assert.ok(p2.ftb>p1.ftb,'the folder folds more to bets');
 const stored=JSON.stringify(db.botProfiles);assert.ok(!/[2-9TJQKA][cdhs]/.test(stored.replace(/"[^"]*":/g,'')),'only numbers are kept, no cards');
});

test('CENB: first-visit setup by the center, its own sign-in and lockout',()=>{
 const db={users:[{id:'c',username:'center',role:'CENTER',balance:100000}],ledger:[]},fail=(m,s=400)=>{throw Object.assign(Error(m),{status:s});};
 const bots={route:(p)=>p==='/api/bots/overview'?{bots:[],guard:{}}:p==='/api/bots/guard'?{ok:1}:undefined};
 const checkCenter=(n,p)=>n.toLowerCase()==='center'&&p==='center-pass-123';
 const c=createCenb({db,bots,save:()=>{},fail,env:{},checkCenter});
 assert.deepEqual(c.route('status',{},'','1'),{ready:false,setup:true});assert.throws(()=>c.route('login',{username:'cenb',password:'x'},'','1'),/no sign-in yet/);
 assert.throws(()=>c.route('setup',{centerUsername:'center',centerPassword:'nope',username:'boss',password:'a-long-pass-2026'},'','4.4.4.4'),/center username or password is wrong/);
 assert.throws(()=>c.route('setup',{centerUsername:'center',centerPassword:'center-pass-123',username:'boss',password:''},'','4'),/Enter a password/);
 assert.throws(()=>c.route('setup',{centerUsername:'center',centerPassword:'center-pass-123',username:'boss',password:'center-pass-123'},'','4'),/different from the center/);
 const first=c.route('setup',{centerUsername:'Center',centerPassword:'center-pass-123',username:'Boss',password:'a-long-pass-2026'},'','4');assert.equal(first.user,'boss');assert.ok(first.token.length>=64);
 assert.ok(db.cenbAuth.hash&&!JSON.stringify(db.cenbAuth).includes('a-long-pass-2026'),'only a hash is stored');
 assert.throws(()=>c.route('setup',{centerUsername:'center',centerPassword:'center-pass-123',username:'x2y',password:'another-pass-2026'},'','4'),/already has a sign-in/);
 assert.throws(()=>c.route('login',{username:'center',password:'center-pass-123'},'','5.5.5.5'),/Wrong username or password/,'the center account does not open CENB');
 assert.throws(()=>c.route('overview',{},'','1.1.1.1'),/Sign in/);
 for(let i=0;i<5;i++)assert.throws(()=>c.route('login',{username:'boss',password:'wrong'},'','2.2.2.2'),/Wrong username or password/);
 assert.throws(()=>c.route('login',{username:'boss',password:'a-long-pass-2026'},'','2.2.2.2'),/Too many/,'locked after five tries');
 const {token}=c.route('login',{username:'BOSS',password:'a-long-pass-2026'},'','3.3.3.3');
 assert.equal(c.route('overview',{},token,'3').centerBalance,1000);assert.deepEqual(c.route('bots/guard',{},token,'3'),{ok:1});assert.throws(()=>c.route('bots/nothing',{},token,'3'),/Not found/);
 assert.throws(()=>c.route('password',{current:'wrong',next:'new-long-pass-2027'},token,'3'),/current password/);
 c.route('password',{current:'a-long-pass-2026',next:'new-long-pass-2027'},token,'3');assert.throws(()=>c.route('overview',{},first.token,'4'),/Sign in/,'other sessions end');
 assert.ok(c.route('login',{username:'boss',password:'new-long-pass-2027'},'','6').token);
 assert.ok(db.cenbLog.some(l=>l.action==='Failed sign-in')&&db.cenbLog.some(l=>l.action==='Created the CENB sign-in'));
 // The main sign-in adds other CENB users; each signs in with its own password, only a hash is kept.
 assert.throws(()=>c.route('users/add',{username:'k bot',password:'other-pass-1'},token,'3'),/username/);
 assert.throws(()=>c.route('users/add',{username:'boss',password:'other-pass-1'},token,'3'),/already exists/);
 assert.throws(()=>c.route('users/add',{username:'kbot',password:'center-pass-123'},token,'3'),/different from the center/);
 assert.deepEqual(c.route('users/add',{username:'KBot',password:'other-pass-1'},token,'3').users.map(x=>x.user),['kbot']);
 assert.ok(!JSON.stringify(db.cenbUsers).includes('other-pass-1'));
 assert.throws(()=>c.route('login',{username:'kbot',password:'new-long-pass-2027'},'','9'),/Wrong/);
 const k=c.route('login',{username:'kbot',password:'other-pass-1'},'','9');assert.equal(k.user,'kbot');
 const ov=c.route('overview',{},k.token,'9');assert.equal(ov.signIn.user,'kbot');assert.equal(ov.signIn.main,false);
 assert.throws(()=>c.route('users/add',{username:'third',password:'x-pass-1'},k.token,'9'),/Only the main/);
 c.route('password',{current:'other-pass-1',next:'other-pass-2'},k.token,'9');assert.ok(c.route('login',{username:'boss',password:'new-long-pass-2027'},'','6').token,'the main password is unchanged');
 assert.ok(c.route('login',{username:'kbot',password:'other-pass-2'},'','9').token);
 c.route('bots/guard',{},k.token,'9');
 c.route('users/remove',{username:'kbot'},token,'3');assert.throws(()=>c.route('overview',{},k.token,'9'),/Sign in/,'its sessions end');
 assert.throws(()=>c.route('login',{username:'kbot',password:'other-pass-2'},'','9'),/Wrong/);
 c.route('logout',{},token,'3');assert.throws(()=>c.route('overview',{},token,'3'),/Sign in/);
 // A password on the server takes precedence over the stored one.
 const e=createCenb({db,bots,save:()=>{},fail,env:{CENB_USER:'Ops',CENB_PASSWORD:'server-side-pass-1'},checkCenter});
 assert.ok(e.route('login',{username:'ops',password:'server-side-pass-1'},'','7').token);assert.throws(()=>e.route('login',{username:'boss',password:'new-long-pass-2027'},'','8'),/Wrong/);
});

test('decisions on the bot thread come back and the game plays on with them',async()=>{
 const {workerDecider}=await import('./bots.js');const decide=workerDecider();
 const v={game:'holdem',phase:'river',cards:['As','Ah'],board:['Ad','Ac','7s','2h','9d'],pot:1000,currentBet:0,toCall:0,minRaiseTo:200,maxRaiseTo:20000,stack:20000,roundBet:0,committed:500,bb:200,canRaise:true,dealt:2,playersBehind:0,inPosition:true,raisesPreflop:1,opponents:[{id:'o',stack:20000,roundBet:0,committed:500,actions:[]}]};
 const d=await decide(v,'medium');assert.ok(['check','raise'].includes(d.type));assert.equal(d.equity,1);
 const {center,db,engine,t,human,runtime}=world();const manager=createBots({db,runtime,engine,save:()=>{},decider:decide});
 manager.route('/api/bots/create',{name:'Threaded',budget:500,tableId:'1',buyin:100,stopLoss:500},center);const b=db.users.find(u=>u.isBot);manager.route('/api/bots/status',{id:b.id,enabled:true},center);
 sitDeep(engine,t,human(1,500000),0,500);manager.tick();assert.ok(engine.startHand(t));
 let acted=false;for(let k=0;k<400&&LIVE.includes(t.phase)&&!acted;k++){const s=t.seats[t.turn];if(s?.userId===b.id){const hand=t.hand,turn=t.turnStartedAt;manager.tick(Date.now());await new Promise(r=>setTimeout(r,700));manager.tick(turn+20000);acted=t.hand!==hand||t.turnStartedAt!==turn||!LIVE.includes(t.phase);}else engine.act(t,s.userId,t.currentBet>s.roundBet?'call':'check');}
 assert.ok(acted,'the bot acted with the answer from its thread');
});

test('crediting CENB beyond the centre wallet creates the missing credit (MINT); bots are funded from CENB',()=>{
 const {center,db,manager}=world({credit:false});const total=()=>db.users.reduce((n,u)=>n+u.balance,0)+(db.cenbWallet?.credit||0);db.moneyTotal=total();
 manager.route('/api/bots/wallet',{action:'credit',amount:5000000},center);
 const mint=db.ledger.find(x=>x.type==='MINT');assert.ok(mint,'credit was created');assert.equal(mint.amount,500000000-1000000);
 assert.equal(center.balance,0);assert.equal(db.cenbWallet.credit,500000000);assert.equal(total(),db.moneyTotal,'the money check total follows');
 manager.route('/api/bots/create',{name:'Huge',budget:5000000,tableId:'1',buyin:40,stopLoss:30},center);assert.equal(db.cenbWallet.credit,0);
 manager.route('/api/bots/delete',{id:db.users.find(u=>u.username==='Huge').id},center);assert.equal(db.cenbWallet.credit,500000000);
 manager.route('/api/bots/wallet',{action:'return',amount:1000},center);assert.equal(center.balance,100000);
});

test('Rikrediti botat: bots go back to their funding, winners pay losers, the rest stays in the CENB wallet',()=>{
 const {center,db,manager,total:all}=world();const total=()=>db.users.reduce((n,u)=>n+u.balance,0)+(db.cenbRake||0)+(db.cenbWallet?.credit||0)+(db.cenbWallet?.profit||0);
 manager.route('/api/bots/create',{name:'BotA',budget:100,tableId:'1',buyin:40,stopLoss:30},center);manager.route('/api/bots/create',{name:'BotB',budget:100,tableId:'1',buyin:40,stopLoss:30},center);
 const [a,b]=db.users.filter(u=>u.isBot);a.balance=13000;b.balance=6000;db.cenbRake=1500;// A won 30, B lost 40, bots paid 15 rake
 const before=total(),before0=db.cenbWallet.credit,r=manager.route('/api/bots/restore',{},center);
 assert.deepEqual([a.balance,b.balance],[10000,10000],'both back to €100');assert.equal(db.cenbWallet.credit,before0+500,'€5 left over goes back to the CENB wallet');assert.equal(db.cenbRake,0,'the rake of the bots went back to them');assert.equal(r.full,true);assert.equal(total(),before,'nothing created or lost');
 a.balance=7000;b.balance=5000;db.cenbRake=0;// not enough: €120 for €200 of funding
 manager.route('/api/bots/restore',{},center);assert.deepEqual([a.balance,b.balance],[6000,6000],'the same share for each');assert.equal(db.cenbRake,0);
});

test('seat a bot on a chosen seat: new or existing, the seat must be free, the bot keeps it',()=>{
 const {center,db,manager}=world();const t=manager.route('/api/bots/tables',{},center).tables.find(x=>x.id==='1');assert.ok(t.seats.length>=2);
 const r=manager.route('/api/bots/seat',{tableId:'1',position:1,name:'SeatOne',budget:100,buyin:40},center);assert.equal(r.seat,2);
 const b=db.users.find(u=>u.username==='SeatOne');assert.equal(b.bot.pinned,'1');assert.equal(b.bot.enabled,true);
 assert.throws(()=>manager.route('/api/bots/seat',{tableId:'1',position:1,name:'Other',budget:100,buyin:40},center),/taken/);
 manager.route('/api/bots/create',{name:'Spare',budget:100,tableId:'1',buyin:40,stopLoss:30},center);
 manager.route('/api/bots/seat',{tableId:'1',position:0,id:db.users.find(u=>u.username==='Spare').id,buyin:40},center);
 assert.throws(()=>manager.route('/api/bots/seat',{tableId:'1',position:0,id:db.users.find(u=>u.username==='Spare').id,buyin:40},center),/taken|already/);
 assert.throws(()=>manager.route('/api/bots/seat',{tableId:'1',position:3,name:'Big',buyin:999999},center),/Buy-in must be/);
});

test('every new bot gets a profile picture from the platform, the least used one, and shows it at the table',async()=>{
 const {avatarExists}=await import('./public/avatars.js');const {center,db,manager}=world();
 for(let i=0;i<4;i++)manager.route('/api/bots/create',{name:'Pic'+i,budget:100,tableId:'1',buyin:40,stopLoss:30},center);
 const bots=db.users.filter(u=>u.isBot);assert.ok(bots.every(b=>avatarExists(b.avatar)),'each bot has a picture from the list');
 assert.equal(new Set(bots.map(b=>b.avatar)).size,bots.length,'no two bots share one while others are unused');
 manager.route('/api/bots/seat',{tableId:'1',position:2,name:'PicSeat',budget:100,buyin:40},center);
 const b=db.users.find(u=>u.username==='PicSeat'),t=[...manager.runtime?.values?.()||[]][0];assert.ok(avatarExists(b.avatar));
});

test('the bots\' rake can be moved into the CENB wallet; it stays inside CENB',()=>{
 const {center,db,manager}=world();db.cenbRake=2500;const c0=db.cenbWallet.credit;
 const r=manager.route('/api/bots/wallet',{action:'rake',amount:15},center);
 assert.equal(db.cenbRake,1000);assert.equal(db.cenbWallet.credit,c0+1500);assert.equal(r.wallets.rake,10);
 assert.throws(()=>manager.route('/api/bots/wallet',{action:'rake',amount:20},center),/rake holds only/);
});

test('CENB at the table: watch shows no hidden cards; credit in and out, style and limits change while the bot plays',()=>{
 const {center,db,engine,t,manager,human,total}=world();
 manager.route('/api/bots/seat',{tableId:'1',position:0,name:'LiveBot',budget:100,buyin:40},center);
 const b=db.users.find(u=>u.username==='LiveBot');const h=human(1);engine.sit(t,h,1,40,[t]);
 manager.tick?.();engine.startHand(t);const all=total();
 const v=manager.route('/api/bots/watch',{tableId:'1'},center);
 assert.ok(v.seats.filter(Boolean).every(s=>s.cards.length===0),'no hole card is shown');assert.equal(v.myCards.length,0);assert.equal(v.chat,undefined);
 const seat=t.seats.find(s=>s?.userId===b.id);assert.equal(v.bots[seat.id].id,b.id);
 // style, mode and limits while it plays
 manager.route('/api/bots/live',{id:b.id,risk:'high',stopLoss:25,stopWin:10},center);
 assert.equal(b.bot.risk,'high');assert.equal(b.bot.stopLoss,2500);assert.equal(b.bot.stopWin,1000);
 assert.throws(()=>manager.route('/api/bots/live',{id:b.id,risk:'crazy'},center),/Invalid style/);
 // credit into the wallet and out of it while seated; the stack is never touched
 const stack=seat.stack,w0=b.balance,c0=db.cenbWallet.credit;
 manager.route('/api/bots/topup',{id:b.id,amount:10},center);assert.equal(b.balance,w0+1000);assert.equal(db.cenbWallet.credit,c0-1000);
 manager.route('/api/bots/withdraw',{id:b.id,amount:5},center);assert.equal(b.balance,w0+500);assert.equal(db.cenbWallet.credit,c0-500);assert.equal(seat.stack,stack);
 assert.throws(()=>manager.route('/api/bots/withdraw',{id:b.id,amount:1000},center),/wallet holds only/);
 // chips to the table during a hand wait for the hand to end
 const r=manager.route('/api/bots/topup',{id:b.id,amount:5,toTable:true},center);assert.equal(r.pending,true);assert.equal(seat.stack,stack);assert.equal(b.bot.addChips,500);
 assert.equal(total(),all,'no money appears or disappears');
 t.phase='waiting';for(const x of t.seats)if(x)x.inHand=false;t.pot=0;manager.tick();assert.equal(seat.stack,stack+500,'added between hands');assert.equal(b.bot.addChips,undefined);
});

test('collect credit: only the stopped bots, or all of them',()=>{
 const {center,db,manager,total}=world();const before=total();
 manager.route('/api/bots/bulk',{count:3,budget:20,tableId:'auto',buyinBB:100,stopLoss:20,risk:'mix'},center);
 const [a,b,c]=db.users.filter(u=>u.isBot);a.bot.enabled=false;b.bot.enabled=true;c.bot.enabled=true;const credit=db.cenbWallet.credit;
 const r=manager.route('/api/bots/reclaim',{only:'off'},center);
 assert.deepEqual([r.bots,r.stopped,a.balance,b.balance,c.balance],[1,0,0,2000,2000],'only the stopped bot gives its credit back');
 assert.equal(db.cenbWallet.credit,credit+2000);assert.equal(b.bot.enabled,true,'the others keep playing');assert.ok(!db.botReclaim);
 const all=manager.route('/api/bots/reclaim',{},center);assert.equal(all.bots,2);assert.ok(db.users.filter(u=>u.isBot).every(u=>u.balance===0&&!u.bot.enabled));
 assert.equal(total(),before,'no credit is made or lost');
});

test('stop-loss counts only real players; automatic re-credit from the CENB wallet',()=>{
 const {center,db,manager,total}=world();const before=total();
 manager.route('/api/bots/bulk',{count:2,budget:40,tableId:'auto',buyinBB:100,stopLoss:20,risk:'mix'},center);
 const [a,b]=db.users.filter(u=>u.isBot);a.bot.enabled=true;b.bot.enabled=true;
 // a loses €15 to bot b: the money stays in CENB, so a is not stopped by its €20 stop-loss
 a.balance-=1500;b.balance+=1500;manager.onHand({players:[{userId:a.id,result:-15},{userId:b.id,result:15}]});
 assert.deepEqual([a.bot.clash,b.bot.clash],[-1500,1500]);
 manager.tick();assert.equal(a.bot.enabled,true,'losing to a bot does not count');
 // a loses €20 to a real player: stopped
 a.balance-=1000;manager.onHand({players:[{userId:a.id,result:-10},{userId:'h1',result:10}]});
 a.balance-=1000;center.balance+=2000;manager.tick();assert.equal(a.bot.error,'Loss limit reached');
 // b ran short (it is on): the automatic re-credit fills it from the CENB wallet; a stays stopped
 b.balance=500;const wallet=db.cenbWallet.credit;const r=manager.refill();
 assert.equal(r.bots,1);assert.equal(b.balance,4000,'back to its €40 funding');assert.equal(db.cenbWallet.credit,wallet-3500);assert.equal(a.balance,500,'a stopped by real players is not re-credited');
 assert.ok(db.ledger.some(x=>x.type==='BOT_RESTORE'&&x.auto&&x.to===b.id));
 manager.route('/api/bots/settings',{clashCapBB:6,refillMinutes:15},center);assert.deepEqual([manager.route('/api/bots/guard',{},center).clashCapBB,manager.route('/api/bots/guard',{},center).refillMinutes],[6,15]);
 assert.throws(()=>manager.route('/api/bots/settings',{refillMinutes:7},center),/Rikreditimi/);
});

test('a bot seated on a table tops up its chips instead of leaving, and may come back to its table',()=>{
 const {center,db,manager,t,total}=world();const before=total();
 for(let i=0;i<5;i++)manager.route('/api/bots/seat',{tableId:'1',position:i,name:'Pin'+i,budget:40,buyin:20},center);
 assert.equal(t.seats.filter(Boolean).length,5,'five bots, more than the per-table limit of 2');
 const b=db.users.find(u=>u.username==='Pin0'),s=t.seats.find(x=>x?.userId===b.id);
 // it lost almost all its chips to another bot
 const o=t.seats.find(x=>x&&x!==s);o.stack+=s.stack-50;s.stack=50;
 manager.tick();
 assert.ok(t.seats.some(x=>x?.userId===b.id),'still at the table');assert.equal(s.stack,2000,'back to its €20 buy-in from its wallet');assert.equal(b.balance,50);
 // the wallet is short: the CENB wallet fills it, up to what the bot was funded with
 o.stack+=s.stack-50;s.stack=50;const wallet=db.cenbWallet.credit;manager.tick();
 assert.equal(s.stack,2000);assert.equal(db.cenbWallet.credit,wallet-1900);assert.ok(db.ledger.some(x=>x.type==='BOT_RESTORE'&&x.auto&&x.to===b.id));
 assert.equal(total(),before,'no credit is made or lost');
 // with automatic re-credit off, a busted bot with an empty wallet leaves as before
 manager.route('/api/bots/settings',{refillMinutes:0},center);b.balance=0;o.stack+=s.stack;s.stack=0;manager.tick();
 assert.ok(!t.seats.some(x=>x?.userId===b.id),'it left the table');
});

test('a seat kept by hand ends when the bot leaves; it does not come back past the per-table limit',()=>{
 const {center,db,manager,t,engine}=world();
 for(let i=0;i<4;i++)manager.route('/api/bots/seat',{tableId:'1',position:i,name:'Keep'+i,budget:40,buyin:20},center);
 const b=db.users.find(u=>u.username==='Keep0');engine.leave(t,b);manager.tick();
 assert.equal(b.bot.pinned,undefined,'no longer kept');
 for(let k=0;k<5;k++)manager.tick();
 assert.ok(!t.seats.some(x=>x?.userId===b.id),'three bots already sit there: it does not come back');
});

test('stop only the bots that are not playing, or all of them',()=>{
 const {center,db,t,manager,engine}=world();
 manager.route('/api/bots/bulk',{count:3,budget:100,tableId:'1',buyin:40,stopLoss:100},center);
 const [a,b,c]=db.users.filter(u=>u.isBot);for(const x of [a,b,c])x.bot.enabled=true;
 engine.sit(t,a,0,40,[t]);engine.sit(t,b,1,40,[t]);
 assert.equal(manager.route('/api/bots/stopall',{only:'idle'},center).stopped,1);
 assert.deepEqual([a.bot.enabled,b.bot.enabled,c.bot.enabled],[true,true,false],'the seated bots keep playing');
 assert.equal(manager.route('/api/bots/stopall',{},center).stopped,2);assert.ok(!a.bot.enabled&&!b.bot.enabled);
});

test('rotation: after 80–120 hands a bot gets up, the seat stays empty 7–10 hands, one change at a time, the names that just played go last',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Rota1\nRota2\nRota3\nRota4\nRota5'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:3,mode:'play'},center);
 const seated=()=>t.seats.filter(Boolean).map(s=>s.username).sort();assert.deepEqual(seated(),['Rota1','Rota2','Rota3']);
 const gi=manager.route('/api/bots/guard',{},center);assert.deepEqual([gi.handsMin,gi.handsMax,gi.gapMin,gi.gapMax],[80,120,7,10]);
 const a=db.users.find(u=>u.username==='Rota1'),b=db.users.find(u=>u.username==='Rota2');
 a.bot.handTarget=90;a.bot.sitHands=90;b.bot.handTarget=95;b.bot.sitHands=95;
 let now=Date.now()+180001;manager.tick(now);
 assert.deepEqual(seated(),['Rota2','Rota3'],'one bot got up, not two at once');
 assert.ok(a.bot.restUntil>=now+20*60000&&a.bot.restUntil<=now+60*60000,'it rests 20–60 minutes');
 const gap=db.botGap['1'];assert.ok(gap.until-t.hand>=7&&gap.until-t.hand<=10,'the seat stays empty 7–10 hands');
 const sub=db.users.find(u=>u.username==='Rota4');assert.ok(sub?.bot.enabled,'the next name of the list takes the seat');
 manager.tick(now+=60000);assert.deepEqual(seated(),['Rota2','Rota3'],'not before the pause ends');
 t.hand=gap.until;manager.tick(now+=1000);assert.deepEqual(seated(),['Rota2','Rota3','Rota4'],'after 7–10 hands');
 // the second bot waits until the new one has sat down
 manager.tick(now+=1000);assert.ok(seated().includes('Rota2'),'one change at a time');
 t.hand=gap.until+3;b.bot.sitHands=b.bot.handTarget;manager.tick(now+=1000);assert.ok(!seated().includes('Rota2'),'then the next one gets up');
 // the next substitute is the name that played longest ago (Rota5 never played; Rota1 just left)
 assert.ok(db.users.find(u=>u.username==='Rota5')?.bot.enabled,'the names that just left go last');
 assert.throws(()=>manager.route('/api/bots/settings',{handsMin:200,handsMax:150},center),/minimum/);
 assert.throws(()=>manager.route('/api/bots/settings',{gapMin:12,gapMax:8},center),/Pauza/);
});

test('rotation: with nobody free to take the seat a bot still gets up at the maximum (120 hands); an old longer target is redrawn',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Solo1\nSolo2\nSolo3'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:3,mode:'play'},center);
 const seated=()=>t.seats.filter(Boolean).map(s=>s.username).sort();assert.deepEqual(seated(),['Solo1','Solo2','Solo3']);
 const a=db.users.find(u=>u.username==='Solo1'),b=db.users.find(u=>u.username==='Solo2');
 a.bot.handTarget=90;a.bot.sitHands=90;let now=Date.now()+180001;manager.tick(now);
 assert.ok(seated().includes('Solo1'),'no substitute yet: it looks again a few hands later');
 assert.ok(a.bot.handTarget>90&&a.bot.handTarget<=120,'never beyond the maximum');
 a.bot.sitHands=120;manager.tick(now+=1000);
 assert.ok(!seated().includes('Solo1'),'at 120 hands it gets up even with nobody to take the seat');
 assert.ok(a.bot.restUntil>now,'and rests');
 // a target left from older settings (150–170) is drawn again within 80–120
 b.bot.handTarget=165;b.bot.sitHands=13;delete db.botGap['1'];manager.tick(now+=1000);
 assert.ok(b.bot.handTarget>=80&&b.bot.handTarget<=120);
});

test('rotation always happens: with no active bot free, a bot stopped by hand is started and funded to take the seat',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Keep1\nKeep2\nKeep3'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:3,mode:'play'},center);
 const seated=()=>t.seats.filter(Boolean).map(s=>s.username).sort();
 manager.route('/api/bots/create',{name:'Spare1',budget:20,tableId:'1',buyin:20,stopLoss:100},center);const spare=db.users.find(u=>u.username==='Spare1');
 spare.bot.enabled=false;spare.bot.manualStop=true;const before=spare.balance;
 const a=t.seats.filter(Boolean).map(s=>db.users.find(u=>u.id===s.userId))[0];
 assert.ok(!seated().includes('Spare1'));
 a.bot.handTarget=90;a.bot.sitHands=90;let now=Date.now()+180001;manager.tick(now);
 assert.ok(!seated().includes(a.username),'the bot got up at its target');
 assert.ok(spare.bot.enabled&&!spare.bot.manualStop,'the stopped bot was started by the rotation');
 assert.ok(spare.balance>=before);
 t.hand=db.botGap['1'].until;manager.tick(now+=1000);assert.ok(seated().includes('Spare1'),'and sits after the pause');
});

test('virtual table bonus is validated, shared, capped and conserved across calls',()=>{
 const {manager,center,engine,t,db,human,total}=world({size:2,random:()=>0});
 manager.route('/api/bots/create',{name:'BonusTester',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot),h=human(1),other=human(2);
 const configure=(extra={})=>manager.route('/api/bots/tabletest',{tableId:'1',bonus:6,target:h.id,humanStyle:false,...extra},center);
 assert.throws(()=>manager.route('/api/bots/tabletest',{},{role:'USER'}),/Only the center/);
 assert.throws(()=>configure({bonus:-1}),/Bonus/);
 assert.throws(()=>configure({target:b.id}),/Invalid bonus player/);
 assert.throws(()=>configure({target:'',humanStyle:'yes'}),/Invalid human style/);
 assert.throws(()=>configure({target:other.id}),/Invalid bonus player/);
 engine.sit(t,h,0,100,[t]);
 configure();
 engine.leave(t,h);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
 const original=total();engine.startHand(t);
 const seat=t.seats.find(s=>s?.userId===b.id);seat.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];
 t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);
 // Change the live target before the decision, without changing the hand.
 configure();manager.tick(t.turnStartedAt+10000);
 assert.equal(t.phase,'flop');assert.equal(db.botTableTests['1'].spent,0);assert.equal(db.botBonusPending.reduce((n,x)=>n+x.to-x.from,0),200);
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(db.botTableTests['1'].spent,0);assert.equal(db.botBonusPending.reduce((n,x)=>n+x.to-x.from,0),600);
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(seat.folded,true,'exhausted bonus no longer overrides fold');
 manager.tick(t.turnStartedAt+10000);assert.equal(db.botTableTests['1'].spent,600);assert.equal(db.ledger.filter(x=>x.type==='BOT_TEST_BONUS').reduce((n,x)=>n+x.amount,0),600);
 assert.equal(total(),original);
 assert.throws(()=>configure({bonus:5}),/already used/);
 const reload=createBots({db,runtime:new Map([['1',t]]),engine,save:()=>{},random:()=>0});
 const watched=reload.route('/api/bots/watch',{tableId:'1'},center);
 assert.deepEqual(watched.testSettings,{bonus:6,spent:6,remaining:0,reserved:0,target:h.id,botId:'',humanStyle:false});
 configure({bonus:10,humanStyle:true});assert.equal(db.botTableTests['1'].spent,600);
});


test('virtual bonus ignores a different target and human mode omits runout from worker input',()=>{
 const {manager,center,engine,t,db,human,runtime}=world({size:2,random:()=>0});
 manager.route('/api/bots/create',{name:'TargetTester',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot),h=human(1),other=human(2);
 engine.sit(t,other,0,100,[t]);
 manager.route('/api/bots/tabletest',{tableId:'1',bonus:500,target:other.id,humanStyle:false},center);
 engine.leave(t,other);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();engine.startHand(t);
 const seat=t.seats.find(s=>s?.userId===b.id);seat.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(seat.folded,true);assert.equal(db.botTableTests['1'].spent,0);
 // Begin another hand with the public-information strategy enabled.
 manager.route('/api/bots/tabletest',{tableId:'1',bonus:500,target:'',humanStyle:true},center);
 t.lastActionAt=0;engine.startHand(t);
 let received;
 const withWorker=createBots({db,runtime,engine,save:()=>{},random:()=>0,decider:v=>{received=v;return Promise.resolve({type:'check'});}});
 if(t.seats[t.turn]?.userId===h.id)engine.act(t,h.id,t.currentBet-t.seats[t.turn].roundBet?'call':'check');
 withWorker.tick(t.turnStartedAt+10000);
 assert.ok(received);assert.equal(Object.hasOwn(received,'outcome'),false);
 assert.deepEqual(received.cards,seat.cards);assert.ok(received.opponents.every(o=>!Object.hasOwn(o,'cards')));
});


test('table bonus can be restricted to one enabled seated bot',()=>{
 for(const selected of [true,false]){
  const {manager,center,engine,t,db,human}=world({random:()=>0});
  const h=human(1);engine.sit(t,h,0,100,[t]);
  manager.route('/api/bots/seat',{tableId:'1',position:1,name:'BonusFirst',budget:500,buyin:100},center);
  manager.route('/api/bots/seat',{tableId:'1',position:2,name:'BonusSecond',budget:500,buyin:100},center);
  const [first,second]=db.users.filter(u=>u.isBot);
  engine.sitOut(t,second,true);
  const configure=botId=>manager.route('/api/bots/tabletest',{tableId:'1',bonus:500,target:'',botId,humanStyle:false},center);
  assert.throws(()=>configure(h.id),/active bot/);
  assert.throws(()=>configure('missing'),/active bot/);
  configure(selected?first.id:second.id);
  assert.equal(manager.route('/api/bots/watch',{tableId:'1'},center).testSettings.botId,selected?first.id:second.id);
  engine.startHand(t);
  const seat=t.seats.find(s=>s?.userId===first.id);seat.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];
  t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
  manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
  assert.equal(seat.folded,!selected);
  assert.equal(db.botTableTests['1'].spent,0);assert.equal(db.botBonusPending.reduce((n,x)=>n+x.to-x.from,0),selected?200:0);
  configure('');assert.equal(db.botTableTests['1'].botId,'');
  second.bot.enabled=false;assert.throws(()=>configure(second.id),/active bot/);
 }
});


test('bonus recipients contain only participating non-bot players of the watched table',()=>{
 const {manager,center,engine,t,human}=world();
 const seated=human(1),away=human(2),idle=human(3);
 engine.sit(t,seated,0,100,[t]);engine.sit(t,idle,1,100,[t]);engine.sitOut(t,idle,true);
 manager.route('/api/bots/seat',{tableId:'1',position:2,name:'ListBot',budget:500,buyin:100},center);
 const watch=()=>manager.route('/api/bots/watch',{tableId:'1'},center);
 assert.deepEqual(watch().bonusPlayers,[{id:seated.id,name:seated.username}]);
 const configure=target=>manager.route('/api/bots/tabletest',{tableId:'1',bonus:500,target,humanStyle:false},center);
 assert.throws(()=>configure(away.id),/at this table/);assert.throws(()=>configure(idle.id),/at this table/);
 configure(seated.id);engine.leave(t,seated);
 assert.deepEqual(watch().bonusPlayers,[]);
 assert.equal(watch().testSettings.target,seated.id,'departed target does not silently become everyone');
 assert.throws(()=>configure(seated.id),/at this table/);
 configure('');assert.equal(watch().testSettings.target,'');
});

test('a bot CENB takes out by hand is not replaced until CENB decides',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Hold1\nHold2\nHold3\nHold4'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:3,mode:'play'},center);
 manager.route('/api/bots/bulk',{count:1,budget:100,tableId:'auto',buyinBB:50,stopLoss:100},center);const spare=db.users.find(u=>u.isBot&&u.bot.tableId==='auto');spare.bot.enabled=true;spare.bot.waitForPlayers=true;
 const seated=()=>t.seats.filter(Boolean).length;assert.equal(seated(),3);
 const a=db.users.find(u=>u.username==='Hold1');manager.route('/api/bots/status',{id:a.id,enabled:false},center);
 let now=Date.now();for(let i=0;i<5;i++)manager.tick(now+=1000);
 assert.equal(seated(),2,'nobody took the seat');assert.equal(manager.route('/api/bots/tables',{},center).tables.find(x=>x.id==='1').hold,2);
 manager.route('/api/bots/release',{tableId:'1'},center);for(let i=0;i<5;i++)manager.tick(now+=1000);
 assert.equal(seated(),3,'after "Lejo botat" a bot sits again');
});

test('a real player sitting down does not pull a bot to the table (default)',()=>{
 const {center,t,manager,human,engine,db}=world({joinPlayers:false});
 manager.route('/api/bots/bulk',{count:2,budget:100,tableId:'auto',buyinBB:50,stopLoss:100},center);for(const b of db.users.filter(u=>u.isBot))b.bot.enabled=true;
 const h=human(1);engine.sit(t,h,0,100,[t]);
 let now=Date.now();for(let i=0;i<10;i++)manager.tick(now+=1000);
 assert.equal(t.seats.filter(Boolean).length,1,'only the player sits');
 assert.equal(manager.route('/api/bots/guard',{},center).joinPlayers,0);
 manager.route('/api/bots/settings',{joinPlayers:1},center);manager.tick(now+=1000);
 assert.ok(t.seats.filter(Boolean).length>1,'with the option on, bots join the player');
});


test('manually removed bots stay off across start-all, refill and replacement pools until explicitly seated',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Manual1'},center);
 manager.route('/api/bots/seat',{tableId:t.id,position:0,name:'Manual1',budget:100,buyin:40},center);
 const b=db.users.find(u=>u.username==='Manual1');
 manager.route('/api/bots/status',{id:b.id,enabled:false},center);
 assert.equal(b.bot.enabled,false);assert.equal(b.bot.manualStop,true);
 manager.route('/api/bots/startall',{},center);manager.refill(Date.now()+3600000);
 manager.route('/api/bots/release',{tableId:t.id},center);
 manager.tick(Date.now()+3600001);
 assert.equal(b.bot.enabled,false);assert.ok(!t.seats.some(s=>s?.userId===b.id));
 manager.route('/api/bots/seat',{tableId:t.id,position:0,id:b.id,buyin:40},center);
 assert.equal(b.bot.enabled,true);assert.ok(!b.bot.manualStop);assert.ok(t.seats.some(s=>s?.userId===b.id));
});

test('rotation still finds a substitute when the CENB wallet cannot fund a new name: a bot of the list takes the seat',()=>{
 const {center,db,t,manager}=world({size:6});
 manager.route('/api/bots/names',{names:'Sub1\nSub2\nSub3\nSub4\nSub5\nNewName1'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:3,mode:'play'},center);
 const seated=()=>t.seats.filter(Boolean).map(s=>s.username).sort();assert.deepEqual(seated(),['Sub1','Sub2','Sub3']);
 // Sub4 exists, stopped, with credit; NewName1 was never created; the CENB wallet is almost empty
 manager.route('/api/bots/bulk',{count:1,budget:200,tableId:'1',buyin:40,stopLoss:100},center);const s4=db.users.find(u=>u.username==='Sub4');assert.ok(s4&&!s4.bot.enabled);
 // the CENB wallet sends its credit back to the centre (not a loss for the house limits)
 manager.route('/api/bots/wallet',{action:'return',amount:(db.cenbWallet.credit-100)/100},center);assert.equal(db.cenbWallet.credit,100);
 const a=db.users.find(u=>u.username==='Sub1');a.bot.handTarget=90;a.bot.sitHands=90;manager.tick(Date.now()+180001);
 assert.ok(!seated().includes('Sub1'),'it got up');assert.ok(s4.bot.enabled,'the bot of the list is the substitute');
 assert.ok(!db.users.some(u=>u.username==='NewName1'),'no new account without credit');
});

test('a real player sitting down or getting up makes no bot leave or come',()=>{
 const {center,db,t,manager,engine,human}=world({size:6,joinPlayers:false});
 manager.route('/api/bots/names',{names:'Calm1\nCalm2\nCalm3\nCalm4\nCalm5\nCalm6'},center);
 manager.route('/api/bots/fill',{tableId:'1',emptySeats:2,mode:'play'},center);
 const bots=()=>t.seats.filter(s=>s&&s.isBot).map(s=>s.username).sort(),before=bots();assert.equal(before.length,4);
 // a spare bot of this table waits, free, in case a seat opens
 manager.route('/api/bots/bulk',{count:1,budget:100,tableId:'1',buyin:40,stopLoss:100},center);const spare=db.users.find(u=>u.username==='Calm5');spare.bot.enabled=true;spare.bot.waitForPlayers=true;
 let now=Date.now()+200000;const ticks=n=>{for(let i=0;i<n;i++)manager.tick(now+=1000);};
 const h=human(1);engine.sit(t,h,t.seats.findIndex(s=>!s),100,[t]);ticks(5);
 assert.deepEqual(bots(),before,'a player sat down: no bot got up');
 engine.leave(t,h);ticks(5);
 assert.deepEqual(bots(),before,'the player got up: no bot sat down');assert.ok(!seatOf(spare),'the spare bot stays out');
 function seatOf(u){return t.seats.some(s=>s?.userId===u.id);}
});

for(const scope of ['user','agent','all'])test('persistent '+scope+' bonus survives offline and restart, caps calls and conserves credit',()=>{
 const {manager,center,engine,t,db,human,total}=world({size:2,random:()=>0});
 const h=human(1);h.parentId='agent1';db.users.push({id:'agent1',username:'Agent',role:'AGENT',balance:0});
 manager.route('/api/bots/create',{name:'PersistentBot',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot);
 const result=manager.route('/api/bots/bonus',{scope,target:scope==='user'?h.id:'agent1',bonus:2,humanStyle:false},center);
 const id=result.bonuses[0].id;
 assert.equal(result.bonuses[0].remaining,2);assert.equal(t.seats.filter(Boolean).length,0);
 const reload=createBots({db,runtime:new Map([['1',t]]),engine,save:()=>{},random:()=>0});
 assert.equal(reload.route('/api/bots/bonuses',{},center).bonuses[0].id,id);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
 const original=total();engine.startHand(t);const seat=t.seats.find(s=>s?.userId===b.id);seat.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(db.botBonuses[0].spent,0);assert.equal(db.botBonusPending.reduce((n,x)=>n+x.to-x.from,0),200);assert.equal(t.phase,'flop');
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(seat.folded,true);manager.tick(t.turnStartedAt+10000);assert.equal(db.botBonuses[0].spent,200);assert.equal(total(),original);
 assert.throws(()=>manager.route('/api/bots/bonus',{id,scope,target:scope==='user'?h.id:'agent1',bonus:1,humanStyle:false},center),/already used/);
 manager.route('/api/bots/bonus',{id,action:'toggle'},center);assert.equal(db.botBonuses[0].enabled,false);
 assert.throws(()=>manager.route('/api/bots/bonus',{scope:'user',target:b.id,bonus:5,humanStyle:false},center),/valid recipient/);
});

test('bonus accepts a single winning out despite a losing runout and rejects drawing dead',()=>{
 const bot={cards:['Ac','Ad'],inHand:true,folded:false},opponent={cards:['Ks','Kh'],inHand:true,folded:false};
 const t={game:'holdem',board:['Kc','Kd','As','3d'],seats:[bot,opponent]};
 const view=()=>({game:'holdem',cards:bot.cards,board:t.board,outcome:'loss'});
 // The last ace is a winning out, even though the actual runout says loss.
 assert.equal(bonusHasWinningChance(t,bot,view()),true);
 opponent.cards=['Ks','Kd'];t.board=['Kc','Kh','2h','3d'];
 assert.equal(bonusHasWinningChance(t,bot,view()),false,'quads cannot be beaten by one remaining card');
 t.board=['Kc','Kh','2h','3d','4s'];
 assert.equal(bonusHasWinningChance(t,bot,view()),false,'no winning chance on the river');
 t.board=['2c','3c','4c','5c','6c'];bot.cards=['Ad','Ah'];opponent.cards=['Kd','Kh'];
 assert.equal(bonusHasWinningChance(t,bot,view()),false,'a board-only tie is not a chance to win');
});

for(const [amount,bonus,called] of [[2,2,true],[4,10,false],[2,1,false]])test('drawing-dead bonus call: amount '+amount+', fund '+bonus,()=>{
 const {manager,center,engine,t,db,human,total}=world({size:2,random:()=>0});
 const h=human(1);
 manager.route('/api/bots/create',{name:'SmallCallBot',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot);
 manager.route('/api/bots/bonus',{scope:'user',target:h.id,bonus,humanStyle:false},center);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();
 const original=total();engine.startHand(t);
 t.seats.find(s=>s?.userId===b.id).cards=['2c','3d'];t.seats.find(s=>s?.userId===h.id).cards=['As','Ah'];t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'call');manager.tick(t.turnStartedAt+10000);
 assert.equal(t.phase,'flop');
 const seat=t.seats.find(s=>s?.userId===b.id);seat.cards=['2c','3d'];t.seats.find(s=>s?.userId===h.id).cards=['Ks','As'];t.board=['Kc','Kh','Kd'];
 assert.equal(bonusHasWinningChance(t,seat,{game:'holdem',cards:seat.cards,board:t.board,outcome:'loss'}),false);
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',amount);manager.tick(t.turnStartedAt+10000);
 assert.equal(db.botBonuses[0].spent,0);assert.equal(db.botBonusPending.reduce((n,x)=>n+x.to-x.from,0),called?amount*100:0);
 assert.equal(seat.folded,!called);assert.equal(total(),original);
});

test('bonus settlement attributes only funded bot chips to selected winners, net of rake and refunds',()=>{
 const seats=[{id:'bot',cards:['2c','3d'],committed:1000,position:0},{id:'player',cards:['As','Ah'],committed:1000,position:1}];
 const board=['Ac','7s','8d','9c','Kd'];
 const r={botId:'bot',from:0,to:1000,recipients:['player']};
 const result=distribute(seats,board,5);
 assert.deepEqual(bonusReceived(result,r),{player:950});
 assert.deepEqual(bonusReceived(result,{...r,recipients:['other']}),{});
 const won=distribute([{...seats[0],cards:['As','Ah']},{...seats[1],cards:['2c','3d']}],board,5);
 assert.deepEqual(bonusReceived(won,r),{});
 const refund=distribute([{...seats[0],committed:2000},seats[1]],board,0);
 assert.deepEqual(bonusReceived(refund,{...r,from:1000,to:2000}),{});
});
test('bonus settlement respects side pots and splits funded chips between eligible winners in cents',()=>{
 const board=['2c','3d','7h','9s','Jc'];
 const seats=[{id:'bot',cards:['4c','5d'],committed:1000,position:0},{id:'short',cards:['As','Ah'],committed:400,position:1},{id:'deep',cards:['Ks','Kh'],committed:1000,position:2}];
 const result=distribute(seats,board,0);
 const r={botId:'bot',from:0,to:1000,recipients:['short','deep']};
 assert.deepEqual(bonusReceived(result,r),{short:400,deep:600});
 assert.deepEqual(bonusReceived(result,{...r,recipients:['short']}),{short:400});
 const tied=distribute([{...seats[0],committed:101},{...seats[1],cards:['As','Ah'],committed:101},{...seats[2],cards:['Ad','Ac'],committed:101}],board,0);
 assert.deepEqual(bonusReceived(tied,{...r,to:101}),{short:51,deep:50});
});
for(const winner of ['bot','target','other'])test('bonus is settled once only when the selected player receives winnings: '+winner,()=>{
 const {manager,center,engine,t,db,human}=world({size:2,random:()=>0});const h=human(1),other=human(2);
 manager.route('/api/bots/create',{name:'SettlementBot',budget:500,tableId:'1',buyin:100,stopLoss:500},center);
 const b=db.users.find(u=>u.isBot);
 manager.route('/api/bots/bonus',{scope:'user',target:winner==='other'?other.id:h.id,bonus:10,humanStyle:false},center);
 engine.sit(t,h,0,100,[t]);manager.route('/api/bots/status',{id:b.id,enabled:true},center);manager.tick();engine.startHand(t);
 const seat=t.seats.find(s=>s?.userId===b.id);seat.cards=['2c','3d'];t.seats[0].cards=['As','Ah'];t.deck=['4c','7s','8d','9c','5c','Jh','6c','Kd'].reverse();
 manager.tick(t.turnStartedAt+10000);engine.act(t,h.id,'raise',4);manager.tick(t.turnStartedAt+10000);
 assert.equal(db.botBonuses[0].spent,0);
 if(winner==='bot'){seat.cards=['As','Ah'];t.seats[0].cards=['2c','3d'];}
 for(let i=0;i<40&&LIVE.includes(t.phase);i++){if(t.runout){engine.tickTable(t,t.runout.at+1);continue;}const s=t.seats[t.turn];engine.act(t,s.userId,t.currentBet>s.roundBet?'call':'check');}
 manager.tick(Date.now());const paid=winner==='target'?200:0;assert.equal(db.botBonuses[0].spent,paid);assert.equal(db.botBonusPending.length,0);
 manager.tick(Date.now());assert.equal(db.botBonuses[0].spent,paid);
});

test('table bonus reset clears totals, preserves settings and cannot discard reserved calls',()=>{
 const {manager,center,db,human}=world();const h=human(1);
 db.botTableTests['1']={bonus:1000,spent:1000,target:h.id,botId:'departed-bot',humanStyle:true};
 const reset=()=>manager.route('/api/bots/tabletest',{tableId:'1',action:'reset'},center);
 assert.throws(()=>manager.route('/api/bots/tabletest',{tableId:'1',action:'reset'},{role:'USER'}),/Only the center/);
 const result=reset();assert.deepEqual(result,{bonus:0,spent:0,remaining:0,reserved:0,target:h.id,botId:'departed-bot',humanStyle:true});
 assert.equal(db.ledger.at(-1).type,'BOT_TABLE_TEST_RESET');
 db.botTableTests['1']={bonus:1000,spent:200,target:h.id,botId:'',humanStyle:false};
 db.botBonusPending.push({tableId:'1',hand:1,botId:'bot',bonusId:null,from:0,to:200,recipients:[h.id]});
 assert.throws(reset,/rezervuar/);assert.equal(db.botTableTests['1'].spent,200);assert.equal(db.botBonusPending.length,1);
 db.botBonusPending=[];assert.equal(reset().spent,0);assert.equal(reset().remaining,0);
 assert.equal(db.ledger.filter(x=>x.type==='BOT_TABLE_TEST_RESET').length,3);
});

test('a playing bot that the table marked away or timed out comes back by itself; a seat-only bot stays out',()=>{
 const {center,engine,t,manager}=world({random:()=>0});
 const ids=['AwayOne','AwayTwo'].map(name=>{const {id}=manager.route('/api/bots/create',{name,budget:300,tableId:'1',buyin:100,buyinBB:50,stopLoss:300,waitForPlayers:'true',botClash:'off'},center);manager.route('/api/bots/status',{id,enabled:true},center);manager.tick();return id;});
 const seats=ids.map(id=>t.seats.find(s=>s?.userId===id));assert.ok(seats.every(Boolean),'both bots are seated');
 // The table marks them away, as after a slow decision or a busy server.
 for(const s of seats){s.lastSeen=Date.now()-60000;}engine.tickTable(t);
 seats[1].timedOut=true;
 for(const s of seats){s.sittingOut=true;s.autoSitOut=true;s.sitOutSince=Date.now();}
 manager.tick();
 assert.deepEqual(seats.map(s=>s.sittingOut),[false,false],'both bots are back in the game');
 // A bot set to "seat only" keeps sitting out.
 manager.route('/api/bots/live',{id:ids[0],mode:'seat'},center);manager.tick();assert.equal(seats[0].sittingOut,true);
 manager.tick();assert.equal(seats[0].sittingOut,true,'seat-only bot stays out');
});
