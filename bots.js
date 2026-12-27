import crypto from 'node:crypto';
import {centerFunds} from './credit.js';
import {Worker} from 'node:worker_threads';
import {LIVE,canRaise,toCall,maxRaiseTo,fail} from './game.js';
import {decide,handStrength,rangeEquity,preflopRank,STYLES} from './bot-brain.js';
import {evaluateHand,compare,ranks,suits} from './poker.js';
import {returnBudget,returnDecision} from './bot-returns.js';
import {AVATARS,avatarExists} from './public/avatars.js';
export {handStrength,rangeEquity,preflopRank,STYLES};

// Virtual-credit house bots use the actual runout to follow winning hands and mix in raises.
// Wallet, stake and house loss limits still apply.

// Bots carry ordinary names; only CENB sees which players are bots.
const OLD_SUFFIX=' [BOT]';
const MAX_BOTS=1000;

// Server-only view: public information plus the actual runout outcome flag.
export function botView(t,s,profileOf=()=>null){
 const idx=t.seats.indexOf(s),size=t.seats.length;
 const acts=(t.record?.actions||[]).map(a=>({street:a.street,seat:a.seat-1,type:a.type,amount:a.amount,to:a.to}));
 const dealt=[];for(let i=1;i<=size;i++){const p=(t.button+i)%size;if(t.seats[p]?.inHand)dealt.push(p);}
 const after=dealt.slice(dealt.indexOf(idx)+1).filter(p=>!t.seats[p].folded&&!t.seats[p].allIn);
 const start=dealt.indexOf(t.bbPos),pre=start<0?dealt:[...dealt.slice(start+1),...dealt.slice(0,start+1)];
 const behind=pre.slice(pre.indexOf(idx)+1).filter(p=>!t.seats[p].folded&&!t.seats[p].allIn).length;
 return {outcome:handOutcome(t,s),game:t.game||'holdem',phase:t.phase,firstFlopAction:t.phase==='flop'&&!acts.some(a=>a.street==='flop'&&a.seat===idx),cards:[...s.cards],board:[...t.board],pot:t.pot,currentBet:t.currentBet,toCall:toCall(t,s),
  minRaiseTo:t.currentBet+t.minRaise,maxRaiseTo:maxRaiseTo(t,s),stack:s.stack,roundBet:s.roundBet,committed:s.committed,bb:t.bb,canRaise:canRaise(t,s),
  dealt:dealt.length,isSB:idx===t.sbPos,isBB:idx===t.bbPos,playersBehind:behind,inPosition:after.length===0,
  raisesPreflop:acts.filter(a=>a.street==='preflop'&&(a.type==='BET'||a.type==='RAISE')).length,
  opponents:dealt.filter(p=>p!==idx).map(p=>{const o=t.seats[p];return {id:o.userId,folded:o.folded,allIn:o.allIn,stack:o.stack,roundBet:o.roundBet,committed:o.committed,actions:acts.filter(a=>a.seat===p),profile:profileOf(o.userId)};})};
}
// Read a copy with the engine's burn/pop order; never alter the actual deal.
export function handOutcome(t,s){
 try{
  const board=[...t.board],deck=[...t.deck];
  while(board.length<5){deck.pop();const count=board.length===0?3:1;for(let i=0;i<count;i++){const c=deck.pop();if(!c)return 'unknown';board.push(c);}}
  const score=evaluateHand(t.game||'holdem',s.cards,board);let tied=false;
  for(const o of t.seats){if(!o||o===s||!o.inHand||o.folded)continue;
   const c=compare(evaluateHand(t.game||'holdem',o.cards,board),score);if(c>0)return 'loss';if(c===0)tied=true;}
  return tied?'tie':'win';
 }catch{return 'unknown';}
}
// A bonus may fund even a one-out draw, but not a hand that cannot win.
// Check possible boards, independently of the deck's actual future runout.
export function bonusHasWinningChance(t,s,v){
 if(v.board.length<3)return true;
 const opponents=t.seats.filter(o=>o&&o!==s&&o.inHand&&!o.folded);
 if(!opponents.length)return false;
 if(v.outcome===undefined){
  // Human mode continues to use public information and modelled ranges only.
  return rangeEquity(v,v.opponents.filter(o=>!o.folded),160,Math.random)>0;
 }
 const dead=new Set([...v.cards,...v.board,...opponents.flatMap(o=>o.cards)]);
 const available=[];for(const suit of suits)for(const rank of ranks){const c=rank+suit;if(!dead.has(c))available.push(c);}
 const board=[...v.board],game=v.game||'holdem';
 const wins=()=>{const score=evaluateHand(game,v.cards,board);return opponents.every(o=>compare(score,evaluateHand(game,o.cards,board))>0);};
 const visit=start=>{if(board.length===5)return wins();for(let i=start;i<available.length;i++){board.push(available[i]);const win=visit(i+1);board.pop();if(win)return true;}return false;};
 return visit(0);
}
// Attribute funded chips only to eligible winners, after rake and side-pot settlement.
export function bonusReceived(result,reservation){
 const received={};
 for(const pot of result.pots||[]){if(pot.refunded||!pot.amount)continue;
  const source=(pot.bonusSources||[]).filter(x=>x.id===reservation.botId).reduce((n,x)=>n+Math.max(0,Math.min(x.from+x.net,reservation.to)-Math.max(x.from,reservation.from)),0);
  if(!source)continue;
  pot.winners.forEach((id,i)=>{if(!reservation.recipients.includes(id))return;const share=Math.floor(source/pot.winners.length)+(i<source%pot.winners.length?1:0);received[id]=(received[id]||0)+share;});
 }
 return received;
}
export function botClashView(v,isBotId,mode='balanced',capBB=0){
 const active=v.opponents.filter(o=>!o.folded);
 return {...v,botClash:active.length>0&&active.every(o=>isBotId(o.id))?mode:'off',clashCap:capBB>0?Math.round(capBB*v.bb/2):0};
}
export const botDecision=(v,style='medium',random=Math.random)=>decide(v,style,random);

// Decisions on a separate thread (bot-worker.js). If the thread fails, it is started again;
// a decision that does not come back in time becomes a check or a fold.
export function workerDecider(){
 let worker=null,next=0;const waiting=new Map();
 const start=()=>{worker=new Worker(new URL('./bot-worker.js',import.meta.url));
  worker.on('message',({id,decision})=>{const w=waiting.get(id);if(w){waiting.delete(id);w.resolve(decision);}if(!waiting.size)worker?.unref();});
  worker.on('error',err=>{console.error('[Suprem Poker] bot thread',err.message);});
  worker.on('exit',()=>{worker=null;for(const w of waiting.values())w.reject(Error('bot thread stopped'));waiting.clear();});
  // The thread keeps the process running only while a decision is being made.
  worker.unref();};
 return (view,style)=>new Promise((resolve,reject)=>{if(!worker)start();const id=++next;waiting.set(id,{resolve,reject});worker.ref();worker.postMessage({id,view,style});});
}

// Usernames for bots made in bulk: ordinary-looking, never a real player's name.
const FIRST=['marco','luka','andi','elira','nikos','jonas','pablo','sven','dario','ilir','arben','klea','besi','tomas','milan','stefan','leon','ardit','genti','erion','enea','joni','flori','teo','rino','vali','alex','maks','niko','sara','dea','lori','tani','reni','kevin','paolo','hugo','ines','olga','emil'];
const TAIL=['','_ace','_pro','_77','_river','_k','_aa','_win','_tilt','_nuts','_q','_88','_bet'];

export function createBots({db,runtime,engine,save,olderRake,store=null,random=Math.random,decider=null}){
 for(const u of db.users)if(u.isBot&&u.username.endsWith(OLD_SUFFIX)){const plain=u.username.slice(0,-OLD_SUFFIX.length);if(!db.users.some(x=>x!==u&&x.username.toLowerCase()===plain.toLowerCase()))u.username=plain;}
 const bots=()=>db.users.filter(u=>u.isBot),center=()=>db.users.find(x=>x.role==='CENTER');
 // Every bot has a profile picture from the platform's list: the one fewest bots wear, picked at
 // random among those, so the faces at the tables vary. Bots made before this get one now.
 const pickAvatar=()=>{const used=new Map(AVATARS.map(a=>[a.id,0]));for(const b of bots())if(used.has(b.avatar))used.set(b.avatar,used.get(b.avatar)+1);
  const least=Math.min(...used.values()),pool=[...used].filter(([,n])=>n===least).map(([id])=>id);return pool[Math.floor(random()*pool.length)];};
 {let changed=false;for(const b of bots())if(!avatarExists(b.avatar)){b.avatar=pickAvatar();changed=true;}if(changed)save();}
 const seatOf=u=>{for(const t of runtime.values()){const s=t.seats.find(x=>x?.userId===u.id);if(s)return {t,s};}return null;};
 const equity=u=>{const at=seatOf(u);return u.balance+(at?at.s.stack+(LIVE.includes(at.t.phase)&&at.s.inHand?at.s.committed:0):0);};
 const audit=(type,u,amount=0,extra={})=>db.ledger.push({id:crypto.randomUUID(),type,from:center()?.id,to:u.id,amount,...extra,time:Date.now()});
 const isBotId=id=>!!db.users.find(u=>u.id===id)?.isBot;
 const isHuman=s=>s&&!isBotId(s.userId);
 const tableTests=db.botTableTests??={};
 const bonuses=db.botBonuses??=[];
 db.botBonusPending??=[];
 const reserved=c=>db.botBonusPending.filter(x=>x.bonusId?(x.bonusId===c.id):(!c.id&&tableTests[x.tableId]===c)).reduce((n,x)=>n+x.to-x.from,0);
 const available=c=>Math.max(0,c.bonus-c.spent-reserved(c));
 function settleBonuses(t){
  const pending=db.botBonusPending.filter(x=>x.tableId===t.id&&x.hand===t.hand);if(!pending.length||!t.lastResult)return;
  const contributions=new Map();for(const pot of t.lastResult.pots)for(const x of pot.bonusSources||[])contributions.set(x.id,(contributions.get(x.id)||0)+x.to-x.from);
  const profit=new Map([...contributions].map(([id,n])=>[id,Math.max(0,(t.lastResult.payments[id]||0)-n)]));
  for(const x of pending){const c=x.bonusId?bonuses.find(c=>c.id===x.bonusId):tableTests[x.tableId];if(!c)continue;let paid=0;
   for(const [id,amount] of Object.entries(bonusReceived(t.lastResult,x))){const n=Math.min(Math.floor(amount+1e-9),profit.get(id)||0,Math.max(0,c.bonus-c.spent-paid));profit.set(id,(profit.get(id)||0)-n);paid+=n;}
   if(paid){c.spent+=paid;const b=db.users.find(u=>u.id===x.botId);audit('BOT_TEST_BONUS',b,paid,{tableId:t.id,hand:t.hand,target:c.target||'all',bonusId:c.id||null,settled:true});}
  }
  db.botBonusPending=db.botBonusPending.filter(x=>!pending.includes(x));save();
 }

 const eligible=(c,id)=>{const u=db.users.find(u=>u.id===id&&!u.isBot&&u.role==='USER');return !!u&&(c.scope==='all'||c.scope==='user'&&c.target===id||c.scope==='agent'&&u.parentId===c.target);};
 const bonusView=()=>({players:db.users.filter(u=>u.role==='USER'&&!u.isBot).map(u=>({id:u.id,name:u.username})),agents:db.users.filter(u=>u.role==='AGENT'&&!u.isBot).map(u=>({id:u.id,name:u.username})),bonuses:bonuses.map(c=>({...c,bonus:c.bonus/100,spent:c.spent/100,reserved:reserved(c)/100,remaining:Math.max(0,c.bonus-c.spent)/100}))});

 const testInfo=t=>{const c=tableTests[t.id]||{};return {bonus:(c.bonus||0)/100,spent:(c.spent||0)/100,remaining:Math.max(0,(c.bonus||0)-(c.spent||0))/100,reserved:reserved(c)/100,target:c.target||'',botId:c.botId||'',humanStyle:!!c.humanStyle};};
 const decisionView=(t,s,b)=>{const v=botClashView(botView(t,s,profileOf),isBotId,b.bot.botClash||'balanced',g.clashCapBB);if(tableTests[t.id]?.humanStyle||bonuses.some(c=>c.enabled&&c.humanStyle&&c.bonus>c.spent&&v.opponents.some(o=>!o.folded&&eligible(c,o.id))))delete v.outcome;return v;};
 const cents=(v,label,zero=false)=>{const n=Math.round(Number(v)*100);if(!Number.isSafeInteger(n)||n<0||(!zero&&n===0))fail(label+(zero?' must be 0 or more':' must be a positive amount'));return n;};

 // ---- House limits ----
 const g=db.botGuard??={};
 if(!g.pinReset){for(const u of db.users)if(u.isBot)delete u.bot?.pinned;g.pinReset=1;}
 if(g.start!==undefined&&g.dayStart===undefined){g.dayStart=g.start;delete g.start;}
 for(const [k,v] of Object.entries({returnPercent:0,dailyLimit:5000,weeklyLimit:0,monthlyLimit:0,maxBB:0,maxPerTable:2,clashCapBB:10,refillMinutes:10,handsMin:80,handsMax:120,gapMin:7,gapMax:10,restMin:20,restMax:60,joinPlayers:0,day:'',dayStart:0,week:'',weekStart:0,month:'',monthStart:0}))g[k]??=v;
 if(!g.rot2){if(g.handsMin===150&&g.handsMax===170){g.handsMin=80;g.handsMax=120;}g.rot2=1;}
 const PERIODS=[['day','dailyLimit','daily'],['week','weeklyLimit','weekly'],['month','monthlyLimit','monthly']];
 const tirana=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Tirane',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
 function keys(now){const day=tirana(now),[y,m,d]=day.split('-').map(Number),wd=(new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7,monday=new Date(Date.UTC(y,m-1,d-wd)).toISOString().slice(0,10);return {day,week:monday,month:day.slice(0,7)};}
 let rakeSeen=0,rakeTotal=0,rakeMap=new Map(),oldCounted=false;
 function botRake(){const ids=new Set(bots().map(u=>u.id)),count=x=>{if(x.type!=='RAKE')return;for(const a of x.allocations||[])if(a.bot||ids.has(a.userId)){rakeTotal+=a.amount;const r=rakeMap.get(a.userId)||{rake:0,hands:0};r.rake+=a.amount;r.hands++;rakeMap.set(a.userId,r);}};if(!oldCounted){oldCounted=true;for(const x of olderRake?.()||[])count(x);}for(;rakeSeen<db.ledger.length;rakeSeen++)count(db.ledger[rakeSeen]);return rakeTotal;}
 // ---- CENB wallets ----
 // credit: CENB's capital. The centre credits it; every bot is funded from it and returns to it,
 // and what is left over when the bots are re-credited (their winnings) lands here too.
 // rake (db.cenbRake): the rake the bots paid, kept apart as capital for re-crediting the bots.
 // Only moves between the centre and CENB come in or out; everything else stays inside CENB.
 const freshWallet=!db.cenbWallet;const W=db.cenbWallet??={credit:0,profit:0};
 // One wallet: the profit wallet was merged into the credit wallet (profit is read on the Profit page).
 if(W.profit){W.credit+=W.profit;W.profit=0;}
 const need=n=>{if(n>W.credit)fail('Kuleta e kredisë së CENB ka vetëm €'+(W.credit/100).toFixed(2)+'. Kreditoje CENB nga qendra (mungojnë €'+((n-W.credit)/100).toFixed(2)+').');};
 // The house result: everything CENB holds (bot chips and the three wallets); a credit from
 // the centre or a payment to it moves the period starts, so it is never counted as profit.
 const houseValue=()=>bots().reduce((n,u)=>n+equity(u),0)+W.credit+W.profit+(Number(db.cenbRake)||0);
 function periods(now=Date.now()){
  const k=keys(now);let value=null,changed=false;
  for(const [p,,name] of PERIODS)if(g[p]!==k[p]){value??=houseValue();g[p]=k[p];g[p+'Start']=value;changed=true;
   for(const b of bots())if(b.bot.error===`House ${name} limit reached`){b.bot.error=null;delete b.bot.manualStop;b.bot.enabled=true;b.bot.baseline=equity(b);b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;}}
  if(changed)save();value??=houseValue();
  return {day:value-g.dayStart,week:value-g.weekStart,month:value-g.monthStart};
 }
 const moveStarts=n=>{for(const [p] of PERIODS)g[p+'Start']+=n;};
 // The rake a bot pays stays with CENB (rake wallet), so it is not a loss of the bot: session and
 // total results count it back. rakeBase is the bot's rake when its session started.
 const rakeOf=id=>{botRake();return rakeMap.get(id)?.rake||0;};
 // A bot's total result comes from the hands it played (store), not from its wallet: re-credit,
 // collecting credit or adding money move a bot's money without being a win or a loss.
 // Refreshed at most every 10 s. Without a store (tests) the wallet is used.
 const playCache={at:0,map:null};
 const playTotals=()=>{if(!store?.botPlayTotals)return null;if(!playCache.map||Date.now()-playCache.at>10000){playCache.map=new Map(store.botPlayTotals().map(r=>[r.id,Math.round((r.net||0)*100)]));playCache.at=Date.now();}return playCache.map;};
 const sessionOf=b=>{const r=rakeOf(b.id);b.bot.rakeBase??=r;return equity(b)-b.bot.baseline+(r-b.bot.rakeBase);};
 // b.bot.clash: what the bot won (+) or lost (−) against other bots, in cents, over all its hands.
 // The stop-loss counts only what it lost to real players: bot-vs-bot money stays inside CENB.
 const vsPlayers=b=>{b.bot.clashBase??=b.bot.clash||0;return sessionOf(b)-((b.bot.clash||0)-b.bot.clashBase);};
 // After every hand: each bot's share with the other bots. A bot's win comes from the losers in
 // proportion to what each lost; its loss goes to the winners in proportion to what each won.
 function onHand(h){const table=runtime.get(h?.tableId);if(table&&table.hand===h.hand)settleBonuses(table);const ps=(h?.players||[]).map(p=>({id:p.userId,r:Math.round((Number(p.result)||0)*100)}));const L=ps.reduce((n,p)=>n+(p.r<0?-p.r:0),0);if(!L)return;
  for(const a of ps){const b=db.users.find(u=>u.id===a.id);if(!b?.isBot||!a.r)continue;let x=0;
   for(const o of ps)if(o!==a&&isBotId(o.id)){if(a.r>0&&o.r<0)x+=a.r*(-o.r)/L;else if(a.r<0&&o.r>0)x-=(-a.r)*o.r/L;}
   if(x){b.bot.clashBase??=b.bot.clash||0;b.bot.clash=(b.bot.clash||0)+Math.round(x);}}}
 // ---- 2. Automatic re-credit from the CENB wallet ----
 // Every refillMinutes, a bot that is not at a table and has run short (it is on, or it stopped
 // because its wallet was smaller than the buy-in) is filled back up to the credit it was funded
 // with, from the CENB credit wallet, and starts again. Bots stopped by hand, by a loss limit
 // against real players or by a house limit are never touched. No credit is created.
 let lastRefill=Date.now();
 function refill(now=Date.now()){lastRefill=now;if(db.botReclaim)return {bots:0,amount:0};let count=0,total=0;periods();
  for(const b of bots()){if(b.bot.manualStop||seatOf(b))continue;const short=(b.bot.funded||0)-b.balance;if(short<=0)continue;
   if(!(b.bot.enabled||b.bot.error==='Wallet smaller than the buy-in'))continue;
   const n=Math.min(short,W.credit);if(n<=0)break;W.credit-=n;b.balance+=n;b.bot.baseline+=n;
   audit('BOT_RESTORE',b,n,{auto:true,before:b.balance-n,after:b.balance});
   if(!b.bot.enabled){b.bot.enabled=true;b.bot.error=null;}count++;total+=n;}
  if(count)save();return {bots:count,amount:total/100};}
 // The first time the wallets exist, the period starts are taken again so the change of
 // formula is not seen as a profit or a loss.
 if(freshWallet){periods();const v=houseValue();for(const [p] of PERIODS)g[p+'Start']=v;delete db.cenbFlow;save();}
 const wallets=()=>({credit:W.credit/100,profit:W.profit/100,rake:(Number(db.cenbRake)||0)/100,inBots:bots().reduce((n,u)=>n+equity(u),0)/100});
 // ---- Profit report ----
 // Profit of CENB from play = what the bots won at the tables (after rake) + the rake they paid
 // (it comes back to CENB). Days are Europe/Tirane days. Bots playing each other cancel out.
 // Midnight of a Europe/Tirane day, in ms (two passes settle summer/winter time).
 const localMs=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Tirane',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(t).map(x=>[x.type,x.value]));return Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute,+p.second);};
 const dayStart=day=>{const g=Date.parse(day+'T00:00:00Z');let t=g-(localMs(g)-g);t-=localMs(t)-g;return t;};
 const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));
 function profitReport(body={}){
  const today=tirana(Date.now());let from=validDay(body.from)?body.from:today,to=validDay(body.to)?body.to:today;if(from>to)[from,to]=[to,from];
  let since=dayStart(from),until=dayStart(new Date(Date.parse(to+'T12:00:00Z')+86400000).toISOString().slice(0,10));
  const hours=Number(body.hours)===24?24:0;if(hours){until=Date.now();since=until-hours*3600000;from=tirana(since);to=today;}
  const tableId=body.tableId?String(body.tableId):'',botId=body.botId?String(body.botId):'';
  // Everything comes from the stored hands: what each bot won or lost, and the rake it paid in that hand
  // (the rake comes back to CENB). Bots playing each other add up to zero.
  const rows=store?.botResults?store.botResults(since,until):[],perHand=rows.some(r=>r.rake!==undefined),rk=perHand?[]:store?.botRake?store.botRake(since,until):[];
  const byBot=new Map(),byTable=new Map(),byDay=new Map(),T={hands:0,net:0,rake:0,won:0};
  const tName=id=>runtime.get(String(id))?.name||(db.tables||[]).find(x=>x.id===String(id))?.name||'#'+id;
  const add=(map,key,init,f)=>{const o=map.get(key)||init();map.set(key,o);f(o);};
  for(const r of rows){if(tableId&&String(r.tableId)!==tableId||botId&&r.id!==botId)continue;const net=Math.round(r.net*100),rake=perHand?Math.round((r.rake||0)*100):0,day=tirana(r.hour*3600000);
   T.hands+=r.hands;T.net+=net;T.rake+=rake;T.won+=r.won;
   add(byBot,r.id,()=>({id:r.id,name:db.users.find(u=>u.id===r.id)?.username||r.name,hands:0,net:0,rake:0,won:0}),o=>{o.hands+=r.hands;o.net+=net;o.rake+=rake;o.won+=r.won;});
   add(byTable,String(r.tableId),()=>({id:String(r.tableId),name:tName(r.tableId),hands:0,net:0,rake:0}),o=>{o.hands+=r.hands;o.net+=net;o.rake+=rake;});
   add(byDay,day,()=>({day,hands:0,net:0,rake:0}),o=>{o.hands+=r.hands;o.net+=net;o.rake+=rake;});}
  for(const r of rk){if(tableId&&String(r.tableId)!==tableId)continue;const day=tirana(r.time);
   for(const a of r.allocations){if(botId&&a.userId!==botId)continue;T.rake+=a.amount;
    add(byBot,a.userId,()=>({id:a.userId,name:db.users.find(u=>u.id===a.userId)?.username||'—',hands:0,net:0,rake:0,won:0}),o=>{o.rake+=a.amount;});
    add(byTable,String(r.tableId),()=>({id:String(r.tableId),name:tName(r.tableId),hands:0,net:0,rake:0}),o=>{o.rake+=a.amount;});
    add(byDay,day,()=>({day,hands:0,net:0,rake:0}),o=>{o.rake+=a.amount;});}}
  const out=o=>({...o,net:o.net/100,rake:o.rake/100,profit:(o.net+o.rake)/100,...(o.players!==undefined?{players:o.players/100}:{})});
  const days=[];for(let d=from;d<=to&&days.length<400;d=new Date(Date.parse(d+'T12:00:00Z')+86400000).toISOString().slice(0,10))days.push(out(byDay.get(d)||{day:d,hands:0,net:0,rake:0}));
  const seats=T.hands;T.hands=store?.botHands?store.botHands(since,until,botId,tableId):T.hands;
  const fp=fromPlayers(since,until,botId,tableId,body);for(const [id,v] of fp.vsBots)if(byBot.has(id))byBot.get(id).players=v;delete fp.vsBots;
  return {from,to,today,hours,since,until,tableId,botId,totals:{...out(T),bots:byBot.size,tables:byTable.size,winRate:seats?Math.round(T.won/seats*1000)/10:0},
   days,bots:[...byBot.values()].map(out).sort((a,b)=>b.profit-a.profit),tables:[...byTable.values()].map(out).sort((a,b)=>b.profit-a.profit),
   wallets:wallets(),choices:{bots:bots().map(b=>({id:b.id,name:b.username})).sort((a,b)=>a.name.localeCompare(b.name)),tables:[...runtime.values()].map(t=>({id:t.id,name:t.name})),...hierarchyChoices()},
   ...fp};}
 // ---- Where the profit came from: each real player against the bots, and their agent and manager ----
 // CENB took from a player = what the bots won from them; gave = what the bots lost to them (the
 // rake is separate: the bots' rake comes back to CENB). Bots against bots are left out.
 const usersById=()=>new Map(db.users.map(u=>[u.id,u]));
 const upOf=(ids,u,role)=>{for(let x=ids.get(u?.parentId),i=0;x&&i<50;x=ids.get(x.parentId),i++)if(x.role===role)return x;return null;};
 function hierarchyChoices(){const ids=usersById(),pick=role=>db.users.filter(u=>u.role===role&&!u.isBot).map(u=>({id:u.id,name:u.username,managerId:upOf(ids,u,'MANAGER')?.id||null})).sort((a,b)=>a.name.localeCompare(b.name));
  return {managers:pick('MANAGER'),agents:pick('AGENT')};}
 function fromPlayers(since,until,botId,tableId,body){
  const ids=usersById(),managerId=body.managerId?String(body.managerId):'',agentId=body.agentId?String(body.agentId):'';
  // A player's result and rake are summed exactly from its hands with the bots (to the cent).
  const by=new Map(),vsBots=new Map(),player=(id,name)=>by.get(id)||by.set(id,{id,name:ids.get(id)?.username||name,hands:0,result:0,rake:0,took:0,gave:0}).get(id);
  for(const r of store?.botOpponentHands?store.botOpponentHands(since,until,botId||'',tableId||''):[]){const o=player(r.id,r.name);o.hands=r.hands;o.result=Math.round((r.result||0)*100);o.rake=Math.round((r.rake||0)*100);}
  for(const r of store?.botOpponents?store.botOpponents(since,until,botId||'',tableId||''):[]){if(r.isBot)continue;
   const o=player(r.id,r.name);o.took+=r.won*100;o.gave+=r.lost*100;vsBots.set(r.bot,(vsBots.get(r.bot)||0)+(r.won-r.lost)*100);}
  for(const o of by.values()){o.took=Math.round(o.took);o.gave=Math.round(o.gave);}for(const [k,v] of vsBots)vsBots.set(k,Math.round(v));
  const all=[...by.values()].map(o=>{const u=ids.get(o.id),a=upOf(ids,u,'AGENT'),m=upOf(ids,u,'MANAGER');
   return {...o,agent:a?{id:a.id,name:a.username}:null,manager:m?{id:m.id,name:m.username}:null};});
  const players=all.filter(p=>(!managerId||p.manager?.id===managerId)&&(!agentId||p.agent?.id===agentId));
  const group=key=>{const g=new Map();for(const p of players){const k=p[key]?.id||'',o=g.get(k)||g.set(k,{id:k||null,name:p[key]?.name||null,players:0,hands:0,result:0,rake:0,took:0,gave:0}).get(k);o.players++;o.hands+=p.hands;o.result+=p.result;o.rake+=p.rake;o.took+=p.took;o.gave+=p.gave;}return [...g.values()];};
  const out=o=>({...o,result:o.result/100,rake:o.rake/100,took:o.took/100,gave:o.gave/100,net:(o.took-o.gave)/100});
  const sort=l=>l.map(out).sort((a,b)=>b.net-a.net||b.hands-a.hands);
  const T=players.reduce((t,p)=>({players:t.players+1,hands:t.hands+p.hands,result:t.result+p.result,rake:t.rake+p.rake,took:t.took+p.took,gave:t.gave+p.gave}),{players:0,hands:0,result:0,rake:0,took:0,gave:0});
  return {managerId,agentId,players:sort(players),byAgent:sort(group('agent')),byManager:sort(group('manager')),fromPlayers:out(T),vsBots};}
 // ---- One bot (or all of them) in full: result, who gave it money and who took it, every movement ----
 const MOVES=['BOT_FUND','BOT_REFUND','BOT_RETURN','BOT_RESTORE'],CENB_MOVES=['CENB_CREDIT','CENB_RETURN','CENB_RAKE','CENB_RESTORE'];
 function botReport(body={}){
  const P=profitReport(body),botId=P.botId,since=dayStart(P.from),until=dayStart(new Date(Date.parse(P.to+'T12:00:00Z')+86400000).toISOString().slice(0,10));
  const name=id=>db.users.find(u=>u.id===id)?.username;
  // Who gave the bots money and who took it.
  const opp=new Map();let internal={hands:0,moved:0};
  for(const r of store?.botOpponents?store.botOpponents(since,until,botId||''):[]){
   if(!botId&&r.isBot){internal.hands+=r.hands;internal.moved+=Math.round(r.won*100);continue;}// bots against bots: the money stays in CENB
   const o=opp.get(r.id)||opp.set(r.id,{id:r.id,name:name(r.id)||r.name,bot:!!r.isBot,hands:0,won:0,lost:0}).get(r.id);o.hands+=r.hands;o.won+=Math.round(r.won*100);o.lost+=Math.round(r.lost*100);}
  const opponents=[...opp.values()].map(o=>({...o,won:o.won/100,lost:o.lost/100,net:(o.won-o.lost)/100})).sort((a,b)=>Math.abs(b.net)-Math.abs(a.net)||b.hands-a.hands);
  const vsPlayers=opponents.filter(o=>!o.bot).reduce((n,o)=>n+o.net,0);
  // Every movement of credit: funding, taking back, re-crediting, returns to players; and CENB's own.
  const types=botId?MOVES:[...MOVES,...CENB_MOVES],set=new Set(types);
  const rows=[...(store?.ledgerOlder?store.ledgerOlder(types,since):[]),...db.ledger.filter(x=>set.has(x.type)&&x.time>=since)].filter(x=>x.time<until&&(!botId||x.to===botId));
  const sign={BOT_FUND:1,BOT_REFUND:-1,BOT_RETURN:-1,BOT_RESTORE:1,CENB_CREDIT:1,CENB_RETURN:-1,CENB_RAKE:1,CENB_RESTORE:1};
  const moves=rows.sort((a,b)=>b.time-a.time).slice(0,500).map(x=>({time:x.time,type:x.type,bot:x.type.startsWith('BOT_')?name(x.to)||'—':null,amount:(sign[x.type]||1)*(x.amount||0)/100,
   detail:x.type==='BOT_RETURN'?'hand '+(x.hand??'')+(x.tableId?' · '+(runtime.get(String(x.tableId))?.name||''):''):x.type==='BOT_REFUND'&&x.reclaim?'collected':x.type==='CENB_RESTORE'?(x.bots||0)+' bots':x.type==='BOT_RESTORE'&&x.auto?'automatic':''}));
  const sum=t=>rows.filter(x=>x.type===t).reduce((n,x)=>n+(x.amount||0),0)/100;
  const credit={funded:sum('BOT_FUND'),taken:sum('BOT_REFUND'),returned:sum('BOT_RETURN'),restored:rows.filter(x=>x.type==='BOT_RESTORE').reduce((n,x)=>n+(x.amount||0),0)/100};
  const bot=botId?list().find(b=>b.id===botId)||null:null;
  return {...P,bot,opponents,vsPlayers:Math.round(vsPlayers*100)/100,internal:{hands:internal.hands,moved:internal.moved/100},credit,moves};}
 function guardInfo(){const r=periods();return {returnPercent:g.returnPercent,dailyLimit:g.dailyLimit/100,weeklyLimit:g.weeklyLimit/100,monthlyLimit:g.monthlyLimit/100,maxBB:g.maxBB/100,maxPerTable:g.maxPerTable,clashCapBB:g.clashCapBB,refillMinutes:g.refillMinutes,handsMin:g.handsMin,handsMax:g.handsMax,gapMin:g.gapMin,gapMax:g.gapMax,restMin:g.restMin,restMax:g.restMax,joinPlayers:g.joinPlayers?1:0,nextRefill:g.refillMinutes>0?lastRefill+g.refillMinutes*60000:null,today:r.day/100,week:r.week/100,month:r.month/100,day:g.day,
  stopped:bots().filter(b=>/^House .* limit reached$/.test(b.bot.error||'')).map(b=>b.bot.error).filter((x,i,a)=>a.indexOf(x)===i)};}

 // ---- What bots learn about real players: only public actions, over many hands ----
 db.botProfiles??={};
 const seenHands=new Map();
 const stat=id=>db.botProfiles[id]??=[0,0,0,0,0,0,0];// hands, vpip, pfr, aggressive, calls, faced a bet, folded to a bet
 function profileOf(id){const p=db.botProfiles[id];if(!p)return null;const [n,vp,pf,ag,ca,fa,fo]=p;return {hands:n,vpip:(vp+.32*8)/(n+8),pfr:(pf+.16*8)/(n+8),af:(ag+1.6)/(ca+1),ftb:(fo+.42*6)/(fa+6)};}
 function observe(t){
  const r=t.record;if(!r||!LIVE.includes(t.phase))return;let o=seenHands.get(t.id);
  if(!o||o.hand!==t.hand){o={hand:t.hand,idx:0,vpip:new Set(),pfr:new Set()};seenHands.set(t.id,o);
   for(const s of t.seats)if(s?.inHand){if(isHuman(s))stat(s.userId)[0]++;else{const b=db.users.find(u=>u.id===s.userId);if(b?.bot){b.bot.hands=(b.bot.hands||0)+1;b.bot.sitHands=(b.bot.sitHands||0)+1;}}}}
  for(;o.idx<r.actions.length;o.idx++){const a=r.actions[o.idx],s=t.seats[a.seat-1];if(!s||!isHuman(s)||/^AUTO/.test(a.type))continue;const p=stat(s.userId);
   if(a.street==='preflop'){if(['CALL','BET','RAISE'].includes(a.type)&&!o.vpip.has(s.userId)){o.vpip.add(s.userId);p[1]++;}if(['BET','RAISE'].includes(a.type)&&!o.pfr.has(s.userId)){o.pfr.add(s.userId);p[2]++;}}
   else{if(['BET','RAISE'].includes(a.type))p[3]++;if(a.type==='CALL')p[4]++;if(['FOLD','CALL','RAISE'].includes(a.type))p[5]++;if(a.type==='FOLD')p[6]++;}}
  const ids=Object.keys(db.botProfiles);if(ids.length>2500)for(const id of ids.sort((a,b)=>db.botProfiles[a][0]-db.botProfiles[b][0]).slice(0,ids.length-2000))delete db.botProfiles[id];
 }
 function playerTypes(){return Object.entries(db.botProfiles).filter(([,p])=>p[0]>=10).sort((a,b)=>b[1][0]-a[1][0]).slice(0,40).map(([id,p])=>{const f=profileOf(id),u=db.users.find(x=>x.id===id);
  const type=(f.vpip<.22?'Tight':f.vpip>.4?'Loose':'Regular')+' · '+(f.af>2.2?'aggressive':f.af<1?'passive':'balanced');
  return {name:u?.username||'(closed)',hands:p[0],vpip:Math.round(f.vpip*100),pfr:Math.round(f.pfr*100),af:Math.round(f.af*10)/10,foldToBet:Math.round(f.ftb*100),type};});}

 // ---- Where a bot sits ----
 const humansAt=t=>t.seats.filter(isHuman).length,botsAt=t=>t.seats.filter(s=>s&&!isHuman(s)).length,freeAt=t=>t.seats.filter(s=>!s).length;
 const MIN_SITTING_MS=180000;
 const aloneDeadlines=new WeakMap(),leftAlone=new WeakMap(),seatedSince=new WeakMap();
 const crowd=t=>t.seats.length===2?2:Math.ceil(t.seats.length*.67);
 const fillPolicy=t=>db.botFill?.tables?.[t.id];
 // A filled table keeps the same number of bots (its seats minus the seats left empty), whether real
 // players sit down or get up: they never make a bot leave or come.
 const perTable=t=>fillPolicy(t)?Math.max(0,t.seats.length-fillPolicy(t).emptySeats):Math.max(1,Math.min(g.maxPerTable||2,t.seats.length===2?2:t.seats.length-1));
 const stakeOk=(t,b)=>!(g.maxBB>0&&t.bb>g.maxBB)&&!(b.bot.tableId==='auto'&&b.bot.maxBB>0&&t.bb>b.bot.maxBB);
 const buyinFor=(b,t)=>{const l=engine.buyinLimits(t);return b.bot.tableId==='auto'?Math.max(l.min,Math.min(l.max,b.bot.buyinBB*t.bb)):Math.min(b.bot.buyin,l.max);};
 // botHold[table] = how many bots CENB allows there after taking one out by hand. Set when CENB stops
 // a seated bot; cleared by a new fill of that table or by "Lejo botat"; raised when CENB seats one.
 const holdOf=t=>db.botHold?.[t.id];
 const held=t=>holdOf(t)!==undefined&&botsAt(t)>=holdOf(t);
 function hold(t,n){db.botHold??={};db.botHold[t.id]=Math.max(0,n);}
 // botGap[table]: after a bot got up, no bot sits there before hand "until" (or "untilTime").
 const gapOn=t=>{const x=db.botGap?.[t.id];return !!x&&t.hand<x.until&&clock<x.untilTime;};
 let clock=Date.now();
 const canJoin=(t,b)=>!gapOn(t)&&!b.bot.manualStop&&!held(t)&&!(b.bot.restUntil>clock)&&!(b.bot.joinAfter>clock)&&// With joinPlayers off (the default) a real player sitting down never pulls a bot to the table: a
 // bot that left a table because it was alone comes back where bots play (or after a few minutes),
 // and a bot without a fill rule joins only where bots already play, unless it is set to sit and wait.
 (!leftAlone.has(b)||(g.joinPlayers?t.seats.some(Boolean):botsAt(t)>0||clock-leftAlone.get(b)>=180000))&&stakeOk(t,b)&&(fillPolicy(t)?freeAt(t)>0:((g.joinPlayers?humansAt(t)>=1:botsAt(t)>0)||b.bot.waitForPlayers)&&humansAt(t)<crowd(t)&&freeAt(t)>=(t.seats.length===2?1:2))&&botsAt(t)<perTable(t)&&!t.waitlist?.length&&!t.waitOffer&&b.balance>=buyinFor(b,t);
 function pickTable(b){
  // The fullest thin table first: one real player waiting alone gets a game at once.
  const options=[...runtime.values()].filter(t=>canJoin(t,b)).map(t=>({t,score:(humansAt(t)===1?3:humansAt(t)===2?2:1)-botsAt(t)*.5+random()*.4}));
  options.sort((a,b)=>b.score-a.score);return options[0]?.t||null;
 }
 // A bot seated by hand on a chosen seat (b.bot.pinned) keeps it: it gives it up only to a player
// on the waiting list, when it is broke, or while it must rebuy.
const shouldLeave=(t,b,s)=>b.bot.pinned===t.id?!!(t.waitlist?.length||t.waitOffer||s.stack<t.bb||s.rebuyDeadline):t.waitlist?.length||t.waitOffer||(fillPolicy(t)?botsAt(t)>perTable(t):g.joinPlayers?(!humansAt(t)&&!b.bot.waitForPlayers)||(t.seats.length>2&&!freeAt(t))||humansAt(t)>=crowd(t)||botsAt(t)>perTable(t):botsAt(t)>perTable(t))||!stakeOk(t,b)||s.stack<t.bb||s.rebuyDeadline;

 // ---- Managing bots ----
 function rakeByBot(){botRake();return rakeMap;}
 function list(){const rk=rakeByBot(),played=playTotals();return bots().map(u=>{const at=seatOf(u),eq=equity(u),r=rk.get(u.id)||{rake:0,hands:0},auto=u.bot.tableId==='auto',fixed=auto?null:runtime.get(u.bot.tableId);
  return {id:u.id,name:u.username,risk:u.bot.risk,botClash:u.bot.botClash||'balanced',style:STYLES[u.bot.risk]?.label||u.bot.risk,mode:u.bot.mode||'play',waitForPlayers:!!u.bot.waitForPlayers,enabled:u.bot.enabled,tableId:u.bot.tableId,tableName:auto?'Auto':fixed?.name||'—',
   buyin:(u.bot.buyin||0)/100,buyinBB:u.bot.buyinBB||null,maxBB:(u.bot.maxBB||0)/100,stopLoss:u.bot.stopLoss/100,stopWin:(u.bot.stopWin||0)/100,balance:u.balance/100,equity:eq/100,
   session:sessionOf(u)/100,total:(played?(played.get(u.id)||0):eq-u.bot.funded)/100+r.rake/100,net:(played?(played.get(u.id)||0):eq-u.bot.funded)/100,returned:(u.bot.returned||0)/100,returnAvailable:returnBudget(u.bot,eq,g.returnPercent)/100,rakePaid:r.rake/100,house:((played?(played.get(u.id)||0):eq-u.bot.funded)+r.rake)/100,hands:u.bot.hands||0,
   sitHands:at?u.bot.sitHands||0:0,handTarget:at?u.bot.handTarget||null:null,restUntil:u.bot.restUntil>Date.now()?u.bot.restUntil:null,
   status:u.bot.error||(at?'Playing at '+at.t.name:u.bot.restUntil>Date.now()?'Resting until '+new Date(u.bot.restUntil).toLocaleTimeString('en-GB',{timeZone:'Europe/Tirane',hour:'2-digit',minute:'2-digit'}):u.bot.enabled?(auto?'Looking for a table':'Waiting for players'):'Stopped'),seatedAt:at?.t.name||null,seatedId:at?.t.id||null};});}
 function configure(b,body){
  if(body.tableId!==undefined&&String(body.tableId)!==b.bot.pinned)delete b.bot.pinned;
  const risk=body.risk??b.bot.risk??'medium';if(!STYLES[risk])fail('Invalid style');
  const botClash=body.botClash??b.bot.botClash??'balanced';if(!['off','balanced','aggressive'].includes(botClash))fail('Invalid bot clash mode');
  const mode=body.mode??b.bot.mode??'play';if(!['play','seat'].includes(mode))fail('Invalid mode');
  const wait=body.waitForPlayers??b.bot.waitForPlayers??false;
  if(![true,false,'true','false'].includes(wait))fail('Invalid waiting option');
  const stopLoss=cents(body.stopLoss??(b.bot.stopLoss??b.balance)/100,'Loss limit'),stopWin=cents(body.stopWin??(b.bot.stopWin||0)/100,'Win limit',true);
  if(String(body.tableId??b.bot.tableId)==='auto'){
   const bbs=Math.round(Number(body.buyinBB??b.bot.buyinBB??100));if(!(bbs>=10&&bbs<=100))fail('Auto buy-in must be 10–100 big blinds');
   const maxBB=cents(body.maxBB??(b.bot.maxBB||0)/100,'Highest big blind',true);
   Object.assign(b.bot,{tableId:'auto',buyinBB:bbs,maxBB,buyin:0});
  }else{
   const t=runtime.get(String(body.tableId??b.bot.tableId??''));if(!t)fail('Choose a valid table');const l=engine.buyinLimits(t);
   const buyin=body.buyin===undefined||body.buyin===''?Math.min(b.balance,l.max):cents(body.buyin,'Buy-in');
   if(buyin<l.min||buyin>l.max)fail(`Buy-in must be within the table limits (€${(l.min/100).toFixed(2)}–€${(l.max/100).toFixed(2)})`);if(buyin>b.balance)fail('Buy-in is larger than the bot wallet');
   Object.assign(b.bot,{tableId:t.id,buyin,buyinBB:null,maxBB:0});
  }
  Object.assign(b.bot,{risk,mode,botClash,waitForPlayers:wait===true||wait==='true',stopLoss,stopWin,error:null});
 }
 function create(u,name,amount,body,batch=false){
  if(!/^[a-zA-Z0-9_]{3,18}$/.test(name))fail('Name: 3–18 letters, numbers or _');if(db.users.some(x=>x.username.toLowerCase()===name.toLowerCase()))fail('This name is already taken');if(bots().length>=MAX_BOTS)fail('Maximum '+MAX_BOTS+' bots');
  need(amount);
  const b={id:crypto.randomUUID(),username:name,role:'USER',isBot:true,parentId:u.id,balance:amount,avatar:pickAvatar(),createdAt:Date.now(),bot:{enabled:false,funded:amount,baseline:amount,hands:0}};
  if(!batch)periods();configure(b,body);W.credit-=amount;db.users.push(b);audit('BOT_FUND',b,amount,{from:'cenb'});return b;
 }
 function freshName(){if(db.botNames?.length){const name=db.botNames.find(n=>!db.users.some(x=>x.username.toLowerCase()===n.toLowerCase()));if(!name)fail('Nuk ka më emra të lirë në listë');return name;}for(let i=0;i<200;i++){const n=FIRST[Math.floor(random()*FIRST.length)],t=TAIL[Math.floor(random()*TAIL.length)],name=(random()<.5?n[0].toUpperCase()+n.slice(1):n)+t+(t&&random()<.6?'':Math.floor(10+random()*89));if(name.length<=18&&!db.users.some(x=>x.username.toLowerCase()===name.toLowerCase()))return name;}fail('Could not find a free name');}
 const fillDefaults={emptySeats:1,buyinMinPercent:35,buyinMaxPercent:90,budgetPercent:200,stopLossPercent:100,stopWinPercent:0,risk:'mix',mode:'play'};
 const fillInfo=()=>({settings:{...fillDefaults,...db.botFill?.settings},names:db.botNames||[],tables:db.botFill?.tables||{}});
 function fillTables(body,u){
  const c={...fillDefaults,...db.botFill?.settings,...body};
  for(const [key,min,max] of [['emptySeats',0,9],['buyinMinPercent',10,100],['buyinMaxPercent',10,100],['budgetPercent',100,1000],['stopLossPercent',1,1000],['stopWinPercent',0,1000]]){
   c[key]=Number(c[key]);if(!Number.isFinite(c[key])||c[key]<min||c[key]>max||(key==='emptySeats'&&!Number.isInteger(c[key])))fail('Vlerë e pavlefshme: '+key);
  }
  if(c.buyinMinPercent>c.buyinMaxPercent)fail('Përqindja minimale nuk mund të jetë mbi maksimalen');
  if(!['mix',...Object.keys(STYLES)].includes(c.risk)||!['play','seat'].includes(c.mode))fail('Konfigurim i pavlefshëm');
  const tables=c.tableId==='all'?[...runtime.values()]:[runtime.get(String(c.tableId))];
  if(!tables.length||tables.some(t=>!t))fail('Zgjidh një tavolinë të vlefshme');
  const result=periods();for(const [p,limit] of PERIODS)if(g[limit]>0&&result[p]<=-g[limit])fail('Limiti i shtëpisë është arritur');
  // The list's stopped bots first, then names not used yet, then the list's idle bots
  // and last the resting ones (the one resting longest first). Few names still fill what they can.
  const listed=listPool(Date.now(),true).map(b=>({name:b.username,b})),fresh=(db.botNames||[]).filter(n=>!db.users.some(x=>x.username.toLowerCase()===n.toLowerCase())).map(name=>({name,b:null}));
  const pool=[...listed.filter(x=>!x.b.bot.enabled),...fresh,...listed.filter(x=>x.b.bot.enabled)];
  const jobs=[],reports=[];let funding=0,newBots=0;
  for(const t of tables){
   const emptySeats=Math.min(c.emptySeats,t.seats.length),needed=Math.max(0,freeAt(t)-emptySeats);
   const skipped=t.waitlist?.length||t.waitOffer?'Ka lojtarë në pritje':g.maxBB>0&&t.bb>g.maxBB?'Mbi limitin e blind-it':null;
   const report={id:t.id,name:t.name,emptySeats,added:0,excess:Math.max(0,botsAt(t)-Math.max(0,t.seats.length-emptySeats-humansAt(t))),skipped};reports.push(report);
   if(skipped)continue;
   const limits=engine.buyinLimits(t),min=Math.max(limits.min,Math.ceil(limits.max*c.buyinMinPercent/100)),max=Math.min(limits.max,Math.floor(limits.max*c.buyinMaxPercent/100));
   for(let i=0;i<needed;i++){
    const person=pool.shift();if(!person){report.short=needed-i;break;}
    const buyin=min+Math.floor(random()*(max-min+1)),budget=Math.max(buyin,Math.round(buyin*c.budgetPercent/100));
    const config={tableId:t.id,buyin:buyin/100,stopLoss:Math.max(1,Math.round(buyin*c.stopLossPercent/100))/100,stopWin:Math.round(buyin*c.stopWinPercent/100)/100,waitForPlayers:true,mode:c.mode,risk:c.risk==='mix'?['low','medium','high'][jobs.length%3]:c.risk};
    const topup=Math.max(0,budget-(person.b?.balance||0));funding+=topup;if(!person.b)newBots++;
    jobs.push({t,person,budget,topup,config,report});
   }
  }
  if(!jobs.length&&reports.some(r=>r.short))fail('Shto emra në listë: nuk ka asnjë emër të lirë për mbushjen');
  if(bots().length+newBots>MAX_BOTS)fail('Mbushja do të tejkalojë kufirin prej '+MAX_BOTS+' botësh');
  if(!Number.isSafeInteger(funding))fail('Invalid funding');need(funding);
  db.botFill??={tables:{}};db.botFill.tables??={};
  db.botFill.settings=Object.fromEntries(Object.keys(fillDefaults).map(k=>[k,c[k]]));
  for(const report of reports)if(!report.skipped){db.botFill.tables[report.id]={emptySeats:report.emptySeats};if(db.botHold)delete db.botHold[report.id];}
  for(const job of jobs){const {t,person,budget,topup,config,report}=job;let b=person.b;
   if(!b)b=create(u,person.name,budget,config,true);
   else{if(topup){W.credit-=topup;b.balance+=topup;b.bot.funded+=topup;audit('BOT_FUND',b,topup,{from:'cenb'});}configure(b,config);}
   delete b.bot.manualStop;b.bot.enabled=true;b.bot.baseline=equity(b);b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;b.bot.error=null;delete b.bot.restUntil;delete b.bot.joinAfter;b.bot.sitHands=0;b.bot.handTarget=null;
   engine.sit(t,b,t.seats.findIndex(s=>!s),config.buyin,[...runtime.values()]);seatedSince.set(seatOf(b).s,Date.now());
   if(c.mode==='seat')engine.sitOut(t,b,true);
   audit('BOT_MANAGE',b,0,{enabled:true,fill:true});report.added++;
  }
  // Excess bots leave between hands through the normal seating policy.
  save();return {ok:true,added:jobs.length,funded:funding/100,tables:reports};
 }
 // Moves the wallet of every bot that is not at a table back to the centre.
 // onlyOff: only the bots already stopped; the ones that play are left alone.
  function reclaim(onlyOff=false){const c=center();let returned=0,bots_=0;if(!c)return {returned,bots:0,waiting:0};periods();
   for(const b of bots()){if(seatOf(b)||!(b.balance>0)||onlyOff&&b.bot.enabled)continue;const n=b.balance;W.credit+=n;b.balance=0;b.bot.funded=Math.max(0,(b.bot.funded||0)-n);b.bot.baseline=0;b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;b.bot.enabled=false;audit('BOT_REFUND',b,n,{reclaim:true,from:b.id,to:'cenb'});returned+=n;bots_++;}
   if(onlyOff)return {returned:returned/100,bots:bots_,waiting:0};
   const waiting=bots().filter(b=>seatOf(b)).length;if(!waiting)delete db.botReclaim;return {returned:returned/100,bots:bots_,waiting};}
 const stop=(b,reason,at)=>{b.bot.enabled=false;b.bot.error=reason||null;if(at)try{engine.leave(at.t,b);}catch{}save();};
 function route(p,body,u){if(!p.startsWith('/api/bots'))return undefined;if(u?.role!=='CENTER')fail('Only the center can manage bots',403);
  if(p==='/api/bots')return list();
  if(p==='/api/bots/guard')return guardInfo();
  if(p==='/api/bots/overview'){const tables=[...runtime.values()].filter(t=>t.seats.some(Boolean)).map(t=>({id:t.id,name:t.name,bb:t.bb/100,sb:t.sb/100,size:t.seats.length,humans:humansAt(t),bots:botsAt(t),waiting:t.waitlist?.length||0,live:LIVE.includes(t.phase)})).sort((a,b)=>b.humans-a.humans);
   return {cenbRake:(Number(db.cenbRake)||0)/100,wallets:wallets(),profitToday:profitReport({}).totals,bots:list(),guard:guardInfo(),fill:fillInfo(),tables,players:playerTypes(),decisions:decisions.slice(-60).reverse(),styles:Object.fromEntries(Object.entries(STYLES).map(([k,v])=>[k,v.label])),
    catalog:[...runtime.values()].map(t=>({id:t.id,name:t.name,bb:t.bb/100,sb:t.sb/100,size:t.seats.length,free:freeAt(t),bots:botsAt(t),humans:humansAt(t),min:engine.buyinLimits(t).min/100,max:engine.buyinLimits(t).max/100}))};}
  if(p==='/api/bots/names'){
   const names=(Array.isArray(body.names)?body.names:String(body.names??'').split(/[\s,;]+/)).map(n=>String(n).trim()).filter(Boolean);
   if(names.length>1000||names.some(n=>!/^[a-zA-Z0-9_]{3,18}$/.test(n)))fail('Emrat: 3–18 shkronja, numra ose _, deri në 1000 emra');
   if(new Set(names.map(n=>n.toLowerCase())).size!==names.length)fail('Lista ka emra të përsëritur');
   db.botNames=names;save();return {ok:true,names};
  }
  if(p==='/api/bots/fill')return fillTables(body,u);
  if(p==='/api/bots/settings'){
   if(body.returnPercent!==undefined){const n=Number(body.returnPercent);if(!Number.isFinite(n)||n<0||n>100)fail('Return percentage must be 0–100');}
   const next={};for(const [k,label] of [['dailyLimit','The daily limit'],['weeklyLimit','The weekly limit'],['monthlyLimit','The monthly limit'],['maxBB','The highest big blind']])if(body[k]!==undefined&&body[k]!==''){const n=Math.round(Number(body[k])*100);if(!Number.isSafeInteger(n)||n<0)fail(label+' must be 0 or more');next[k]=n;}
   if(body.maxPerTable!==undefined&&body.maxPerTable!==''){const n=Number(body.maxPerTable);if(!Number.isInteger(n)||n<1||n>4)fail('Bots per table: 1–4');next.maxPerTable=n;}
   if(body.returnPercent!==undefined)next.returnPercent=Number(body.returnPercent);
   if(body.clashCapBB!==undefined&&body.clashCapBB!==''){const n=Number(body.clashCapBB);if(!Number.isInteger(n)||n<0||n>200)fail('Kufiri i përplasjes: 0–200 BB');next.clashCapBB=n;}
   if(body.refillMinutes!==undefined&&body.refillMinutes!==''){const n=Number(body.refillMinutes);if(![0,5,10,15,30,60].includes(n))fail('Rikreditimi automatik: 0, 5, 10, 15, 30 ose 60 minuta');next.refillMinutes=n;}
   for(const [k,lo,hi,label] of [['gapMin',0,100,'Pauza minimum (duar)'],['gapMax',0,100,'Pauza maksimum (duar)'],['handsMin',0,2000,'Duart minimum'],['handsMax',0,2000,'Duart maksimum'],['restMin',1,1440,'Pushimi minimum'],['restMax',1,1440,'Pushimi maksimum']])if(body[k]!==undefined&&body[k]!==''){const n=Number(body[k]);if(!Number.isInteger(n)||n<lo||n>hi)fail(label+': '+lo+'–'+hi);next[k]=n;}
   if(body.joinPlayers!==undefined&&body.joinPlayers!==''){const n=Number(body.joinPlayers);if(![0,1].includes(n))fail('Invalid option');next.joinPlayers=n;}
   const hMin=next.handsMin??g.handsMin,hMax=next.handsMax??g.handsMax,rMin=next.restMin??g.restMin,rMax=next.restMax??g.restMax;
   if(hMax>0&&hMin>hMax)fail('Duart minimum nuk mund të jenë mbi maksimumin');if((next.gapMin??g.gapMin)>(next.gapMax??g.gapMax))fail('Pauza minimum nuk mund të jetë mbi maksimumin');if(rMin>rMax)fail('Pushimi minimum nuk mund të jetë mbi maksimumin');
   Object.assign(g,next);save();return guardInfo();}
  if(p==='/api/bots/create'){const b=create(u,String(body.name||'').trim(),cents(body.budget,'Budget'),body);save();return {ok:true,id:b.id};}
  if(p==='/api/bots/bulk'){const n=Number(body.count);if(!Number.isInteger(n)||n<1||n>20)fail('Make 1–20 bots at a time');const each=cents(body.budget,'Budget');need(each*n);
   if(db.botNames?.length&&db.botNames.filter(name=>!db.users.some(x=>x.username.toLowerCase()===name.toLowerCase())).length<n)fail('Nuk ka mjaft emra të lirë në listë');
   if(bots().length+n>MAX_BOTS)fail('Maximum '+MAX_BOTS+' bots');const made=[];for(let i=0;i<n;i++)made.push(create(u,freshName(),each,{...body,risk:body.risk==='mix'?['low','medium','high'][i%3]:body.risk}).id);save();return {ok:true,ids:made};}
  // Return every bot's credit to the centre: all bots stop; the ones at a table leave when
  // their hand ends and are emptied then (tick below). The bot accounts stay, with €0.
  if(p==='/api/bots/reclaim'&&body.only==='off'){const r=reclaim(true);save();return {ok:true,stopped:0,...r};}
  if(p==='/api/bots/reclaim'){let stopped=0;for(const b of bots())if(b.bot.enabled||seatOf(b)){stop(b,null,seatOf(b));audit('BOT_MANAGE',b,0,{enabled:false});stopped++;}db.botReclaim=true;const r=reclaim();save();return {ok:true,stopped,...r};}
  // Rake the bots paid is kept by CENB; CENB sends it (all or part) to the centre by hand.
  // Re-credit the bots: the money inside CENB circulates. Every bot that is not at a table goes
  // back to the credit it was funded with: bots that won give to bots that lost, and the rake the
  // bots paid (kept in the CENB wallet) goes back to them too. What is left over is the profit and
  // stays in the CENB wallet. If there is not enough, every bot gets the same share of its funding.
  if(p==='/api/bots/restore'){const free=bots().filter(b=>!seatOf(b)),seated=bots().length-free.length,wallet=Number(db.cenbRake)||0;
   if(!free.length)fail(seated?'Every bot is at a table: press "Ndalo të gjithë", wait for the hands to end, then try again':'There are no bots');
   const pool=free.reduce((n,b)=>n+b.balance,0)+wallet,need=free.reduce((n,b)=>n+Math.max(0,b.bot.funded||0),0);
   const ratio=need>0&&pool<need?pool/need:1;let given=0;
   for(const b of free){const target=Math.floor(Math.max(0,b.bot.funded||0)*ratio);if(target!==b.balance)audit('BOT_RESTORE',b,target-b.balance,{before:b.balance,after:target});b.balance=target;b.bot.baseline=target;b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;given+=target;}
   const left=pool-given;db.cenbRake=0;W.credit+=left;
   db.ledger.push({id:crypto.randomUUID(),type:'CENB_RESTORE',amount:given,bots:free.length,rakeUsed:wallet,toProfit:left,time:Date.now()});save();
   return {ok:true,bots:free.length,seated,full:ratio===1,toBots:given/100,wallet:W.credit/100,walletChange:left/100};}
  // Tables tab: every table with every seat, and the bots that are free to be seated.
  if(p==='/api/bots/release'){const t=runtime.get(String(body.tableId||''));if(!t)fail('Table not found',404);if(db.botHold)delete db.botHold[t.id];save();return {ok:true};}
  if(p==='/api/bots/tables'){return {tables:[...runtime.values()].map(t=>{const l=engine.buyinLimits(t);return {id:t.id,name:t.name,hold:holdOf(t)??null,sb:t.sb/100,bb:t.bb/100,size:t.seats.length,min:l.min/100,max:l.max/100,live:LIVE.includes(t.phase),waiting:t.waitlist?.length||0,
    seats:t.seats.map((s,i)=>{if(!s)return null;const b=s.isBot?db.users.find(u=>u.id===s.userId):null;return {p:i,name:s.username,bot:!!s.isBot,stack:s.stack/100,out:!!s.sittingOut,...(b?{id:b.id,on:!!b.bot?.enabled,leaving:!!s.leaveAfterHand}:{})};})};}),
   free:bots().filter(b=>!seatOf(b)).map(b=>({id:b.id,name:b.username,balance:b.balance/100,risk:b.bot.risk||'medium'}))};}
  // Seat a bot on one chosen empty seat: an existing free bot, or a new one made here. The bot
  // keeps that seat (pinned) and plays at once, also with other bots. Missing wallet credit for
  // the buy-in comes from the centre.
  if(p==='/api/bots/seat'){const t=runtime.get(String(body.tableId||''));if(!t)fail('Choose a table');const pos=Number(body.position);
   if(!Number.isInteger(pos)||pos<0||pos>=t.seats.length)fail('Choose a seat');if(t.seats[pos])fail('This seat is taken');
   if(t.waitlist?.length||t.waitOffer)fail('A player is waiting for a seat at this table');
   const l=engine.buyinLimits(t),buyin=body.buyin===undefined||body.buyin===''?Math.round(l.max*0.6):cents(body.buyin,'Buy-in');if(buyin<l.min||buyin>l.max)fail('Buy-in must be €'+(l.min/100).toFixed(2)+'–€'+(l.max/100).toFixed(2));
   const risk=body.risk||'medium',mode=body.mode||'play';let b;periods();
   if(body.id){b=bots().find(x=>x.id===body.id);if(!b)fail('Bot not found',404);if(seatOf(b))fail('This bot is already at a table');
    const missing=buyin-b.balance;if(missing>0){need(missing);W.credit-=missing;b.balance+=missing;b.bot.funded+=missing;b.bot.baseline+=missing;audit('BOT_FUND',b,missing,{from:'cenb'});}
    configure(b,{tableId:t.id,buyin:buyin/100,risk,mode,waitForPlayers:true,stopLoss:body.stopLoss??(b.bot.stopLoss||b.balance)/100});}
   else{const name=String(body.name||'').trim()||freshName(),budget=body.budget===undefined||body.budget===''?buyin*2:cents(body.budget,'Budget');if(budget<buyin)fail('The budget must cover the buy-in');
    b=create(u,name,budget,{tableId:t.id,buyin:buyin/100,risk,mode,waitForPlayers:true,stopLoss:body.stopLoss??budget/100,stopWin:body.stopWin??0},true);}
   delete b.bot.manualStop;delete b.bot.joinAfter;delete b.bot.restUntil;b.bot.enabled=true;b.bot.error=null;b.bot.pinned=t.id;b.bot.sitHands=0;b.bot.handTarget=null;engine.sit(t,b,pos,buyin/100,[...runtime.values()]);seatedSince.set(seatOf(b).s,Date.now());if(holdOf(t)!==undefined)hold(t,Math.max(holdOf(t),botsAt(t)));b.bot.baseline=equity(b);b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;if(mode==='seat')engine.sitOut(t,b,true);
   audit('BOT_MANAGE',b,0,{enabled:true,seat:pos+1,table:t.name});save();return {ok:true,bot:b.username,seat:pos+1,table:t.name};}
  // CENB wallets and the centre: credit in, credit back, profit out.
  if(p==='/api/bots/wallet'){const c=center();if(!c)fail('No center account');const a=String(body.action||'');
   const n=cents(body.amount,'Amount');periods();
   if(a==='credit'){centerFunds(db,c,n,'cenb credit');if(n>c.balance)fail('The center does not have enough credit');c.balance-=n;W.credit+=n;moveStarts(n);db.ledger.push({id:crypto.randomUUID(),type:'CENB_CREDIT',from:c.id,to:'cenb',amount:n,time:Date.now()});}
   else if(a==='return'){if(n>W.credit)fail('The credit wallet holds only €'+(W.credit/100).toFixed(2));W.credit-=n;c.balance+=n;moveStarts(-n);db.ledger.push({id:crypto.randomUUID(),type:'CENB_RETURN',from:'cenb',to:c.id,amount:n,time:Date.now()});}
   // rake: the bots' rake moves into the CENB wallet. It stays inside CENB, so nothing changes for the periods.
   else if(a==='rake'){const have=Number(db.cenbRake)||0;if(n>have)fail('The bots\' rake holds only €'+(have/100).toFixed(2));db.cenbRake=have-n;W.credit+=n;db.ledger.push({id:crypto.randomUUID(),type:'CENB_RAKE',from:'cenb-rake',to:'cenb',amount:n,time:Date.now()});}
   else fail('Unknown wallet action');save();return {ok:true,wallets:wallets()};}
  if(p==='/api/bots/profit')return profitReport(body);
  if(p==='/api/bots/report')return botReport(body);
  if(p==='/api/bots/bonuses')return bonusView();
  if(p==='/api/bots/bonus'){
   const old=body.id?bonuses.find(c=>c.id===body.id):null;if(body.id&&!old)fail('Bonus not found',404);
   if(body.action==='toggle'){if(!old)fail('Bonus not found',404);old.enabled=!old.enabled;}
   else{const scope=String(body.scope||''),target=String(body.target||''),bonus=cents(body.bonus,'Bonus',true);
    if(!['all','user','agent'].includes(scope))fail('Choose a bonus scope');
    if(scope!=='all'&&!db.users.some(u=>u.id===target&&!u.isBot&&u.role===(scope==='user'?'USER':'AGENT')))fail('Choose a valid recipient');
    if(typeof body.humanStyle!=='boolean')fail('Invalid human style');
    if(old&&(old.scope!==scope||old.target!==(scope==='all'?'':target)))fail('Create a new bonus to change recipients');
    if(bonus<(old?(old.spent+reserved(old)):0))fail('Bonus cannot be less than credit already used or reserved');
    const c=old||{id:crypto.randomUUID(),spent:0,createdAt:Date.now(),enabled:true};Object.assign(c,{scope,target:scope==='all'?'':target,bonus,humanStyle:body.humanStyle});if(!old)bonuses.push(c);
   }
   audit('BOT_BONUS',u,0,{bonusId:old?.id||bonuses.at(-1)?.id,action:body.action||'save'});save();return bonusView();
  }
  if(p==='/api/bots/tabletest'){const t=runtime.get(String(body.tableId||''));if(!t)fail('Table not found',404);
   if(body.action==='reset'){
    const old=tableTests[t.id]||{};if(reserved(old)>0)fail('Prit përfundimin e dorës: bonusi ka fond të rezervuar');
    tableTests[t.id]={...old,bonus:0,spent:0};
    audit('BOT_TABLE_TEST_RESET',u,0,{tableId:t.id,previousBonus:old.bonus||0,previousSpent:old.spent||0});save();return testInfo(t);
   }

   const old=tableTests[t.id]||{bonus:0,spent:0},bonus=cents(body.bonus,'Bonus',true),target=String(body.target||'');
   if(target&&!t.seats.some(s=>s&&!s.sittingOut&&s.userId===target&&db.users.some(u=>u.id===s.userId&&!u.isBot&&u.role==='USER')))fail('Invalid bonus player: select a player at this table');
   const botId=String(body.botId??old.botId??'');
   if(botId&&!t.seats.some(s=>s?.isBot&&s.userId===botId&&bots().some(b=>b.id===botId&&b.bot.enabled)))fail('Select an active bot at this table');
   if(![true,false].includes(body.humanStyle))fail('Invalid human style');
   if(bonus<old.spent+reserved(old))fail('Bonus cannot be less than credit already used or reserved');
   tableTests[t.id]={bonus,spent:old.spent,target,botId,humanStyle:body.humanStyle};
   audit('BOT_TABLE_TEST',u,0,{tableId:t.id,...tableTests[t.id]});save();return testInfo(t);}
  if(p==='/api/bots/watch'){const t=runtime.get(String(body.tableId||''));if(!t)fail('Table not found',404);
   const view=engine.snapshot(t,null,false);delete view.chat;
   const info={};for(const s of t.seats){if(!s?.isBot)continue;const b=bots().find(x=>x.id===s.userId);if(!b)continue;
    info[s.id]={id:b.id,risk:b.bot.risk||'medium',botClash:b.bot.botClash||'balanced',style:STYLES[b.bot.risk]?.label||b.bot.risk,mode:b.bot.mode||'play',enabled:!!b.bot.enabled,balance:b.balance/100,stopLoss:b.bot.stopLoss/100,stopWin:(b.bot.stopWin||0)/100,session:sessionOf(b)/100,hands:b.bot.hands||0,addChips:(b.bot.addChips||0)/100,error:b.bot.error||null};}
   const playerResults={};for(const s of t.seats){if(!s||isBotId(s.userId))continue;playerResults[s.id]=store?.playerVsBots?{table:store.playerVsBots(s.userId,{tableId:t.id}),today:store.playerVsBots(s.userId,{since:dayStart(tirana(Date.now()))})}:null;}
   return {...view,playerResults,bots:info,testSettings:testInfo(t),bonusPlayers:t.seats.filter(s=>s&&!s.sittingOut&&db.users.some(u=>u.id===s.userId&&!u.isBot&&u.role==='USER')).map(s=>({id:s.userId,name:s.username})),maxBuyin:engine.buyinLimits(t).max/100,styles:Object.fromEntries(Object.entries(STYLES).map(([k,v])=>[k,v.label]))};}
  // only:'idle' stops just the bots that are on but not at a table; the ones playing are left alone.
  if(p==='/api/bots/stopall'){const idle=body.only==='idle';let n=0;for(const b of bots())if(idle?b.bot.enabled&&!seatOf(b):b.bot.enabled||seatOf(b)){b.bot.manualStop=true;delete b.bot.joinAfter;stop(b,null,seatOf(b));audit('BOT_MANAGE',b,0,{enabled:false});n++;}save();return {ok:true,stopped:n};}
  if(p==='/api/bots/startall'){let n=0;for(const b of bots())if(!b.bot.manualStop&&!b.bot.enabled&&!/^House /.test(b.bot.error||'')&&b.balance+(seatOf(b)?.s.stack||0)>0){b.bot.enabled=true;b.bot.error=null;b.bot.baseline=equity(b);b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;audit('BOT_MANAGE',b,0,{enabled:true});n++;}save();return {ok:true,started:n};}
  const b=bots().find(x=>x.id===body.id);if(!b)fail('Bot not found',404);
  if(p==='/api/bots/configure'){if(b.bot.enabled||seatOf(b))fail('Stop the bot and let it leave the table before changing it');configure(b,body);audit('BOT_MANAGE',b);}
  // Live, also while it plays: style, mode and limits. It plays its next decision with them.
  else if(p==='/api/bots/live'){const risk=body.risk??b.bot.risk??'medium',mode=body.mode??b.bot.mode??'play';
   if(!STYLES[risk])fail('Invalid style');if(!['play','seat'].includes(mode))fail('Invalid mode');
   const botClash=body.botClash??b.bot.botClash??'balanced';if(!['off','balanced','aggressive'].includes(botClash))fail('Invalid bot clash mode');
   const stopLoss=body.stopLoss===undefined?b.bot.stopLoss:cents(body.stopLoss,'Loss limit'),stopWin=body.stopWin===undefined?(b.bot.stopWin||0):cents(body.stopWin,'Win limit',true);
   const at=seatOf(b);if(at&&b.bot.mode==='seat'&&mode==='play'&&at.s.sittingOut)engine.sitOut(at.t,b,false);
   Object.assign(b.bot,{risk,mode,botClash,stopLoss,stopWin});audit('BOT_MANAGE',b,0,{risk,mode,live:true});}
  // Credit out of a bot, also while it plays: only from its wallet. The chips on the table stay
  // in the game (no player may take chips off the table); they come back when it leaves.
  else if(p==='/api/bots/withdraw'){const n=cents(body.amount,'Amount');if(n>b.balance)fail('The bot wallet holds only €'+(b.balance/100).toFixed(2)+'. Chips on the table come back when it leaves the table.');
   b.balance-=n;W.credit+=n;b.bot.funded=Math.max(0,b.bot.funded-n);b.bot.baseline-=n;audit('BOT_REFUND',b,n,{from:b.id,to:'cenb'});}
  else if(p==='/api/bots/status'){if(typeof body.enabled!=='boolean')fail('Invalid status');
   if(body.enabled){if(/^House /.test(b.bot.error||''))fail('The house limit is reached: raise it or wait for the next period');if(b.bot.tableId!=='auto'&&b.balance<b.bot.buyin&&!seatOf(b))fail('The bot wallet is smaller than its buy-in');b.bot.baseline=equity(b);b.bot.rakeBase=rakeOf(b.id);b.bot.clashBase=b.bot.clash||0;}
   if(body.enabled){const t=b.bot.tableId!=='auto'&&runtime.get(b.bot.tableId);if(t&&holdOf(t)!==undefined&&!seatOf(b))hold(t,Math.max(holdOf(t),botsAt(t)+1));}
   if(body.enabled)delete b.bot.manualStop;else{b.bot.manualStop=true;delete b.bot.joinAfter;}
   b.bot.enabled=body.enabled;b.bot.error=null;if(!body.enabled){const at=seatOf(b);if(at){const n=botsAt(at.t)-1;hold(at.t,holdOf(at.t)===undefined?n:Math.min(holdOf(at.t),n));engine.leave(at.t,b);}}audit('BOT_MANAGE',b,0,{enabled:body.enabled});}
  else if(p==='/api/bots/topup'){const n=body.amount===undefined&&body.toTable?0:cents(body.amount,'Amount'),at=seatOf(b);
   if(n){need(n);W.credit-=n;b.balance+=n;b.bot.funded+=n;b.bot.baseline+=n;audit('BOT_FUND',b,n,{from:'cenb'});}
   if(body.toTable===true){if(!at)fail('The bot is not at a table');const chips=cents(body.chips??body.amount,'Chips');if(chips>b.balance)fail('The bot wallet holds only €'+(b.balance/100).toFixed(2));
    b.bot.addChips=(b.bot.addChips||0)+chips;const now=!LIVE.includes(at.t.phase)||!at.s.inHand,added=now?chipsToTable(b,at):0;save();return {ok:true,added:added/100,pending:!now};}}
  else if(p==='/api/bots/delete'){if(b.bot.enabled||seatOf(b))fail('Stop the bot and let it leave the table first');W.credit+=b.balance;audit('BOT_REFUND',b,b.balance,{from:b.id,to:'cenb'});db.users.splice(db.users.indexOf(b),1);rakeTotal-=rakeMap.get(b.id)?.rake||0;rakeMap.delete(b.id);}
  else fail('Not found',404);
  save();return {ok:true};}

 // ---- Playing ----
 const plans=new WeakMap(),decisions=[];
 function settleReturns(){
  let changed=false;
  for(const b of bots()){
   const h=b.bot.returnHand;if(!h)continue;
   const t=runtime.get(h.tableId);
   if(t&&t.hand===h.hand&&LIVE.includes(t.phase))continue;
   // Cancelled/restarted hands must never count as money returned.
   if(t?.hand===h.hand&&t.lastResult){
    const lost=Math.max(0,h.equity-equity(b));
    const humanWinners=t.lastResult.winnerIds.filter(id=>!isBotId(id));
    // Count only calls lost in pots awarded exclusively to human opponents.
    const humanOnly=t.lastResult.pots.filter(p=>!p.refunded&&p.winners.length&&p.winners.every(id=>!isBotId(id)));
    if(humanWinners.length&&humanOnly.length===t.lastResult.pots.filter(p=>!p.refunded).length){
     // Conservatively exclude the hand's rake from the reported human return.
     const paid=Math.max(0,Math.min(h.paid,lost)-t.lastResult.totalRake);
     b.bot.returned=(b.bot.returned||0)+paid;
     if(paid)audit('BOT_RETURN',b,paid,{tableId:h.tableId,hand:h.hand});
    }
   }
   delete b.bot.returnHand;changed=true;
  }
  if(changed)save();
 }
 // Chips asked for at the table: from the bot's wallet to its stack, only between hands (a player
 // may add chips only then) and up to the table's maximum; what does not fit stays in the wallet.
 // Short of chips (under 30% of its buy-in, or busted): the bot adds chips from its wallet back to
 // its buy-in instead of leaving the table. With automatic re-credit on, a wallet that is short is
 // first filled from the CENB wallet, never above the credit the bot was funded with.
 function topUp(b,at){const {t,s}=at;if(b.bot.mode==='seat'||t.waitlist?.length||t.waitOffer)return 0;
  const target=Math.min(buyinFor(b,t),engine.buyinLimits(t).max);if(!(s.stack<t.bb||s.stack<target*.3))return 0;
  const want=target-s.stack;if(want<=0)return 0;
  if(b.balance<want&&g.refillMinutes>0&&!db.botReclaim){const pull=Math.min(want-b.balance,Math.max(0,(b.bot.funded||0)-equity(b)),W.credit);
   if(pull>0){periods();W.credit-=pull;b.balance+=pull;b.bot.baseline+=pull;audit('BOT_RESTORE',b,pull,{auto:true,atTable:t.id,before:b.balance-pull,after:b.balance});}}
  const n=Math.min(want,b.balance);if(n<=0||s.stack+n<t.bb)return 0;
  try{engine.rebuy(t,b,n/100);save();return n;}catch{return 0;}}
 // ---- Hands per sitting, like a person: after 80–120 hands (each bot draws its own number) the bot
 // gets up between hands and rests for a while; another bot takes the seat after a short pause.
 const drawHands=()=>{const lo=Math.min(g.handsMin,g.handsMax),hi=Math.max(g.handsMin,g.handsMax);return lo+Math.floor(random()*(hi-lo+1));};
 // The hard limit: no bot plays more than the maximum in one sitting (a few hands more only while the
 // previous change at the same table finishes).
 const handsCap=()=>Math.max(g.handsMin,g.handsMax),WAIT_TURN=15;
 const pause=(lo,hi)=>Math.round((lo+random()*(hi-lo))*1000);
 function rotate(b,at,now){const {t}=at,hands=b.bot.sitHands||0;
  // One change at a time at a table: the next bot gets up only 3 hands after the last pause ended
  // (the new bot has sat down); until then it keeps playing.
  const last=db.botGap?.[t.id];if(last&&t.hand<last.until+3&&now<last.untilTime+15*60000&&hands<handsCap()+WAIT_TURN){b.bot.handTarget=hands+1;return false;}
  // Nobody free to take the seat: it looks again every few hands, but only up to the maximum; at the
  // maximum it gets up anyway and the seat waits for the next free bot.
  if(!substitute(t,b,now)&&hands<handsCap()){b.bot.handTarget=Math.min(handsCap(),hands+3+Math.floor(random()*3));return false;}
  engine.leave(t,b);delete b.bot.pinned;b.bot.sitHands=0;b.bot.handTarget=null;b.bot.lastLeft=now;
  const lo=Math.min(g.gapMin,g.gapMax),hi=Math.max(g.gapMin,g.gapMax),gap=lo+Math.floor(random()*(hi-lo+1));db.botGap??={};db.botGap[t.id]={until:t.hand+gap,untilTime:now+10*60000};
  b.bot.restUntil=now+pause(g.restMin*60,g.restMax*60);
  audit('BOT_MANAGE',b,0,{rest:true,hands,table:t.name,hand:t.hand,until:b.bot.restUntil});
  save();return true;}
 // Who takes the seat: a bot of this table (or an automatic one) that is free and rested; otherwise a
 // new bot from the name list, set up like the one that left and funded from the CENB wallet.
 // The list's bots that can be used now: not at a table, not stopped by a house limit; the stopped
 // ones first, then the idle ones, then the resting ones (the one resting longest first).
 function listPool(now,includeManual=false){const names=new Set((db.botNames||[]).map(n=>n.toLowerCase()));
  const rank=b=>!b.bot.enabled?0:!(b.bot.restUntil>now)?1:2;
  // Within each group, the bot that played longest ago comes first: the names that just left go last.
  return bots().filter(b=>names.has(b.username.toLowerCase())&&(includeManual||!b.bot.manualStop)&&!seatOf(b)&&!/^House /.test(b.bot.error||'')).sort((a,b)=>rank(a)-rank(b)||(a.bot.lastLeft||0)-(b.bot.lastLeft||0));}
 function substitute(t,old,now){
  // 1. A bot of this table (or an automatic one) that is free and rested, the one that played longest ago.
  const reserved=x=>x.bot.subUntil>now,byLast=(p,q)=>(p.bot.lastLeft||0)-(q.bot.lastLeft||0);
  const ready=bots().filter(x=>x!==old&&!x.bot.manualStop&&x.bot.enabled&&!seatOf(x)&&!(x.bot.restUntil>now)&&!reserved(x)&&!x.bot.error&&(x.bot.tableId===t.id||x.bot.tableId==='auto')).sort(byLast);
  if(ready.length){ready[0].bot.subUntil=now+15*60000;return ready[0];}
  if(db.botReclaim)return null;
  const buyin=old.bot.tableId==='auto'?buyinFor(old,t):(old.bot.buyin||buyinFor(old,t)),config=risk=>({tableId:t.id,buyin:buyin/100,stopLoss:(old.bot.stopLoss||buyin*2)/100,stopWin:(old.bot.stopWin||0)/100,waitForPlayers:true,mode:old.bot.mode||'play',risk,botClash:old.bot.botClash||'balanced'});
  const start=x=>{x.bot.enabled=true;delete x.bot.restUntil;delete x.bot.manualStop;delete x.bot.joinAfter;leftAlone.delete(x);x.bot.error=null;x.bot.baseline=equity(x);x.bot.rakeBase=rakeOf(x.id);x.bot.clashBase=x.bot.clash||0;x.bot.subUntil=now+15*60000;audit('BOT_MANAGE',x,0,{enabled:true,substitute:old.username,table:t.name});return x;};
  // 2. A name of the list that never played (a new bot), when the CENB wallet can fund it.
  const name=(db.botNames||[]).find(n=>!db.users.some(x=>x.username.toLowerCase()===n.toLowerCase())),c=center(),budget=buyin*2;
  if(name&&c&&budget<=W.credit&&bots().length<MAX_BOTS){try{return start(create(c,name,budget,config(['low','medium','high'][Math.floor(random()*3)]),true));}catch{}}
  // 3. A bot of the list that is not at a table: stopped ones, free ones, then the resting one that left
  //    longest ago (its rest ends early). Only the missing buy-in comes from the CENB wallet.
  // 4. The rotation must happen: when none of those is free, the system starts a bot that was stopped by
  //    hand (first the list's, then any other bot not at a table), funding the missing buy-in.
  //    Only bots stopped by a house limit are never used.
  const seen=new Set(),pool=[...listPool(now),...listPool(now,true),...bots().filter(x=>!seatOf(x)&&!/^House /.test(x.bot.error||'')).sort(byLast)].filter(x=>!seen.has(x)&&seen.add(x));
  for(const x of pool.filter(x=>x!==old&&!reserved(x))){const missing=Math.max(0,buyin-x.balance);if(missing>W.credit)continue;
   try{if(missing){W.credit-=missing;x.balance+=missing;x.bot.funded=(x.bot.funded||0)+missing;audit('BOT_FUND',x,missing,{from:'cenb'});}configure(x,config(x.bot.risk||'medium'));return start(x);}catch{}}
  return null;}
 function chipsToTable(b,at){const want=b.bot.addChips;delete b.bot.addChips;
  const n=Math.min(want,b.balance,engine.buyinLimits(at.t).max-at.s.stack);
  if(n>0)try{engine.rebuy(at.t,b,n/100);return n;}catch{}save();return 0;}
 const think=(d,v)=>{const big=d.type==='raise'&&d.amount*100>=v.stack+v.roundBet-1||d.type==='call'&&v.toCall>=v.stack*.5;
  return big?3000+random()*4000:d.type==='raise'?1500+random()*3000:d.type==='call'?1200+random()*2300:700+random()*1300;};
 function tick(now=Date.now()){clock=now;
  for(const t of runtime.values())if(!LIVE.includes(t.phase))settleBonuses(t);
  db.botBonusPending=db.botBonusPending.filter(x=>{const t=runtime.get(x.tableId);return t&&t.hand===x.hand&&LIVE.includes(t.phase);});
  settleReturns();
  if(db.botReclaim){const r=reclaim();if(r.bots)save();}
  if(g.refillMinutes>0&&now-lastRefill>=g.refillMinutes*60000)refill(now);
  const r=periods(now);
  for(const [p,limit,name] of PERIODS)if(g[limit]>0&&r[p]<=-g[limit])for(const b of bots())if(b.bot.enabled)stop(b,`House ${name} limit reached`,seatOf(b));
  for(const t of runtime.values())if(t.seats.some(Boolean))observe(t);
  for(const b of bots()){
   let at=seatOf(b);if(at){at.s.lastSeen=now;if(!seatedSince.has(at.s))seatedSince.set(at.s,now);
    // A playing bot that the table marked away (a slow decision or a busy server) is back at once:
    // nothing else brings a bot back, it would sit out until it is cashed out.
    if(b.bot.enabled&&b.bot.mode!=='seat'&&at.s.sittingOut&&(at.s.autoSitOut||at.s.timedOut)&&!at.s.leaveAfterHand)engine.sitOut(at.t,b,false);}
   if(b.bot.addChips&&at&&(!LIVE.includes(at.t.phase)||!at.s.inHand))chipsToTable(b,at);
   // A seat kept by hand is given up once the bot is no longer at that table.
   if(!at&&b.bot.pinned){delete b.bot.pinned;save();}
   if(!at&&b.bot.sitHands){b.bot.sitHands=0;b.bot.handTarget=null;}
   if(at&&b.bot.subUntil)delete b.bot.subUntil;
   if(!b.bot.enabled)continue;
   try{
    const between=at&&(!LIVE.includes(at.t.phase)||!at.s.inHand),session=sessionOf(b);
    if(at&&between){
     if(b.bot.stopWin>0&&session>=b.bot.stopWin){stop(b,'Win limit reached',at);continue;}
     if(-vsPlayers(b)>=b.bot.stopLoss){stop(b,'Loss limit reached',at);continue;}
     if(at.t.seats.filter(Boolean).length===1){
      if(!aloneDeadlines.has(at.s))aloneDeadlines.set(at.s,now+MIN_SITTING_MS);
      if(now>=aloneDeadlines.get(at.s)){leftAlone.set(b,now);stop(b,null,at);}
      continue;
     }
     aloneDeadlines.delete(at.s);
     topUp(b,at);
     if(now-seatedSince.get(at.s)>=MIN_SITTING_MS&&g.handsMax>0&&b.bot.mode!=='seat'){if(!(b.bot.handTarget>0)||b.bot.handTarget>handsCap()+WAIT_TURN)b.bot.handTarget=drawHands();if((b.bot.sitHands||0)>=b.bot.handTarget&&rotate(b,at,now))continue;}
     const urgent=at.t.waitlist?.length||at.t.waitOffer||humansAt(at.t)>=crowd(at.t)||(humansAt(at.t)>0&&!freeAt(at.t))||botsAt(at.t)>perTable(at.t)||at.s.stack<at.t.bb||at.s.rebuyDeadline||!stakeOk(at.t,b);
     if((urgent||now-seatedSince.get(at.s)>=MIN_SITTING_MS)&&shouldLeave(at.t,b,at.s)){stop(b,null,at);continue;}}
    if(!at){
     if(-vsPlayers(b)>=b.bot.stopLoss){stop(b,'Loss limit reached');continue;}
     let t;if(b.bot.tableId==='auto')t=pickTable(b);else{t=runtime.get(b.bot.tableId);if(!t){stop(b,'Table removed');continue;}if(!canJoin(t,b)){if(b.balance<buyinFor(b,t))stop(b,'Wallet smaller than the buy-in');continue;}}
     if(!t)continue;
     const free=t.seats.map((s,i)=>s?-1:i).filter(i=>i>=0);
     b.bot.sitHands=0;b.bot.handTarget=null;engine.sit(t,b,free[Math.floor(random()*free.length)],buyinFor(b,t)/100,[...runtime.values()]);seatedSince.set(seatOf(b).s,now);
     // Seat only: sits out at once, before any hand can deal it in, so it never pays a blind.
     if(b.bot.mode==='seat')engine.sitOut(t,b,true);save();continue;}
    if(b.bot.mode==='seat'){if(!at.s.sittingOut)engine.sitOut(at.t,b,true);at.s.sitOutSince=now;if(!(LIVE.includes(at.t.phase)&&at.t.seats[at.t.turn]===at.s))continue;}
    const {t,s}=at;
    if(LIVE.includes(t.phase)&&t.seats[t.turn]===s&&!t.runout){
     const key=t.hand+':'+t.phase+':'+t.turnStartedAt;let plan=plans.get(s);
     if(plan?.key!==key){const v=decisionView(t,s,b);plan={key,v,d:null,at:0};plans.set(s,plan);
      if(decider){const p=plan;decider(v,b.bot.risk).then(d=>{p.d=d;p.at=Math.max(Date.now(),t.turnStartedAt+think(d,v));}).catch(()=>{p.d=v.toCall?{type:'fold'}:{type:'check'};p.at=Date.now();});}
      else{plan.d=botDecision(v,b.bot.risk,random);plan.at=t.turnStartedAt+think(plan.d,v);}}
     // A decision that never came back: check when free, otherwise fold.
     if(!plan.d&&now-t.turnStartedAt>9000){plan.d=plan.v.toCall?{type:'fold'}:{type:'check'};plan.at=now;}
     if(plan.d&&now>=plan.at){plans.delete(s);const {v}=plan;const current=decisionView(t,s,b),d=botDecision(current,b.bot.risk,random);
      // Only humans may receive a deliberate return; avoid bot-to-bot transfers.
      const humanOnly=current.opponents.filter(o=>!o.folded).every(o=>!isBotId(o.id));
      const budget=returnBudget(b.bot,equity(b),g.returnPercent);
      const returning=d.type==='fold'&&humanOnly&&returnDecision(current,budget,random,b.bot.returnHand);
      const active=current.opponents.filter(o=>!o.folded);
      const testConfig=bonuses.find(c=>c.enabled&&available(c)>=Math.min(current.toCall,current.stack)&&active.some(o=>eligible(c,o.id)))||tableTests[t.id];
      const bonusCost=Math.min(current.toCall,current.stack);
      // Calls up to one big blind may use bonus even when drawing dead.
      // Larger calls need a winning chance; every bonus call must fit the remaining fund.
      const bonusCall=testConfig&&(!testConfig.botId||testConfig.botId===b.id)&&active.some(o=>!isBotId(o.id)&&(testConfig.scope?eligible(testConfig,o.id):(!testConfig.target||o.id===testConfig.target)))&&d.type==='fold'&&bonusCost>0&&bonusCost<=available(testConfig)&&(bonusCost<=current.bb||bonusHasWinningChance(t,s,current));
      if(returning||bonusCall){d.type='call';delete d.amount;}
      const before=equity(b),cost=Math.min(current.toCall,current.stack);
      const reservation=bonusCall?{tableId:t.id,hand:t.hand,botId:b.id,bonusId:testConfig.id||null,from:s.committed,to:s.committed+cost,recipients:active.filter(o=>!isBotId(o.id)&&(testConfig.scope?eligible(testConfig,o.id):(!testConfig.target||o.id===testConfig.target))).map(o=>o.id)}:null;
      if(reservation)db.botBonusPending.push(reservation);
      try{engine.act(t,b.id,d.type,d.amount);
       if(bonusCall)save();
       if(returning&&!bonusCall){b.bot.returnHand??={tableId:t.id,hand:t.hand,equity:before,paid:0,limit:Math.floor(budget*.6)};b.bot.returnHand.paid+=cost;save();}
      }catch{if(reservation)db.botBonusPending=db.botBonusPending.filter(x=>x!==reservation);const fallback=toCall(t,s)?current.outcome==='win'?'call':'fold':'check';engine.act(t,b.id,fallback);d.type=fallback;delete d.amount;}
      decisions.push({at:now,bot:b.username,table:t.name,hand:t.hand,street:v.phase,action:d.type,amount:d.amount??(d.type==='call'?Math.min(v.toCall,v.stack)/100:null),pot:v.pot/100,equity:d.equity==null?null:Math.round(d.equity*100)});
      if(decisions.length>200)decisions.splice(0,decisions.length-200);}}
   }catch(e){stop(b,e.message,seatOf(b));}
  }
 }
 return {route,tick,onHand,refill,list,profileOf};
}
