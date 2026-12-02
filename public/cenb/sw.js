// CENB on the phone's home screen: shows the notifications the server sends (a real player sat down),
// even with the app closed. It does not touch any request of the page.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let m={};try{m=e.data?e.data.json():{};}catch{m={body:e.data?.text()||''};}
 e.waitUntil(self.registration.showNotification(m.title||'CENB',{body:m.body||'',tag:m.tag||'cenb',renotify:true,requireInteraction:true,icon:'/icon.png?v=2',badge:'/icon.png?v=2',vibrate:[200,100,200,100,400],data:{url:m.url||'/cenb/'}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL(e.notification.data?.url||'/cenb/',self.location.origin).href;
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{const open=list.find(c=>new URL(c.url).pathname.startsWith('/cenb')||new URL(c.url).hostname.startsWith('cenb.'));
  // CENB already open: it comes to the front and opens the table; otherwise it opens on that table.
  if(open){open.postMessage({openTable:new URL(url).searchParams.get('table')});return open.focus().catch(()=>self.clients.openWindow(url));}return self.clients.openWindow(url);}));});
