import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {vapidKeys,encrypt,vapidHeader} from './push.js';
import {createCenb} from './cenb.js';

const hmac=(k,d)=>crypto.createHmac('sha256',k).update(d).digest();
// What the phone does (RFC 8291), to check the server's message can be read.
function phone(){const ecdh=crypto.createECDH('prime256v1');ecdh.generateKeys();const auth=crypto.randomBytes(16);
 return {keys:{p256dh:ecdh.getPublicKey().toString('base64url'),auth:auth.toString('base64url')},
  read(body){const salt=body.subarray(0,16),rs=body.readUInt32BE(16),idlen=body[20],asPublic=body.subarray(21,21+idlen),ct=body.subarray(21+idlen);assert.equal(rs,4096);
   const secret=ecdh.computeSecret(asPublic),ikm=hmac(hmac(auth,secret),Buffer.concat([Buffer.from('WebPush: info\0'),ecdh.getPublicKey(),asPublic,Buffer.from([1])])),prk=hmac(salt,ikm);
   const cek=hmac(prk,Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0,16),nonce=hmac(prk,Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0,12);
   const d=crypto.createDecipheriv('aes-128-gcm',cek,nonce);d.setAuthTag(ct.subarray(-16));const plain=Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]);
   assert.equal(plain.at(-1),2,'last record');return plain.subarray(0,-1).toString();}};}

test('web push: the message is encrypted so only that phone reads it',()=>{
 const p=phone(),body=encrypt(JSON.stringify({title:'Hi'}),p.keys);assert.deepEqual(JSON.parse(p.read(body)),{title:'Hi'});
 assert.throws(()=>phone().read(body),'another phone cannot read it');
 assert.throws(()=>encrypt('x',{p256dh:'abc',auth:'abc'}),/Invalid/);
});

test('web push: VAPID keys are made once and the header is signed with them',()=>{
 const db={},k=vapidKeys(db);assert.equal(vapidKeys(db),k);assert.equal(Buffer.from(k.publicKey,'base64url').length,65);
 const h=vapidHeader('https://fcm.googleapis.com/fcm/send/abc',k),[,jwt,key]=h.match(/^vapid t=([^,]+), k=(.+)$/);assert.equal(key,k.publicKey);
 const [head,claims,sig]=jwt.split('.');const c=JSON.parse(Buffer.from(claims,'base64url'));assert.equal(c.aud,'https://fcm.googleapis.com');assert.ok(c.exp>Date.now()/1000);
 const pub=crypto.createPublicKey({key:{kty:'EC',crv:'P-256',x:k.privateKey.x,y:k.privateKey.y},format:'jwk'});
 assert.ok(crypto.verify('sha256',Buffer.from(head+'.'+claims),{key:pub,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')));
});

test('CENB: a real player sitting down makes one notice and a phone notification; bots and the same player again do not',async()=>{
 const users=[{id:'c',username:'center',role:'CENTER',balance:0},{id:'h1',username:'Mario'},{id:'b1',username:'Bot1',isBot:true}];
 const t={id:'7',name:'Geneva I',seats:[null,null,null,null]},runtime=new Map([['7',t]]),sent=[];
 const db={users,ledger:[]},fail=(m,s=400)=>{throw Object.assign(Error(m),{status:s});};
 const push=async(sub,msg)=>{sent.push([sub.endpoint,msg]);return sub.endpoint.endsWith('gone')?410:201;};
 const c=createCenb({db,bots:{route:p=>p==='/api/bots/overview'?{bots:[]}:undefined},save:()=>{},fail,env:{CENB_PASSWORD:'server-side-pass-1'},runtime,push});
 const {token}=c.route('login',{username:'cenb',password:'server-side-pass-1'},'','1');
 assert.throws(()=>c.route('push/subscribe',{subscription:{endpoint:'https://evil.example/x',keys:{p256dh:'a',auth:'b'}}},token,'1'),/cannot receive/,'only browser push services');
 assert.throws(()=>c.route('push/key',{},'','1'),/Sign in/);
 assert.equal(c.route('push/key',{},token,'1').publicKey,db.vapid.publicKey);
 const p=phone();c.route('push/subscribe',{subscription:{endpoint:'https://fcm.googleapis.com/fcm/send/ok',keys:p.keys}},token,'1');
 c.route('push/subscribe',{subscription:{endpoint:'https://web.push.apple.com/gone',keys:p.keys}},token,'1');
 c.scan(1000);
 t.seats[0]={userId:'b1',username:'Bot1'};assert.deepEqual(c.scan(2000),[],'a bot is not announced');
 t.seats[1]={userId:'h1',username:'Mario'};const [a]=c.scan(3000);assert.equal(a.player,'Mario');assert.equal(a.table,'Geneva I');assert.equal(a.bots,1);assert.equal(a.humans,1);
 await new Promise(r=>setTimeout(r,10));
 assert.equal(sent.length,2);assert.match(sent[0][1].title,/Mario/);assert.match(sent[0][1].url,/table=7/);
 assert.deepEqual(db.cenbPush.map(x=>x.endpoint),['https://fcm.googleapis.com/fcm/send/ok'],'a phone that is gone is removed');
 assert.equal(c.route('overview',{},token,'1').alerts[0].player,'Mario');
 const dev=c.route('push/devices',{endpoint:'https://fcm.googleapis.com/fcm/send/ok'},token,'1').devices;assert.equal(dev.length,1);assert.equal(dev[0].mine,true);assert.equal(dev[0].last.status,201,'the push service answer is kept');assert.ok(!JSON.stringify(dev).includes('fcm/send/ok'),'the address itself is not shown');
 assert.deepEqual(c.route('push/test',{endpoint:'https://fcm.googleapis.com/fcm/send/ok',delay:10},token,'1'),{ok:true,scheduled:10});
 t.seats[1]=null;c.scan(4000);t.seats[2]={userId:'h1',username:'Mario'};assert.deepEqual(c.scan(5000),[],'the same player again within 10 minutes: no second notice');
 t.seats[2]=null;c.scan(6000);t.seats[2]={userId:'h1',username:'Mario'};assert.equal(c.scan(5000+600001).length,1);
 assert.deepEqual(await c.route('push/test',{endpoint:'https://fcm.googleapis.com/fcm/send/ok'},token,'1'),{ok:true});
 c.route('push/unsubscribe',{endpoint:'https://fcm.googleapis.com/fcm/send/ok'},token,'1');assert.equal(db.cenbPush.length,0);
 // CENB stays signed in: the session survives a restart (the same database), only a hash of the token is kept.
 assert.ok(!JSON.stringify(db.cenbSessions).includes(token));
 const again=createCenb({db,bots:{route:p=>p==='/api/bots/overview'?{bots:[]}:undefined},save:()=>{},fail,env:{CENB_PASSWORD:'server-side-pass-1'},push});
 assert.ok(again.route('overview',{},token,'1').signIn,'still signed in after a restart');
 again.route('logout',{},token,'1');assert.throws(()=>again.route('overview',{},token,'1'),/Sign in/);assert.equal(db.cenbSessions.length,0);
});
