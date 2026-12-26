import {STAFF,rakeReport,revenueReport,pct,isUnder} from './rake.js';
import {createBots,workerDecider} from './bots.js';
import {createCenb,cenbDocument} from './cenb.js';
import {seoResponse,seoFingerprint,indexNowBody} from './seo.js';
import {createPayments} from './payments.js';
import {createCenter,period,dayStart} from './center.js';
import {openStore} from './store.js';
import {seatedFromSameDevice,descendants,recordSeen,sharedGroups,pairSignals,handSummaryFor,handFor,SIGNALS} from './security.js';
import {Worker} from 'node:worker_threads';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {TABLE_SIZES,createEngine,LIVE,fail,MAX_TABLES} from './game.js';
import {seedCatalog} from './table-catalog.js';import {centerFunds,creditCreated} from './credit.js';import {createDbEditor,EDIT_RULES} from './db-edit.js';
import {avatarExists} from './public/avatars.js';
import {sendMail,mailConfigured,codeMail,existingMail} from './mailer.js';
const ROOT=path.dirname(fileURLToPath(import.meta.url));const SAVE=process.env.STATE_FILE||path.join(ROOT,'data','state.json');const PORT=Number(process.env.PORT||3000);const uid=()=>crypto.randomUUID();const money=n=>Math.round(Number(n)*100);const clean=n=>Math.round(n)/100;const secret=()=>crypto.randomBytes(28).toString('hex');const hash=(p,s)=>crypto.scryptSync(p,s,64).toString('hex');const config={minBuyin:2000,maxBuyin:100000};
// A fresh database never uses a known password: CENTER_PASSWORD, or a random one
// that is printed once in the server log.
const DB_FILE=process.env.DB_FILE||path.join(path.dirname(SAVE),'klor.db'),HANDS_FILE=process.env.HANDS_FILE||path.join(path.dirname(SAVE),'hands.jsonl');
export const store=openStore(DB_FILE);export const currentDb=()=>db;store.claim();
let db=store.load();
if(!db){const moved=store.importFiles(SAVE,HANDS_FILE);if(moved){db=store.load();console.log(`[Suprem Poker] Moved to SQLite (${DB_FILE}): ${db.users.length} accounts, ${db.ledger.length} transactions, ${moved.hands} hands${moved.skipped?`, ${moved.skipped} damaged hand lines skipped`:''}. The old files were left untouched.`);}}
// The centre's username on a fresh database: CENTER_USER, or "center".
if(!db){const salt=secret(),initial=process.env.CENTER_PASSWORD||crypto.randomBytes(9).toString('base64url'),centerName=/^[a-zA-Z0-9_]{3,24}$/.test(process.env.CENTER_USER||'')?process.env.CENTER_USER:'center';if(!process.env.CENTER_PASSWORD)console.log(`[Suprem Poker] New database at ${DB_FILE}. Temporary "${centerName}" password: ${initial}`);else console.log(`[Suprem Poker] New database at ${DB_FILE} ("${centerName}" password from CENTER_PASSWORD).`);db={users:[{id:'center',username:centerName,role:'CENTER',parentId:null,salt,passHash:hash(initial,salt),balance:1000000*100}],rakePercent:5,ledger:[],tables:[],nextTable:2};store.commit(db);}
// Recover escrowed table stacks after a process restart.
delete db.rakeCap;
for(const seat of db.escrow||[]){const user=db.users.find(u=>u.id===seat.userId);if(user)user.balance+=seat.amount;}db.escrow=[];
let saveFailed=false,draining=false,replaced=false,lastError=null,maintenance=false;
const LOW_DISK=1e9,TICK_FAIL_ALERT=20;
const noteError=(where,err)=>{lastError={where,message:String(err?.message||err).slice(0,160),at:Date.now()};console.error(`[Suprem Poker] ${where}:`,err);};
// A timer must never stop the server: one failing job is logged and the rest go on.
const guarded=(where,fn)=>()=>{try{fn();}catch(err){noteError(where,err);}};
export const runtime=new Map();const tokens=new Map();const rakeClients=new Map();const tableSubs=new Map(),inspectSubs=new Map();let pushQueued=false;const save=()=>{if(replaced)return;db.escrow=[...runtime.values()].flatMap(t=>t.seats.filter(Boolean).map(s=>({userId:s.userId,amount:s.stack+(LIVE.includes(t.phase)?s.committed:0)})));try{store.commit(db);saveFailed=false;}catch(err){saveFailed=true;console.error('[Suprem Poker] state not saved',err.message);}queuePush();};
const engine=createEngine({db,save,onSettle:()=>publishRake(),onEquity:()=>queuePush(),onHand:h=>recordHand(h),canDeal:()=>!draining&&!saveFailed&&!maintenance});
// Hand history: every finished hand is one row of its own, stored as it finishes.
function recordHand(h){h.id=db.handSeq=(db.handSeq||0)+1;try{botManager?.onHand(h);}catch(err){console.error('[Suprem Poker] bots',err);}try{store.addHand(h);}catch(err){console.error('[Suprem Poker] hand history not saved',err);}}
const handSummary=h=>({id:h.id,at:h.startedAt,table:h.table,tableId:h.tableId,game:h.game,hand:h.hand,sb:h.sb,bb:h.bb,players:h.players.map(p=>p.username),bots:h.players.filter(p=>p.bot).map(p=>p.username),board:h.board,pot:h.pot,rake:h.rake,winners:h.winners,showdown:h.showdown});
function listHands(body){const filter={table:body.table?String(body.table):'',player:String(body.player||'').trim().toLowerCase(),from:Number(body.from)||0,to:Number(body.to)||Infinity,before:Number(body.before)||Infinity},limit=Math.max(1,Math.min(200,Number(body.limit)||50)),rows=store.listHands(filter,limit+1);return {hands:rows.slice(0,limit).map(handSummary),more:rows.length>limit,total:db.handSeq||0};}
// Each table has a felt colour (#rrggbb); the whole table design is derived from it.
const DEFAULT_COLOR='#1f9d6b',validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const GAME_TYPES=['holdem','omaha'];
// Nobody seated or waiting, no hand running and no house player assigned to it.
const tableIdle=t=>!t.seats.some(Boolean)&&['waiting','finished'].includes(t.phase)&&!t.waitlist?.length&&!t.waitOffer&&!db.users.some(x=>x.isBot&&x.bot?.enabled&&x.bot.tableId===t.id);
const makeTable=(id,name,sb,bb,color,game,size)=>{const t=engine.makeTable(id,name,sb,bb,GAME_TYPES.includes(game)?game:'holdem',size);t.color=validColor(color)?color.toLowerCase():DEFAULT_COLOR;runtime.set(t.id,t);return t;};
if(!db.tables.length)db.tables=[{id:'1',name:'Emerald One',sb:100,bb:200}];
// TABLE_CATALOG=off keeps the tables as they are (used by the tests).
const catalogBefore=db.tableCatalog||0,seeded=process.env.TABLE_CATALOG==='off'?0:seedCatalog(db);if((db.tableCatalog||0)!==catalogBefore){console.log(`[Suprem Poker] Table catalog v${db.tableCatalog}: ${seeded} tables opened, ${db.tables.length} in all.`);try{store.commit(db);}catch(err){console.error('[Suprem Poker] tables not saved yet',err.message);}}
for(const t of db.tables)makeTable(t.id,t.name,t.sb,t.bb,t.color,t.game,t.size);
// New players register by email and land under the one agent the centre chose.
for(const a of db.users)delete a.inviteCode;
// Profile pictures that no longer exist (the older drawn avatars): cleared, and the player is
// offered the picture list again at the next sign-in.
for(const a of db.users)if(a.avatar&&!avatarExists(a.avatar)){delete a.avatar;a.avatarAsked=false;}
save();
// Sessions end after SESSION_IDLE_MS without any request (closed tab) and after
// SESSION_MAX_MS at most. One account has one session: a new login signs out the old one.
const SESSION_IDLE_MS=Number(process.env.SESSION_IDLE_MS||30*60000),SESSION_MAX_MS=Number(process.env.SESSION_MAX_MS||12*3600000);
const endReasons=new Map();
// Sessions are kept by a hash of the token, in memory and in the database, so a restart
// signs nobody out and the database cannot be used to sign in.
const tokenKey=token=>crypto.createHash('sha256').update(String(token)).digest('hex');
const storeTry=fn=>{try{return fn();}catch(err){console.error('[Suprem Poker] session not saved',err.message);}};
function openSession(userId,ip){const token=secret(),now=Date.now(),s={userId,created:now,lastSeen:now,storedAt:now,ip};tokens.set(tokenKey(token),s);storeTry(()=>store.putSession(tokenKey(token),s));return token;}
function endKey(key,reason){const s=tokens.get(key);if(!s)return;tokens.delete(key);storeTry(()=>store.delSession(key));if(reason){endReasons.set(key,reason);if(endReasons.size>5000)endReasons.delete(endReasons.keys().next().value);}for(const [client,t] of rakeClients)if(tokenKey(t)===key){client.end();rakeClients.delete(client);}}
const endSession=(token,reason)=>endKey(tokenKey(token),reason);
function endUserSessions(userId,reason,except){const keep=except&&tokenKey(except);for(const [key,s] of tokens)if(s.userId===userId&&key!==keep)endKey(key,reason);}
for(const [key,s] of store.sessions()){if(Date.now()-s.lastSeen>SESSION_IDLE_MS||Date.now()-s.created>SESSION_MAX_MS)store.delSession(key);else tokens.set(key,s);}
const sessionUser=key=>{const s=tokens.get(key);if(!s)return null;const now=Date.now();if(now-s.lastSeen>SESSION_IDLE_MS||now-s.created>SESSION_MAX_MS){endKey(key,'Your session has ended. Please sign in again.');return null;}s.lastSeen=now;if(now-(s.storedAt||0)>60000){s.storedAt=now;storeTry(()=>store.putSession(key,s));}const u=db.users.find(u=>u.id===s.userId);if(!u||u.blocked){endKey(key,'This account is blocked.');return null;}return u;};
const me=token=>sessionUser(tokenKey(token));
setInterval(guarded('sessions',()=>{for(const key of [...tokens.keys()])sessionUser(key);}),60000).unref();
// Failed sign-ins are limited per address and account: 5 tries, then 15 minutes' wait.
const loginFails=new Map();const LOGIN_LIMIT=5,LOGIN_LOCK_MS=15*60000;
// The same account from any address: 20 wrong passwords in 15 minutes pause its sign-in for
// 15 minutes. The address a browser reports can be faked, so this limit does not depend on it.
const accountFails=new Map(),ACCOUNT_LIMIT=20;
// Registration attempts per address: 10 per hour.
const registerTries=new Map();const REGISTER_LIMIT=10,REGISTER_WINDOW_MS=3600000;
// Sign-up codes live only in memory and only as a keyed hash: a restart means asking for a new one.
export const mailer={send:sendMail};
const otps=new Map(),OTP_KEY=crypto.randomBytes(32),OTP_MS=600000,OTP_RESEND_MS=60000,OTP_TRIES=5,OTP_SENDS=5,OTP_WINDOW_MS=3600000;
const otpHash=(email,code)=>crypto.createHmac('sha256',OTP_KEY).update(email+':'+code).digest();
const signupAgent=()=>db.users.find(x=>x.id===db.signupAgentId&&x.role==='AGENT'&&!x.blocked);
function signupDetails(body){const username=String(body.username||'').trim(),password=String(body.password||''),email=String(body.email||'').trim().toLowerCase();
 if(body.adult!==true)fail('You must be 18 or older to register.');if(!/^[a-zA-Z0-9_]{3,24}$/.test(username))fail('Username: 3–24 characters, letters, numbers or _');if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Enter a valid email address');if(!strongEnough(password))fail(PASSWORD_RULE);
 const agent=signupAgent();if(!agent)fail('Registration is closed right now. Please try again later.',503);
 if(db.users.some(x=>x.username.toLowerCase()===username.toLowerCase()))fail('That username is taken');return {username,password,email,agent};}
const clientIp=req=>String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress||'';
const samePassword=(user,password)=>{const a=Buffer.from(hash(password,user.salt),'hex'),b=Buffer.from(user.passHash,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b);};
// Sign-in checks the password off the main thread, so many players signing in at once never pause the tables.
const samePasswordAsync=(user,password)=>new Promise(ok=>crypto.scrypt(password,user.salt,64,(err,key)=>{if(err||!user.passHash)return ok(false);const b=Buffer.from(user.passHash,'hex');ok(key.length===b.length&&crypto.timingSafeEqual(key,b));}));
// Any password is accepted (at least one character); 256 at most, so a huge text cannot keep
// the server busy hashing it.
const strongEnough=p=>typeof p==='string'&&p.length>=1&&p.length<=256;
const PASSWORD_RULE='Enter a password.';
function leaveAllTables(user,reason){for(const t of runtime.values())if(t.seats.some(s=>s?.userId===user.id)){try{engine.leave(t,user);}catch{}}}const roleCheck=(u,...roles)=>{if(!roles.includes(u.role))fail('Forbidden',403);};const childOf=(u,p)=>u.parentId===p.id;
// A player who registered alone holds their own money: only the centre manages that account.
// Their agent keeps the rake share and can see and mute them, but cannot touch wallet or login.
const manages=(u,x)=>u.role==='CENTER'?!x.isBot&&x.role!=='CENTER':!x.email&&childOf(x,u);
// Cash-out: the agent asks, and the money moves only when the player confirms.
const CASHOUT_MS=900000,pendingCashouts=()=>(db.cashouts||[]).filter(c=>c.expires>Date.now());
const cashoutFor=u=>{const c=pendingCashouts().find(x=>x.userId===u.id);return c?{id:c.id,amount:clean(c.cents),agent:db.users.find(x=>x.id===c.agentId)?.username||'Your agent',expires:c.expires}:null;};
const noCredit=u=>u.email?'Your credit is zero. Make a deposit to play.':'Your credit is zero. Contact your agent to add credit.';
// Revenue-share percentage for a new or existing admin/agent, within the parent's own.
function shareFor(parent,role,value,required=false){if(!STAFF.includes(role))return null;if(value===undefined||value===null||value===''){if(required)fail('Enter the percentage');return 0;}const n=Number(value);if(!Number.isFinite(n)||n<0||n>100)fail('The percentage must be 0–100%');const share=pct(n),limit=parent.role==='CENTER'?100:pct(parent.share);if(share>limit)fail(`The percentage cannot be higher than yours (${limit}%)`);return share;}
function stateFor(u){return {user:{id:u.id,username:u.username,role:u.role,parentId:u.parentId,balance:clean(u.balance),...(u.email?{direct:true,cashout:cashoutFor(u)}:{}),...(u.role==='USER'?{avatar:u.avatar||null,avatarAsked:!!u.avatarAsked}:{}),...(u.role==='AGENT'?{pendingCashouts:pendingCashouts().filter(c=>c.agentId===u.id).length}:{}),...(STAFF.includes(u.role)?{share:pct(u.share)}:{}),...(u.role==='CENTER'?{unlimited:true,created:clean(creditCreated(db)),circulation:clean(moneyNow()-u.balance)}:{}),},lastTableExit:u.tableExit||null,...(u.role!=='USER'?{rakePercent:db.rakePercent}:{}),seatedTableId:[...runtime.values()].find(t=>t.seats.some(s=>s?.userId===u.id))?.id||null,
 ...(u.role==='USER'?{myTables:[...runtime.values()].flatMap(t=>{const s=t.seats.find(x=>x?.userId===u.id);return s?[{id:t.id,name:t.name,game:t.game,stack:clean(s.stack),myTurn:LIVE.includes(t.phase)&&!t.runout&&t.turn>=0&&t.seats[t.turn]?.userId===u.id,deadline:t.turn>=0?t.deadline:null,sittingOut:!!s.sittingOut}]:[];}),waitlists:[...runtime.values()].flatMap(t=>{const w=engine.waitInfo(t,u.id);return w.position?[{tableId:t.id,name:t.name,position:w.position,count:w.count,offerUntil:w.offerUntil}]:[];}),maxTables:MAX_TABLES}:{}),minBuyin:clean(config.minBuyin),maxBuyin:clean(config.maxBuyin),tables:[...runtime.values()].map(t=>{const l=engine.buyinLimits(t);return {id:t.id,name:t.name,game:t.game,size:t.seats.length,color:t.color,sb:clean(t.sb),bb:clean(t.bb),players:t.seats.filter(Boolean).length,waiting:(t.waitlist||[]).length,...(u.role==='CENTER'?{bots:t.seats.filter(s=>s?.isBot).length}:{}),minBuyin:clean(l.min),maxBuyin:clean(l.max),phase:t.phase,hand:t.hand};})};}
// The rake wallet: what each administrator, manager and agent earned from the rake is kept apart
// from its credit. Only the member directly above takes it (the centre for an administrator): the
// amount becomes that member's credit (it paid its subordinate for the rake in cash).
const tiraneDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Tirane',year:'numeric',month:'2-digit',day:'2-digit'});
// What each member earned (in all and today) is summed once and then kept up to date with the new
// ledger entries only: the rake report is sent after every hand, so it must not read the whole history.
const earnedCache={day:'',seen:0,all:new Map(),today:new Map(),collects:[],shares:new Map()};
function earnedNow(){const today=tiraneDay.format(Date.now());const add=x=>{if(x.type==='RAKE')for(const s of x.shares||[]){earnedCache.all.set(s.userId,(earnedCache.all.get(s.userId)||0)+s.amount);(earnedCache.shares.get(s.userId)||earnedCache.shares.set(s.userId,[]).get(s.userId)).push([x.time,s.amount]);if(tiraneDay.format(x.time)===today)earnedCache.today.set(s.userId,(earnedCache.today.get(s.userId)||0)+s.amount);}else if(x.type==='RAKE_COLLECT')earnedCache.collects.push(x);};
 if(earnedCache.day!==today||earnedCache.seen>db.ledger.length){Object.assign(earnedCache,{day:today,all:new Map(),today:new Map(),collects:[],shares:new Map()});for(const x of store.olderLedgerOf?store.olderLedgerOf(['RAKE','RAKE_COLLECT']):withOldRake().ledger.slice(0,-db.ledger.length||undefined))add(x);earnedCache.seen=0;}
 for(;earnedCache.seen<db.ledger.length;earnedCache.seen++)add(db.ledger[earnedCache.seen]);return earnedCache;}
// Before the rake wallet existed, a member's share went straight to its credit. What went to the wallet
// is the wallet now plus what the member above already took from it; counting back from the newest
// share until that sum is reached gives the moment the wallet began for this member. Shares before it
// went to credit.
function walletSince(E,user){let left=(user.rakeWallet||0)+E.collects.filter(x=>x.from===user.id).reduce((n,x)=>n+x.amount,0);const list=E.shares.get(user.id)||[];
 if(left<=0)return Infinity;for(let i=list.length-1;i>=0;i--){left-=list[i][1];if(left<=0)return list[i][0];}return 0;}
function rakeWalletInfo(u,P=null,ledger=null){const E=earnedNow();let earned=E.all,earnedToday=E.today,collected=E.collects.filter(x=>x.from===u.id||x.to===u.id);
 const toCredit=user=>{const since=walletSince(E,user);return (E.shares.get(user.id)||[]).filter(([t])=>t<since&&(!P||t>=P.since&&t<P.until)).reduce((n,[,a])=>n+a,0);};
 // A chosen period: what was earned and taken in it only.
 if(P){earned=new Map();for(const x of ledger)if(x.type==='RAKE')for(const s of x.shares||[])earned.set(s.userId,(earned.get(s.userId)||0)+s.amount);collected=collected.filter(x=>x.time>=P.since&&x.time<P.until);}
 const name=id=>db.users.find(x=>x.id===id)?.username||'—';
 return {wallet:clean(u.rakeWallet||0),earned:clean(earned.get(u.id)||0),toCredit:clean(toCredit(u)),earnedToday:clean(earnedToday.get(u.id)||0),canBeCollectedBy:u.role==='CENTER'?null:name(u.parentId),
  team:db.users.filter(x=>x.parentId===u.id&&STAFF.includes(x.role)&&!x.isBot).map(x=>({id:x.id,username:x.username,role:x.role,share:x.share??null,wallet:clean(x.rakeWallet||0),earned:clean(earned.get(x.id)||0),toCredit:clean(toCredit(x)),earnedToday:clean(earnedToday.get(x.id)||0)})).sort((a,b)=>b.wallet-a.wallet||a.username.localeCompare(b.username)),
  collected:collected.slice(-30).reverse().map(x=>({time:x.time,amount:clean(x.amount),from:name(x.from),to:name(x.to),mine:x.from===u.id}))};}
// body: a period (preset, or from/to as YYYY-MM-DD in Tirana time); none = all the rake kept.
function staffRakeReport(u,body={}){const P=body&&(body.preset||body.from||body.to)?period(body):null;let base=withOldRake();
 if(P)base={...base,ledger:base.ledger.filter(x=>x.time>=P.since&&x.time<P.until)};
 const r=rakeReport(base,u);return {...r,period:P?{from:P.from,to:P.to}:null,rakeWallet:rakeWalletInfo(u,P,P?base.ledger:null),total:clean(r.total),today:clean(r.today),legacyTotal:clean(r.legacyTotal),...(r.botTotal!=null?{botTotal:clean(r.botTotal),botToday:clean(r.botToday)}:{}),rows:r.rows.map(x=>({...x,amount:clean(x.amount),...(x.bot!=null?{bot:clean(x.bot)}:{})})),percent:db.rakePercent,serverNow:Date.now()};}
function publishRake(){for(const [res,token] of rakeClients){const u=me(token);if(!u||u.role==='USER'){res.end();rakeClients.delete(res);continue;}res.write('data: {"changed":true}\n\n');}}
// Older rake rows for reports: read once, kept while reports are in use, then released.
let oldRake=null,oldRakeTimer=null;
function withOldRake(){if(!oldRake)oldRake=store.olderRake();clearTimeout(oldRakeTimer);oldRakeTimer=setTimeout(()=>{oldRake=null;},120000);oldRakeTimer.unref();return oldRake.length?{...db,ledger:[...oldRake,...db.ledger]}:db;}
// Newest 100 entries a viewer may see; older ones are read in pages only if needed.
function ledgerFor(u){const view=x=>{if(u.role==='CENTER')return [x];if(x.type==='RAKE'){const s=x.shares?.find(s=>s.userId===u.id);return s?[{id:x.id,type:'COMMISSION',to:u.id,tableId:x.tableId,hand:x.hand,amount:s.amount,time:x.time}]:[];}return x.from===u.id||x.to===u.id?[x]:[];};let out=db.ledger.flatMap(view).slice(-100),before=Infinity;for(let page=0;out.length<100&&page<50;page++){const older=store.olderLedger(before);if(!older.rows.length)break;out=[...older.rows.flatMap(view),...out].slice(-100);before=older.seq;}return out.reverse().map(x=>({...x,amount:clean(x.amount)}));}
// ---- Activity log: every change staff make, written after it succeeded ----
let dbEditor=null;
const AUDITED=new Set(['rake','tables/create','tables/update','tables/delete','tables/color','users/create','users/password','users/status','users/share','users/mute','transfer','signup/agent','cashout/request','cashout/cancel','cashout/respond','maintenance','money/accept','moderation/resolve','bots/create','bots/configure','bots/status','bots/delete','bots/guard','bots/settings','crypto/settings','crypto/assign','crypto/ignore','crypto/withdrawal']);
const SECRET_FIELDS=new Set(['password','current','next','token','device']);
function audit(user,action,body,req,extra={}){try{const details=Object.fromEntries(Object.entries(body||{}).filter(([k])=>!SECRET_FIELDS.has(k)));const target=db.users.find(x=>x.id===body?.userId)?.username||runtime.get(String(body?.id??''))?.name||body?.username||body?.name||null;store.addAudit({at:Date.now(),actorId:user.id,actor:user.username,role:user.role,action,target,details:{...details,...extra},ip:clientIp(req)});}catch(err){console.error('[Suprem Poker] activity not logged',err.message);}}
// The value before the change, where it is worth showing.
function auditBefore(action,body){if(action==='rake')return {before:db.rakePercent};if(action==='users/share')return {before:pct(db.users.find(x=>x.id===body.userId)?.share)};if(action==='tables/update'){const t=db.tables.find(x=>x.id===String(body.id||''));return t?{before:{name:t.name,sb:clean(t.sb),bb:clean(t.bb),game:t.game}}:{};}return {};}
// ---- Things that need a person's attention ----
const inView=(u,target)=>u.role==='CENTER'||isUnder(db,target,u.id);
function analyse(days=30){return new Promise((resolve,reject)=>{const now=Date.now(),w=new Worker(new URL('./analysis-worker.js',import.meta.url),{workerData:{file:DB_FILE,since:now-days*86400000,day:now-86400000,minHands:SIGNALS.minHands}});w.unref();w.once('message',resolve);w.once('error',reject);});}
async function securityReport(days=30){const r=await analyse(days),totals=new Map(r.totals.map(t=>[t.id,t.hands]));return {days,signals:pairSignals(db.users,r.pairs,totals),sharedDevices:sharedGroups(db.users,'seenDevices'),sharedIps:sharedGroups(db.users,'seenIps'),limits:SIGNALS};}
// The attention list uses a result a few minutes old, refreshed in the background.
const ANALYSIS_MS=5*60000;let analysis=null,analysing=null;
export function refreshAnalysis(){if(analysing)return analysing;if(analysis&&Date.now()-analysis.at<ANALYSIS_MS)return Promise.resolve(analysis);analysing=analyse(30).then(r=>analysis={...r,at:Date.now()}).catch(err=>{noteError('analysis',err);return analysis;}).finally(()=>{analysing=null;});return analysing;}
function diskFree(){try{const s=fs.statfsSync(path.dirname(DB_FILE));return Number(s.bavail)*Number(s.bsize);}catch{return null;}}
function alertsFor(u){const out=[],add=(level,panel,text)=>out.push({level,panel,text}),day=Date.now()-86400000;
 const open=store.listReports('open').filter(r=>inView(u,r.target_id));if(open.length)add('warn','moderation',open.length+(open.length>1?' chat reports':' chat report')+' to review');
 for(const t of analysis?.today||[])if(t.net>=SIGNALS.bigWin){const p=db.users.find(x=>x.id===t.id);if(p&&!p.isBot&&inView(u,p.id))add('warn','reports',p.username+' won '+t.net.toFixed(2)+' € in 24 hours ('+t.hands+' hands)');}
 if(u.role==='CENTER'){const c=db.crypto||{},pending=(c.withdrawals||[]).filter(w=>w.status==='pending'),big=pending.filter(w=>w.cents/100>=SIGNALS.bigWithdrawal).length,unmatched=(c.unmatched||[]).filter(x=>!x.status||x.status==='open').length;
  if(pending.length)add(big?'high':'warn','crypto',pending.length+(pending.length>1?' withdrawals':' withdrawal')+' waiting'+(big?' · '+big+' large':''));if(unmatched)add('warn','crypto',unmatched+' crypto '+(unmatched>1?'transfers':'transfer')+' without a player');
  if(saveFailed)add('high','overview','Changes cannot be saved. Money actions are paused until saving works again. Check the server disk.');const free=diskFree();if(free!==null&&free<LOW_DISK)add('high','overview','Only '+Math.round(free/1e6)+' MB of disk space is left on the server.');
  for(const t of runtime.values())if((t.tickFails||0)>=TICK_FAIL_ALERT)add('high','inspect',t.name+' stopped with an error. Restart the server: chips return to the wallets.');
  if(lastError&&Date.now()-lastError.at<86400000)add('warn','overview','The server caught an error ('+lastError.where+'): '+lastError.message);
  if(db.moneyMismatch)add('high','overview','Money check: the total changed by '+clean(db.moneyMismatch.actual-db.moneyMismatch.expected).toFixed(2)+' €. See the Server card on the overview.');
  const waiting=(c.deposits||[]).filter(d=>d.status==='open'&&d.note);if(waiting.length)add('high','crypto',waiting.length+(waiting.length>1?' paid deposits wait':' paid deposit waits')+': center credit is too low.');
  const signals=analysis?pairSignals(db.users,analysis.pairs,new Map(analysis.totals.map(t=>[t.id,t.hands]))):[];if(signals.length)add(signals.some(s=>s.level==='high')?'high':'warn','security',signals.length+(signals.length>1?' pairs':' pair')+' of players to check');}
 const order={high:0,warn:1,info:2};return out.sort((a,b)=>order[a.level]-order[b.level]);}
async function route(req,res,url,body){const p=url.pathname,token=(req.headers.authorization||'').replace(/^Bearer /,'')||((p.endsWith('/away')||p==='/api/bye')&&typeof body.token==='string'?body.token:'');if(p==='/api/login'){const name=String(body.username||'').toLowerCase().slice(0,40),key=clientIp(req)+'|'+name,now=Date.now(),rec=loginFails.get(key);const acc=accountFails.get(name),locked=[rec,acc].find(r=>r&&r.until>now);if(locked)fail(`Too many failed attempts. Try again in ${Math.ceil((locked.until-now)/60000)} minutes.`,429);const user=db.users.find(x=>x.username.toLowerCase()===name&&!x.isBot);if(!user||!(await samePasswordAsync(user,String(body.password||'')))){const r=rec&&now-rec.first<LOGIN_LOCK_MS?rec:{count:0,first:now,until:0};r.count++;if(r.count>=LOGIN_LIMIT)r.until=now+LOGIN_LOCK_MS;loginFails.set(key,r);const a=acc&&now-acc.first<LOGIN_LOCK_MS?acc:{count:0,first:now,until:0};a.count++;if(a.count>=ACCOUNT_LIMIT)a.until=now+LOGIN_LOCK_MS;accountFails.set(name,a);if(accountFails.size>20000)accountFails.delete(accountFails.keys().next().value);fail('Wrong username or password',401);}loginFails.delete(key);accountFails.delete(name);if(user.blocked)fail('This account is blocked. Contact your manager.',403);endUserSessions(user.id,'You signed in on another device. This session was closed.');const t=openSession(user.id,clientIp(req));user.lastLoginAt=now;user.lastLoginIp=clientIp(req);recordSeen(user,clientIp(req),body.device);save();if(user.role!=='USER')audit(user,'login',{},req);return {token:t,...stateFor(user)};}
if(p==='/api/register/start'){const ip=clientIp(req),now=Date.now(),rec=registerTries.get(ip);const r=rec&&now-rec.first<REGISTER_WINDOW_MS?rec:{count:0,first:now};if(r.count>=REGISTER_LIMIT)fail('Too many attempts. Please try again later.',429);r.count++;registerTries.set(ip,r);if(registerTries.size>20000)registerTries.delete(registerTries.keys().next().value);
 const {email}=signupDetails(body);
 for(const [k,v] of otps)if(now-v.windowStart>OTP_WINDOW_MS)otps.delete(k);
 const old=otps.get(email),o=old||{windowStart:now,sends:0};
 if(now-(o.sentAt||0)<OTP_RESEND_MS)fail('Please wait a minute before asking for a new code.',429);if(o.sends>=OTP_SENDS)fail('Too many codes for this email. Please try again later.',429);
 // The answer is the same for an email already in use, so this cannot reveal who has an account.
 const exists=db.users.some(x=>x.email===email),code=String(crypto.randomInt(0,1000000)).padStart(6,'0');
 Object.assign(o,{sentAt:now,sends:o.sends+1,tries:0,expires:now+OTP_MS,hash:exists?null:otpHash(email,code)});otps.set(email,o);
 try{await mailer.send({to:email,...(exists?existingMail():codeMail(code))});}catch(err){o.hash=null;o.sentAt=0;noteError('email',err);fail('We could not send the email. Please try again shortly.',502);}
 return {sent:true};}
if(p==='/api/register/verify'){const ip=clientIp(req),now=Date.now(),{username,password,email,agent}=signupDetails(body),o=otps.get(email),given=otpHash(email,String(body.code||'').trim());
 if(!o?.hash||now>=o.expires||!crypto.timingSafeEqual(o.hash,given)){if(o?.hash&&++o.tries>=OTP_TRIES)o.hash=null;fail('Wrong or expired code.');}
 if(db.users.some(x=>x.email===email))fail('Wrong or expired code.');
 otps.delete(email);
 const salt=secret(),user={id:uid(),username,email,role:'USER',parentId:agent.id,salt,passHash:hash(password,salt),balance:0,registeredAt:now,lastLoginAt:now,lastLoginIp:ip};recordSeen(user,ip,body.device);db.users.push(user);db.ledger.push({id:uid(),type:'REGISTER',from:agent.id,to:user.id,amount:0,time:now});
 const t=openSession(user.id,ip);save();return {token:t,...stateFor(user)};}
// Grand opening: 15 November 2026, 20:00 in Tirana (19:00 UTC). LAUNCH_AT can move it without a code change.
if(p==='/api/public/launch'){const at=Date.parse(process.env.LAUNCH_AT||'2026-11-15T19:00:00Z');return {at:Number.isFinite(at)?at:0,now:Date.now()};}
if(p==='/api/public/stats'){const tables=[...runtime.values()];return {tables:tables.length,players:tables.reduce((n,t)=>n+t.seats.filter(Boolean).length,0),live:tables.filter(t=>LIVE.includes(t.phase)).length,featured:tables.slice().sort((a,b)=>b.seats.filter(Boolean).length-a.seats.filter(Boolean).length).slice(0,6).map(t=>({name:t.name,game:t.game,color:t.color,sb:clean(t.sb),bb:clean(t.bb),players:t.seats.filter(Boolean).length,live:LIVE.includes(t.phase)}))};}
if(p==='/api/health'){let ok=false;try{ok=store.ping();}catch{}if(!ok||saveFailed)fail('unhealthy',503);const free=diskFree();return {ok:true,uptime:Math.round(process.uptime()),restarting:draining,diskFreeMb:free===null?null:Math.round(free/1e6)};}
if(p==='/api/logout'){endSession(token);return {ok:true};}
// The page was closed: this session is offline at once (its next request makes it online again, e.g. a reload).
if(p==='/api/bye'){const s=tokens.get(tokenKey(token));if(s)s.leftAt=Date.now();onlineAt=0;return {ok:true};}
const u=me(token);{const s=tokens.get(tokenKey(token));if(s){s.visible=req.headers['x-klor-visible']==='1';if(s.visible)s.visibleAt=Date.now();}}if(!u)fail(endReasons.get(tokenKey(token))||'Sign in to continue.',401);
if(req.headers['x-klor-visible']==='1'&&u.role==='USER'){const now=Date.now();for(const t of runtime.values())for(const seat of t.seats)if(seat?.userId===u.id&&!seat.sittingOut)seat.lastSeen=now;}
if(p==='/api/state')return stateFor(u);
{const pay=payments.route(p,body,u);if(pay!==undefined)return pay;}
// The centre chooses the agent who receives every new player.
if(p==='/api/signup/agents'){roleCheck(u,'CENTER');return {agentId:signupAgent()?.id||null,mail:mailConfigured(),agents:db.users.filter(x=>x.role==='AGENT'&&!x.blocked).map(x=>({id:x.id,username:x.username}))};}
if(p==='/api/signup/agent'){roleCheck(u,'CENTER');const id=String(body.id||''),a=db.users.find(x=>x.id===id&&x.role==='AGENT'&&!x.blocked);if(!a)fail('Choose an active agent');db.signupAgentId=a.id;save();return {agentId:a.id};}
if(p==='/api/network/users'){roleCheck(u,'ADMIN','MANAGER','AGENT');return {...centerView.directory({days:[7,30,90].includes(Number(body.days))?Number(body.days):30,rootId:u.id,preset:body.preset,from:body.from,to:body.to}),root:{id:u.id,username:u.username,role:u.role}};}
if(p==='/api/network/user'){roleCheck(u,'ADMIN','MANAGER','AGENT');const a=centerView.account(body.id,u.id);if(!a)fail('This account is not in your network',404);return a;}
if(p==='/api/center/users'){roleCheck(u,'CENTER');return centerView.directory({days:[7,30,90].includes(Number(body.days))?Number(body.days):30,preset:body.preset,from:body.from,to:body.to});}
if(p==='/api/center/user'){roleCheck(u,'CENTER');const a=centerView.account(body.id);if(!a)fail('Account not found',404);return a;}
if(p==='/api/center/report'){roleCheck(u,'CENTER');return centerView.report(body);}
if(p==='/api/users'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');return db.users.filter(x=>(x.parentId===u.id||(u.role==='CENTER'&&x.email))&&!x.isBot).map(x=>({id:x.id,username:x.username,role:x.role,direct:!!x.email,...(x.email&&u.role==='AGENT'?{cashout:cashoutFor(x)}:{}),balance:clean(x.balance),...(STAFF.includes(x.role)?{share:pct(x.share)}:{}),blocked:!!x.blocked,below:STAFF.includes(x.role)?descendants(db.users,x.id).filter(d=>!d.isBot).length:0,mutedUntil:x.mutedUntil>Date.now()?x.mutedUntil:null,lastLoginAt:x.lastLoginAt||null,online:onlineIds().has(x.id)}));}
// Your own password; other sessions of the account are signed out.
if(p==='/api/password'){if(!samePassword(u,String(body.current||'')))fail('The current password is wrong',400);if(!strongEnough(body.next))fail(PASSWORD_RULE);u.salt=secret();u.passHash=hash(body.next,u.salt);endUserSessions(u.id,'Your password was changed. Please sign in again.',token);save();return {ok:true};}
// Staff manage their direct accounts: new password, block and unblock.
if(p==='/api/users/password'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const child=db.users.find(x=>x.id===body.userId&&manages(u,x));if(!child)fail('Direct subordinate not found',404);if(!strongEnough(body.password))fail(PASSWORD_RULE);child.salt=secret();child.passHash=hash(body.password,child.salt);endUserSessions(child.id,'Your password was changed by your manager. Please sign in again.');save();return {ok:true};}
if(p==='/api/users/status'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const child=db.users.find(x=>x.id===body.userId&&manages(u,x));if(!child)fail('Direct subordinate not found',404);child.blocked=!!body.blocked;const mark=(x,blocked)=>{if(blocked){endUserSessions(x.id,'This account is blocked.');leaveAllTables(x);}db.ledger.push({id:uid(),type:blocked?'BLOCK':'UNBLOCK',from:u.id,to:x.id,amount:0,time:Date.now()});};mark(child,child.blocked);
 // Optionally everyone below as well. Unblocking restores exactly those accounts, not
 // ones that were already blocked for their own reasons.
 let network=0;if(child.blocked&&body.network===true){for(const x of descendants(db.users,child.id))if(!x.isBot&&!x.blocked&&!x.email){x.blocked=true;x.blockedBy=child.id;mark(x,true);network++;}}else if(!child.blocked){for(const x of descendants(db.users,child.id))if(x.blockedBy===child.id){x.blocked=false;delete x.blockedBy;mark(x,false);network++;}}
 delete child.blockedBy;save();return {ok:true,blocked:child.blocked,network};}
if(p==='/api/users/create'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const expected={CENTER:'ADMIN',ADMIN:'MANAGER',MANAGER:'AGENT',AGENT:'USER'}[u.role];const username=String(body.username||'').trim();const password=String(body.password||'');if(!/^[a-zA-Z0-9_]{3,24}$/.test(username))fail('Username: 3–24 characters, letters, numbers or _');if(!strongEnough(password))fail(PASSWORD_RULE);if(db.users.some(x=>x.username.toLowerCase()===username.toLowerCase()))fail('Username exists');const salt=secret();const share=shareFor(u,expected,body.share);
 // Optional starting credit: checked before the account exists, then sent from the creator's
 // wallet in the same step (the centre creates what it lacks).
 const credit=body.credit===undefined||body.credit===null||body.credit===''?0:money(body.credit);if(!Number.isSafeInteger(credit)||credit<0)fail('Invalid starting credit');if(credit&&u.role==='CENTER')centerFunds(db,u,credit,'transfer');if(credit>u.balance)fail('Insufficient balance for the starting credit');
 const child={id:uid(),username,role:expected,parentId:u.id,salt,passHash:hash(password,salt),balance:0,createdAt:Date.now(),...(share!==null?{share}:{}),};db.users.push(child);
 if(credit){u.balance-=credit;child.balance+=credit;db.ledger.push({id:uid(),type:'TRANSFER',from:u.id,to:child.id,amount:credit,time:Date.now()});}
 save();return {ok:true,role:expected,share,credit:clean(credit)};}
// Change a direct admin's or agent's percentage. Lowering an admin below its agents
// brings those agents down to the new limit. Applies to the following hands only.
if(p==='/api/users/share'){roleCheck(u,'CENTER','ADMIN','MANAGER');const child=db.users.find(x=>x.id===body.userId&&childOf(x,u));if(!child||!STAFF.includes(child.role))fail('Direct subordinate not found',404);const share=shareFor(u,child.role,body.share,true);const old=pct(child.share);child.share=share;const capped=[];// Everyone below (managers and agents) is brought down to the new limit.
 for(const a of descendants(db.users,child.id).filter(x=>STAFF.includes(x.role)&&pct(x.share)>share)){capped.push(a.username);db.ledger.push({id:uid(),type:'SHARE',from:child.id,to:a.id,amount:0,share,oldShare:pct(a.share),reason:'CAPPED',time:Date.now()});a.share=share;}db.ledger.push({id:uid(),type:'SHARE',from:u.id,to:child.id,amount:0,share,oldShare:old,time:Date.now()});save();return {ok:true,share,capped};}
// The centre stops new hands before an update; the hands in play finish normally.
if(p==='/api/maintenance/status'){roleCheck(u,'CENTER');return serverStatus();}
if(p==='/api/maintenance'){roleCheck(u,'CENTER');maintenance=body.on===true;queuePush();return serverStatus();}
if(p==='/api/money/accept'){roleCheck(u,'CENTER');db.moneyTotal=moneyNow();delete db.moneyMismatch;save();return serverStatus();}
if(p==='/api/profile/avatar'){roleCheck(u,'USER');if(body.skip!==true){if(!avatarExists(body.id))fail('Choose a picture from the list');u.avatar=body.id;for(const t of runtime.values())for(const s of t.seats)if(s?.userId===u.id)s.avatar=u.avatar;}u.avatarAsked=true;save();queuePush();return {ok:true,avatar:u.avatar||null};}
if(p==='/api/cashout/request'){roleCheck(u,'AGENT');const child=db.users.find(x=>x.id===body.userId&&x.parentId===u.id&&x.email&&!x.blocked);if(!child)fail('Player not found in your network',404);const cents=money(body.amount);if(!Number.isSafeInteger(cents)||cents<=0)fail('Invalid amount');if(pendingCashouts().some(c=>c.userId===child.id))fail('This player already has a request waiting');if(child.balance<cents)fail('The wallet of this player has only '+clean(child.balance).toFixed(2)+'. Chips on a table do not count.');db.cashouts=[...pendingCashouts(),{id:uid(),agentId:u.id,userId:child.id,cents,expires:Date.now()+CASHOUT_MS}];save();return {ok:true};}
if(p==='/api/cashout/cancel'){roleCheck(u,'AGENT');db.cashouts=pendingCashouts().filter(c=>!(c.agentId===u.id&&c.userId===body.userId));save();return {ok:true};}
if(p==='/api/cashout/respond'){roleCheck(u,'USER');const c=pendingCashouts().find(x=>x.id===body.id&&x.userId===u.id);if(!c)fail('This request is no longer open',404);
 if(body.accept===true){const agent=db.users.find(x=>x.id===c.agentId&&x.role==='AGENT'&&!x.blocked);if(!agent)fail('This agent is not active right now');if(u.balance<c.cents)fail('Your wallet has less than this amount. Chips on a table do not count.');u.balance-=c.cents;agent.balance+=c.cents;db.ledger.push({id:uid(),type:'TRANSFER',cash:true,from:u.id,to:agent.id,amount:c.cents,time:Date.now()});}
 db.cashouts=pendingCashouts().filter(x=>x.id!==c.id);save();return {ok:true,accepted:body.accept===true};}
if(p==='/api/transfer'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const child=db.users.find(x=>x.id===body.userId&&manages(u,x)&&!x.isBot);if(!child)fail('Direct subordinate not found',404);const amount=money(body.amount);if(!Number.isSafeInteger(amount)||amount<=0)fail('Invalid amount');if(body.direction==='send'){if(u.role==='CENTER')centerFunds(db,u,amount,'transfer');if(u.balance<amount)fail('Insufficient balance');u.balance-=amount;child.balance+=amount;}else if(body.direction==='return'){if(child.balance<amount)fail('Insufficient child balance');child.balance-=amount;u.balance+=amount;}else fail('Direction invalid');db.ledger.push({id:uid(),type:'TRANSFER',from:body.direction==='send'?u.id:child.id,to:body.direction==='send'?child.id:u.id,amount,time:Date.now()});save();return {ok:true};}
// Revenue report: who generated the rake, how and when, for the viewer's own network.
// A player's own hands and numbers.
if(p==='/api/my/hands'){roleCheck(u,'USER');const limit=Math.max(1,Math.min(100,Number(body.limit)||30)),rows=store.playerHands(u.id,Number(body.before)||Infinity,limit+1);return {hands:rows.slice(0,limit).map(h=>handSummaryFor(h,u.id)),more:rows.length>limit};}
if(p==='/api/my/hands/get'){roleCheck(u,'USER');const hand=store.getHand(Number(body.id));if(!hand||!hand.players.some(x=>x.userId===u.id))fail('Hand not found',404);return handFor(hand,u.id);}
if(p==='/api/my/stats'){roleCheck(u,'USER');const days=[7,30,90].includes(Number(body.days))?Number(body.days):0;return store.playerStats(u.id,days?Date.now()-days*86400000:0);}
// Chat moderation: staff act on players in their own network.
if(p==='/api/users/mute'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const target=db.users.find(x=>x.id===body.userId&&x.role==='USER');if(!target||!inView(u,target.id))fail('Player not found in your network',404);const minutes=Number(body.minutes);if(!Number.isFinite(minutes)||minutes<0||minutes>10080)fail('Mute for 0 to 10080 minutes');if(minutes)target.mutedUntil=Date.now()+minutes*60000;else delete target.mutedUntil;save();return {ok:true,mutedUntil:target.mutedUntil||null};}
if(p==='/api/moderation'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');return {reports:store.listReports(body.status==='closed'?'closed':'open').filter(r=>inView(u,r.target_id)).map(r=>({id:r.id,at:r.at,reporter:r.reporter,target:r.target,targetId:r.target_id,table:r.table_name,message:r.message,status:r.status,resolvedBy:r.resolved_by,outcome:r.outcome}))};}
if(p==='/api/moderation/resolve'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const r=store.getReport(Number(body.id));if(!r||!inView(u,r.target_id))fail('Report not found',404);if(r.status!=='open')fail('This report was already handled');const minutes=Number(body.minutes)||0;if(minutes<0||minutes>10080)fail('Mute for 0 to 10080 minutes');const target=db.users.find(x=>x.id===r.target_id);if(minutes&&target){target.mutedUntil=Date.now()+minutes*60000;save();}store.resolveReport(r.id,u.username,minutes?'muted '+minutes+' min':'dismissed');return {ok:true};}
// Center: activity log and fair-play signals. Everyone on staff: what needs attention, and a player report.
// The whole database, read-only, for the centre (secrets masked in store.browseRows).
if(p==='/api/db/tables'){roleCheck(u,'CENTER');return {tables:store.browseTables().map(t=>({...t,edit:EDIT_RULES[t.name]||{update:false,insert:false,delete:false}})),serverNow:Date.now()};}
// Change, add or delete a row (rules in db-edit.js). Every change is written to the activity log.
if(p==='/api/db/edit'){roleCheck(u,'CENTER');if(draining)fail('The server is restarting. Try again in a moment.',503);dbEditor??=createDbEditor({db,store,save,fail,uid,hash,secret,runtime,makeTable,tableIdle,tableSizes:TABLE_SIZES,gameTypes:GAME_TYPES,validColor,endKey,endUserSessions});const table=String(body.table||''),action=String(body.action||''),values=body.values&&typeof body.values==='object'?body.values:{};const r=dbEditor(u,{table,action,key:body.key,values});audit(u,'db/'+action,{},req,{table,key:r.key,changed:Object.fromEntries(Object.entries(values).filter(([k])=>!/pass|salt|secret|token/i.test(k)).map(([k,x])=>[k,String(x).slice(0,200)]))});queuePush();return r;}
if(p==='/api/db/rows'){roleCheck(u,'CENTER');return {...store.browseRows(String(body.table||''),{offset:Number(body.offset)||0,limit:Number(body.limit)||50,q:String(body.q||'').slice(0,80)}),serverNow:Date.now()};}
if(p==='/api/audit'){roleCheck(u,'CENTER');const limit=Math.max(1,Math.min(200,Number(body.limit)||50)),rows=store.listAudit({before:Number(body.before)||Infinity,actor:String(body.actor||'').trim().toLowerCase(),action:String(body.action||''),limit:limit+1});return {rows:rows.slice(0,limit),more:rows.length>limit};}
if(p==='/api/security'){roleCheck(u,'CENTER');return securityReport([7,30,90].includes(Number(body.days))?Number(body.days):30);}
if(p==='/api/alerts'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');await Promise.race([refreshAnalysis(),new Promise(r=>setTimeout(r,1500))]);return {alerts:alertsFor(u)};}
if(p==='/api/reports/players'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const days=Number(body.days)||0,since=days?Date.now()-days*86400000:0,totals=new Map(store.playerTotals(since).map(t=>[t.id,t])),players=db.users.filter(x=>x.role==='USER'&&!x.isBot&&inView(u,x.id)),byId=new Map(db.users.map(x=>[x.id,x])),rake=new Map();for(const x of withOldRake().ledger)if(x.type==='RAKE'&&x.time>=since)for(const a of x.allocations||[])if(!a.bot)rake.set(a.userId,(rake.get(a.userId)||0)+a.amount);return {days,rows:players.map(x=>{const t=totals.get(x.id);return {id:x.id,username:x.username,agent:byId.get(x.parentId)?.username||'',balance:clean(x.balance),hands:t?.hands||0,net:Math.round((t?.net||0)*100)/100,rake:clean(rake.get(x.id)||0),lastPlayed:t?.last||null,lastLogin:x.lastLoginAt||null,registered:x.registeredAt||null,blocked:!!x.blocked};})};}
if(p==='/api/hands'){roleCheck(u,'CENTER');return listHands(body);}
if(p==='/api/hands/get'){roleCheck(u,'CENTER');const hand=store.getHand(Number(body.id));if(!hand)fail('Hand not found',404);return hand;}
if(p==='/api/revenue'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const r=revenueReport(withOldRake(),u,{from:body.from,to:body.to,scope:body.scope?String(body.scope):undefined,detail:!!body.detail,includeBots:u.role==='CENTER'&&body.includeBots===true});const e=x=>({...x,rake:clean(x.rake)});return {...r,totals:{...r.totals,rake:clean(r.totals.rake),earned:clean(r.totals.earned),paidToNetwork:clean(r.totals.paidToNetwork),...(r.totals.botRake!=null?{botRake:clean(r.totals.botRake)}:{}),avgPerHand:clean(r.totals.avgPerHand)},previous:{...e(r.previous),earned:clean(r.previous.earned)},series:r.series.map(e),hours:r.hours.map(e),byChild:r.byChild.map(x=>({...e(x),earned:clean(x.earned)})),byPlayer:r.byPlayer.map(e),byTable:r.byTable.map(x=>({...e(x),sb:clean(x.sb),bb:clean(x.bb)})),recent:r.recent.map(x=>({...x,amount:clean(x.amount),parts:x.parts.map(q=>({...q,amount:clean(q.amount)}))})),...(r.rows?{rows:r.rows.map(x=>({...x,amount:clean(x.amount)}))}:{})};}
if(p==='/api/results'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');const id=String(body.userId||u.id);if(id!==u.id&&!inView(u,id))fail('This account is not in your network',403);try{return centerView.results(u,body);}catch(err){fail(err.message,err.status||400);}}
if(p==='/api/rake/report'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');return staffRakeReport(u,body);}
if(p==='/api/rake/collect'){roleCheck(u,'CENTER','ADMIN','MANAGER');const child=db.users.find(x=>x.id===body.userId&&x.parentId===u.id&&STAFF.includes(x.role)&&!x.isBot);if(!child)fail('Only the member directly above can take this rake wallet',403);
 const have=child.rakeWallet||0,n=body.amount===undefined||body.amount===null||body.amount===''?have:money(body.amount);if(!Number.isSafeInteger(n)||n<=0)fail('Invalid amount');if(n>have)fail('The rake wallet holds only €'+clean(have).toFixed(2));
 child.rakeWallet=have-n;u.balance+=n;db.ledger.push({id:uid(),type:'RAKE_COLLECT',from:child.id,to:u.id,amount:n,time:Date.now()});save();publishRake();return {ok:true,amount:clean(n),wallet:clean(child.rakeWallet),balance:clean(u.balance)};}
if(p==='/api/rake'){roleCheck(u,'CENTER');const value=Number(body.percent);if(!Number.isFinite(value)||value<0||value>15)fail('Rake must be 0–15%');db.rakePercent=value;save();publishRake();return{ok:true};}
// Online now (centre only): who is online, where (seated, watching a table, lobby or panel) and whether the page is in front.
if(p==='/api/online'){roleCheck(u,'CENTER');const now=Date.now(),ids=onlineIds(),seated=new Map(),watching=new Map(),sess=new Map();
 for(const t of runtime.values())for(const s of t.seats)if(s)(seated.get(s.userId)||seated.set(s.userId,[]).get(s.userId)).push(t.name);
 for(const sub of tableSubs.values()){const t=runtime.get(sub.tableId);if(t&&!t.seats.some(s=>s?.userId===sub.userId)){const w=watching.get(sub.userId)||watching.set(sub.userId,new Set()).get(sub.userId);w.add(t.name);}}
 for(const s of tokens.values())if(liveSession(s,now))(sess.get(s.userId)||sess.set(s.userId,[]).get(s.userId)).push(s);
 const rows=[];for(const id of ids){const w=db.users.find(x=>x.id===id);if(!w||w.isBot)continue;const ss=sess.get(id)||[],parent=db.users.find(x=>x.id===w.parentId);
  const front=ss.some(s=>s.visible&&now-(s.visibleAt||0)<ONLINE_MS)||tableSubs.size&&[...tableSubs.values()].some(x=>x.userId===id);
  rows.push({id,username:w.username,role:w.role,parent:parent?.username||null,balance:clean(w.balance),seated:seated.get(id)||[],watching:[...(watching.get(id)||[])],devices:Math.max(1,ss.length),front,lastSeen:Math.max(0,...ss.map(s=>s.lastSeen)),since:w.lastLoginAt||null});}
 const rank=r=>r.seated.length?0:r.watching.length?1:r.role==='USER'?2:3;rows.sort((a,b)=>rank(a)-rank(b)||a.username.localeCompare(b.username));
 return {now,rows,counts:{all:rows.length,players:rows.filter(r=>r.role==='USER').length,seated:rows.filter(r=>r.seated.length).length,watching:rows.filter(r=>!r.seated.length&&r.watching.length).length,staff:rows.filter(r=>r.role!=='USER').length}};}
// Spectators (centre only): users who have a table open without a seat at it, right now.
if(p==='/api/spectators'){roleCheck(u,'CENTER');const now=Date.now(),by=new Map(),seatOf=new Map();for(const t of runtime.values())for(const s of t.seats)if(s)seatOf.set(s.userId,t);
 for(const sub of tableSubs.values()){const t=runtime.get(sub.tableId);if(!t||t.seats.some(s=>s?.userId===sub.userId))continue;const k=sub.userId+'|'+sub.tableId,x=by.get(k);if(x){x.screens++;x.since=Math.min(x.since,sub.since||now);continue;}
  const w=db.users.find(x=>x.id===sub.userId);if(!w)continue;const parent=db.users.find(x=>x.id===w.parentId);
  by.set(k,{userId:w.id,username:w.username,parent:parent?.username||null,balance:clean(w.balance),tableId:t.id,table:t.name,game:t.game||'holdem',sb:clean(t.sb),bb:clean(t.bb),players:t.seats.filter(Boolean).length,seats:t.seats.length,since:sub.since||now,screens:1,seatedAt:seatOf.get(w.id)?.name||null});}
 return {now,spectators:[...by.values()].sort((a,b)=>a.since-b.since)};}
if(p==='/api/tables/create'){roleCheck(u,'CENTER');const name=String(body.name||'').trim().slice(0,40),sb=money(body.sb),bb=money(body.bb);if(!name||!Number.isSafeInteger(sb)||!Number.isSafeInteger(bb)||sb<=0||bb<sb*2)fail('Invalid table configuration');if(body.color!==undefined&&!validColor(body.color))fail('Invalid table colour');const game=body.game===undefined?'holdem':String(body.game);if(!GAME_TYPES.includes(game))fail('Invalid game type');const size=body.size===undefined?6:Number(body.size);if(!TABLE_SIZES.includes(size))fail('A table has 2, 4, 5, 6 or 9 seats');const color=validColor(body.color)?body.color.toLowerCase():DEFAULT_COLOR;const id=String(db.nextTable++);db.tables.push({id,name,sb,bb,color,game,size});makeTable(id,name,sb,bb,color,game,size);save();return {id,color,game,size};}
// The centre can recolour an existing table; players see it on the next update.
// Edit a table: the name at any time; blinds and game only while it is empty.
if(p==='/api/tables/update'){roleCheck(u,'CENTER');const id=String(body.id||''),t=runtime.get(id),rec=db.tables.find(x=>x.id===id);if(!t||!rec)fail('Table not found',404);const name=body.name===undefined?rec.name:String(body.name).trim().slice(0,40);if(!name)fail('Enter a table name');const sb=body.sb===undefined?rec.sb:money(body.sb),bb=body.bb===undefined?rec.bb:money(body.bb),game=body.game===undefined?(t.game||'holdem'):String(body.game);if(!Number.isSafeInteger(sb)||!Number.isSafeInteger(bb)||sb<=0||bb<sb*2)fail('Invalid table configuration');if(!GAME_TYPES.includes(game))fail('Invalid game type');if(sb!==rec.sb||bb!==rec.bb||game!==(t.game||'holdem')){if(!tableIdle(t))fail('Blinds and game can change only while the table is empty');rec.sb=t.sb=sb;rec.bb=t.bb=t.minRaise=bb;rec.game=t.game=game;}rec.name=t.name=name;save();return {ok:true};}
// Close a table nobody uses: it leaves the lobby; its hand history stays.
if(p==='/api/tables/delete'){roleCheck(u,'CENTER');const id=String(body.id||''),t=runtime.get(id),i=db.tables.findIndex(x=>x.id===id);if(!t||i<0)fail('Table not found',404);if(db.tables.length<2)fail('Keep at least one table');if(!tableIdle(t))fail('Only an empty table can be closed');db.tables.splice(i,1);runtime.delete(id);save();return {ok:true};}
if(p==='/api/tables/color'){roleCheck(u,'CENTER');const t=runtime.get(String(body.id||'')),rec=db.tables.find(x=>x.id===String(body.id||''));if(!t||!rec)fail('Table not found',404);if(!validColor(body.color))fail('Invalid table colour');t.color=rec.color=body.color.toLowerCase();save();return {ok:true,color:t.color};}
if(p==='/api/ledger'){roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT','USER');return ledgerFor(u);}
if(p.startsWith('/api/table/')){let parts=p.split('/'),t=runtime.get(parts[3]);if(!t)fail('Table not found',404);const seated=t.seats.some(s=>s?.userId===u.id);if(u.role!=='USER')fail('Use your management panel',403);if(!seated&&u.balance<=0)fail(noCredit(u),403);
if(parts[4]==='state')return engine.snapshot(t,u.id,url.searchParams.get('bg')!=='1',chatSince(u.id,t.id));
if(parts[4]==='rebuy'){engine.rebuy(t,u,body.amount);return {ok:true};}
if(['sit','start','rebuy'].includes(parts[4])&&draining)fail('The server is restarting. Please try again in a moment.',503);if(['sit','start'].includes(parts[4])&&maintenance)fail('An update is about to start. Please try again in a few minutes.',503);
if(parts[4]==='sit'){if(seatedFromSameDevice(t,u,body.device,id=>db.users.find(x=>x.id===id)))fail('Another account is seated at this table from this device right now. Leave the table with that account first.');engine.sit(t,u,body.position,body.buyin,[...runtime.values()]);const seat=t.seats.find(s=>s?.userId===u.id);if(u.avatar)seat.avatar=u.avatar;if(/^[\w-]{8,64}$/.test(body.device||'')){seat.device=body.device;recordSeen(u,clientIp(req),body.device);save();}return {ok:true};}
if(parts[4]==='leave')return engine.leave(t,u);
if(parts[4]==='sitout'){engine.sitOut(t,u,!!body.value);return {ok:true};}
if(parts[4]==='show'){engine.show(t,u);return {ok:true};}
if(parts[4]==='away'){engine.away(t,u);return {ok:true};}
if(parts[4]==='timebank'){engine.useTimeBank(t,u);return {ok:true};}
if(parts[4]==='chat'){engine.chat(t,u,body.text);return {ok:true};}
if(parts[4]==='report'){const m=(t.chat||[]).find(x=>x.id===Number(body.message)),target=m&&db.users.find(x=>x.username===m.user);if(!m||!target)fail('Message not found',404);if(target.id===u.id)fail('You cannot report your own message');if(store.reportExists(u.id,target.id,m.text))return {ok:true};store.addReport({at:Date.now(),reporterId:u.id,reporter:u.username,targetId:target.id,target:target.username,table:t.name,message:m.text});return {ok:true};}
if(parts[4]==='waitlist'){save();return body.join===false?engine.leaveWaitlist(t,u):engine.joinWaitlist(t,u);}
if(parts[4]==='start'){if(!['waiting','finished'].includes(t.phase))fail('A hand is in progress');if(!seated)fail('You are not seated at this table');if(!engine.startHand(t))fail('At least two players with chips are needed');save();return {ok:true};}
if(parts[4]==='action'){engine.act(t,u.id,body.type,body.amount);return{ok:true};}}
fail('Not found',404);}
export const tickTable=(t,now=Date.now())=>engine.tickTable(t,now);
// Live tables: every connected player receives their own view as soon as the
// table changes (and every 2 s as a heartbeat). Presence comes only from the
// player's own requests (a half-open socket proves nothing); when the
// stream closes the away protection starts at once.
// Every few seconds, a player with an open table connection (tab visible or not) is
// present at all of their seats.
setInterval(guarded('presence',()=>{const now=Date.now(),users=new Set([...tableSubs.values()].map(s=>s.userId));if(!users.size)return;for(const t of runtime.values())for(const seat of t.seats)if(seat&&users.has(seat.userId))seat.lastSeen=now;}),3000).unref();
// A player's view is rebuilt only when something at their own table changed (or on the
// once-a-second heartbeat, which also carries the clock): a bet at one table no longer
// rebuilds the view of every player at every other table.
const tableSig=t=>[t.hand,t.phase,t.turn,t.pot,t.currentBet,t.minRaise,t.deadline,t.visualSeq,t.board.length,t.runout?.at||0,t.events.length,t.events[0]?.at||0,(t.chat||[]).length,(t.chat||[]).at(-1)?.at||0,t.waitlist?.length||0,t.waitOffer?.until||0,t.lastResult?1:0,
 ...t.seats.map(s=>s?[s.userId,s.stack,s.roundBet,s.folded?1:0,s.allIn?1:0,s.inHand?1:0,s.sittingOut?1:0,s.autoSitOut?1:0,s.timedOut?1:0,s.leaveAfterHand?1:0,s.mustPost?1:0,s.rebuyDeadline||0,s.rebuyAvailableAt||0,s.timeBank||0,s.inactiveHands||0,s.shown?1:0,s.lastAction?.at||0,s.avatar||''].join(':'):'-')].join('|');
const pushedSig=new WeakMap();
function pushTables(all=false){pushQueued=false;pushInspect();const sigs=new Map();for(const [res,sub] of tableSubs){const t=runtime.get(sub.tableId);let sig=null;if(t&&!all){sig=sigs.get(t);if(sig===undefined){sig=tableSig(t);sigs.set(t,sig);}if(pushedSig.get(res)===sig)continue;}const u=me(sub.token);if(!u||!t||u.role!=='USER'){res.end();tableSubs.delete(res);continue;}try{res.write('data: '+JSON.stringify(engine.snapshot(t,u.id,false,chatSince(u.id,sub.tableId)))+'\n\n');pushedSig.set(res,sig??tableSig(t));}catch{tableSubs.delete(res);}}}
function queuePush(){if(!pushQueued&&(tableSubs.size||inspectSubs.size)){pushQueued=true;setImmediate(guarded('live updates',pushTables));}}
setInterval(guarded('live updates',()=>{if(tableSubs.size||inspectSubs.size)pushTables(true);}),1000).unref();
// A connection that drops (tunnel, network change) gets time to come back before the
// player counts as away. Closing the page on purpose still takes 5 seconds.
const RECONNECT_GRACE_MS=20000;
// Table chat: a player sees the messages from the moment it opens the table until it leaves it.
// A connection that drops and comes back within the grace keeps what it had; opening the table
// again later starts an empty chat.
const chatViews=new Map(),chatKey=(userId,tableId)=>userId+'|'+tableId;
function chatSince(userId,tableId,opening=false){const k=chatKey(userId,tableId),now=Date.now();let v=chatViews.get(k);
 if(!v||opening&&v.closedAt&&now-v.closedAt>RECONNECT_GRACE_MS){v={since:now};chatViews.set(k,v);}if(opening)delete v.closedAt;return v.since;}
setInterval(()=>{const now=Date.now();for(const [k,v] of chatViews)if(v.closedAt&&now-v.closedAt>RECONNECT_GRACE_MS)chatViews.delete(k);},60000).unref();
function openTableStream(req,res,tableId){const token=(req.headers.authorization||'').replace(/^Bearer /,''),u=me(token);if(!u)fail('Sign in to continue.',401);if(u.role!=='USER')fail('Forbidden',403);const t=runtime.get(tableId);if(!t)fail('Table not found',404);if(!t.seats.some(s=>s?.userId===u.id)&&u.balance<=0)fail(noCredit(u),403);
 res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','connection':'keep-alive','x-accel-buffering':'no'});
 tableSubs.set(res,{token,userId:u.id,tableId,since:Date.now()});res.write('data: '+JSON.stringify(engine.snapshot(t,u.id,true,chatSince(u.id,tableId,true)))+'\n\n');
 const beat=setInterval(()=>{try{res.write(': ping\n\n');}catch{}},15000);beat.unref();
 res.on('close',()=>{clearInterval(beat);tableSubs.delete(res);if(![...tableSubs.values()].some(s=>s.userId===u.id&&s.tableId===tableId)){engine.away(t,u,RECONNECT_GRACE_MS);const v=chatViews.get(chatKey(u.id,tableId));if(v)v.closedAt=Date.now();}});}
// A table that fails is logged once and tried again; the others keep playing. Its chips
// stay safe in the database and return to the wallets on the next start.
setInterval(()=>{if(replaced)return;for(const t of runtime.values()){try{tickTable(t);t.tickFails=0;}catch(err){t.tickFails=(t.tickFails||0)+1;if(t.tickFails===1)noteError('table '+t.name,err);}}},250).unref();
// A newer server took over the database (rolling deploy): this one stops playing and
// answering, and its players reconnect to the new one. It does not exit, or the container
// could restart and take the database back.
const PAUSED=/^(register\/[a-z]+|password|transfer|profile\/avatar|cashout\/[a-z]+|rake|signup\/agent|moderation\/resolve|tables\/[a-z]+|users\/[a-z]+|bots\/[a-z]+|crypto\/(deposit|withdraw|cancel|settings|assign|ignore|withdrawal)|table\/[^/]+\/(sit|rebuy|start|waitlist))$/;
setInterval(guarded('save retry',()=>{if(saveFailed&&!replaced)save();}),5000).unref();
function checkOwner(){let owner=true;try{owner=store.isOwner();}catch{}if(owner||replaced)return;replaced=true;draining=true;console.log('[Suprem Poker] A newer server took over the database. This one has stopped.');for(const res of tableSubs.keys())res.end();tableSubs.clear();for(const res of inspectSubs.keys())res.end();inspectSubs.clear();for(const res of rakeClients.keys())res.end();rakeClients.clear();}
setInterval(guarded('owner check',checkOwner),1000).unref();
// Table-filling bots act from the server; they are never logged in.
const botManager=createBots({db,runtime,engine,save,olderRake:()=>store.olderRake(),store,decider:workerDecider()});
// CENB is bundled at /cenb/ and at the root of cenb.suprempoker.com.
// It reaches the bots only through /api/cenb/..., behind its own sign-in (cenb.js).
const cenb=createCenb({db,bots:botManager,save,fail,runtime,checkCenter:(name,password)=>{const c=db.users.find(x=>x.role==='CENTER'&&x.username.toLowerCase()===String(name).trim().toLowerCase());try{return !!c&&samePassword(c,password);}catch{return false;}}});
setInterval(()=>{if(replaced)return;try{botManager.tick();}catch(err){console.error('[Suprem Poker] bots',err);}},500).unref();
// Crypto deposits: the blockchain is checked every 30 seconds while a deposit is open.
const payments=createPayments({db,save,fail,playSince:(id,since)=>{try{const t=store.playerStats(id,since);return {hands:t.hands,net:Math.round((t.net||0)*100)/100};}catch{return null;}}});
// The centre's view of everything: all accounts, one account in full, the report.
// Online = the app is open now: an open page asks the server every few seconds, so a session seen in
// the last ONLINE_MS (or a live table stream) is online. A session that is only still valid is not.
// Online: a request in the last 75 seconds (a page in the background is slowed to one a minute by the browser)
// and the page not closed since; or a table open.
const ONLINE_MS=75000;
const liveSession=(s,now)=>now-s.lastSeen<ONLINE_MS&&!(s.leftAt>=s.lastSeen);
let onlineAt=0,onlineSet=new Set();const onlineIds=()=>{const now=Date.now();if(now-onlineAt>1000){onlineSet=new Set([...[...tokens.values()].filter(s=>liveSession(s,now)).map(s=>s.userId),...[...tableSubs.values()].map(s=>s.userId)]);onlineAt=now;}return onlineSet;};
const centerView=createCenter({db,store,runtime,online:id=>onlineIds().has(id),held:()=>payments.held(),
 cenbValue:()=>({wallet:(Number(db.cenbWallet?.credit)||0)+(Number(db.cenbWallet?.profit)||0),rake:Number(db.cenbRake)||0,bots:db.users.filter(u=>u.isBot).reduce((n,u)=>n+u.balance,0)})});
// One time, asked by the centre: the rake of 28 November 2026 went to the members' credit because the
// rake wallet did not exist yet. It moves from credit to the rake wallet, at most what each member still
// has as credit (nobody goes below zero). Each move is written in the ledger (RAKE_TO_WALLET).
function moveRakeOf1128(){if(db.rakeMoved1128)return null;const E=earnedNow(),since=dayStart('2026-11-28'),until=dayStart('2026-11-29'),moved=[];
 for(const u of db.users){if(u.isBot||!STAFF.includes(u.role))continue;const from=walletSince(E,u);
  const old=(E.shares.get(u.id)||[]).filter(([t])=>t>=since&&t<until&&t<from).reduce((n,[,a])=>n+a,0),n=Math.min(old,Math.max(0,u.balance||0));if(!(n>0))continue;
  u.balance-=n;u.rakeWallet=(u.rakeWallet||0)+n;db.ledger.push({id:uid(),type:'RAKE_TO_WALLET',from:u.id,to:u.id,amount:n,day:'2026-11-28',earned:old,time:Date.now()});moved.push({user:u.username,amount:clean(n),earned:clean(old)});}
 db.rakeMoved1128={at:Date.now(),moved};save();return moved;}
try{const m=moveRakeOf1128();if(m)console.log('[Suprem Poker] Rake of 28 Nov moved to the rake wallets:',JSON.stringify(m));}catch(err){console.error('[Suprem Poker] rake move',err);}
// Money only moves between accounts, it is never made or lost: wallets, chips on the tables
// (stacks, and the pot of a running hand) and withdrawals waiting must always add up the same.
const moneyNow=()=>db.users.reduce((n,u)=>n+u.balance+(u.rakeWallet||0),0)+[...runtime.values()].reduce((n,t)=>n+t.seats.reduce((m,s)=>m+(s?s.stack:0),0)+(LIVE.includes(t.phase)?t.pot:0),0)+payments.held()+(Number(db.cenbRake)||0)+(Number(db.cenbWallet?.credit)||0)+(Number(db.cenbWallet?.profit)||0);
export function checkMoney(){const now=moneyNow();if(db.moneyTotal==null){db.moneyTotal=now;save();return true;}if(now===db.moneyTotal)return !db.moneyMismatch;
 if(!db.moneyMismatch){db.moneyMismatch={expected:db.moneyTotal,actual:now,at:Date.now()};noteError('money check',Error('the total changed by '+clean(now-db.moneyTotal).toFixed(2)+' €'));save();}return false;}
const serverStatus=()=>{const ts=[...runtime.values()];return {on:maintenance,live:ts.filter(t=>LIVE.includes(t.phase)).length,seated:ts.reduce((n,t)=>n+t.seats.filter(Boolean).length,0),money:{total:clean(moneyNow()),ok:!db.moneyMismatch,mismatch:db.moneyMismatch?{difference:clean(db.moneyMismatch.actual-db.moneyMismatch.expected),at:db.moneyMismatch.at}:null}};};
guarded('money check',checkMoney)();setInterval(guarded('money check',checkMoney),60000).unref();
setInterval(()=>{if(replaced||saveFailed)return;payments.scan().catch(err=>console.error('[Suprem Poker] crypto scan',err.message));},30000).unref();
// Center inspection: every table with every hole card, live. Only the center
// account can open it, it can never sit at a table, and each session is logged.
// Players at one table who connect from the same address are flagged.
function inspectView(){
 const ipOf=userId=>{for(const s of tokens.values())if(s.userId===userId)return s.ip;return db.users.find(u=>u.id===userId)?.lastLoginIp||null;};
 const tables=[...runtime.values()].map(t=>{const view=engine.inspect(t),byIp={};
  for(const s of view.seats)if(s){s.ip=ipOf(s.userId);s.online=onlineIds().has(s.userId);if(s.ip)(byIp[s.ip]??=[]).push(s.username);}
  view.alerts=Object.entries(byIp).filter(([,names])=>names.length>1).map(([ip,names])=>({type:'SAME_IP',ip,names}));return view;});
 return {serverNow:Date.now(),rakePercent:db.rakePercent,tables};
}
function pushInspect(){if(!inspectSubs.size)return;let data;for(const [res,token] of inspectSubs){const u=me(token);if(!u||u.role!=='CENTER'){res.end();inspectSubs.delete(res);continue;}data??='data: '+JSON.stringify(inspectView())+'\n\n';try{res.write(data);}catch{inspectSubs.delete(res);}}}
function openInspectStream(req,res){const token=(req.headers.authorization||'').replace(/^Bearer /,''),u=me(token);if(!u)fail('Sign in to continue.',401);if(u.role!=='CENTER')fail('Only the center can inspect tables.',403);
 const last=db.ledger.findLast?.(x=>x.type==='INSPECT'&&x.from===u.id);if(!last||Date.now()-last.time>10*60000){db.ledger.push({id:uid(),type:'INSPECT',from:u.id,amount:0,ip:clientIp(req),time:Date.now()});save();}
 res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','connection':'keep-alive','x-accel-buffering':'no'});
 inspectSubs.set(res,token);res.write('data: '+JSON.stringify(inspectView())+'\n\n');
 const beat=setInterval(()=>{try{res.write(': ping\n\n');}catch{}},15000);beat.unref();res.on('close',()=>{clearInterval(beat);inspectSubs.delete(res);});}

const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.webp':'image/webp','.m4a':'audio/mp4'};
// HSTS: browsers that saw the site over HTTPS never use plain HTTP for it again (a year,
// sub-domains included). Sent only when the request came in over HTTPS (Coolify's proxy).
const HSTS='max-age=31536000; includeSubDomains';
const SECURITY_HEADERS={'cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'same-origin','permissions-policy':'camera=(), microphone=(), geolocation=(), payment=()','cross-origin-opener-policy':'same-origin',
 'content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"};
// Static files. Every page load used to download everything again (~900 KB): "no-cache"
// made browsers ask each time and the answer was always the whole file, uncompressed.
// Now: an ETag lets an unchanged file come back as "304 Not Modified"; files linked with
// ?v= (stamped from their modification time in index.html) are kept for a year, because a
// change gives them a new address (the page itself is never stored, so it always has the
// newest addresses);
// text is sent gzip-compressed, compressed once per version.
const zlib=await import('node:zlib');const gzipped=new Map();
const TEXT=new Set(['.js','.css','.html','.json','.svg','.webmanifest','.txt','.map']);
function sendStatic(req,res,f,name,contents,url){if(typeof contents==='string')contents=Buffer.from(contents);
 const ext=path.extname(f),st=fs.statSync(f),tag='W/"'+st.size.toString(36)+'-'+Math.round(st.mtimeMs).toString(36)+(name==='index.html'?'-'+require_hash(contents):'')+'"';
 const headers={'content-type':MIME[ext]||'application/octet-stream','etag':tag,'vary':'Accept-Encoding',
  'cache-control':name.endsWith('index.html')?'no-store':url.searchParams.has('v')?'public, max-age=31536000, immutable':'no-cache'};
 // The CENB service worker (phone notifications) may serve the whole cenb.suprempoker.com site.
 if(name==='cenb/sw.js')headers['service-worker-allowed']='/';
 if(req.headers['if-none-match']===tag){res.writeHead(304,headers);res.end();return;}
 if(TEXT.has(ext)&&contents.length>1024&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){
  const key=f+'|'+tag;let z=gzipped.get(key);if(!z){z=zlib.gzipSync(contents,{level:9});gzipped.set(key,z);if(gzipped.size>400)gzipped.delete(gzipped.keys().next().value);}
  res.writeHead(200,{...headers,'content-encoding':'gzip','content-length':z.length});res.end(req.method==='HEAD'?undefined:z);return;}
 res.writeHead(200,{...headers,'content-length':contents.length});res.end(req.method==='HEAD'?undefined:contents);}
const require_hash=buf=>crypto.createHash('sha1').update(buf).digest('base64url').slice(0,10);
export const server=http.createServer(async(req,res)=>{for(const [k,v] of Object.entries(SECURITY_HEADERS))res.setHeader(k,v);if(String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https')res.setHeader('strict-transport-security',HSTS);if(req.headers['x-forwarded-proto']==='https')res.setHeader('strict-transport-security','max-age=31536000; includeSubDomains');try{const url=new URL(req.url,'http://localhost')
 if(url.pathname.startsWith('/api/')){checkOwner();if(replaced)fail('The server is restarting. Please try again in a moment.',503);}const live=url.pathname.match(/^\/api\/table\/([^/]+)\/stream$/);if(live){openTableStream(req,res,decodeURIComponent(live[1]));return;}if(url.pathname==='/api/inspect/stream'){openInspectStream(req,res);return;}if(url.pathname==='/api/rake/events'){
 const token=(req.headers.authorization||'').replace(/^Bearer /,''),u=me(token);if(!u)fail('Login required',401);roleCheck(u,'CENTER','ADMIN','MANAGER','AGENT');
 res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','connection':'keep-alive','x-accel-buffering':'no'});
 // A light signal only: each page asks again for the period it shows.
 rakeClients.set(res,token);res.write('data: {"changed":true}\n\n');
 const heartbeat=setInterval(()=>res.write(': keepalive\n\n'),15000);heartbeat.unref();res.on('close',()=>{clearInterval(heartbeat);rakeClients.delete(res);});return;
 }if(url.pathname.startsWith('/api/')){let input='';for await(const c of req){input+=c;if(input.length>50_000)fail('Body too large',413);}let body={};try{body=input?JSON.parse(input):{};}catch{fail('Invalid JSON');}const action=url.pathname.slice(5);
 // Saving is failing: nothing new that moves money until it works again. Hands in play finish.
 if(saveFailed&&req.method==='POST'&&PAUSED.test(action)){save();if(saveFailed)fail('Saving is not working right now, so this was not done. Please try again shortly.',503);}
 const audited=req.method==='POST'&&AUDITED.has(action),actor=audited?me((req.headers.authorization||'').replace(/^Bearer /,'')):null,before=actor?auditBefore(action,body):null;const value=action.startsWith('cenb/')?await cenb.route(action.slice(5),body,(req.headers.authorization||'').replace(/^Bearer /,''),clientIp(req)):await route(req,res,url,body);if(actor&&actor.role!=='USER')audit(actor,action,body,req,{...before,...(value?.network?{network:value.network}:{})});res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(value));return;}// Search engines: robots.txt, sitemap.xml and the guide pages; the CENB domain is never indexed.
// One address for search engines: www.suprempoker.com moves for good to suprempoker.com (pages only; the API keeps working).
if(/^www\./i.test(String(req.headers.host||''))&&(req.method==='GET'||req.method==='HEAD')){res.writeHead(301,{location:'https://'+String(req.headers.host).replace(/^www\./i,'').replace(/:\d+$/,'')+url.pathname+url.search,'cache-control':'public, max-age=86400'});res.end();return;}
if(/^cenb\./i.test(String(req.headers.host||'')))res.setHeader('x-robots-tag','noindex, nofollow');
if(!indexNowTried&&String(req.headers.host||'').toLowerCase()==='suprempoker.com')pingIndexNow();
{const seo=(req.method==='GET'||req.method==='HEAD')&&seoResponse(req.headers.host,url.pathname);if(seo){let out=Buffer.from(seo.body);const h={'content-type':seo.type,'cache-control':'public, max-age=3600','vary':'Accept-Encoding'};
 if(out.length>1024&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){out=zlib.gzipSync(out,{level:9});h['content-encoding']='gzip';}
 res.writeHead(200,{...h,'content-length':out.length});res.end(req.method==='HEAD'?undefined:out);return;}}
let name=cenbDocument(req.headers.host,url.pathname)||(url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
let f=path.resolve(ROOT,'public',name);if(!f.startsWith(path.resolve(ROOT,'public')+path.sep))fail('Forbidden',403);let contents=fs.readFileSync(f);
 // Stamp stylesheet and script links with their modification time so phones and
 // browsers always fetch the newest version after a change.
 if(name.endsWith('index.html'))contents=String(contents).replace(/(\/[\w./-]+\.(?:css|js))\?v=[\w.-]+/g,(m,file)=>{try{return file+'?v='+Math.round(fs.statSync(path.join(ROOT,'public',file)).mtimeMs).toString(36);}catch{return m;}});
 sendStatic(req,res,f,name,contents,url);}catch(err){const status=err.status||(err.code==='ENOENT'?404:500);if(res.headersSent){res.end();if(status===500)noteError('request',err);return;}res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({error:status===500?'Server error':err.message}));if(status===500)noteError('request',err);}});
server.on('error',err=>{console.error('[Suprem Poker] server cannot start:',err.message);process.exit(1);});
// IndexNow: on the live domain, once per start, tell Bing and the other IndexNow engines about the public pages,
// only if they changed since the last successful ping (the fingerprint is kept in the saved state).
let indexNowTried=false;
function pingIndexNow(){indexNowTried=true;const fp=seoFingerprint();if(db.indexNowFp===fp)return;
 fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},body:JSON.stringify(indexNowBody()),signal:AbortSignal.timeout(15000)})
  .then(r=>{console.log('IndexNow',r.status);if(r.status===200||r.status===202){db.indexNowFp=fp;save();}}).catch(e=>console.log('IndexNow failed',e.message));}
server.listen(PORT,()=>console.log(`Suprem Poker http://localhost:${PORT}`));
// Set after everything started, so a failed start still stops the process.
process.on('uncaughtException',err=>noteError('unexpected',err));process.on('unhandledRejection',err=>noteError('unexpected',err));
// Stopping (a deploy sends SIGTERM): no new hands, running hands may finish, then the
// state is saved. A hand still running at the time limit gets its chips back on the next start.
// Below Docker's usual 10 s stop timeout, so the last save always happens before the process is killed.
const STOP_WAIT_MS=Number(process.env.STOP_WAIT_MS||8000);let stopping=null;
export function shutdown(wait=STOP_WAIT_MS){return stopping??=new Promise(resolve=>{if(replaced)return resolve();draining=true;const until=Date.now()+wait,busy=()=>[...runtime.values()].filter(t=>LIVE.includes(t.phase)).length;console.log(`[Suprem Poker] Stopping: waiting for ${busy()} running hand(s).`);queuePush();const check=setInterval(()=>{if(busy()&&Date.now()<until)return;clearInterval(check);console.log(`[Suprem Poker] Stopped with ${busy()} hand(s) unfinished.`);save();resolve();},200);});}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{if(stopping)process.exit(0);shutdown().then(()=>{try{store.close();}catch{}process.exit(0);});});
