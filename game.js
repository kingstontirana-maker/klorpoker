// Texas Hold'em (No Limit) and Omaha (Pot Limit) table engine. Amounts are integer cents; the server owns the
// accounts and persistence, the engine owns seats, betting and settlement.
import crypto from 'node:crypto';
import {deck,distribute,compare,rankNames,ranks,suits,GAMES,gameOf,evaluateHand,bestHand} from './poker.js';
import {rakeShares} from './rake.js';

export const LIVE=['preflop','flop','turn','river'];
export const ACTION_MS=30000,BETWEEN_HANDS_MS=8000,RESULT_REVEAL_MS=8000,REBUY_WINDOW_MS=30000,SIT_OUT_MS=5*60000;
// A seated player whose browser stops checking in is protected: sat out after
// AWAY_MS, cashed out to the wallet after AWAY_CASHOUT_MS.
export const AWAY_MS=25000,AWAY_CASHOUT_MS=3*60000,AWAY_GRACE_MS=8000;
// A player may sit at up to MAX_TABLES tables at once. When a full table frees a
// seat, the first player on its waiting list has WAIT_OFFER_MS to take it.
export const MAX_TABLES=4,WAIT_OFFER_MS=45000;
// A player whose action timer runs out in three hands in a row is cashed out.
export const INACTIVE_HANDS=3;
// Only players whose screen is connected are dealt in: no check-in for PRESENT_MS
// at the start of a hand means they are sat out before any blind is taken.
export const PRESENT_MS=12000;
// A seat at a table where no hand can be dealt is released after IDLE_TABLE_MS;
// a voluntary break lasts at most SIT_OUT_MS.
export const IDLE_TABLE_MS=10*60000;
// All-in runouts reveal one street at a time; the time bank extends a decision.
export const RUNOUT_STEP_MS=1800,TIME_BANK_START=30000,TIME_BANK_MAX=60000,TIME_BANK_REFILL=2000,TIME_BANK_CHUNK=20000,CHAT_LIMIT=40;
const uid=()=>crypto.randomUUID();
const clean=n=>Math.round(n)/100;
// History lines show amounts in euro.
const eur=n=>'€'+(Math.round(n)/100).toFixed(2);
const money=n=>Math.round(Number(n)*100);
export const fail=(m,code=400)=>{const e=Error(m);e.status=code;throw e;};
const suitSymbols={c:'♣',d:'♦',h:'♥',s:'♠'};
export const cardText=c=>(c[0]==='T'?'10':c[0])+suitSymbols[c[1]];
const phaseNames={flop:'FLOP',turn:'TURN',river:'RIVER'};
const rankNamesSq={'High Card':'High Card','One Pair':'One Pair','Two Pair':'Two Pair','Three of a Kind':'Three of a Kind','Straight':'Straight','Flush':'Flush','Full House':'Full House','Four of a Kind':'Four of a Kind','Straight Flush':'Straight Flush'};
const exitNames={INACTIVE:'inactivity',REBUY_EXPIRED:'out of chips',SIT_OUT:'long sit-out',IDLE_TABLE:'idle table',LEFT:'left',DISCONNECTED:'disconnected'};

export const inHand=s=>!!s&&s.inHand&&!s.folded;
export const actionable=s=>inHand(s)&&!s.allIn;
export const eligible=(t,s)=>!!s&&s.stack>=t.bb&&!s.rebuyDeadline&&!s.sittingOut&&!s.leaveAfterHand;
export const toCall=(t,s)=>Math.max(0,t.currentBet-s.roundBet);
// Pot limit (Omaha): the largest raise is to the current bet plus the pot after
// calling, i.e. currentBet + pot (all chips in, this street included) + the call.
// No limit (Hold'em): the whole stack.
export const maxRaiseTo=(t,s)=>{const all=s.roundBet+s.stack;return gameOf(t)==='omaha'?Math.min(all,t.currentBet+t.pot+toCall(t,s)):all;};
// TDA: betting reopens for a player who already acted only when the raises
// made since their action add up to at least one full raise.
export const canRaise=(t,s)=>actionable(s)&&s.stack>toCall(t,s)&&(!s.acted||t.currentBet-(s.actedAt||0)>=t.minRaise);
export const TABLE_SIZES=[2,4,5,6,9];
export function nextToAct(t,from=t.turn){const n=t.seats.length;for(let k=1;k<=n;k++){const i=((from+k)%n+n)%n,s=t.seats[i];if(actionable(s)&&(!s.acted||s.roundBet!==t.currentBet))return i;}return -1;}
// Pots in the middle (bets of the current street are still in front of the
// players). Side pots exist only above an all-in player's total contribution.
export function livePots(t){
 const ps=t.seats.filter(s=>s?.inHand&&s.committed>0),base=s=>s.committed-s.roundBet;
 const caps=[...new Set(ps.filter(s=>s.allIn&&!s.folded&&base(s)===s.committed).map(s=>s.committed))].sort((a,b)=>a-b),pots=[];let prev=0;
 for(const level of [...caps,Infinity]){
  const amount=ps.reduce((n,s)=>n+Math.max(0,Math.min(base(s),level)-prev),0),eligibleSeats=ps.filter(s=>!s.folded&&(!s.allIn||s.committed>=level&&level!==Infinity||s.committed>prev)).map(s=>s.position);
  if(amount>0)pots.push({amount,eligible:eligibleSeats});prev=level;
 }
 return pots;
}

export function createEngine({db,save=()=>{},onSettle=()=>{},onEquity=()=>{},onHand=()=>{},canDeal=()=>true}){
 const findUser=id=>db.users.find(u=>u.id===id);
 const event=(t,text)=>{t.events.unshift({text,at:Date.now(),hand:t.hand});t.events=t.events.slice(0,60);};
 // Hand history: every hand is recorded from the deal to the payout (all hole cards,
 // every action with its amount, the board, pots, winners and rake) and handed to
 // onHand when it ends, so the server can store it for the center.
 const rec=(t,pos,type,amount,extra={})=>{if(!t.record)return;const s=t.seats[pos];t.record.actions.push({street:t.phase,seat:pos+1,username:s?.username,type,...(amount!=null?{amount:clean(amount)}:{}),...extra,at:Date.now()});};
 function visual(t,type,detail={}){const e={seq:++t.visualSeq,hand:t.hand,type,at:Date.now(),...detail};t.visualEvents.push(e);t.visualEvents=t.visualEvents.slice(-100);return e;}
 const seatOf=(t,userId)=>t.seats.findIndex(s=>s?.userId===userId);

 function makeTable(id,name,sb,bb,game='holdem',size=6){return {id:String(id),name,sb,bb,game:GAMES[game]?game:'holdem',hand:0,phase:'waiting',button:-1,sbPos:-1,bbPos:-1,turn:-1,lastAggressor:-1,board:[],pot:0,currentBet:0,minRaise:bb,deck:[],seats:Array(TABLE_SIZES.includes(size)?size:6).fill(null),events:[],lastResult:null,lastActionAt:0,turnStartedAt:0,deadline:0,runout:null,visualEvents:[],visualSeq:0,chat:[],chatSeq:0};}
 function setTurn(t,i){t.turn=i;t.lastActionAt=t.turnStartedAt=Date.now();t.deadline=i>=0?t.turnStartedAt+ACTION_MS:0;}
 // Bets in front of the players slide into the middle at the end of a round.
 function collect(t){const bets=Object.fromEntries(t.seats.filter(s=>s?.roundBet>0).map(s=>[s.userId,clean(s.roundBet)]));if(Object.keys(bets).length)visual(t,'collect',{bets});}

 function cashOutSeat(t,index,reason){const s=t.seats[index];if(!s)return;const u=findUser(s.userId);if(u){u.balance+=s.stack;u.tableExit={tableId:t.id,reason,at:Date.now()};}db.ledger.push({id:uid(),type:'CASH_OUT',to:s.userId,tableId:t.id,amount:s.stack,reason,time:Date.now()});t.seats[index]=null;event(t,`${s.username} left · ${exitNames[reason]||reason}`);visual(t,'leave',{userId:s.userId,position:index,reason});offerNext(t);}
 // ---- Waiting list ----
 function offerNext(t,now=Date.now()){
  if(t.waitOffer&&t.waitOffer.until>now&&t.seats.some(s=>!s))return;
  // An offer that ran out drops that player; the seat goes to the next one.
  if(t.waitOffer){if(t.waitOffer.until<=now)t.waitlist=(t.waitlist||[]).filter(w=>w.userId!==t.waitOffer.userId);t.waitOffer=null;}
  if(!t.waitlist?.length||!t.seats.some(s=>!s))return;
  const w=t.waitlist[0];t.waitOffer={userId:w.userId,username:w.username,until:now+WAIT_OFFER_MS};event(t,`A seat is held for ${w.username} (waiting list)`);}
 function joinWaitlist(t,u){
  if(u.role!=='USER'||u.isBot)fail('Only players can join the waiting list',403);
  if(t.seats.some(s=>s?.userId===u.id))fail('You are already seated at this table');
  t.waitlist??=[];if(t.seats.some(s=>!s)&&!t.waitlist.length)fail('A seat is free: sit down directly');
  if(!t.waitlist.some(w=>w.userId===u.id))t.waitlist.push({userId:u.id,username:u.username,at:Date.now()});
  offerNext(t);return {ok:true,position:t.waitlist.findIndex(w=>w.userId===u.id)+1};}
 function leaveWaitlist(t,u){t.waitlist=(t.waitlist||[]).filter(w=>w.userId!==u.id);if(t.waitOffer?.userId===u.id){t.waitOffer=null;offerNext(t);}return {ok:true};}
 const waitInfo=(t,userId)=>{const list=t.waitlist||[],i=list.findIndex(w=>w.userId===userId);return {count:list.length,position:i>=0?i+1:null,offerUntil:t.waitOffer?.userId===userId?t.waitOffer.until:null};};
 function removeInactive(t){for(let i=0;i<t.seats.length;i++)if((t.seats[i]?.inactiveHands||0)>=INACTIVE_HANDS)cashOutSeat(t,i,'INACTIVE');}
 function commit(t,s,n){s.stack-=n;s.roundBet+=n;s.committed+=n;t.pot+=n;s.allIn=s.stack===0;}

 // Back to an empty felt: no board, no cards, no result, no pot.
 function clearTable(t){
  t.phase='waiting';setTurn(t,-1);t.board=[];t.pot=0;t.currentBet=0;t.runout=null;t.lastResult=null;t.sbPos=t.bbPos=-1;
  for(const s of t.seats)if(s)Object.assign(s,{cards:[],committed:0,roundBet:0,folded:false,allIn:false,acted:false,lastAction:null,inHand:false});
 }

 function startHand(t){
  if(!canDeal())return false;
  removeInactive(t);
  const real=Date.now();for(const s of t.seats)if(s&&!s.sittingOut&&real-(s.lastSeen??real)>PRESENT_MS)markAway(t,s);
  if(t.seats.filter(s=>eligible(t,s)).length<2){clearTable(t);return false;}
  t.hand++;t.handRake=db.rakePercent;t.phase='preflop';t.board=[];t.pot=0;t.currentBet=0;t.minRaise=t.bb;t.deck=deck();t.lastResult=null;t.lastAggressor=-1;
  // The button never moves onto a player who still has to post to enter.
  const canButton=s=>eligible(t,s)&&!s.mustPost,anyButton=t.seats.some(canButton);
  const size=t.seats.length;let x=t.button;for(let k=1;k<=size;k++){x=(x+1+size)%size;if(anyButton?canButton(t.seats[x]):eligible(t,t.seats[x])){t.button=x;break;}}
  t.runout=null;
  for(const s of t.seats)if(s){Object.assign(s,{cards:[],committed:0,roundBet:0,folded:false,allIn:false,acted:false,actedAt:0,lastAction:null,inHand:eligible(t,s)});if(s.inHand)s.timeBank=Math.min(TIME_BANK_MAX,(s.timeBank??TIME_BANK_START)+TIME_BANK_REFILL);}
  const order=[];for(let i=1;i<=size;i++){const p=(t.button+i)%size;if(t.seats[p]?.inHand)order.push(p);}
  t.record={tableId:t.id,table:t.name,game:gameOf(t),hand:t.hand,sb:clean(t.sb),bb:clean(t.bb),rakePercent:t.handRake,startedAt:Date.now(),button:t.button+1,players:order.map(p=>({seat:p+1,userId:t.seats[p].userId,username:t.seats[p].username,...(t.seats[p].isBot?{bot:true}:{}),stack:clean(t.seats[p].stack)})),actions:[],board:[]};
  for(let c=0;c<GAMES[gameOf(t)].hole;c++)for(const pos of order)t.seats[pos].cards.push(t.deck.pop());
  for(const p of t.record.players)p.cards=[...t.seats[p.seat-1].cards];
  visual(t,'deal',{button:t.button});
  // Heads-up: the button posts the small blind and acts first preflop.
  const headsUp=order.length===2;t.sbPos=headsUp?t.button:order[0];t.bbPos=headsUp?order[0]:order[1];
  const post=(pos,n,type)=>{const s=t.seats[pos],v=Math.min(s.stack,n);commit(t,s,v);rec(t,pos,type,v);s.lastAction={type,amount:clean(v),at:Date.now()};visual(t,'bet',{position:pos,userId:s.userId,amount:clean(v),label:type});};
  post(t.sbPos,t.sb,'SB');post(t.bbPos,t.bb,'BB');
  // A player who joined or returned from sitting out posts one live big blind,
  // unless they are already in a blind position.
  for(const pos of order){const s=t.seats[pos];if(s.mustPost&&!headsUp&&pos!==t.sbPos&&pos!==t.bbPos){post(pos,t.bb,'POST');event(t,`${s.username} posts a big blind to join the game`);}s.mustPost=false;}
  t.currentBet=Math.max(...order.map(p=>t.seats[p].roundBet));
  setTurn(t,nextToAct(t,t.bbPos));
  event(t,`Hand #${t.hand} started · blinds ${eur(t.sb)}/${eur(t.bb)} · dealer ${t.seats[t.button].username}`);
  if(t.turn<0)progress(t);
  return true;
 }

 function dealStreet(t){
  collect(t);
  t.deck.pop();const count=t.board.length===0?3:1;for(let i=0;i<count;i++)t.board.push(t.deck.pop());
  t.phase=t.board.length===3?'flop':t.board.length===4?'turn':'river';
  t.currentBet=0;t.minRaise=t.bb;t.lastAggressor=-1;for(const s of t.seats)if(s){s.roundBet=0;s.acted=false;s.actedAt=0;}
  t.record?.actions.push({street:t.phase,type:'BOARD',board:[...t.board],at:Date.now()});
  visual(t,'street',{phase:t.phase,count:t.board.length});event(t,`${phaseNames[t.phase]} · ${t.board.map(cardText).join(' ')}`);
 }

 function progress(t){
  if(t.seats.filter(inHand).length===1)return finish(t,false);
  const n=nextToAct(t);if(n>=0)return setTurn(t,n);
  const allIn=t.seats.filter(actionable).length<=1;
  if(t.phase==='river'&&!allIn)return finish(t,true);
  // Nobody can bet any more: table the hands, then deal the board street by street.
  if(allIn){collect(t);for(const s of t.seats)if(s)s.roundBet=0;t.currentBet=0;setTurn(t,-1);t.runout={at:Date.now()+RUNOUT_STEP_MS};visual(t,'reveal',{ids:t.seats.filter(inHand).map(s=>s.id)});event(t,'All-in · the cards are dealt out');return;}
  dealStreet(t);setTurn(t,nextToAct(t,t.button));
 }

 function runoutStep(t,now){
  if(t.board.length<5){dealStreet(t);t.runout={at:now+(t.board.length<5?RUNOUT_STEP_MS:RUNOUT_STEP_MS*0.8)};return;}
  t.runout=null;finish(t,true);
 }

 // Online showdown order: the last river aggressor shows first, otherwise the
 // first player left of the button. A losing hand is mucked unless anyone is all-in.
 function showdownOrder(t){
  const allIn=t.seats.some(s=>inHand(s)&&s.allIn),start=t.lastAggressor>=0&&inHand(t.seats[t.lastAggressor])?t.lastAggressor:(t.button+1)%t.seats.length,shown=[];let best=null;
  for(let k=0;k<t.seats.length;k++){const s=t.seats[(start+k)%t.seats.length];if(!inHand(s))continue;const score=evaluateHand(gameOf(t),s.cards,t.board);if(allIn||!best||compare(score,best)>=0){shown.push(s.id);if(!best||compare(score,best)>0)best=score;}}
  return shown;
 }

 function finish(t,showdown){
  // Odd chips go to the first winner clockwise from the button.
  collect(t);t.runout=null;
  const players=t.seats.flatMap((s,i)=>s?.inHand?[{...s,position:(i-t.button-1+t.seats.length)%t.seats.length}]:[]);
  // Rake is a flat percentage of the contested pot; there is no per-hand cap.
  const game=gameOf(t),result=distribute(players,t.board,t.handRake??db.rakePercent,Infinity,t.board.length>=3,game);
  for(const s of t.seats)if(s&&result.payments[s.id])s.stack+=result.payments[s.id];
  const byId=id=>t.seats.find(s=>s?.id===id);
  const winnerIds=[...new Set(result.pots.filter(p=>!p.refunded).flatMap(p=>p.winners))];
  const shown=showdown?showdownOrder(t):[];
  const winningHands=showdown?Object.fromEntries(winnerIds.map(id=>[id,bestHand(game,byId(id).cards,t.board)])):{};
  if(showdown){for(const id of shown){const s=byId(id),b=bestHand(game,s.cards,t.board);event(t,`${s.username} shows ${s.cards.map(cardText).join(' ')} · ${rankNamesSq[b.rank]}`);}for(const s of t.seats)if(inHand(s)&&!shown.includes(s.id))event(t,`${s.username} mucks their cards`);}
  let contested=0;for(const p of result.pots){const names=p.winners.map(id=>byId(id)?.username).join(' & ');if(p.refunded)event(t,`Uncalled bet of ${eur(p.amount)} returned to ${names}`);else{event(t,`${names} ${p.winners.length>1?'split':'wins'} ${eur(p.amount)} · ${contested?'side pot '+contested:'main pot'}`);contested++;}}
  visual(t,'award',{payments:Object.fromEntries(Object.entries(result.payments).map(([id,n])=>[id,clean(n)])),winnerIds,pots:result.pots.map(p=>({amount:clean(p.amount),winners:p.winners,refunded:p.refunded,share:p.winners.map((id,i)=>clean(Math.floor(p.amount/p.winners.length)+(i<p.amount%p.winners.length?1:0)))}))});
  t.lastResult={...result,winnerIds,winningHands,showdown,shown,at:Date.now(),hands:shown.map(id=>{const s=byId(id),b=bestHand(game,s.cards,t.board);return {id,username:s.username,cards:s.cards,rank:b.rank,score:b.score};})};
  if(t.record){const r=t.record,name=id=>byId(id)?.username||id;Object.assign(r,{endedAt:Date.now(),board:[...t.board],showdown,pot:clean(t.pot),rake:clean(result.totalRake),
   pots:result.pots.map(p=>({amount:clean(p.amount),winners:p.winners.map(name),refunded:!!p.refunded})),payments:Object.fromEntries(Object.entries(result.payments).map(([id,n])=>[name(id),clean(n)])),
   winners:winnerIds.map(name),shown:t.lastResult.hands.map(h=>({username:h.username,cards:h.cards,rank:h.rank})),winningHands:Object.fromEntries(Object.entries(winningHands).map(([id,w])=>[name(id),{rank:w.rank,cards:w.cards}]))});
   for(const p of r.players){const s=byId(p.userId);p.end=clean(s?s.stack:0);p.result=Math.round((p.end-p.stack)*100)/100;p.folded=!!s?.folded;const rk=result.rakeContributions?.[p.userId];if(rk)p.rake=clean(rk);}t.record=null;try{onHand(r);}catch{}}
  for(const s of t.seats)if(s)s.roundBet=0;
  t.phase='finished';setTurn(t,-1);
  for(let i=0;i<t.seats.length;i++)if(t.seats[i]?.leaveAfterHand)cashOutSeat(t,i,'LEFT');
  for(const s of t.seats)if(s&&s.stack<t.bb&&!s.rebuyDeadline){s.rebuyAvailableAt=t.lastResult.at+RESULT_REVEAL_MS;s.rebuyDeadline=s.rebuyAvailableAt+REBUY_WINDOW_MS;}
  // Rake is split at once: each admin/manager/agent receives its percentage of the rake its
  // players paid (revenue share). The rake bots paid stays with CENB (db.cenbRake) until
  // CENB sends it to the centre; the centre keeps the rest. The split is stored.
  if(result.totalRake){const allocations=Object.entries(result.rakeContributions).map(([userId,amount])=>({userId,amount,...(t.seats.find(s=>s?.userId===userId)?.isBot?{bot:true}:{})})),botRake=allocations.filter(a=>a.bot).reduce((n,a)=>n+a.amount,0),split=rakeShares(db,allocations),toCenb=Math.min(botRake,split.center);db.users.find(u=>u.role==='CENTER').balance+=split.center-toCenb;if(toCenb)db.cenbRake=(db.cenbRake||0)+toCenb;for(const sh of split.shares){const r=findUser(sh.userId);if(r)r.rakeWallet=(r.rakeWallet||0)+sh.amount;}for(const [id,c] of Object.entries(split.carry)){const r=findUser(id);if(r)r.shareCarry=c;}db.ledger.push({id:uid(),type:'RAKE',tableId:t.id,hand:t.hand,amount:result.totalRake,allocations,...(botRake?{botRake,cenb:toCenb}:{}),...(split.shares.length?{shares:split.shares}:{}),time:Date.now()});}
  save();onSettle();
 }

 function act(t,userId,type,amount,automatic=false){
  if(!LIVE.includes(t.phase))fail('The hand is not active');
  const p=seatOf(t,userId);if(p<0||p!==t.turn)fail('It is not your turn');
  const s=t.seats[p],owe=toCall(t,s),at=Date.now();
  // A timed-out player checks when checking is free, and folds otherwise.
  if(automatic&&type==='fold'&&owe===0)type='check';
  if(type==='call'&&owe===0)type='check';
  if(type==='fold'){rec(t,p,automatic?'AUTO-FOLD':'FOLD');s.folded=true;s.acted=true;s.lastAction={type:automatic?'AUTO-FOLD':'FOLD',at};visual(t,'fold',{position:p,userId});event(t,`${s.username} ${automatic?'folds automatically (no action)':'folds'}`);}
  else if(type==='check'){if(owe)fail('You cannot check: there is a bet to call');rec(t,p,automatic?'AUTO-CHECK':'CHECK');s.acted=true;s.actedAt=t.currentBet;s.lastAction={type:automatic?'AUTO-CHECK':'CHECK',at};visual(t,'check',{position:p,userId});event(t,`${s.username} ${automatic?'checks automatically (no action)':'checks'}`);}
  else if(type==='call'){const n=Math.min(owe,s.stack);commit(t,s,n);rec(t,p,'CALL',n,s.allIn?{allIn:true}:{});s.acted=true;s.actedAt=t.currentBet;s.lastAction={type:s.allIn?'ALL-IN':'CALL',amount:clean(n),at};visual(t,'bet',{position:p,userId,amount:clean(n),label:s.lastAction.type});event(t,`${s.username} calls ${eur(n)}${s.allIn?' · all-in':''}`);}
  else if(type==='raise'){
   if(!canRaise(t,s))fail(s.acted?'Betting was not reopened after an incomplete all-in':'You do not have enough chips to raise');
   const target=money(amount),max=maxRaiseTo(t,s),opening=t.currentBet===0;
   if(Number.isSafeInteger(target)&&target>max&&target<=s.roundBet+s.stack)fail(`Pot limit: the maximum ${opening?'bet':'raise'} is ${eur(max)}`);
   if(!Number.isSafeInteger(target)||target<=t.currentBet||target>max)fail('The bet amount is invalid');
   const increment=target-t.currentBet;
   if(increment<t.minRaise&&target!==s.roundBet+s.stack)fail(`${opening?'The minimum bet':'The minimum raise'} is ${eur(t.currentBet+t.minRaise)}`);
   const n=target-s.roundBet;commit(t,s,n);rec(t,p,opening?'BET':'RAISE',n,{to:clean(target),...(s.allIn?{allIn:true}:{})});
   // Only a full raise reopens the betting and sets the next minimum raise.
   if(increment>=t.minRaise){t.minRaise=increment;for(const o of t.seats)if(actionable(o))o.acted=false;}
   t.currentBet=target;s.acted=true;s.actedAt=target;t.lastAggressor=p;
   s.lastAction={type:s.allIn?'ALL-IN':opening?'BET':'RAISE',amount:clean(target),at};visual(t,'bet',{position:p,userId,amount:clean(n),label:s.lastAction.type});
   event(t,`${s.username} ${opening?'bets':'raises to'} ${eur(target)}${s.allIn?' · all-in':''}`);
  }
  else fail('Invalid action');
  if(automatic){if(s.lastTimeoutHand!==t.hand){s.inactiveHands=(s.inactiveHands||0)+1;s.lastTimeoutHand=t.hand;}}else{s.inactiveHands=0;s.lastTimeoutHand=null;s.lastSeen=Date.now();}
  progress(t);save();
 }

 function sit(t,u,position,buyin,allTables){
  if(u.role!=='USER')fail('Only players can play',403);
  if(t.seats.some(s=>s?.userId===u.id))fail('You are already seated at this table');
  if(allTables.filter(room=>room.seats.some(s=>s?.userId===u.id)).length>=MAX_TABLES)fail(`You can play at most ${MAX_TABLES} tables at the same time`);
  // While a seat is held for the waiting list, the last free seat is kept for that player.
  if(t.waitOffer&&t.waitOffer.until>Date.now()&&t.waitOffer.userId!==u.id&&t.seats.filter(s=>!s).length<=1)fail('This seat is held for the next player on the waiting list');
  const pos=Number(position),amount=money(buyin),limits=buyinLimits(t);
  if(!Number.isInteger(pos)||pos<0||pos>=t.seats.length||t.seats[pos])fail('That seat is taken');
  if(!Number.isSafeInteger(amount)||amount<limits.min||amount>limits.max||u.balance<amount)fail(`Invalid buy-in (${eur(limits.min)}–${eur(limits.max)})`);
  u.balance-=amount;u.tableExit=null;
  // Joining a running game requires a live big blind before the first hand.
  const running=t.hand>0&&t.seats.filter(s=>eligible(t,s)).length>=2;
  t.seats[pos]={id:u.id,userId:u.id,username:u.username,isBot:!!u.isBot,...(u.avatar?{avatar:u.avatar}:{}),position:pos,stack:amount,cards:[],inHand:false,folded:false,allIn:false,committed:0,roundBet:0,acted:false,actedAt:0,inactiveHands:0,lastTimeoutHand:null,mustPost:running,sittingOut:false,lastSeen:Date.now(),timeBank:TIME_BANK_START};
  if(t.waitlist?.length){t.waitlist=t.waitlist.filter(w=>w.userId!==u.id);if(t.waitOffer?.userId===u.id)t.waitOffer=null;offerNext(t);}
  db.ledger.push({id:uid(),type:'BUY_IN',from:u.id,tableId:t.id,amount,time:Date.now()});event(t,`${u.username} sat down in seat ${pos+1}${LIVE.includes(t.phase)?' · plays from the next hand':''}`);save();
 }

 // Leaving during a hand folds the cards now and cashes out at settlement.
 function leave(t,u){
  const i=seatOf(t,u.id);if(i<0)fail('You are not seated at this table');const s=t.seats[i];
  if(!LIVE.includes(t.phase)||!s.inHand){cashOutSeat(t,i,'LEFT');save();return {ok:true,pending:false};}
  s.leaveAfterHand=true;
  if(!s.folded&&!s.allIn){if(t.turn===i)act(t,u.id,'fold');else{rec(t,i,'FOLD',null,{left:true});s.folded=true;s.acted=true;s.lastAction={type:'FOLD',at:Date.now()};visual(t,'fold',{position:i,userId:u.id});event(t,`${s.username} folds and leaves`);if(t.seats.filter(inHand).length===1)finish(t,false);}}
  save();return {ok:true,pending:!!t.seats[i]};
 }

 function rebuy(t,u,value){
  const s=t.seats[seatOf(t,u.id)];if(!s)fail('You are not seated at this table');
  if(LIVE.includes(t.phase)&&s.inHand)fail('Chips can only be added between hands');
  if(s.rebuyDeadline&&Date.now()>=s.rebuyDeadline)fail('The rebuy time has expired');
  const amount=money(value),max=buyinLimits(t).max;
  if(!Number.isSafeInteger(amount)||amount<=0||amount>u.balance||s.stack+amount>max||s.stack+amount<t.bb)fail('Invalid amount or not enough credit');
  u.balance-=amount;s.stack+=amount;delete s.rebuyDeadline;delete s.rebuyAvailableAt;db.ledger.push({id:uid(),type:'REBUY',from:u.id,tableId:t.id,amount,time:Date.now()});save();
 }

 function markAway(t,s,reason){
  if(!s||s.sittingOut)return;s.sittingOut=true;s.autoSitOut=true;s.sitOutSince=Date.now();s.awayHand=t.hand;
  event(t,`${s.username} ${reason||'disconnected'} · no cards until they return`);save();
 }
 // A returning player only posts to re-enter if hands were dealt without them.
 function comeBack(t,s){
  if(s.timedOut){s.autoSitOut=false;return;}   // a timed-out player returns only by choice
  s.sittingOut=false;s.autoSitOut=false;delete s.sitOutSince;s.inactiveHands=0;s.lastTimeoutHand=null;
  s.mustPost=t.hand>(s.awayHand??t.hand)&&t.seats.filter(o=>o!==s&&eligible(t,o)).length>=2;
  event(t,`${s.username} is back in the game`);save();
 }
 // The tab was closed: if the player is not back within 5 seconds (a reload is),
 // the normal away protection takes over. A lost connection is given longer.
 function away(t,u,graceMs=5000){const s=t.seats[seatOf(t,u.id)];if(s&&!s.sittingOut)s.lastSeen=Math.min(s.lastSeen??Date.now(),Date.now()-AWAY_MS+graceMs);}

 function sitOut(t,u,value){
  const s=t.seats[seatOf(t,u.id)];if(!s)fail('You are not seated at this table');
  if(value){if(!s.sittingOut){s.sittingOut=true;s.sitOutSince=Date.now();event(t,`${s.username} sits out`);}}
  else if(s.sittingOut){s.sittingOut=false;s.autoSitOut=false;s.timedOut=false;delete s.sitOutSince;s.inactiveHands=0;s.lastTimeoutHand=null;s.mustPost=t.seats.filter(o=>o!==s&&eligible(t,o)).length>=2;event(t,`${s.username} returned to the game`);}
  save();
 }

 // After the hand a player may voluntarily show cards that were not tabled.
 function show(t,u){
  const s=t.seats[seatOf(t,u.id)];if(!s||t.phase!=='finished'||!t.lastResult||!s.cards.length)fail('There are no cards to show');
  if(!t.lastResult.shown.includes(s.id)){t.lastResult.shown.push(s.id);event(t,`${s.username} shows ${s.cards.map(cardText).join(' ')}`);}
 }

 function useTimeBank(t,u){
  const i=seatOf(t,u.id),s=t.seats[i];if(!s||i!==t.turn||!LIVE.includes(t.phase))fail('It is not your turn');
  const add=Math.min(TIME_BANK_CHUNK,s.timeBank||0);if(add<=0)fail('Your time bank is used up');
  s.timeBank-=add;t.deadline+=add;event(t,`${s.username} uses ${Math.round(add/1000)} seconds of time bank`);save();
 }

 function chat(t,u,text){
  if(u.mutedUntil>Date.now())fail('You cannot write in chat for now. You were muted by your manager.',403);
  const message=String(text||'').replace(/\s+/g,' ').trim().slice(0,200);if(!message)fail('The message is empty');
  t.chatTimes??={};if(Date.now()-(t.chatTimes[u.id]||0)<1200)fail('Wait a moment before your next message');t.chatTimes[u.id]=Date.now();
  t.chat.push({id:++t.chatSeq,user:u.username,text:message,at:Date.now()});t.chat=t.chat.slice(-CHAT_LIMIT);
 }

 function buyinLimits(t){return {min:t.bb*10,max:t.bb*100};}

 // chatSince: the viewer sees only the messages written since it opened the table.
 function snapshot(t,userId,seen=true,chatSince=0){
  const present=seen&&t.seats.find(s=>s?.userId===userId);if(present){present.lastSeen=Date.now();if(present.autoSitOut)comeBack(t,present);}
  const mine=t.seats.find(s=>s?.userId===userId),shown=new Set(t.phase==='finished'?t.lastResult?.shown||[]:t.runout?t.seats.filter(inHand).map(s=>s.id):[]);
  const game=gameOf(t),myScore=mine?.inHand&&mine.cards.length>=2&&t.board.length>=3?evaluateHand(game,mine.cards,t.board):null;
  const ready=t.seats.filter(s=>eligible(t,s)).length;
  const result=t.lastResult;
  return {
   myHandRank:myScore?rankNames[myScore[0]]:null,myHandScore:myScore,myCards:mine?.cards||[],
   visualEvents:t.visualEvents,
   nextHandAt:['waiting','finished'].includes(t.phase)&&ready>=2?Math.max(t.lastActionAt+BETWEEN_HANDS_MS,Date.now()):null,
   legalActions:{canRaise:!!mine&&canRaise(t,mine),isBet:t.currentBet===0,toCall:clean(mine?toCall(t,mine):0),minRaiseTo:clean(t.currentBet+t.minRaise),maxRaiseTo:clean(mine?maxRaiseTo(t,mine):0),potLimit:game==='omaha'},
   serverNow:Date.now(),actionDeadline:t.turn>=0?t.deadline:null,actionDuration:t.turn>=0?t.deadline-t.turnStartedAt:ACTION_MS,runout:!!t.runout,timeBank:Math.floor((mine?.timeBank||0)/1000),chat:chatSince?(t.chat||[]).filter(m=>m.at>=chatSince):t.chat,
   waitlist:waitInfo(t,userId),
   rebuyAvailableAt:mine?.rebuyAvailableAt||null,rebuyDeadline:mine?.rebuyDeadline||null,
   sittingOut:!!mine?.sittingOut,timedOut:!!mine?.timedOut,leaving:!!mine?.leaveAfterHand,mustPost:!!mine?.mustPost,
   canShow:!!mine&&t.phase==='finished'&&!!result&&mine.cards.length>0&&!shown.has(mine.id),
   id:t.id,name:t.name,game,color:t.color||null,sb:clean(t.sb),bb:clean(t.bb),phase:t.phase,hand:t.hand,button:t.button,sbPos:t.sbPos,bbPos:t.bbPos,turn:t.turn,board:t.board,pot:clean(t.pot),currentBet:clean(t.currentBet),minRaise:clean(t.minRaise),
   pots:LIVE.includes(t.phase)?livePots(t).map(p=>({amount:clean(p.amount),eligible:p.eligible})):[],
   restarting:!canDeal(),
   seats:t.seats.map((s,i)=>s?{inactiveHands:s.inactiveHands||0,lastAction:s.lastAction||null,id:s.id,position:i,username:s.username,avatar:s.avatar||null,stack:clean(s.stack),bet:clean(s.roundBet),folded:s.folded,allIn:s.allIn,inHand:s.inHand,sittingOut:!!s.sittingOut,leaving:!!s.leaveAfterHand,waiting:!s.inHand&&!s.sittingOut,cardCount:s.cards.length,cards:s.userId===userId||shown.has(s.id)?s.cards:[],isMe:s.userId===userId}:null),
   events:t.events.slice(0,30),
   lastResult:result?{...Object.fromEntries(Object.entries(result).filter(([k])=>!['totalRake','rakeContributions'].includes(k))),payments:Object.fromEntries(Object.entries(result.payments).map(([k,v])=>[k,clean(v)])),pots:result.pots.map(p=>({...Object.fromEntries(Object.entries(p).filter(([k])=>k!=='rake')),amount:clean(p.amount)}))}:null
  };
 }

 // Timers are authoritative even when the browser disconnects.
 function tickTable(t,now=Date.now()){
  let changed=false;
  const real=Date.now();
  if(t.waitOffer&&now>=t.waitOffer.until){offerNext(t,now);changed=true;}
  for(let i=0;i<t.seats.length;i++){const s=t.seats[i];if(!s)continue;const idle=!s.inHand||!LIVE.includes(t.phase);
   if(!s.sittingOut&&real-(s.lastSeen??real)>=AWAY_MS){markAway(t,s);changed=true;}
   if(s.autoSitOut&&real-s.sitOutSince>=AWAY_CASHOUT_MS&&idle){cashOutSeat(t,i,'DISCONNECTED');changed=true;continue;}
   if(s.rebuyDeadline&&now>=s.rebuyDeadline&&idle){cashOutSeat(t,i,'REBUY_EXPIRED');changed=true;}
   else if(s.sittingOut&&now-s.sitOutSince>=SIT_OUT_MS&&idle){cashOutSeat(t,i,'SIT_OUT');changed=true;}
   else if(t.phase==='waiting'){s.idleSince??=now;const waitingBot=s.isBot&&findUser(s.userId)?.bot?.enabled&&findUser(s.userId)?.bot?.waitForPlayers;if(!waitingBot&&now-s.idleSince>=IDLE_TABLE_MS){cashOutSeat(t,i,'IDLE_TABLE');changed=true;}}
   else delete s.idleSince;}
  if(LIVE.includes(t.phase)){if(changed)save();if(t.runout){if(now>=t.runout.at){runoutStep(t,now);save();}return;}// A player who just lost the connection still gets AWAY_GRACE_MS of their turn to come back.
  if(t.turn>=0&&(now>=t.deadline||t.seats[t.turn].autoSitOut&&now-t.turnStartedAt>=AWAY_GRACE_MS))act(t,t.seats[t.turn].userId,'fold',undefined,true);return;}
  if(now-t.lastActionAt>=BETWEEN_HANDS_MS){if(t.seats.some(s=>(s?.inactiveHands||0)>=INACTIVE_HANDS)){removeInactive(t);changed=true;}if(t.seats.filter(s=>eligible(t,s)).length>=2){startHand(t);changed=true;}else if(t.phase==='finished'||t.board.length||t.seats.some(s=>s?.cards.length)){clearTable(t);changed=true;}}
  if(changed)save();
 }

 // ---- Center inspection: the whole table, every hole card, live win chances ----
 // Win chances are recomputed only when the board or the players in the hand
 // change: exact on the turn/river, sampled earlier. The work runs in small
 // chunks between other events so no table ever waits for it.
 const equityJobs=new WeakMap();
 function equity(t){
  const game=gameOf(t),live=t.seats.filter(s=>inHand(s)&&s.cards.length>=2);if(live.length<2)return {};
  const key=t.hand+'|'+t.board.join('')+'|'+live.map(s=>s.id).join();let job=equityJobs.get(t);
  if(job?.key!==key){
   const known=new Set([...t.board,...t.seats.flatMap(s=>s?.cards||[])]),rest=[];for(const su of suits)for(const r of ranks)if(!known.has(r+su))rest.push(r+su);
   const need=5-t.board.length,boards=need===0?[[]]:need===1?rest.map(c=>[c]):Array.from({length:game==='omaha'?(need===2?120:60):need===2?250:150},()=>{const pick=new Set();while(pick.size<need)pick.add(rest[Math.floor(Math.random()*rest.length)]);return [...pick];});
   job={key,value:job?.value&&job.hand===t.hand?job.value:{},hand:t.hand,ready:false};equityJobs.set(t,job);
   const players=live.map(s=>({id:s.id,cards:s.cards})),board=[...t.board],share=Object.fromEntries(players.map(p=>[p.id,0]));let i=0;
   const step=()=>{if(equityJobs.get(t)!==job)return;for(const end=Math.min(boards.length,i+Math.max(2,Math.floor(40/players.length)));i<end;i++){const full=[...board,...boards[i]];let best=null,winners=[];for(const p of players){const v=evaluateHand(game,p.cards,full),c=best?compare(v,best):1;if(c>0){best=v;winners=[p.id];}else if(c===0)winners.push(p.id);}for(const id of winners)share[id]+=1/winners.length;}
    if(i<boards.length)return setImmediate(step);job.value=Object.fromEntries(Object.entries(share).map(([id,n])=>[id,Math.round(n/boards.length*1000)/10]));job.ready=true;onEquity();};
   setImmediate(step);
  }
  return job.ready?job.value:Object.fromEntries(Object.keys(job.value).filter(id=>live.some(s=>s.id===id)).map(id=>[id,null]));
 }
 function inspect(t){
  const eq=LIVE.includes(t.phase)||t.runout?equity(t):{};
  return {id:t.id,name:t.name,game:gameOf(t),sb:clean(t.sb),bb:clean(t.bb),phase:t.phase,hand:t.hand,board:t.board,pot:clean(t.pot),currentBet:clean(t.currentBet),turn:t.turn,button:t.button,sbPos:t.sbPos,bbPos:t.bbPos,deadline:t.turn>=0?t.deadline:null,runout:!!t.runout,
   seats:t.seats.map((s,i)=>s?{position:i,userId:s.userId,username:s.username,bot:!!s.isBot,stack:clean(s.stack),bet:clean(s.roundBet),committed:clean(s.committed),cards:s.cards,inHand:!!s.inHand,folded:!!s.folded,allIn:!!s.allIn,sittingOut:!!s.sittingOut,lastAction:s.lastAction||null,
    made:s.cards.length>=2&&t.board.length>=3?rankNamesSq[bestHand(gameOf(t),s.cards,t.board).rank]:null,equity:eq[s.id]??null}:null),
   result:t.phase==='finished'&&t.lastResult?{winnerIds:t.lastResult.winnerIds,payments:Object.fromEntries(Object.entries(t.lastResult.payments).map(([k,v])=>[k,clean(v)])),rake:clean(t.lastResult.totalRake||0)}:null,
   events:t.events.slice(0,8)};
 }

 return {joinWaitlist,leaveWaitlist,waitInfo,makeTable,startHand,act,sit,leave,rebuy,sitOut,away,show,useTimeBank,chat,snapshot,tickTable,cashOutSeat,buyinLimits,inspect};
}
