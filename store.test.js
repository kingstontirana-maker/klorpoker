import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openStore} from './store.js';

const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'klor-store-'));
const sample=()=>({users:[{id:'c',username:'center',role:'CENTER',parentId:null,balance:900},{id:'u',username:'Ana',role:'USER',parentId:'c',balance:100}],ledger:[{id:'l1',type:'TRANSFER',from:'c',to:'u',amount:100,time:5}],tables:[{id:'1',name:'One',sb:100,bb:200},{id:'2',name:'Two',sb:100,bb:200}],rakePercent:5,nextTable:3,escrow:[{userId:'u',amount:50}],crypto:{deposits:[]}});

test('a new database is empty until the first save, then returns exactly what was saved',()=>{
 const file=path.join(tmp(),'a.db');let s=openStore(file);assert.equal(s.load(),null);
 const db=sample();s.commit(db);s.close();
 s=openStore(file);const back=s.load();s.close();
 assert.deepEqual(back,{...db,handSeq:0});
});

test('a save writes only changes: edits, new rows and removals all come back in order',()=>{
 const file=path.join(tmp(),'b.db');let s=openStore(file);const db=sample();s.commit(db);
 db.users[1].balance=70;db.users.push({id:'x',username:'New',role:'USER',parentId:'c',balance:0});db.ledger.push({id:'l2',type:'BUY_IN',amount:30,time:6});db.tables.splice(0,1);db.rakePercent=4;delete db.crypto;s.commit(db);s.close();
 s=openStore(file);const back=s.load();s.close();
 assert.deepEqual(back,{...db,handSeq:0});assert.deepEqual(back.users.map(u=>u.id),['c','u','x']);assert.deepEqual(back.ledger.map(l=>l.id),['l1','l2']);
});

test('a failed save changes nothing, and the next save writes it all',()=>{
 const file=path.join(tmp(),'c.db');let s=openStore(file);const db=sample();s.commit(db);
 db.users[0].balance=800;db.users[1].balance=200;db.users.push({username:'broken'});
 assert.throws(()=>s.commit(db));
 const peek=new DatabaseSync(file);assert.deepEqual(peek.prepare('SELECT balance FROM users ORDER BY rowid').all().map(r=>r.balance),[900,100],'both balances are still the old ones');peek.close();
 db.users.pop();s.commit(db);s.close();
 s=openStore(file);assert.deepEqual(s.load().users.map(u=>u.balance),[800,200]);s.close();
});

test('tables are real: balances and hierarchy can be queried',()=>{
 const file=path.join(tmp(),'d.db');const s=openStore(file);s.commit(sample());s.close();
 const peek=new DatabaseSync(file);assert.equal(peek.prepare("SELECT balance FROM users WHERE username='Ana' AND parent_id='c'").get().balance,100);assert.equal(peek.prepare("SELECT COUNT(*) AS n FROM ledger WHERE type='TRANSFER'").get().n,1);peek.close();
});

test('hands: filters, newest first, and a crash cannot reuse a number',()=>{
 const file=path.join(tmp(),'e.db');let s=openStore(file);s.commit(sample());
 for(let i=1;i<=5;i++)s.addHand({id:i,tableId:i%2?'1':'2',startedAt:i*100,players:[{username:i===3?'Ana':'Besi'}],pot:i});
 assert.deepEqual(s.listHands({},3).map(h=>h.id),[5,4,3]);
 assert.deepEqual(s.listHands({before:5,table:'1'},9).map(h=>h.id),[3,1]);
 assert.deepEqual(s.listHands({player:'ana'},9).map(h=>h.id),[3]);
 assert.deepEqual(s.listHands({from:200,to:300},9).map(h=>h.id),[3,2]);
 assert.equal(s.getHand(4).pot,4);assert.equal(s.getHand(99),null);s.close();
 s=openStore(file);assert.equal(s.load().handSeq,5,'handSeq was never saved, the stored hands decide');s.close();
});

test('moving from files: everything arrives, the files stay, duplicate hand numbers are kept apart',()=>{
 const dir=tmp(),state=path.join(dir,'state.json'),hands=path.join(dir,'hands.jsonl'),file=path.join(dir,'klor.db');
 const db={...sample(),handSeq:2};fs.writeFileSync(state,JSON.stringify(db));
 const lines=[1,2,1].map((id,k)=>JSON.stringify({id,tableId:'1',startedAt:k,players:[{username:'Ana'}],pot:k}));fs.writeFileSync(hands,lines.join('\n')+'\nnot json\n');
 const before=fs.readFileSync(state,'utf8');
 let s=openStore(file);const done=s.importFiles(state,hands);assert.equal(done.hands,3);assert.equal(done.skipped,1);s.close();
 assert.equal(fs.readFileSync(state,'utf8'),before,'the old file is untouched');
 s=openStore(file);const back=s.load();assert.deepEqual(back,{...db,handSeq:3});assert.deepEqual(s.listHands({},9).map(h=>h.pot),[2,1,0]);s.close();
});

test('a damaged state file stops the start instead of opening an empty database',()=>{
 const dir=tmp(),state=path.join(dir,'state.json'),file=path.join(dir,'klor.db');fs.writeFileSync(state,'{"users":[');
 const s=openStore(file);assert.throws(()=>s.importFiles(state,path.join(dir,'none')),/Cannot read/);assert.equal(s.load(),null);s.close();
});

test('only the newest transactions load into memory; older ones stay reachable and new ones keep their place',()=>{
 const file=path.join(tmp(),'f.db');let s=openStore(file);const db={...sample(),ledger:Array.from({length:10},(_,i)=>({id:'l'+i,type:i%2?'RAKE':'BUY_IN',amount:i,time:i}))};s.commit(db);s.close();
 s=openStore(file);const back=s.load(3);assert.deepEqual(back.ledger.map(l=>l.id),['l7','l8','l9']);assert.deepEqual(s.olderRake().map(l=>l.id),['l1','l3','l5']);
 const page=s.olderLedger(Infinity,4);assert.deepEqual(page.rows.map(l=>l.id),['l3','l4','l5','l6']);assert.deepEqual(s.olderLedger(page.seq,4).rows.map(l=>l.id),['l0','l1','l2']);
 back.ledger.push({id:'l10',type:'RAKE',amount:1,time:10});s.commit(back);s.close();
 s=openStore(file);assert.deepEqual(s.load(100).ledger.map(l=>l.id),Array.from({length:11},(_,i)=>'l'+i));s.close();
});

test('sessions, activity and reports are stored; statistics fill in for older databases',()=>{
 const file=path.join(tmp(),'g.db');let s=openStore(file);s.commit(sample());
 s.putSession('k1',{userId:'u',created:1});s.putSession('k2',{userId:'c',created:2});s.delSession('k2');assert.deepEqual(s.sessions(),[['k1',{userId:'u',created:1}]]);
 s.addAudit({at:1,actorId:'c',actor:'center',role:'CENTER',action:'rake',details:{percent:4}});s.addAudit({at:2,actor:'admin1',action:'transfer',target:'x'});
 assert.equal(s.listAudit({action:'rake'})[0].details.percent,4);assert.equal(s.listAudit({actor:'admin'}).length,1);assert.equal(s.listAudit({limit:1})[0].action,'transfer');
 s.addHand({id:1,tableId:'1',startedAt:Date.now(),winners:['Ana'],actions:[{street:'preflop',username:'Ana',type:'CALL'},{street:'flop',username:'Besi',type:'BET'}],players:[{userId:'u',username:'Ana',result:5},{userId:'b',username:'Besi',result:-5}]});
 const a=s.playerStats('u'),b=s.playerStats('b');assert.deepEqual([a.hands,a.won,a.vpip,a.net],[1,1,1,5]);assert.deepEqual([b.won,b.vpip,b.net],[0,0,-5]);assert.equal(a.days[0].net,5);
 assert.equal(s.playerHands('u',Infinity,5).length,1);assert.equal(s.playerHands('u',1,5).length,0);s.close();
 // An older database: hands without statistics rows.
 const old=new DatabaseSync(file);old.exec("DELETE FROM hand_players;DELETE FROM meta WHERE key='handPlayers'");old.close();
 s=openStore(file);assert.equal(s.playerStats('u').hands,1,'filled from the stored hands');s.close();
});

test('during a rolling deploy the older server can no longer write',()=>{
 const file=path.join(tmp(),'h.db'),a=openStore(file);a.claim();const old=sample();a.commit(old);assert.equal(a.isOwner(),true);
 const b=openStore(file);b.claim();const fresh=b.load();assert.equal(a.isOwner(),false);assert.equal(b.isOwner(),true);
 old.users[1].balance=999;old.escrow=[{userId:'u',amount:77}];assert.throws(()=>a.commit(old),/owns the database/);
 assert.throws(()=>a.addHand({id:5,players:[]}),/owns the database/);assert.throws(()=>a.putSession('x',{}),/owns the database/);assert.throws(()=>a.addAudit({at:1,action:'x'}),/owns the database/);
 fresh.users[0].balance+=1;b.commit(fresh);a.close();b.close();
 const c=openStore(file),now=c.load();c.close();assert.equal(now.users[1].balance,100,'the old server changed nothing');assert.deepEqual(now.escrow,[{userId:'u',amount:50}]);assert.equal(now.users[0].balance,901);assert.equal(now.handSeq,0);
});

test('no files: nothing to import',()=>{
 const dir=tmp(),s=openStore(path.join(dir,'klor.db'));assert.equal(s.importFiles(path.join(dir,'a'),path.join(dir,'b')),null);s.close();
});

test('database browser: every table, newest first, secrets masked, read-only',async()=>{
 const {openStore}=await import('./store.js');const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dbb-')),s=openStore(path.join(dir,'b.db'));
 s.commit({users:[{id:'u1',username:'ann',role:'USER',balance:500,salt:'abc',passHash:'def',cryptoSecret:'zzz'}],ledger:[{id:'l1',type:'TRANSFER',amount:5,time:1},{id:'l2',type:'TRANSFER',amount:7,time:2}],tables:[],rakePercent:5});
 const names=s.browseTables().map(t=>t.name);for(const n of ['users','ledger','hands','audit','settings'])assert.ok(names.includes(n),n);
 const u=s.browseRows('users');const row=Object.fromEntries(u.columns.map((c,i)=>[c,u.rows[0][i]]));
 assert.equal(row.username,'ann');assert.equal(row.balance,500);assert.equal(row.salt,'••••••');assert.equal(row.passHash,'••••••');assert.equal(row.cryptoSecret,'••••••');
 const l=s.browseRows('ledger');assert.equal(l.rows[0][l.columns.indexOf('id')],'l2','newest first');
 assert.equal(s.browseRows('users',{q:"x' OR 1=1 --"}).total,0,'search is a value, never SQL');
 assert.throws(()=>s.browseRows('users; DROP TABLE users'),/Unknown table/);assert.equal(s.browseRows('users').total,1,'nothing was dropped');
 s.close();fs.rmSync(dir,{recursive:true,force:true});
});

test('who each bot won from and lost to, hand by hand',()=>{
 const s=openStore(path.join(tmp(),'bots.db'));s.commit(sample());
 const P=(id,name,result,bot)=>({userId:id,username:name,result,...(bot?{bot:true}:{})});
 // Hand 1: the bot wins 3: Ana lost 2, Besi lost 1 → 2 from Ana, 1 from Besi.
 s.addHand({id:1,tableId:'1',table:'One',startedAt:1000,players:[P('b','Bot1',3,true),P('u','Ana',-2),P('v','Besi',-1)],winners:['Bot1']});
 // Hand 2: the bot loses 4: Ana won 3, rake 1 → 3 to Ana (the rest went to the rake).
 s.addHand({id:2,tableId:'1',table:'One',startedAt:2000,players:[P('b','Bot1',-4,true),P('u','Ana',3)],winners:['Ana']});
 // Hand 3: two bots: Bot1 wins 2 from Bot2.
 s.addHand({id:3,tableId:'1',table:'One',startedAt:3000,players:[P('b','Bot1',2,true),P('c2','Bot2',-2,true)],winners:['Bot1']});
 const rows=s.botOpponents(0,10000,'b'),by=id=>rows.find(r=>r.id===id);
 assert.deepEqual([by('u').hands,by('u').won,by('u').lost],[2,2,3],'Ana gave it 2 and took 3');
 assert.deepEqual([by('v').won,by('v').lost],[1,0]);assert.deepEqual([by('c2').won,by('c2').isBot],[2,1]);
 assert.equal(s.botOpponents(0,1500,'b').length,2,'only the period');
 s.addHand({id:4,tableId:'2',table:'Two',startedAt:4000,players:[P('b','Bot1',5,true),P('w','Cara',-5)],winners:['Bot1']});
 assert.deepEqual(s.botOpponents(0,10000,'','2').map(r=>[r.id,r.won]),[['w',5]],'only the chosen table');
 assert.equal(s.botOpponents(0,10000,'','1').some(r=>r.id==='w'),false);
 s.close();
});

test('bots against players are counted before the rake: their total equals the CENB profit; older hands get the rake once',()=>{
 const dir=tmp(),file=path.join(dir,'rake.db');let s=openStore(file);s.commit(sample());
 const P=(id,name,result,rake,bot)=>({userId:id,username:name,result,...(rake?{rake}:{}),...(bot?{bot:true}:{})});
 // Pot 20, rake 1 (bot 0.5, Ana 0.5): the bot wins 9.5 after rake, Ana loses 10.5 → the bot took 10 from her before the rake.
 s.addHand({id:1,tableId:'1',hand:1,startedAt:1000,rake:1,players:[P('b','Bot1',9.5,0.5,true),P('u','Ana',-10.5,0.5)],winners:['Bot1']});
 // Two bots and Ana: Bot2 loses 5 to Bot1, Ana loses 4 to Bot1 (no rake).
 s.addHand({id:2,tableId:'1',hand:2,startedAt:2000,players:[P('b','Bot1',9,0,true),P('c2','Bot2',-5,0,true),P('u','Ana',-4)],winners:['Bot1']});
 const rows=s.botOpponents(0,10000),ana=rows.filter(r=>r.id==='u');
 assert.equal(Math.round(ana.reduce((n,r)=>n+r.won-r.lost,0)*100),1400,'10 + 4 from Ana = what the bots made (9.5+0.5 rake, then 9-5)');
 assert.deepEqual(s.botOpponentHands(0,10000).map(r=>[r.id,r.hands]),[['u',2]],'each hand once, not once per bot');
 assert.deepEqual(s.botOpponentHands(0,10000).map(r=>[Math.round(r.result*100),Math.round(r.rake*100)]),[[-1450,50]],'her exact result and rake');
 assert.equal(s.botHands(0,10000),2);assert.equal(s.botHands(0,10000,'c2'),1);
 s.close();
 // An older database: the column is missing and the rake is in the ledger only.
 const old=path.join(dir,'old.db'),raw=new DatabaseSync(old);
 raw.exec("CREATE TABLE hand_players(hand_id INTEGER NOT NULL,user_id TEXT NOT NULL,username TEXT,started_at INTEGER,result REAL NOT NULL,won INTEGER NOT NULL,vpip INTEGER NOT NULL,bot INTEGER NOT NULL,PRIMARY KEY(hand_id,user_id));CREATE TABLE hands(id INTEGER PRIMARY KEY,table_id TEXT,started_at INTEGER,players TEXT NOT NULL,data TEXT NOT NULL);CREATE TABLE ledger(seq INTEGER PRIMARY KEY AUTOINCREMENT,data TEXT NOT NULL,type TEXT GENERATED ALWAYS AS (json_extract(data,'$.type')) VIRTUAL,time INTEGER GENERATED ALWAYS AS (json_extract(data,'$.time')) VIRTUAL);");
 raw.prepare('INSERT INTO hands VALUES(?,?,?,?,?)').run(7,'1',1000,'',JSON.stringify({id:7,tableId:'1',hand:3,startedAt:1000,rake:1}));
 for(const [u,r,b] of [['b',9.5,1],['u',-10.5,0]])raw.prepare('INSERT INTO hand_players VALUES(7,?,?,1000,?,0,0,?)').run(u,u,r,b);
 raw.prepare('INSERT INTO ledger(data) VALUES(?)').run(JSON.stringify({type:'RAKE',tableId:'1',hand:3,time:900,amount:100,allocations:[{userId:'b',amount:90,bot:true}]}),);
 raw.prepare('INSERT INTO ledger(data) VALUES(?)').run(JSON.stringify({type:'RAKE',tableId:'1',hand:3,time:1500,amount:100,allocations:[{userId:'b',amount:50,bot:true},{userId:'u',amount:50}]}));
 raw.close();s=openStore(old);
 assert.equal(Math.round(s.botOpponents(0,10000)[0].won*100),1000,'the rake of the entry after the hand started');
 s.close();s=openStore(old);assert.equal(Math.round(s.botOpponents(0,10000)[0].won*100),1000,'filled once');s.close();
 fs.rmSync(dir,{recursive:true,force:true});
});

test('what CENB won from one player, without the player rake, at a table or since a moment',()=>{
 const dir=tmp(),s=openStore(path.join(dir,'vs.db'));s.commit(sample());
 const P=(id,name,result,rake,bot)=>({userId:id,username:name,result,...(rake?{rake}:{}),...(bot?{bot:true}:{})});
 s.addHand({id:1,tableId:'1',hand:1,startedAt:1000,rake:1,players:[P('b','Bot1',9.5,0.5,true),P('u','Ana',-10.5,0.5)],winners:['Bot1']});
 s.addHand({id:2,tableId:'2',hand:1,startedAt:5000,players:[P('b','Bot1',9,0,true),P('c2','Bot2',-5,0,true),P('u','Ana',-4)],winners:['Bot1']});
 s.addHand({id:3,tableId:'1',hand:2,startedAt:6000,players:[P('b','Bot1',-3,0,true),P('u','Ana',3)],winners:['Ana']});
 assert.deepEqual(s.playerVsBots('u'),{hands:3,took:14,gave:3,net:11},'10 + 4 taken, 3 given back');
 assert.deepEqual(s.playerVsBots('u',{tableId:'1'}),{hands:2,took:10,gave:3,net:7});
 assert.deepEqual(s.playerVsBots('u',{since:5500}),{hands:1,took:0,gave:3,net:-3});
 s.close();fs.rmSync(dir,{recursive:true,force:true});
});
