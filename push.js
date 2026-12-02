// Web Push without libraries: VAPID (RFC 8292) and the aes128gcm message encryption (RFC 8291),
// so a phone that added CENB to its home screen gets a notification even with the app closed.
import crypto from 'node:crypto';

const b64u=b=>Buffer.from(b).toString('base64url');
const fromB64u=s=>Buffer.from(String(s),'base64url');
const hmac=(key,data)=>crypto.createHmac('sha256',key).update(data).digest();

// The server's VAPID key pair, made once and kept in the database (public key as the browser needs it).
export function vapidKeys(db){
 if(!db.vapid){const {privateKey,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});
  const jwk=publicKey.export({format:'jwk'});
  db.vapid={publicKey:b64u(Buffer.concat([Buffer.from([4]),fromB64u(jwk.x),fromB64u(jwk.y)])),privateKey:privateKey.export({format:'jwk'})};}
 return db.vapid;}

// RFC 8291: the payload encrypted for one subscription (its p256dh key and auth secret).
export function encrypt(payload,{p256dh,auth},salt=crypto.randomBytes(16)){
 const uaPublic=fromB64u(p256dh),authSecret=fromB64u(auth);if(uaPublic.length!==65||authSecret.length<16)throw Error('Invalid subscription keys');
 const server=crypto.createECDH('prime256v1');server.generateKeys();
 const asPublic=server.getPublicKey(),secret=server.computeSecret(uaPublic);
 const ikm=hmac(hmac(authSecret,secret),Buffer.concat([Buffer.from('WebPush: info\0'),uaPublic,asPublic,Buffer.from([1])]));
 const prk=hmac(salt,ikm);
 const cek=hmac(prk,Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'),Buffer.from([1])])).subarray(0,16);
 const nonce=hmac(prk,Buffer.concat([Buffer.from('Content-Encoding: nonce\0'),Buffer.from([1])])).subarray(0,12);
 const c=crypto.createCipheriv('aes-128-gcm',cek,nonce);
 const body=Buffer.concat([c.update(Buffer.concat([Buffer.from(payload),Buffer.from([2])])),c.final(),c.getAuthTag()]);
 const rs=Buffer.alloc(4);rs.writeUInt32BE(4096);
 return Buffer.concat([salt,rs,Buffer.from([asPublic.length]),asPublic,body]);}

// The VAPID header: a short signed token for the push service of that endpoint.
export function vapidHeader(endpoint,keys,subject='https://cenb.suprempoker.com'){
 const aud=new URL(endpoint).origin,head=b64u(JSON.stringify({typ:'JWT',alg:'ES256'})),claims=b64u(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+12*3600,sub:subject}));
 const key=crypto.createPrivateKey({key:keys.privateKey,format:'jwk'});
 const sig=crypto.sign('sha256',Buffer.from(head+'.'+claims),{key,dsaEncoding:'ieee-p1363'});
 return 'vapid t='+head+'.'+claims+'.'+b64u(sig)+', k='+keys.publicKey;}

// Sends one notification; resolves to the push service's answer: its status (404/410: the subscription is
// gone) and, when refused, its reason.
export async function sendPush(sub,message,keys,{fetch:f=globalThis.fetch,ttl=3600}={}){
 const res=await f(sub.endpoint,{method:'POST',headers:{'content-encoding':'aes128gcm','content-type':'application/octet-stream',ttl:String(ttl),urgency:'high',authorization:vapidHeader(sub.endpoint,keys)},body:encrypt(JSON.stringify(message),sub.keys)});
 let reason='';if(res.status>=300){try{reason=(await res.text()).slice(0,200);}catch{}}
 return {status:res.status,reason};}
