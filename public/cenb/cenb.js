// CENB · the bot control room. Its own sign-in; the token lives only in this tab.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>'€'+Number(n||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=n=>'<b class="'+(n>0?'up':n<0?'down':'')+'">'+(n>0?'+':'')+eur(n)+'</b>';
const ago=t=>{const s=Math.round((Date.now()-t)/1000);return s<60?s+' sek':s<3600?Math.round(s/60)+' min':Math.round(s/3600)+' orë';};
// The sign-in is kept on this device (it stays online until "Dil").
let token=null;try{token=localStorage.getItem('cenbToken')||sessionStorage.getItem('cenbToken');}catch{}
const keepToken=t=>{try{localStorage.setItem('cenbToken',t);}catch{try{sessionStorage.setItem('cenbToken',t);}catch{}}};
let pendingTable=new URLSearchParams(location.search).get('table');
let data=null,tab='bots',editing=null,expandedBot=null;

function toast(text,bad=false){const t=$('#toast');t.textContent=text;t.className='show'+(bad?' bad':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className='',3200);}
async function api(path,body){
 const r=await fetch('/api/cenb/'+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body||{})});
 const j=await r.json().catch(()=>({error:'The server did not answer'}));
 if(r.status===401&&!['login','setup','password'].includes(path)){signOut();throw Error('Hyr sërish në CENB');}
 if(!r.ok)throw Error(j.error||'Error');return j;
}
function signOut(){token=null;try{localStorage.removeItem('cenbToken');sessionStorage.removeItem('cenbToken');}catch{}data=null;$('#app').classList.add('hidden');$('#login').classList.remove('hidden');showSignIn();}

$('#loginForm').onsubmit=async e=>{e.preventDefault();$('#loginErr').textContent='';const f=e.target;
 try{const r=await api('login',{username:f.username.value,password:f.password.value});token=r.token;keepToken(token);f.reset();await start();}
 catch(err){$('#loginErr').textContent=err.message;}};
$('#setupForm').onsubmit=async e=>{e.preventDefault();$('#setupErr').textContent='';const f=e.target;if(f.password.value!==f.again.value){$('#setupErr').textContent='Fjalëkalimet e reja nuk janë njësoj';return;}
 try{const r=await api('setup',{centerUsername:f.centerUsername.value,centerPassword:f.centerPassword.value,username:f.username.value,password:f.password.value});token=r.token;keepToken(token);f.reset();toast('Hyrja e CENB u krijua. Përdoruesi: '+r.user);await start();}
 catch(err){$('#setupErr').textContent=err.message;}};
// Other CENB sign-ins (only the main one sees and manages them).
function renderUsers(list){$('#usersList').innerHTML=list.length?table(['Përdoruesi','Shtuar','Nga',''],list.map(x=>'<tr><td>'+safe(x.user)+'</td><td>'+new Date(x.at).toLocaleString('en-GB',{timeZone:'Europe/Tirane'})+'</td><td>'+safe(x.by||'')+'</td><td><button type="button" class="small" data-del-user="'+safe(x.user)+'">Hiq</button></td></tr>')):'<p class="muted">Asnjë përdorues tjetër.</p>';
 $$('[data-del-user]').forEach(b=>b.onclick=async()=>{if(!confirm('Të hiqet '+b.dataset.delUser+' nga CENB?'))return;try{renderUsers((await api('users/remove',{username:b.dataset.delUser})).users);toast('U hoq');}catch(err){toast(err.message,true);}});}
async function loadUsers(){try{renderUsers((await api('users')).users);}catch{}}
$('#usersForm').onsubmit=async e=>{e.preventDefault();const f=e.target;if(f.password.value!==f.again.value)return toast('Fjalëkalimet nuk janë njësoj',true);
 try{const r=await api('users/add',{username:f.username.value,password:f.password.value});f.reset();renderUsers(r.users);toast('Përdoruesi u shtua');}catch(err){toast(err.message,true);}};
$('#passForm').onsubmit=async e=>{e.preventDefault();const f=e.target;if(f.next.value!==f.again.value)return toast('Fjalëkalimet e reja nuk janë njësoj',true);try{await api('password',{current:f.current.value,next:f.next.value});f.reset();toast('Fjalëkalimi u ndryshua');}catch(err){toast(err.message,true);}};
async function showSignIn(){try{const s=await fetch('/api/cenb/status',{method:'POST'}).then(r=>r.json());$('#setupForm').classList.toggle('hidden',!s.setup);$('#loginForm').classList.toggle('hidden',!!s.setup);}catch{}}
$('#logout').onclick=async()=>{try{await api('logout');}catch{}signOut();};

async function start(){$('#login').classList.add('hidden');$('#app').classList.remove('hidden');await refresh(true);pushState();
 // Opened from a phone notification: straight to that table.
 if(pendingTable){const want=pendingTable;pendingTable=null;if(location.search)history.replaceState(null,'',location.pathname);goTable(want);}}
// Straight to a table (from a phone notification): the Tavolinat tab, then that table live.
function goTable(id){if(!id)return;if(!token||!data){pendingTable=id;return;}try{$('#tabs [data-tab="tables"]')?.click();openLive(String(id));}catch{}}

// ---- Tabs ----
$('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;if(tab==='bonus')loadBonuses();$$('#tabs [data-tab]').forEach(x=>x.classList.toggle('on',x===b));$$('[data-pane]').forEach(p=>p.classList.toggle('hidden',p.dataset.pane!==tab));};

// ---- Settings shared by "one bot", "many bots" and "edit" ----
function botClashField(c={}){
 return '<label>Bot kundër bot<select name="botClash">'+Object.entries({off:'Sjellja aktuale',balanced:'Përplasje e moderuar',aggressive:'Përplasje agresive'}).map(([k,v])=>'<option value="'+k+'"'+((c.botClash||'balanced')===k?' selected':'')+'>'+v+'</option>').join('')+'</select><small>Vetëm kur në dorë mbeten bota; lojtarët realë duhet të kenë bërë fold.</small></label>';
}
function configFields(c={},mix=false){
 const tables=data?.catalog||[],styles=data?.styles||{low:'Tight',medium:'Balanced',high:'Aggressive'},auto=(c.tableId??'auto')==='auto';
 return botClashField(c)+'<label>Stili<select name="risk">'+(mix?'<option value="mix">Të përziera</option>':'')+Object.entries(styles).map(([k,v])=>'<option value="'+k+'"'+((c.risk||(mix?'mix':'medium'))===k?' selected':'')+'>'+safe(v)+'</option>').join('')+'</select></label>'
  +'<label>Mënyra<select name="mode"><option value="play">Luan duar</option><option value="seat"'+(c.mode==='seat'?' selected':'')+'>Vetëm zë vend · nuk luan</option></select></label>'
  +'<label>Kur niset<select name="waitForPlayers"><option value="false">Ulet kur ka lojtarë</option><option value="true"'+(c.waitForPlayers?' selected':'')+'>Ulet direkt · luan edhe me bota</option></select></label>'
  +'<label>Tavolina<select name="tableId" data-table><option value="auto"'+(auto?' selected':'')+'>Auto · zgjedh vetë ku duhet</option>'+tables.map(t=>'<option value="'+safe(t.id)+'"'+(c.tableId===t.id?' selected':'')+'>'+safe(t.name)+' · '+eur(t.sb)+'/'+eur(t.bb)+' · '+t.size+' vende</option>').join('')+'</select></label>'
  +'<label data-auto'+(auto?'':' class="hidden"')+'>Buy-in (big blinds)<input name="buyinBB" type="number" min="10" max="100" step="1" value="'+(c.buyinBB||100)+'"></label>'
  +'<label data-auto'+(auto?'':' class="hidden"')+'>Big blind max (€) · 0 pa limit<input name="maxBB" type="number" min="0" step="0.01" value="'+(c.maxBB||0)+'"></label>'
  +'<label data-fixed'+(auto?' class="hidden"':'')+'>Buy-in (€)<input name="buyin" type="number" min="0.01" step="0.01" value="'+(c.buyin||'')+'"></label>'
  +'<label>Limit humbjeje (€)<input name="stopLoss" type="number" min="0.01" step="0.01" value="'+(c.stopLoss||'')+'" required></label>'
  +'<label>Limit fitimi (€) · 0 pa limit<input name="stopWin" type="number" min="0" step="0.01" value="'+(c.stopWin??0)+'"></label>';
}
function bindConfig(root){const sel=root.querySelector('[data-table]');if(!sel)return;const sync=()=>{const auto=sel.value==='auto';root.querySelectorAll('[data-auto]').forEach(x=>x.classList.toggle('hidden',!auto));root.querySelectorAll('[data-fixed]').forEach(x=>x.classList.toggle('hidden',auto));
 const t=(data?.catalog||[]).find(t=>t.id===sel.value),b=root.querySelector('[name=buyin]');if(t&&b){b.min=t.min;b.max=t.max;b.placeholder=eur(t.min)+' – '+eur(t.max);if(!b.value)b.value=t.max;}};sel.onchange=sync;sync();}
const formBody=f=>{const o=Object.fromEntries(new FormData(f));const auto=o.tableId==='auto';if(auto)delete o.buyin;else{delete o.buyinBB;delete o.maxBB;}return o;};
function renderForms(){for(const box of $$('[data-config]')){const form=box.closest('form');if(form.contains(document.activeElement)&&box.childElementCount)continue;if(box.dataset.done)continue;box.innerHTML=configFields({},box.hasAttribute('data-mix'));box.dataset.done='1';bindConfig(form);}}
$('#createOne').onsubmit=async e=>{e.preventDefault();try{await api('bots/create',formBody(e.target));toast('Boti u krijua. Shtyp "Nis" kur të jesh gati.');e.target.name.value='';await refresh();}catch(err){toast(err.message,true);}};
$('#createMany').onsubmit=async e=>{e.preventDefault();try{const r=await api('bots/bulk',formBody(e.target));toast(r.ids.length+' bota u krijuan, të ndalur.');await refresh();}catch(err){toast(err.message,true);}};

// ---- Numbers at the top ----
function renderKpis(){
 const g=data.guard,W=data.wallets||{credit:0,profit:0,rake:0,inBots:0},b=data.bots,playing=b.filter(x=>x.seatedAt).length,on=b.filter(x=>x.enabled).length,rake=b.reduce((n,x)=>n+x.rakePaid,0),house=b.reduce((n,x)=>n+x.house,0);
 const humans=data.tables.filter(t=>t.bots>0).reduce((n,t)=>n+t.humans,0);
 const meter=(v,limit)=>limit>0?'<div class="meter" title="'+Math.round(Math.max(0,-v)/limit*100)+'% e limitit"><i style="width:'+Math.min(100,Math.max(0,-v)/limit*100)+'%"></i></div>':'<span>pa limit</span>';
 $('#kpis').innerHTML=[
  ['Profit sot ↗',signed(data.profitToday?.profit||0),'<span>'+(data.profitToday?.hands||0)+' duar · tavolina '+signed(data.profitToday?.net||0).replace('<b','<i').replace('</b>','</i>')+' · rake '+eur(data.profitToday?.rake||0)+'</span>'+(g.dailyLimit>0?'<span>Limit humbjeje '+eur(g.dailyLimit)+'</span>'+meter(g.today,g.dailyLimit):''),'profitCard'],
  ['Kuleta e CENB','<b>'+eur(W.credit)+'</b>','<span>kapitali i CENB · nga qendra + teprica pas rikreditimit · në bota '+eur(W.inBots)+'</span><div class="miniRow"><button type="button" class="mini" data-wallet="credit">+ Nga qendra</button><button type="button" class="mini ghost" data-wallet="return"'+(W.credit>0?'':' disabled')+'>Kthe te qendra</button></div>'],
  ['Botat','<b>'+playing+' <small class="muted">/ '+on+' / '+b.length+'</small></b>','<span>në tavolinë / ndezur / gjithsej</span>'],
  ['Lojtarë që luajnë me bota','<b>'+humans+'</b>','<span>lojtarë të vërtetë në tavolina me bota</span>'],
  ['Rake i botave','<b>'+eur(data.cenbRake||0)+'</b>','<span>kapital për rikreditimin e botave · gjithsej '+eur(rake)+'</span><div class="miniRow"><button type="button" class="mini" data-wallet="rake"'+((data.cenbRake||0)>0?'':' disabled')+'>Tërhiq te kuleta e CENB</button></div>'],
  ['Kthyer te lojtarët','<b>'+eur(b.reduce((n,x)=>n+(x.returned||0),0))+'</b>','<span>Objektivi '+Number(g.returnPercent||0)+'% · në dispozicion '+eur(b.reduce((n,x)=>n+(x.returnAvailable||0),0))+'</span>'],
 ].map(([k,v,s,cls])=>'<div class="kpi'+(cls?' '+cls:'')+'"'+(cls==='profitCard'?' role="button" tabindex="0" title="Hap detajet e profitit"':'')+'><small>'+k+'</small>'+v.replace(/^<b class/,'<b class')+s+'</div>').join('');
 const stopped=g.stopped||[];$('#banner').classList.toggle('hidden',!stopped.length);$('#banner').textContent=stopped.length?'Limiti i shtëpisë u arrit ('+stopped.map(x=>x.replace('House ','').replace(' limit reached','')).join(', ')+'): të gjithë botat u ndalën dhe nisin vetë në periudhën tjetër.':'';
}

// ---- Bots ----
const statusSq=s=>s.replace('Playing at','Luan te').replace('Looking for a table','Kërkon tavolinë').replace('Resting until','Pushim deri').replace('Waiting for players','Pret lojtarë').replace('Stopped','I ndalur').replace('Loss limit reached','Arriti limitin e humbjes').replace('Win limit reached','Arriti limitin e fitimit').replace('Wallet smaller than the buy-in','Portofoli më i vogël se buy-in').replace(/House (daily|weekly|monthly) limit reached/,(m,p)=>'Limiti '+({daily:'ditor',weekly:'javor',monthly:'mujor'}[p])+' i shtëpisë');
function renderBots(force=false){
 const list=$('#botList');if(!force&&editing&&list.querySelector('[data-edit]'))return;
 const focused=document.activeElement?.closest('#botList [data-act]'),focusId=focused?.closest('[data-id]')?.dataset.id,focusAct=focused?.dataset.act;
 $('#nBots').textContent=data.bots.length;const shown=filterBots(data.bots);$('#bfCount').textContent=shown.length+' nga '+data.bots.length;
 list.innerHTML=shown.length?shown.map(b=>{const err=!b.enabled&&b.status!=='Stopped';
  const open=expandedBot===b.id;
  return '<article class="bot'+(b.seatedAt?' on':'')+(err?' err':'')+'" data-id="'+safe(b.id)+'" role="listitem"><button type="button" class="botRow" data-act="details" aria-expanded="'+open+'" aria-controls="bot-details-'+safe(b.id)+'">'
  +'<span class="botIdentity"><span class="avatar">'+safe(b.name[0].toUpperCase())+'</span><span class="botName"><strong>'+safe(b.name)+'</strong><span class="pill'+(b.enabled?' on':err?' warn':'')+'">'+(b.enabled?'Ndezur':'Fikur')+'</span><small>'+safe(statusSq(b.status))+'</small></span></span>'
  +'<span class="rowMetric"><small>Tavolina · stili</small><strong>'+safe(b.seatedAt||(b.tableId==='auto'?'Auto':b.tableName))+'</strong><span>'+safe(b.style)+' · '+(b.mode==='seat'?'vetëm vend':'luan duar')+'</span></span>'
  +'<span class="rowMetric"><small>Portofol + stack</small><strong>'+eur(b.equity)+'</strong></span>'
  +'<span class="rowMetric"><small>Kjo seancë</small>'+signed(b.session)+'</span>'
  +'<span class="rowMetric" title="Rake-u i paguar nga boti mbetet te CENB, prandaj nuk numërohet si humbje"><small>Fitimi total</small>'+signed(b.total)+'</span>'
  +'<span class="rowMetric"><small>Duar</small><strong>'+b.hands+'</strong></span>'
  +'<span class="botChevron" aria-hidden="true">'+(open?'−':'+')+'</span></button><button type="button" class="botReport" data-act="report" title="Raporti i '+safe(b.name)+'" aria-label="Raporti i '+safe(b.name)+'">📊</button>'
  +'<div id="bot-details-'+safe(b.id)+'" class="botDetails"'+(open?'':' hidden')+'>'+(open?'<h2>Statistikat · '+safe(b.name)+'</h2><div class="tag">'+(b.tableId==='auto'?'Auto · '+b.buyinBB+' BB'+(b.maxBB>0?' · deri '+eur(b.maxBB)+' BB':''):safe(b.tableName)+' · '+eur(b.buyin))+' · humbje max '+eur(b.stopLoss)+(b.stopWin>0?' · fitim max '+eur(b.stopWin):'')+' · '+(b.waitForPlayers?'ulet direkt':'ulet kur ka lojtarë')+'</div>'
  +'<div class="stats"><div><small>Portofol + stack</small><b>'+eur(b.equity)+'</b></div><div><small>Kjo seancë</small>'+signed(b.session)+'</div><div><small>Që nga krijimi</small>'+signed(b.total)+'</div><div><small>Duar</small><b>'+b.hands+'</b></div><div><small>Rake i paguar · mbetet te CENB</small><b>'+eur(b.rakePaid)+'</b></div><div><small>Pa e numëruar rake-un</small>'+signed(b.net??0)+'</div></div>'
  +'<div class="stats returnStats"><div><small>Kthyer te lojtarët</small><b>'+eur(b.returned)+'</b></div><div><small>Në dispozicion për kthim</small><b>'+eur(b.returnAvailable)+'</b></div></div>'
  +'<div class="botBtns">'+(b.enabled?'<button class="small danger" data-act="stop">■ Ndalo</button>':'<button class="small gold" data-act="start">▶ Nis</button>')+'<button class="small" data-act="edit"'+(b.enabled||b.seatedAt?' disabled title="Ndale botin dhe prit sa të ngrihet"':'')+'>Ndrysho</button><button class="small" data-act="topup">+ Kredi</button><button class="small" data-act="withdraw"'+(b.balance>0?'':' disabled title="Portofoli është bosh"')+'>− Tërhiq</button>'+(b.seatedId?'<button class="small gold" data-act="watch">👁 Tavolina</button>':'')+'<button class="small ghost" data-act="delete"'+(b.enabled||b.seatedAt?' disabled':'')+'>Fshi</button></div>'
  +(b.enabled||b.seatedAt?'<p class="editHint">Stilin, mënyrën dhe limitet i ndryshon live te <b>👁 Tavolina</b>. Për tavolinën dhe buy-in, ndale botin dhe prit të largohet.</p>':'')
  +(editing===b.id?'<form class="edit grid" data-edit>'+configFields(b)+'<button class="gold">Ruaj</button><button type="button" class="ghost" data-act="cancel">Anulo</button></form>':''):'')+'</div></article>';}).join(''):'<div class="card empty">'+(data.bots.length?'Asnjë bot nuk përputhet me filtrat.':'Nuk ka bota ende. Hap "Krijo".')+'</div>';
 const f=list.querySelector('[data-edit]');if(f)bindConfig(f);
 if(focused){const row=[...list.querySelectorAll('[data-id]')].find(x=>x.dataset.id===focusId);row?.querySelector('[data-act="'+focusAct+'"]')?.focus({preventScroll:true});}
}
$('#botList').onclick=async e=>{const btn=e.target.closest('[data-act]');if(!btn)return;const id=btn.closest('[data-id]').dataset.id,act=btn.dataset.act,b=data.bots.find(x=>x.id===id);
 try{
  if(act==='details'){expandedBot=expandedBot===id?null:id;editing=null;renderBots(true);return;}
  if(act==='report'){openReport(id);return;}
  else if(act==='start'){await api('bots/status',{id,enabled:true});toast(b.name+' u nis');}
  else if(act==='stop'){await api('bots/status',{id,enabled:false});toast(b.name+' u ndal');}
  else if(act==='edit'){editing=editing===id?null:id;renderBots(true);return;}
  else if(act==='cancel'){editing=null;renderBots(true);return;}
  else if(act==='topup'){const v=prompt('Sa kredi të shtohet te portofoli i '+b.name+'? (nga Kuleta e CENB)');if(!v)return;await api('bots/topup',{id,amount:v});toast('U shtuan '+eur(v)+' te '+b.name);}
  else if(act==='withdraw'){const v=prompt('Sa kredi të tërhiqet nga portofoli i '+b.name+'? Ka '+eur(b.balance)+'. Chipsat në tavolinë nuk preken.',String(b.balance));if(!v)return;await api('bots/withdraw',{id,amount:v});toast('U tërhoqën '+eur(v)+' te Kuleta e CENB');}
  else if(act==='watch'){openLive(b.seatedId,id);return;}
  else if(act==='delete'){if(!confirm('Të fshihet '+b.name+'? Paratë e tij kthehen te qendra.'))return;await api('bots/delete',{id});toast(b.name+' u fshi');}
  await refresh();
 }catch(err){toast(err.message,true);}};
$('#botList').onsubmit=async e=>{e.preventDefault();const id=e.target.closest('[data-id]').dataset.id;try{await api('bots/configure',{id,...formBody(e.target)});editing=null;toast('U ruajt');await refresh();}catch(err){toast(err.message,true);}};
// Collect credit: only from the stopped bots, or stop all of them and collect everything.
const money=n=>'€'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
$('#reclaimAll').onclick=()=>{const b=data?.bots||[],off=b.filter(x=>!x.enabled&&!x.seatedAt&&x.balance>0),all=b.filter(x=>x.equity>0);
 $('#rcOff').textContent=off.length?off.length+' bota · '+money(off.reduce((n,x)=>n+x.balance,0)):'Asnjë bot i fikur me kredi';
 $('[data-rc="off"]').disabled=!off.length;
 $('#rcAll').textContent=all.length+' bota · '+money(all.reduce((n,x)=>n+x.equity,0));
 $('#reclaimDialog').showModal();};
$('#rcClose').onclick=()=>$('#reclaimDialog').close();
$('#reclaimDialog').addEventListener('click',async e=>{const btn=e.target.closest('[data-rc]');if(!btn||btn.disabled)return;const only=btn.dataset.rc;
 if(only==='all'&&!confirm('Të ndalen TË GJITHË botat dhe e gjithë kredia e tyre të kthehet te CENB?'))return;
 btn.disabled=true;try{const r=await api('bots/reclaim',only==='off'?{only:'off'}:{});$('#reclaimDialog').close();
  toast('U kthyen '+money(r.returned)+' nga '+r.bots+' bota'+(r.waiting?' · '+r.waiting+' po mbarojnë dorën, kthehen vetë':''));await refresh();}catch(err){toast(err.message,true);}finally{btn.disabled=false;}});
$('#restoreBots').onclick=async()=>{if(!confirm('Të rikreditohen botat?\n\n• Çdo bot që nuk është në tavolinë kthehet te kredia me të cilën u financua.\n• Botat që fituan u japin atyre që humbën, dhe rake-u i botave u kthehet atyre.\n• Ajo që mbetet plus shkon te kuleta e CENB.\n\nBotat në tavolinë nuk preken: për t\'i përfshirë, shtyp më parë "Ndalo të gjithë".'))return;
 try{const r=await api('bots/restore');toast(r.bots+' bota u rikredituan'+(r.full?'':' (pjesërisht: kredia nuk mjaftonte)')+' · kuleta e CENB +'+eur(r.walletChange)+' = '+eur(r.wallet)+(r.seated?' · '+r.seated+' në tavolinë nuk u prekën':''));await refresh();}catch(err){toast(err.message,true);}};
// Stop: only the bots that are on but not playing (waiting or looking for a table), or all of them.
$('#stopAll').onclick=()=>{const b=data?.bots||[],idle=b.filter(x=>x.enabled&&!x.seatedAt),all=b.filter(x=>x.enabled||x.seatedAt);
 $('#stIdle').textContent=idle.length?idle.length+' bota':'Asnjë bot i ndezur jashtë tavolinave';$('[data-st="idle"]').disabled=!idle.length;
 $('#stAll').textContent=all.length?all.length+' bota · '+b.filter(x=>x.seatedAt).length+' në tavolina':'Asnjë bot i ndezur';$('[data-st="all"]').disabled=!all.length;
 $('#stopDialog').showModal();};
$('#stClose').onclick=()=>$('#stopDialog').close();
$('#stopDialog').addEventListener('click',async e=>{const btn=e.target.closest('[data-st]');if(!btn||btn.disabled)return;const only=btn.dataset.st;
 if(only==='all'&&!confirm('Të ndalen TË GJITHË botat tani? Ata që janë në një dorë ngrihen sapo të mbarojë.'))return;
 btn.disabled=true;try{const r=await api('bots/stopall',only==='idle'?{only:'idle'}:{});$('#stopDialog').close();toast(r.stopped+' bota u ndalën');await refresh();}catch(err){toast(err.message,true);}finally{btn.disabled=false;}});
$('#startAll').onclick=async()=>{try{const r=await api('bots/startall');toast(r.started+' bota u nisën');await refresh();}catch(err){toast(err.message,true);}};

// ---- Other tabs ----
const table=(head,rows,empty)=>rows.length?'<table><thead><tr>'+head.map(h=>'<th'+(h.endsWith(' ')?' class="num"':'')+'>'+h.trim()+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<div class="empty">'+empty+'</div>';
const num=v=>'<td class="num">'+v+'</td>';
function renderOthers(){
 $('#nTables').textContent=data.tables.length;
 $('#tableList').innerHTML=table(['Tavolina','Blinde','Vende ','Lojtarë ','Bota ','Në pritje ','Dora'],data.tables.map(t=>'<tr><td>'+safe(t.name)+'</td><td>'+eur(t.sb)+' / '+eur(t.bb)+'</td>'+num(t.size)+num(t.humans)+num(t.bots)+num(t.waiting)+'<td>'+(t.live?'<span class="pill on">në lojë</span>':'<span class="pill">pret</span>')+'</td></tr>'),'Asnjë tavolinë me lojtarë tani.');
 $('#playerList').innerHTML=table(['Lojtari','Duar ','VPIP ','PFR ','AF ','Fold ','Stili'],data.players.map(p=>'<tr><td>'+safe(p.name)+'</td>'+num(p.hands)+num(p.vpip+'%')+num(p.pfr+'%')+num(p.af)+num(p.foldToBet+'%')+'<td>'+safe(p.type)+'</td></tr>'),'Botat mësojnë stilin e një lojtari pas 10 duarsh me të.');
 const sq={fold:'Fold',check:'Check',call:'Call',raise:'Raise'},st={preflop:'Preflop',flop:'Flop',turn:'Turn',river:'River'};
 $('#moveList').innerHTML=table(['Kur','Boti','Tavolina','Dora ','Rruga','Veprimi','Shuma ','Poti ','Shanset '],data.decisions.map(d=>'<tr><td>'+ago(d.at)+'</td><td>'+safe(d.bot)+'</td><td>'+safe(d.table)+'</td>'+num('#'+d.hand)+'<td>'+(st[d.street]||d.street)+'</td><td>'+(sq[d.action]||d.action)+'</td>'+num(d.amount!=null?eur(d.amount):'')+num(eur(d.pot))+num(d.equity!=null?d.equity+'%':'—')+'</tr>'),'Asnjë vendim ende.');
 $('#logList').innerHTML=table(['Kur','Kush','Veprimi','Detaje','Adresa'],data.log.map(l=>'<tr><td>'+new Date(l.at).toLocaleString('en-GB')+'</td><td>'+safe(l.who||(l.action==='Signed in'?l.detail:'')||'—')+'</td><td>'+safe(l.action)+'</td><td>'+safe(l.detail)+'</td><td class="muted">'+safe(l.ip)+'</td></tr>'),'Asnjë veprim ende.');
 $('#passForm').classList.toggle('hidden',!!data.signIn?.fromServer);$('#usersForm').classList.toggle('hidden',data.signIn?.main===false);if(data.signIn?.main!==false&&!loadUsers.done){loadUsers.done=true;loadUsers();}
 renderReturns();
 renderFill();
 const f=$('#limitsForm');if(!f.contains(document.activeElement))for(const k of ['dailyLimit','weeklyLimit','monthlyLimit','maxBB','maxPerTable','clashCapBB','refillMinutes','handsMin','handsMax','gapMin','gapMax','restMin','restMax','joinPlayers'])f[k]&&(f[k].value=data.guard[k]);
}
$('#limitsForm').onsubmit=async e=>{e.preventDefault();try{await api('bots/settings',Object.fromEntries(new FormData(e.target)));toast('Limitet u ruajtën');await refresh();}catch(err){toast(err.message,true);}};


// Net-profit return settings have their own form and never overwrite other limits.
const returnsForm=$('#returnsForm'),percentInput=$('#returnPercent'),rangeInput=$('#returnRange');
function returnExample(){const p=Number(percentInput.value);$('#returnExample').textContent=Number.isFinite(p)&&p>=0&&p<=100?'Shembull: për 100 kredi fitim neto para kthimeve, objektivi është '+eur(p)+'. Kthimet e mëparshme zbriten nga objektivi.':'Vendos një përqindje nga 0 deri në 100.';}
percentInput.addEventListener('input',()=>{returnsForm.dataset.dirty='1';if(percentInput.validity.valid)rangeInput.value=percentInput.value;returnExample();});
rangeInput.addEventListener('input',()=>{returnsForm.dataset.dirty='1';percentInput.value=rangeInput.value;returnExample();});
function renderReturns(){
 const supported=Object.hasOwn(data.guard,'returnPercent'),p=Number(data.guard.returnPercent||0);
 $('#returnControls').disabled=!supported;
 $('#returnState').textContent=!supported?'Kërkon përditësim':p>0?p+'% aktiv':'I çaktivizuar';
 $('#returnState').classList.toggle('on',supported&&p>0);
 if(!returnsForm.dataset.dirty){percentInput.value=p;rangeInput.value=p;returnExample();}
 $('#returnSaved').textContent=supported?'E ruajtur: '+p+'% · zbatohet te të gjithë botët.':'Serveri i pokerit nuk e mbështet ende këtë konfigurim. Përditësoje dhe rinise.';
}
returnsForm.onsubmit=async e=>{e.preventDefault();if(!returnsForm.reportValidity())return;const button=$('#saveReturns');button.disabled=true;
 try{const result=await api('bots/settings',{returnPercent:Number(percentInput.value)});if(!Object.hasOwn(result,'returnPercent'))throw Error('Serveri nuk e konfirmoi përqindjen. Përditëso serverin e pokerit.');delete returnsForm.dataset.dirty;data.guard={...data.guard,...result};renderReturns();toast('Përqindja e kthimit u ruajt');await refresh();}
 catch(err){toast(err.message,true);}finally{button.disabled=false;}
};

const fillForm=$('#fillForm'),namesForm=$('#botNamesForm'),namesInput=$('#botNames');
function fillEstimate(){
 const f=fillForm.elements,empty=Number(f.emptySeats.value),lo=Number(f.buyinMinPercent.value),hi=Number(f.buyinMaxPercent.value),budget=Number(f.budgetPercent.value)/100;
 const tables=(data?.catalog||[]).filter(t=>f.tableId.value==='all'||t.id===f.tableId.value);
 let count=0,min=0,max=0;
 for(const t of tables){const n=Math.max(0,(t.free??t.size)-Math.min(empty,t.size));count+=n;min+=n*Math.max(t.min,t.max*lo/100)*budget;max+=n*t.max*hi/100*budget;}
 $('#fillEstimate').textContent=count+' vende për t’u mbushur në '+tables.length+' tavolina. Buxheti i botëve: rreth '+eur(min)+' – '+eur(max)+' kredi virtuale. Botët ekzistues të ripërdorur mund të kërkojnë më pak financim.';
 const names=namesInput.value.split(/[\s,;]+/).filter(Boolean);$('#botNamesCount').textContent=names.length+' emra në listë · '+(data?.fill?.names?.length||0)+' të ruajtur';
}
function renderFill(){
 if(!data)return;
 const supported=!!data.fill;$('#fillControls').disabled=!supported||fillForm.dataset.busy==='1';$('#saveBotNames').disabled=!supported||namesForm.dataset.busy==='1';
 const select=$('#fillTable'),signature=JSON.stringify((data.catalog||[]).map(t=>[t.id,t.name]));
 if(select.dataset.catalog!==signature){const current=select.value;select.innerHTML='<option value="all">Të gjitha tavolinat</option>'+(data.catalog||[]).map(t=>'<option value="'+safe(t.id)+'">'+safe(t.name)+' · '+t.size+' vende</option>').join('');select.value=[...select.options].some(o=>o.value===current)?current:'all';select.dataset.catalog=signature;}
 if(!fillForm.dataset.dirty)for(const [k,v] of Object.entries(data.fill?.settings||{}))if(fillForm.elements.namedItem(k))fillForm.elements.namedItem(k).value=v;
 if(!namesForm.dataset.dirty)namesInput.value=(data.fill?.names||[]).join('\n');
 $('#botNamesSaved').textContent=supported?(data.fill.names?.length||0)+' emra të ruajtur në server.':'Përditëso dhe rinis serverin që të aktivizohen këto opsione.';
 fillEstimate();
}
fillForm.addEventListener('input',()=>{fillForm.dataset.dirty='1';fillEstimate();});
fillForm.addEventListener('change',()=>{fillForm.dataset.dirty='1';fillEstimate();});
namesInput.addEventListener('input',()=>{namesForm.dataset.dirty='1';fillEstimate();});
namesForm.onsubmit=async e=>{e.preventDefault();if(namesForm.dataset.busy)return;namesForm.dataset.busy='1';$('#saveBotNames').disabled=true;
 try{const r=await api('bots/names',{names:namesInput.value});if(!Array.isArray(r.names))throw Error('Serveri nuk e konfirmoi listën');data.fill.names=r.names;delete namesForm.dataset.dirty;toast('Lista e emrave u ruajt');await refresh();}
 catch(err){toast(err.message,true);}finally{delete namesForm.dataset.busy;renderFill();}
};
fillForm.onsubmit=async e=>{e.preventDefault();if(fillForm.dataset.busy||!fillForm.reportValidity())return;
 if(namesForm.dataset.dirty)return toast('Ruaj fillimisht listën e emrave',true);
 const body=Object.fromEntries(new FormData(fillForm));if(Number(body.buyinMinPercent)>Number(body.buyinMaxPercent))return toast('Minimumi i buy-in nuk mund të jetë mbi maksimumin',true);
 fillForm.dataset.busy='1';$('#fillControls').disabled=true;$('#fillResult').textContent='Po mbushen tavolinat…';
 try{const r=await api('bots/fill',body);if(!Array.isArray(r.tables)||!Number.isInteger(r.added))throw Error('Serveri nuk e konfirmoi mbushjen');
  $('#fillResult').textContent=r.added+' bota u ulën · financim '+eur(r.funded)+' kredi virtuale.\n'+r.tables.map(t=>t.name+': '+(t.skipped?'u anashkalua · '+t.skipped:t.added+' bota u shtuan · '+t.emptySeats+' vende bosh të synuara'+(t.excess?' · '+t.excess+' bota të tepërt largohen ndërmjet duarve':'')+(t.short?' · '+t.short+' vende mbetën pa bot: nuk ka më emra në listë':''))).join('\n');
  delete fillForm.dataset.dirty;toast('Mbushja përfundoi');await refresh();
 }catch(err){$('#fillResult').textContent=err.message;toast(err.message,true);}finally{delete fillForm.dataset.busy;renderFill();}
};

async function refresh(first=false){
 try{data=await api('overview');$('#live').classList.remove('off');renderKpis();renderForms();renderBots();renderOthers();renderSeatAlert();}
 catch(err){$('#live').classList.add('off');if(first)toast(err.message,true);}
}
setInterval(()=>{if(token&&data&&!document.hidden&&!document.activeElement?.closest('form'))refresh();},3000);
if(token)start().catch(()=>signOut());else showSignIn();

// ---- Tables tab: every seat, and seating a bot on a chosen one ----
let seatData=null,seatPick=null,seatBusy=false;
async function loadSeats(force){if(seatBusy||(!force&&(tab!=='tables'||document.hidden||$('#seatDialog').open)))return;seatBusy=true;try{seatData=await api('bots/tables');renderSeats();}catch(err){if(force)toast(err.message,true);}finally{seatBusy=false;}}
// Tables: search by table, player or bot name; show only some kinds of tables; real players first.
function renderSeats(){if(!seatData)return;const q=$('#seatSearch').value.trim().toLowerCase(),max=Number($('#seatStake').value)||0,freeOnly=$('#seatFreeOnly').checked,botsOnly=$('#seatBotsOnly').checked,show=$('#seatShow')?.value||'',sort=$('#seatSort')?.value||'real';
 const humans=t=>t.seats.filter(s=>s&&!s.bot).length,botsN=t=>t.seats.filter(s=>s?.bot).length,seated=t=>t.seats.filter(Boolean).length;
 const kind={real:t=>humans(t)>0,mixed:t=>humans(t)>0&&botsN(t)>0,bots:t=>botsN(t)>0&&!humans(t),busy:t=>seated(t)>0,empty:t=>!seated(t),waiting:t=>t.waiting>0};
 const nameHit=t=>t.name.toLowerCase().includes(q)||t.seats.some(s=>s&&s.name.toLowerCase().includes(q));
 const order={real:(a,b)=>humans(b)-humans(a)||seated(b)-seated(a)||b.bb-a.bb,busy:(a,b)=>seated(b)-seated(a)||humans(b)-humans(a),stake:(a,b)=>b.bb-a.bb||humans(b)-humans(a),name:(a,b)=>a.name.localeCompare(b.name)}[sort];
 const prev=Number($('#seatStake').selectedOptions[0]?.previousElementSibling?.value)||0;
 const rows=seatData.tables.filter(t=>(!q||nameHit(t))&&(!show||kind[show](t))&&(!max||(t.bb<=max&&(max===9999?t.bb>2:t.bb>prev)))&&(!freeOnly||t.seats.some(s=>!s))&&(!botsOnly||t.seats.some(s=>s?.bot))).sort(order);
 $('#seatCount').textContent=rows.length+' nga '+seatData.tables.length+' tavolina · '+seatData.tables.filter(t=>humans(t)).length+' me lojtarë realë · '+seatData.tables.filter(t=>t.seats.some(s=>s?.bot)).length+' me bota';
 $('#seatTables').innerHTML=rows.length?rows.map(t=>'<div class="seatRow" data-watch="'+safe(t.id)+'" tabindex="0" role="button" title="Hyr te '+safe(t.name)+'"><div class="seatName"><b>'+safe(t.name)+'</b><small>'+eur(t.sb)+' / '+eur(t.bb)+' · '+t.size+' vende'+(t.waiting?' · '+t.waiting+' në pritje':'')+(t.live?' · <span class="pill on">në lojë</span>':'')+'</small>'+(t.hold!=null?'<small class="holdNote">🔒 Botat e tjerë nuk ulen vetë (nxorre një bot) <button type="button" class="small" data-release="'+safe(t.id)+'">Lejo botat</button></small>':'')+'</div><div class="seatChips">'
  +t.seats.map((s,i)=>s?(s.bot?'<button type="button" class="seatChip bot'+(s.out?' out':'')+(s.leaving||!s.on?' leaving':'')+(q&&s.name.toLowerCase().includes(q)?' hit':'')+'" data-bot="'+safe(s.id||'')+'" data-bot-table="'+safe(t.id)+'" title="Shtyp për ta ndaluar"><i>'+(i+1)+'</i>'+safe(s.name)+(s.leaving||!s.on?' · ngrihet':'')+'</button>':'<span class="seatChip human'+(s.out?' out':'')+(q&&s.name.toLowerCase().includes(q)?' hit':'')+'" title="Lojtar · '+eur(s.stack)+'"><i>'+(i+1)+'</i>'+safe(s.name)+'</span>'):'<button type="button" class="seatChip empty" data-seat="'+safe(t.id)+':'+i+'"'+(t.waiting?' disabled title="Një lojtar pret radhën"':'')+'><i>'+(i+1)+'</i>＋ Ulu</button>').join('')+'</div></div>').join(''):'<div class="empty">Asnjë tavolinë nuk përputhet.</div>';}
// Only the tables where bots sit now; the free-seats filter would hide the full ones, so it is switched off.
$('#seatBotsOnly').addEventListener('change',()=>{if($('#seatBotsOnly').checked)$('#seatFreeOnly').checked=false;});
for(const id of ['#seatSearch','#seatStake','#seatFreeOnly','#seatBotsOnly','#seatShow','#seatSort'])$(id)?.addEventListener('input',renderSeats);
$('#tabs').addEventListener('click',e=>{if(e.target.closest('[data-tab="tables"]'))loadSeats(true);});
setInterval(()=>loadSeats(),4000);
const seatMode=m=>{$$('[data-seatmode]').forEach(b=>b.classList.toggle('on',b.dataset.seatmode===m));$$('[data-seatpane]').forEach(p=>p.classList.toggle('hidden',p.dataset.seatpane!==m));$('#seatForm').dataset.mode=m;};
$('#seatDialog').addEventListener('click',e=>{const b=e.target.closest('[data-seatmode]');if(b&&!b.disabled)seatMode(b.dataset.seatmode);});
$('#seatTables').addEventListener('click',async e=>{const r=e.target.closest('[data-release]');if(r){try{await api('bots/release',{tableId:r.dataset.release});toast('Botat mund të ulen sërish në këtë tavolinë');await loadSeats(true);}catch(err){toast(err.message,true);}return;}});
$('#seatTables').addEventListener('click',e=>{const b=e.target.closest('[data-seat]');if(!b||b.disabled)return;const [tid,pos]=b.dataset.seat.split(':');openSeat(tid,Number(pos));});
function openSeat(tid,pos){const t=seatData?.tables.find(x=>x.id===tid);if(!t)return;if(t.seats[pos]){toast('Ky vend është zënë',true);return;}if(t.waiting){toast('Një lojtar pret radhën',true);return;}seatPick={t,pos};
 const f=$('#seatForm');f.reset();$('#seatTitle').textContent=t.name+' · vendi '+(seatPick.pos+1);$('#seatInfo').textContent='Blinde '+eur(t.sb)+' / '+eur(t.bb)+' · buy-in '+eur(t.min)+' – '+eur(t.max);
 f.buyin.min=t.min;f.buyin.max=t.max;f.buyin.value=Math.max(t.min,Math.round(t.max*60)/100).toFixed(2);
 f.risk.innerHTML=Object.entries(data?.styles||{low:'Tight',medium:'Balanced',high:'Aggressive'}).map(([k,v])=>'<option value="'+k+'"'+(k==='medium'?' selected':'')+'>'+safe(v)+'</option>').join('');
 const free=seatData.free||[];f.id.innerHTML=free.map(x=>'<option value="'+safe(x.id)+'">'+safe(x.name)+' · '+eur(x.balance)+'</option>').join('');
 $('[data-seatmode="old"]').disabled=!free.length;$('[data-seatmode="old"]').textContent=free.length?'Bot ekzistues ('+free.length+')':'Asnjë bot i lirë';seatMode('new');$('#seatDialog').showModal();}
$('#seatCancel').onclick=()=>$('#seatDialog').close();
$('#seatForm').addEventListener('submit',async e=>{e.preventDefault();if(!seatPick)return;const f=e.target,old=f.dataset.mode==='old',go=$('#seatGo');
 const body={tableId:seatPick.t.id,position:seatPick.pos,buyin:f.buyin.value,risk:f.risk.value,mode:f.mode.value,...(old?{id:f.elements.namedItem('id').value}:{name:f.name.value.trim(),budget:f.budget.value})};
 go.disabled=true;try{const r=await api('bots/seat',body);$('#seatDialog').close();toast(r.bot+' u ul te '+r.table+', vendi '+r.seat);await loadSeats(true);await pollLive();refresh();}catch(err){toast(err.message,true);}finally{go.disabled=false;}});

// A bot on the seat list: tap it to see it and stop it. It leaves the table as soon as its hand ends.
let botPick=null;
$('#seatTables').addEventListener('click',e=>{const c=e.target.closest('[data-bot]');if(!c||!c.dataset.bot)return;const t=seatData.tables.find(x=>x.id===c.dataset.botTable),s=t?.seats.find(x=>x?.id===c.dataset.bot);if(!s)return;botPick={id:s.id,name:s.name};
 const b=(data?.bots||[]).find(x=>x.id===s.id);$('#botDlgName').textContent=s.name;
 $('#botDlgInfo').textContent=t.name+' · vendi '+(s.p+1)+' · chips '+eur(s.stack)+(b?' · portofoli '+eur(b.balance)+' · '+seatHands(b):'')+(s.leaving||!s.on?' · tashmë i ndalur, ngrihet pas dorës':'');
 $('#botDlgStop').disabled=!s.on&&!!s.leaving;$('#botDialog').showModal();});
$('#botDlgClose').onclick=()=>$('#botDialog').close();
$('#botDlgStop').onclick=async()=>{if(!botPick)return;const btn=$('#botDlgStop');btn.disabled=true;try{await api('bots/status',{id:botPick.id,enabled:false});$('#botDialog').close();toast(botPick.name+' u ndal · ngrihet sapo të mbarojë dora');await loadSeats(true);refresh();}catch(err){toast(err.message,true);}finally{btn.disabled=false;}};

// ---- Bots: filters ----
const BF={q:'',status:'',style:'',table:'',sort:'name'};
function filterBots(list){const q=BF.q.toLowerCase();
 const st=b=>b.seatedAt?'playing':!b.enabled?(b.status!=='Stopped'?'err':'off'):'waiting';
 let out=list.filter(b=>(!q||b.name.toLowerCase().includes(q))&&(!BF.style||b.risk===BF.style)&&(!BF.table||b.seatedAt===BF.table||b.tableName===BF.table)
  &&(!BF.status||(BF.status==='on'?b.enabled:st(b)===BF.status)));
 const key={name:b=>b.name.toLowerCase(),total:b=>-b.total,session:b=>-b.session,hands:b=>-b.hands,equity:b=>-b.equity}[BF.sort]||(b=>b.name);
 return out.sort((a,b)=>{const x=key(a),y=key(b);return x<y?-1:x>y?1:0;});}
function fillBotFilters(){if(!data)return;const st=$('#bfStyle'),tb=$('#bfTable');
 const styles=Object.entries(data.styles||{}),tables=[...new Set(data.bots.map(b=>b.seatedAt||b.tableName).filter(x=>x&&x!=='—'&&x!=='Auto'))].sort();
 const keepS=st.value,keepT=tb.value;st.innerHTML='<option value="">Çdo stil</option>'+styles.map(([k,v])=>'<option value="'+k+'">'+safe(v)+'</option>').join('');st.value=keepS;
 tb.innerHTML='<option value="">Çdo tavolinë</option>'+tables.map(t=>'<option>'+safe(t)+'</option>').join('');tb.value=tables.includes(keepT)?keepT:'';}
for(const [id,k] of [['#bfSearch','q'],['#bfStatus','status'],['#bfStyle','style'],['#bfTable','table'],['#bfSort','sort']])$(id).addEventListener('input',e=>{BF[k]=e.target.value;renderBots(true);});
{const r0=refresh;refresh=async(...a)=>{await r0(...a);fillBotFilters();};}

// ---- Wallets ----
document.addEventListener('click',async e=>{const w=e.target.closest('[data-wallet]');if(!w||w.disabled)return;const W=data?.wallets||{};const action=w.dataset.wallet;
 const ask={credit:'Sa kredi t\'i jepet CENB nga qendra?',return:'Sa kredi të kthehet te qendra? Kuleta e CENB ka '+eur(W.credit),rake:'Sa rake të tërhiqet te kuleta e CENB? Rake i botave ka '+eur(W.rake)}[action];
 const def={credit:'',return:String(W.credit||''),rake:String(W.rake||'')}[action];const v=prompt(ask,def);if(v===null||!v.trim())return;
 try{const r=await api('bots/wallet',{action,amount:Number(v.replace(',','.'))});toast({credit:'CENB u kreditua',return:'Kredia u kthye te qendra',rake:'Rake-u u tërhoq te kuleta e CENB'}[action]+' · kuleta e CENB '+eur(r.wallets.credit));await refresh();}catch(err){toast(err.message,true);}});

// ---- Profit ----
const tiranaDay=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Tirane'}).format(t);
const addDay=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
let pfHours=0;
function presetRange(p){const today=tiranaDay(Date.now());if(p==='24')return [addDay(today,-1),today];if(p==='today')return [today,today];if(p==='yesterday'){const y=addDay(today,-1);return [y,y];}
 if(p==='7')return [addDay(today,-6),today];if(p==='30')return [addDay(today,-29),today];if(p==='month')return [today.slice(0,8)+'01',today];
 if(p==='lastmonth'){const first=today.slice(0,8)+'01',last=addDay(first,-1);return [last.slice(0,8)+'01',last];}return [today,today];}
let pfBusy=false;
async function loadProfit(){if(pfBusy)return;pfBusy=true;try{const r=await api('bots/profit',{hours:pfHours,from:$('#pfFrom').value,to:$('#pfTo').value,botId:$('#pfBot').value,tableId:$('#pfTable').value,managerId:$('#pfManager').value,agentId:$('#pfAgent').value});renderProfit(r);}catch(err){toast(err.message,true);}finally{pfBusy=false;}}
function renderProfit(r){
 const fill=(sel,list,all)=>{const keep=sel.value;sel.innerHTML='<option value="">'+all+'</option>'+list.map(x=>'<option value="'+safe(x.id)+'">'+safe(x.name)+'</option>').join('');sel.value=list.some(x=>x.id===keep)?keep:'';};
 fill($('#pfBot'),r.choices.bots,'Të gjithë botat');fill($('#pfTable'),r.choices.tables,'Të gjitha tavolinat');fill($('#pfManager'),r.choices.managers||[],'Të gjithë menaxherët');
 // With a manager chosen, only that manager's agents are offered.
 fill($('#pfAgent'),(r.choices.agents||[]).filter(a=>!r.managerId||a.managerId===r.managerId),'Të gjithë agjentët');
 const T=r.totals;$('#pfTotals').innerHTML=[['Profiti = sa fituan botat',signed(T.profit)],['Në tavolina (pas rake)',signed(T.net)],['+ Rake i botave (kthehet te CENB)',  '<b>'+eur(T.rake)+'</b>'],['Duar me bota','<b>'+T.hands+'</b>'],['Duar të fituara','<b>'+T.winRate+'%</b>'],['Bota · tavolina','<b>'+T.bots+' · '+T.tables+'</b>']]
  .map(([k,v])=>'<div class="kpi"><small>'+k+'</small>'+v+'</div>').join('');
 const max=Math.max(1,...r.days.map(d=>Math.abs(d.profit)));
 $('#pfChart').innerHTML=r.days.length>1?r.days.map(d=>'<div class="pfBar" title="'+d.day+' · '+eur(d.profit)+'"><i class="'+(d.profit<0?'down':'up')+'" style="height:'+Math.max(2,Math.round(Math.abs(d.profit)/max*100))+'%"></i><small>'+d.day.slice(8)+'</small></div>').join(''):'';
 const row=(cells)=>'<tr>'+cells.join('')+'</tr>';const n=v=>'<td class="num">'+v+'</td>',s=v=>'<td class="num">'+signed(v)+'</td>';
 $('#pfDays').innerHTML=table(['Dita','Duar ','Në tavolina ','Rake ','Profiti '],r.days.slice().reverse().map(d=>row(['<td>'+d.day+'</td>',n(d.hands),s(d.net),n(eur(d.rake)),s(d.profit)])),'Asnjë dorë në këtë periudhë.');
 $('#pfBots').innerHTML=table(['Boti','Duar ','Të fituara ','Në tavolina ','Rake ','Profiti ','Nga lojtarët '],r.bots.map(b=>row(['<td>'+safe(b.name)+'</td>',n(b.hands),n(b.won||0),s(b.net),n(eur(b.rake)),s(b.profit),s(b.players||0)])),'Asnjë bot nuk ka luajtur në këtë periudhë.');
 $('#pfTables').innerHTML=table(['Tavolina','Duar e botave ','Në tavolina ','Rake ','Profiti '],r.tables.map(t=>row(['<td>'+safe(t.name)+'</td>',n(t.hands),s(t.net),n(eur(t.rake)),s(t.profit)])),'Asnjë tavolinë në këtë periudhë.');
 const F=r.fromPlayers||{players:0,hands:0,took:0,gave:0,net:0},who=x=>x?safe(x.name):'<span class="muted">—</span>';
 $('#pfFromTotals').innerHTML=[['CENB fitoi nga lojtarët',signed(F.net)],['Mori nga lojtarët','<b>'+eur(F.took)+'</b>'],['Dha te lojtarët','<b>'+eur(F.gave)+'</b>'],['Lojtarë · duar','<b>'+F.players+' · '+F.hands+'</b>']]
  .map(([k,v])=>'<div class="kpi"><small>'+k+'</small>'+v+'</div>').join('');
 const grp=(list,none,empty)=>table(['Emri','Lojtarë ','Duar ','Mori ','Dha ','CENB fitoi '],list.map(g=>row(['<td>'+(g.id?safe(g.name):'<span class="muted">'+none+'</span>')+'</td>',n(g.players),n(g.hands),n(eur(g.took)),n(eur(g.gave)),s(g.net)])),empty);
 $('#pfManagers').innerHTML=grp(r.byManager||[],'Pa menaxher','Asnjë lojtar në këtë periudhë.');
 $('#pfAgents').innerHTML=grp(r.byAgent||[],'Pa agjent','Asnjë lojtar në këtë periudhë.');
 $('#pfPlayers').innerHTML=table(['Lojtari','Agjenti','Menaxheri','Duar ','Mori ','Dha ','CENB fitoi '],(r.players||[]).map(p=>row(['<td>'+safe(p.name)+'</td>','<td>'+who(p.agent)+'</td>','<td>'+who(p.manager)+'</td>',n(p.hands),n(eur(p.took)),n(eur(p.gave)),s(p.net)])),'Asnjë lojtar në këtë periudhë.');}
function setPreset(p){pfHours=p==='24'?24:0;$$('#pfPresets [data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===p));const [f,t]=presetRange(p);$('#pfFrom').value=f;$('#pfTo').value=t;loadProfit();}
$('#pfPresets').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)setPreset(b.dataset.p);});
for(const id of ['#pfFrom','#pfTo'])$(id).addEventListener('change',()=>{pfHours=0;$$('#pfPresets [data-p]').forEach(b=>b.classList.remove('on'));loadProfit();});
for(const id of ['#pfBot','#pfTable','#pfAgent'])$(id).addEventListener('change',loadProfit);
// A new manager clears the agent, which may belong to another manager.
$('#pfManager').addEventListener('change',()=>{$('#pfAgent').value='';loadProfit();});
const openProfit=()=>{$('#tabs [data-tab="profit"]').click();};
document.addEventListener('click',e=>{if(e.target.closest('.profitCard')&&!e.target.closest('button'))openProfit();});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest?.('.profitCard')){e.preventDefault();openProfit();}});
$('#tabs').addEventListener('click',e=>{if(e.target.closest('[data-tab="profit"]')){if(!$('#pfFrom').value)setPreset('today');else loadProfit();}});
setInterval(()=>{if(tab==='profit'&&!document.hidden&&$('#pfTo').value===tiranaDay(Date.now()))loadProfit();},10000);

// ---- Live table: the table as a spectator sees it (no hidden cards), refreshed every second.
// The bots there can be changed while they play: credit in and out, style, mode, limits.
const live={id:null,pick:null,v:null,timer:null,busy:false,formFor:null};
const SUIT={s:'♠',h:'♥',d:'♦',c:'♣'},PHASE={waiting:'Në pritje',preflop:'Preflop',flop:'Flop',turn:'Turn',river:'River',showdown:'Showdown',finished:'Dora mbaroi'};
const lcard=c=>c==='BACK'?'<span class="lc back"></span>':'<span class="lc'+('hd'.includes(c[1])?' red':'')+'">'+(c[0]==='T'?'10':c[0])+'<i>'+SUIT[c[1]]+'</i></span>';
const ACT={FOLD:'Fold','AUTO-FOLD':'Fold',CHECK:'Check','AUTO-CHECK':'Check',CALL:'Call',BET:'Bet',RAISE:'Raise','ALL-IN':'All-in',SB:'SB',BB:'BB'};
function openLive(tableId,botId=null){live.id=tableId;live.pick=null;live.v=null;live.formFor=null;live.want=botId;live.settings=false;$('#liveSettings').setAttribute('aria-pressed','false');$('#liveFelt').innerHTML='';$('#liveEvents').innerHTML='';$('#liveCtrl').innerHTML='<p class="muted">Duke hapur tavolinën…</p>';
 if(!$('#liveDialog').open)$('#liveDialog').showModal();clearInterval(live.timer);live.timer=setInterval(pollLive,1000);pollLive();}
$('#liveClose').onclick=()=>$('#liveDialog').close();
$('#liveDialog').addEventListener('close',()=>{clearInterval(live.timer);live.id=null;live.pick=null;});
async function pollLive(){if(!live.id||live.busy||document.hidden)return;live.busy=true;const id=live.id;
 try{const v=await api('bots/watch',{tableId:id});if(live.id!==id)return;live.v=v;
  if(live.want){const s=v.seats.find(x=>x&&v.bots[x.id]?.id===live.want);if(s)live.pick=s.id;live.want=null;}
  renderLive();}catch(err){toast(err.message,true);if(/not found/i.test(err.message))$('#liveDialog').close();}finally{live.busy=false;}}
// What CENB won (+) or lost (−) against this player, without the player's rake.
// Hands since the bot sat at this table (not its total), with the number after which it gets up.
const seatHands=b=>(b.sitHands||0)+' duar në këtë tavolinë'+(b.handTarget?' (ngrihet te '+b.handTarget+')':'');
function playerResultMarkup(r){return r?'<span class="lrNet">CENB '+signed(r.net)+'</span><span>Mori <b>'+eur(r.took)+'</b></span><span>Dha <b>'+eur(r.gave)+'</b></span><small>'+r.hands+' duar me bota</small>':'<span>Pa të dhëna ende.</span>';}
let liveResultPlayer=null;
function renderPlayerResult(){const s=live.v?.seats.find(s=>s?.id===liveResultPlayer);if(!s)return;$('#playerResultName').textContent=s.username;$('#playerResultBody').innerHTML=playerResultMarkup(live.v.playerResults?.[s.id]?.today);}
$('#playerResultClose').onclick=()=>$('#playerResultDialog').close();
$('#liveFelt').addEventListener('click',e=>{const seat=e.target.closest('[data-lplayer]');if(!seat)return;liveResultPlayer=seat.dataset.lplayer;renderPlayerResult();if(!$('#playerResultDialog').open)$('#playerResultDialog').showModal();});
function renderLive(){const v=live.v;if(!v)return;const n=v.seats.length;
 $('#liveName').textContent=v.name;$('#liveSub').textContent=eur(v.sb)+' / '+eur(v.bb)+' · '+(v.game==='omaha'?'Omaha':"Hold'em")+' · dora #'+v.hand+' · '+(PHASE[v.phase]||v.phase);
 // On a phone the felt stands upright: the seats go round a tall oval.
 const tall=matchMedia('(max-width:640px)').matches,pos=i=>{const a=Math.PI/2+i*2*Math.PI/n;return tall?[50+40*Math.cos(a),50+44*Math.sin(a)]:[50+43*Math.cos(a),50+39*Math.sin(a)];};
 const left=v.actionDeadline?Math.max(0,Math.min(1,(v.actionDeadline-v.serverNow)/v.actionDuration)):0;
 let h='<div class="lCenter"><div class="lBoard">'+v.board.map(lcard).join('')+Array(Math.max(0,5-v.board.length)).fill('<span class="lc slot"></span>').join('')+'</div><div class="lPot">Pot <b>'+eur(v.pot+v.seats.reduce((m,s)=>m+(s?.bet||0),0))+'</b></div>'
  +(v.phase==='finished'&&v.lastResult?.winnerIds?.length?'<div class="lWin">🏆 '+safe(v.lastResult.winnerIds.map(id=>v.seats.find(x=>x&&x.id===id)?.username||'').filter(Boolean).join(', '))+(v.lastResult.winningHands&&Object.values(v.lastResult.winningHands)[0]?.rank?' · '+safe(Object.values(v.lastResult.winningHands)[0].rank):'')+'</div>':'')+'</div>';
 v.seats.forEach((s,i)=>{const [x,y]=pos(i);
  if(!s){h+='<button type="button" data-ljoin="'+i+'" class="lseat empty" aria-label="Join · vendi '+(i+1)+'" style="left:'+x+'%;top:'+y+'%"><small>Vend '+(i+1)+'</small><b>＋ Join</b></button>';return;}
  const b=v.bots[s.id],turn=v.turn===i&&v.actionDeadline,cards=s.cards.length?s.cards:(s.inHand&&!s.folded?Array(s.cardCount).fill('BACK'):[]);
  const la=s.lastAction&&v.phase!=='waiting'?(ACT[s.lastAction.type]||s.lastAction.type)+(s.lastAction.amount?' '+eur(s.lastAction.amount):''):'';
  h+='<'+(b?'button type="button" data-lseat="'+safe(s.id)+'"':'button type="button" data-lplayer="'+safe(s.id)+'"')+' class="lseat'+(b?' bot':' human')+(turn?' turn':'')+(s.folded?' folded':'')+(s.sittingOut?' out':'')+(live.pick===s.id?' pick':'')+'" style="left:'+x+'%;top:'+y+'%">'
   +'<span class="lcards">'+cards.map(lcard).join('')+'</span><span class="lmain"><span class="lav">'+safe((s.username||'?')[0].toUpperCase())+'</span><span class="lid"><span class="lname">'+safe(s.username)+'</span><b class="lstack">'+eur(s.stack)+'</b></span></span>'
   +(b?'<em class="lbot'+(b.enabled?'':' off')+'">BOT · '+safe(b.style)+(b.mode==='seat'?' · vetëm vend':'')+(b.enabled?'':' · i ndalur')+'</em>':'<em class="lhuman">Lojtar</em>')
   +(s.sittingOut?'<small class="lact">jashtë loje</small>':la?'<small class="lact">'+safe(la)+'</small>':'')
   +(!b?'<span class="lplayerResult"><strong>Në këtë tavolinë</strong>'+playerResultMarkup(v.playerResults?.[s.id]?.table)+'<small class="lrHint">Kliko për sot</small></span>':'')
   +(turn?'<i class="ltime" style="--p:'+left+'"></i>':'')+'</button>';
  if(s.bet>0){h+='<span class="lbet" style="left:'+(50+(x-50)*.58)+'%;top:'+(50+(y-50)*.58)+'%">'+eur(s.bet)+'</span>';}
  if(v.button===i){h+='<span class="ldealer" style="left:'+(50+(x-50)*.74+5)+'%;top:'+(50+(y-50)*.74)+'%">D</span>';}});
 $('#liveFelt').innerHTML=h;
 $('#liveEvents').innerHTML=(v.events||[]).slice(0,18).map(e=>'<li><small>'+ago(e.at)+'</small> '+safe(e.text)+'</li>').join('')||'<li class="muted">Asgjë ende.</li>';
 if($('#playerResultDialog').open)renderPlayerResult();
 renderLiveCtrl();}
function renderLiveCtrl(){if(live.settings){renderLiveSettings();return;}const v=live.v,s=v?.seats.find(x=>x&&x.id===live.pick),b=s&&v.bots[s.id];const box=$('#liveCtrl');
 if(!b){live.formFor=null;box.innerHTML='<p class="muted">Shtyp një bot në tavolinë për ta kontrolluar: kredi, stili, limitet.</p>';return;}
 const info='<div class="lInfo"><h3>'+safe(s.username)+' <span class="pill '+(b.enabled?'on':'')+'">'+(b.enabled?'luan':'i ndalur')+'</span></h3>'
  +'<div class="lStats"><div><small>Portofoli</small><b>'+eur(b.balance)+'</b></div><div><small>Chips në tavolinë</small><b>'+eur(s.stack)+'</b></div><div><small>Kjo seancë</small>'+signed(b.session)+'</div><div><small>Duar në këtë tavolinë</small><b>'+(b.sitHands||0)+(b.handTarget?' <i class="muted">/ '+b.handTarget+'</i>':'')+'</b></div></div>'
  +(b.addChips>0?'<p class="lNote">'+eur(b.addChips)+' presin të shkojnë në tavolinë sapo të mbarojë dora.</p>':'')+(b.error?'<p class="lNote bad">'+safe(b.error)+'</p>':'')+'</div>';
 const formAlive=live.formFor===s.id&&box.querySelector('form');
 if(formAlive){box.querySelector('.lInfo').outerHTML=info;return;}
 live.formFor=s.id;
 box.innerHTML=info+'<form id="liveForm" class="lForm"><h4>Kredi · në kohë reale</h4><label>Shuma (€)<input name="amount" type="number" min="0.01" step="0.01" placeholder="p.sh. 20"></label>'
  +'<div class="lBtns"><button type="button" class="small gold" data-lc="table" title="Nga Kuleta e CENB te chipsat e botit; nëse dora po luhet, shtohen sapo të mbarojë">+ Në tavolinë</button><button type="button" class="small" data-lc="wallet" title="Nga Kuleta e CENB te portofoli i botit">+ Te portofoli</button><button type="button" class="small" data-lc="out" title="Nga portofoli i botit te Kuleta e CENB">− Tërhiq</button></div>'
  +'<p class="lHint">Chipsat në tavolinë nuk tërhiqen gjatë lojës (asnjë lojtar s\'mund t\'i heqë). Kthehen kur boti ngrihet.</p>'
  +'<h4>Stili dhe limitet · vlejnë nga vendimi i radhës</h4><div class="lGrid"><label>Stili<select name="risk">'+Object.entries(v.styles).map(([k,l])=>'<option value="'+k+'"'+(k===b.risk?' selected':'')+'>'+safe(l)+'</option>').join('')+'</select></label>'
  +botClashField(b)+'<label>Mënyra<select name="mode"><option value="play"'+(b.mode==='play'?' selected':'')+'>Luan duar</option><option value="seat"'+(b.mode==='seat'?' selected':'')+'>Vetëm zë vend</option></select></label>'
  +'<label>Humbje max (€)<input name="stopLoss" type="number" min="0.01" step="0.01" value="'+b.stopLoss+'"></label><label>Fitim max (€) · 0 = pa kufi<input name="stopWin" type="number" min="0" step="0.01" value="'+b.stopWin+'"></label></div>'
  +'<div class="lBtns"><button class="small gold">Ruaj tani</button>'+(b.enabled?'<button type="button" class="small danger" data-lc="stop">■ Ndalo</button>':'<button type="button" class="small" data-lc="start">▶ Nis</button>')+'</div></form>';}
$('#liveFelt').addEventListener('click',async e=>{const join=e.target.closest('[data-ljoin]');if(!join)return;const id=live.id;await loadSeats(true);if(live.id===id)openSeat(id,Number(join.dataset.ljoin));});
$('#liveFelt').addEventListener('click',e=>{const c=e.target.closest('[data-lseat]');if(!c)return;live.settings=false;$('#liveSettings').setAttribute('aria-pressed','false');live.pick=live.pick===c.dataset.lseat?null:c.dataset.lseat;renderLive();});
async function liveDo(fn){const bodyEl=$('#liveForm');bodyEl?.querySelectorAll('button').forEach(x=>x.disabled=true);try{await fn();live.formFor=null;await pollLive();refresh();}catch(err){toast(err.message,true);}finally{$('#liveForm')?.querySelectorAll('button').forEach(x=>x.disabled=false);}}
$('#liveCtrl').addEventListener('click',e=>{const btn=e.target.closest('[data-lc]');if(!btn)return;const s=live.v?.seats.find(x=>x&&x.id===live.pick),b=s&&live.v.bots[s.id];if(!b)return;
 const amount=$('#liveForm [name=amount]').value.trim(),a=btn.dataset.lc;
 if(['table','wallet','out'].includes(a)&&!(Number(amount)>0)){toast('Shkruaj shumën',true);return;}
 liveDo(async()=>{
  if(a==='wallet'){await api('bots/topup',{id:b.id,amount});toast(eur(amount)+' te portofoli i '+s.username);}
  else if(a==='table'){const r=await api('bots/topup',{id:b.id,amount,toTable:true});toast(r.pending?eur(amount)+' shtohen në tavolinë sapo të mbarojë dora':eur(r.added)+' u shtuan në tavolinë'+(r.added<Number(amount)?' · pjesa tjetër mbeti te portofoli (maksimumi i tavolinës)':''));}
  else if(a==='out'){await api('bots/withdraw',{id:b.id,amount});toast(eur(amount)+' u tërhoqën te Kuleta e CENB');}
  else if(a==='stop'){await api('bots/status',{id:b.id,enabled:false});toast(s.username+' u ndal · ngrihet pas dorës');}
  else if(a==='start'){await api('bots/status',{id:b.id,enabled:true});toast(s.username+' u nis');}});});
$('#liveCtrl').addEventListener('submit',e=>{if(e.target.id==='tableTestForm')return;e.preventDefault();const s=live.v?.seats.find(x=>x&&x.id===live.pick),b=s&&live.v.bots[s.id];if(!b)return;const f=new FormData(e.target);
 liveDo(async()=>{await api('bots/live',{id:b.id,risk:f.get('risk'),botClash:f.get('botClash'),mode:f.get('mode'),stopLoss:f.get('stopLoss'),stopWin:f.get('stopWin')||0});toast(s.username+' u ndryshua · luan me të tani');});});
// A click on a table row opens it live; the seats and buttons inside the row keep their own action.
$('#seatTables').addEventListener('click',e=>{if(e.target.closest('button,a,input,select'))return;const w=e.target.closest('[data-watch]');if(w)openLive(w.dataset.watch);});
$('#seatTables').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[data-watch]')){e.preventDefault();openLive(e.target.dataset.watch);}});

// ---- Report: one bot or all of them, for any period: result, who gave money and who took it, every movement ----
const MOVE={BOT_FUND:'Kredi nga CENB',BOT_REFUND:'Kredi e marrë mbrapsht',BOT_RETURN:'Kthim te lojtari',BOT_RESTORE:'Rikreditim',CENB_CREDIT:'Qendra → CENB',CENB_RETURN:'CENB → qendra',CENB_RAKE:'Rake → kuleta CENB',CENB_RESTORE:'Rikreditimi i botëve'};
let rpBusy=false,rpData=null;
function openReport(botId){$('#tabs [data-tab="report"]').click();if(!$('#rpFrom').value)rpPreset('today',false);$('#rpBot').value=botId||'';if(botId&&![...$('#rpBot').options].some(o=>o.value===botId))$('#rpBot').insertAdjacentHTML('beforeend','<option value="'+safe(botId)+'">…</option>');$('#rpBot').value=botId||'';loadReport();}
function rpPreset(p,load=true){$$('#rpPresets [data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===p));const [f,t]=presetRange(p);$('#rpFrom').value=f;$('#rpTo').value=t;if(load)loadReport();}
async function loadReport(){if(rpBusy)return;rpBusy=true;try{rpData=await api('bots/report',{from:$('#rpFrom').value,to:$('#rpTo').value,botId:$('#rpBot').value});renderReport(rpData);}catch(err){toast(err.message,true);}finally{rpBusy=false;}}
function renderReport(r){
 const sel=$('#rpBot'),keep=sel.value;sel.innerHTML='<option value="">Të gjithë botat</option>'+r.choices.bots.map(x=>'<option value="'+safe(x.id)+'">'+safe(x.name)+'</option>').join('');sel.value=keep;
 const T=r.totals,b=r.bot,one=!!r.botId,kpi=(k,v,n='')=>'<div class="kpi"><small>'+k+'</small>'+v+(n?'<span>'+n+'</span>':'')+'</div>';
 const n=v=>'<td class="num">'+v+'</td>',s=v=>'<td class="num">'+signed(v)+'</td>',when=t=>new Date(t).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 $('#rpTitle').textContent=one?'Raporti · '+(b?.name||'boti'):'Raporti i botëve';
 let h=one&&b?'<div class="rpBot"><span class="avatar">'+safe(b.name[0].toUpperCase())+'</span><div><strong>'+safe(b.name)+'</strong><small>'+safe(statusSq(b.status))+' · '+safe(b.style)+' · portofol + stack '+eur(b.equity)+' · që nga krijimi '+(b.total>=0?'+':'')+eur(b.total)+'</small></div><button type="button" class="small" data-rp-all>← Të gjithë botat</button></div>':'';
 h+='<div class="kpis">'+kpi(one?'Fitoi / humbi':'Profiti i CENB',signed(T.profit),'në tavolina '+(T.net>=0?'+':'')+eur(T.net)+' + rake '+eur(T.rake))
  +kpi('Kundër lojtarëve të vërtetë',signed(r.vsPlayers),'para që lojtarët i dhanë ose morën')
  +kpi('Rake i paguar','<b>'+eur(T.rake)+'</b>','mbetet te CENB, nuk është humbje')
  +kpi('Duar','<b>'+T.hands+'</b>',T.winRate+'% të fituara')
  +(one?'':kpi('Bot kundër bot','<b>'+eur(r.internal.moved)+'</b>','lëvizën mes botëve · mbeten te CENB'))
  +kpi('Kredi','<b>+'+eur(r.credit.funded)+' / −'+eur(r.credit.taken)+'</b>','dhënë botëve / marrë mbrapsht'+(r.credit.returned?' · kthyer lojtarëve '+eur(r.credit.returned):''))+'</div>';
 h+='<h3>Kush i dha para dhe kush i mori '+(one?'këtij boti':'botëve')+'</h3><p class="muted rpNote">Llogaritur dorë për dorë: kur boti fiton, paratë vijnë nga ata që humbën në atë dorë; kur humbet, shkojnë te ata që fituan (pjesa tjetër është rake).</p>'
  +'<div class="tableWrap">'+table(['Lojtari','Duar bashkë ','I dha botit ','Mori nga boti ','Neto për botin '],r.opponents.map(o=>'<tr><td>'+safe(o.name)+(o.bot?' <span class="pill">bot</span>':'')+'</td>'+n(o.hands)+n(eur(o.won))+n(eur(o.lost))+s(o.net)+'</tr>'),'Asnjë dorë me lojtarë në këtë periudhë.')+'</div>';
 if(!one)h+='<h3>Sipas botit</h3><div class="tableWrap">'+table(['Boti','Duar ','Në tavolina ','Rake ','Profiti ',''],r.bots.map(x=>'<tr><td>'+safe(x.name)+'</td>'+n(x.hands)+s(x.net)+n(eur(x.rake))+s(x.profit)+'<td><button type="button" class="small" data-rp-bot="'+safe(x.id)+'">📊 Hap</button></td></tr>'),'Asnjë bot nuk ka luajtur në këtë periudhë.')+'</div>';
 h+='<h3>Lëvizjet e kredisë</h3><div class="tableWrap">'+table(['Koha','Lëvizja',...(one?[]:['Boti']),'Detaje','Shuma '],r.moves.map(m=>'<tr><td>'+when(m.time)+'</td><td>'+safe(MOVE[m.type]||m.type)+'</td>'+(one?'':'<td>'+safe(m.bot||'CENB')+'</td>')+'<td class="muted">'+safe(m.detail||'')+'</td>'+s(m.amount)+'</tr>'),'Asnjë lëvizje kredie në këtë periudhë.')+'</div>';
 h+='<h3>Ditë për ditë</h3><div class="tableWrap">'+table(['Dita','Duar ','Në tavolina ','Rake ','Profiti '],r.days.slice().reverse().filter(d=>d.hands||d.rake).map(d=>'<tr><td>'+d.day+'</td>'+n(d.hands)+s(d.net)+n(eur(d.rake))+s(d.profit)+'</tr>'),'Asnjë dorë në këtë periudhë.')+'</div>';
 $('#rpBody').innerHTML=h;}
$('#rpPresets').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)rpPreset(b.dataset.p);});
for(const id of ['#rpFrom','#rpTo'])$(id).addEventListener('change',()=>{$$('#rpPresets [data-p]').forEach(b=>b.classList.remove('on'));loadReport();});
$('#rpBot').addEventListener('change',loadReport);
$('#rpBody').addEventListener('click',e=>{const b=e.target.closest('[data-rp-bot]');if(b){$('#rpBot').value=b.dataset.rpBot;loadReport();return;}if(e.target.closest('[data-rp-all]')){$('#rpBot').value='';loadReport();}});
$('#tabs').addEventListener('click',e=>{if(e.target.closest('[data-tab="report"]')&&!rpBusy){if(!$('#rpFrom').value)rpPreset('today');else loadReport();}});

// Table controls stay scoped to the table currently being watched.
$('#liveSettings').onclick=()=>{live.settings=!live.settings;live.formFor=null;$('#liveSettings').setAttribute('aria-pressed',String(live.settings));renderLiveCtrl();$('.liveSide').scrollIntoView({block:'nearest',behavior:'smooth'});};
function bonusPlayerOptions(v,target){return '<option value="">Të gjithë lojtarët e tavolinës</option>'+(v.bonusPlayers||[]).map(p=>'<option value="'+safe(p.id)+'"'+(target===p.id?' selected':'')+'>'+safe(p.name)+'</option>').join('')+(target&&!(v.bonusPlayers||[]).some(p=>p.id===target)?'<option value="'+safe(target)+'" selected disabled>Lojtari nuk është më në tavolinë · zgjidh sërish</option>':'');}
function renderLiveSettings(){const v=live.v;if(!v)return;if($('#tableTestForm')){const status=$('#testBonusStatus'),c=v.testSettings||{};const targetSelect=$('#tableTestForm [name=target]');if(targetSelect&&document.activeElement!==targetSelect){const options=bonusPlayerOptions(v,targetSelect.value);if(targetSelect.innerHTML!==options)targetSelect.innerHTML=options;}const reset=$('#resetTableBonus');if(reset)reset.disabled=Number(c.reserved||0)>0;if(status)status.textContent='Përdorur '+eur(c.spent||0)+' · Mbetur '+eur(c.remaining||0)+' · Rezervuar '+eur(c.reserved||0);return;}
 const bots=v.seats.filter(s=>s&&v.bots[s.id]);
 $('#liveCtrl').innerHTML='<h3>Konfigurimet · '+safe(v.name)+'</h3><p class="muted">'+v.seats.length+' vende · Blinde '+eur(v.sb)+' / '+eur(v.bb)+' · Buy-in maksimal '+eur(v.maxBuyin)+'</p><p class="muted">Zgjidh botin për kredinë, stilin, mënyrën dhe limitet e tij.</p><div class="lBtns">'+bots.map(s=>'<button type="button" class="small" data-settings-bot="'+safe(s.id)+'">'+safe(s.username)+'</button>').join('')+'</div>'+(!bots.length?'<p class="muted">Nuk ka bota këtu. Shtyp Join te një vend bosh.</p>':'');
 const c=v.testSettings||{};
 $('#liveCtrl').insertAdjacentHTML('beforeend','<form id="tableTestForm" class="lForm"><h4>Testim · kredi virtuale</h4><label>Fondi bonus (€ virtuale)<input name="bonus" type="number" min="'+(c.spent||0)+'" step="0.01" required value="'+(c.bonus||0)+'"></label><label>Përfituesi<select name="target">'+bonusPlayerOptions(v,c.target||'')+'</select></label><label>Botët që përdorin bonusin<select name="botId"><option value="">Të gjithë botët e tavolinës</option>'+bots.filter(s=>v.bots[s.id].enabled).map(s=>'<option value="'+safe(v.bots[s.id].id)+'"'+(c.botId===v.bots[s.id].id?' selected':'')+'>'+safe(s.username)+'</option>').join('')+(c.botId&&!bots.some(s=>v.bots[s.id].id===c.botId&&v.bots[s.id].enabled)?'<option value="'+safe(c.botId)+'" selected>Boti i zgjedhur nuk është aktiv · zgjidh sërish</option>':'')+'</select></label><label class="chk"><input name="humanStyle" type="checkbox"'+(c.humanStyle?' checked':'')+'> Lojë humane · pa njohur rezultatin e ardhshëm</label><p id="testBonusStatus" role="status">Përdorur '+eur(c.spent||0)+' · Mbetur '+eur(c.remaining||0)+' · Rezervuar '+eur(c.reserved||0)+'</p><p class="lHint">Fondi është i përbashkët për botët e zgjedhur. Call-et rezervojnë fond gjatë dorës. Bonusi ulet vetëm pas përfundimit, për shumën që merr realisht përfituesi nga këto call-e, pa rake dhe pa kthimin e basteve të veta. Nuk krijon kredi dhe nuk garanton fitim; përdor stack-un e botit dhe respekton limitet e tij. Rrit fondin për ta vazhduar. Opsioni human përdor vetëm letrat e botit dhe informacionin publik.</p><div class="lBtns"><button type="submit" class="small gold">Ruaj konfigurimin e testimit</button><button type="button" class="small danger" id="resetTableBonus"'+(Number(c.reserved||0)>0?' disabled':'')+'>Reset bonusin · €0.00</button></div><p class="lHint">Reset kthen fondin, përdorur dhe mbetur në €0.00. Nëse ka fond të rezervuar, prit përfundimin e dorës.</p></form>');}
$('#liveCtrl').addEventListener('click',async e=>{const button=e.target.closest('#resetTableBonus');if(!button)return;const id=live.id;button.disabled=true;try{const c=await api('bots/tabletest',{tableId:id,action:'reset'});if(live.id===id){const f=$('#tableTestForm');if(f){f.bonus.value=c.bonus;f.bonus.min=0;}if(live.v){live.v.testSettings=c;renderLiveSettings();}}toast('Bonusi i tavolinës u kthye në €0.00');await pollLive();}catch(err){toast(err.message,true);}finally{if(button.isConnected)button.disabled=Number(live.v?.testSettings?.reserved||0)>0;}});
$('#liveCtrl').addEventListener('submit',async e=>{if(e.target.id!=='tableTestForm')return;e.preventDefault();const f=e.target,id=live.id,button=f.querySelector('button');button.disabled=true;try{await api('bots/tabletest',{tableId:id,bonus:f.bonus.value,target:f.target.value,botId:f.botId.value,humanStyle:f.humanStyle.checked});toast('Konfigurimi i testimit u ruajt');await pollLive();}catch(err){toast(err.message,true);}finally{button.disabled=false;}});

$('#liveCtrl').addEventListener('click',e=>{const b=e.target.closest('[data-settings-bot]');if(!b)return;live.settings=false;live.pick=b.dataset.settingsBot;live.formFor=null;$('#liveSettings').setAttribute('aria-pressed','false');renderLive();});

// ---- A real player sat down: the bar under the top bar, a sound, and phone notifications ----
const SEEN_KEY='cenbSeatSeen';let seatSeen=0;try{seatSeen=Number(localStorage.getItem(SEEN_KEY))||0;}catch{}
if(!seatSeen)seatSeen=Date.now()-10*60000;
function beep(){try{const a=beep.ctx||(beep.ctx=new AudioContext());for(const [f,t] of [[880,0],[1320,.18],[880,.36]]){const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;g.gain.setValueAtTime(.0001,a.currentTime+t);g.gain.exponentialRampToValueAtTime(.25,a.currentTime+t+.02);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+t+.16);o.connect(g).connect(a.destination);o.start(a.currentTime+t);o.stop(a.currentTime+t+.18);}}catch{}}
let seatShown='';
function renderSeatAlert(){const box=$('#seatAlert');if(!box||!data)return;const list=(data.alerts||[]).filter(a=>a.at>seatSeen);
 if(!list.length){box.classList.add('hidden');seatShown='';return;}
 const a=list[0],key=a.id+':'+list.length;if(key===seatShown)return;
 if(!seatShown||a.id!==seatShown.split(':')[0]){beep();try{navigator.vibrate?.([200,100,200]);}catch{}}
 seatShown=key;box.classList.remove('hidden');
 box.innerHTML='<span class="saIcon">🔔</span><div class="saText">LOJTAR REAL: '+safe(a.player)+' u ul te '+safe(a.table)+'<small>'+new Date(a.at).toLocaleTimeString('en-GB',{timeZone:'Europe/Tirane',hour:'2-digit',minute:'2-digit'})+' · '+a.bots+' bota · '+a.humans+' lojtarë realë · '+a.seats+' vende</small></div>'
  +(list.length>1?'<span class="saMore">+'+(list.length-1)+' të tjerë</span>':'')+'<button type="button" class="saOpen">Shiko tavolinën</button><button type="button" class="saClose" aria-label="Mbyll">✕</button>';
 box.querySelector('.saOpen').onclick=()=>{dismissSeat();openLive(a.tableId);};box.querySelector('.saClose').onclick=dismissSeat;}
function dismissSeat(){const newest=Math.max(seatSeen,...(data?.alerts||[]).map(a=>a.at));seatSeen=newest;try{localStorage.setItem(SEEN_KEY,String(newest));}catch{}renderSeatAlert();}
// Phone notifications: CENB added to the home screen (on iPhone this is required), then "Njoftimet".
const b64key=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(b,c=>c.charCodeAt(0));};
const swScope=()=>/^cenb\./.test(location.hostname)?'/':'/cenb/';
async function swReg(){if(!('serviceWorker' in navigator))return null;return navigator.serviceWorker.register('/cenb/sw.js',{scope:swScope()});}
async function pushState(){const btn=$('#pushBtn');if(!btn)return;
 if(!('serviceWorker' in navigator)||!('PushManager' in window)){btn.title=/iPhone|iPad/.test(navigator.userAgent)?'Në iPhone: Shto CENB në Home Screen (Share → Add to Home Screen) dhe hape nga ikona':'Ky shfletues nuk merr njoftime';btn.classList.remove('on');loadDevices();pushAsk(null);return;}
 try{const r=await swReg(),sub=await r.pushManager.getSubscription();btn.classList.toggle('on',!!sub);btn.textContent=sub?'🔔 Njoftimet: ON':'🔔 Njoftimet';
  if(sub)api('push/subscribe',{subscription:sub.toJSON(),device:deviceName()}).catch(()=>{});loadDevices(sub);pushAsk(sub);}catch{}}
const deviceName=()=>{const u=navigator.userAgent;return (/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Pajisje')+(matchMedia('(display-mode: standalone)').matches||navigator.standalone?' · nga ikona':' · shfletues');};
async function mySub(){try{const r=await navigator.serviceWorker?.getRegistration(swScope());return r?await r.pushManager.getSubscription():null;}catch{return null;}}
async function loadDevices(sub){const box=$('#pushList');if(!box)return;sub??=await mySub();try{const {devices}=await api('push/devices',{endpoint:sub?.endpoint||''});
 const when=t=>t?new Date(t).toLocaleString('en-GB',{timeZone:'Europe/Tirane',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
 const st=l=>!l?'<span class="muted">asnjë njoftim ende</span>':l.status>=200&&l.status<300?'<b class="up">✓ U pranua ('+l.status+')</b>':'<b class="down">✗ '+(l.status||'pa përgjigje')+(l.reason?' · '+safe(l.reason):'')+'</b>';
 box.innerHTML=table(['Pajisja','Shërbimi','Përdoruesi','Ndezur','Njoftimi i fundit','Rezultati'],devices.map(d=>'<tr><td>'+safe(d.device||'—')+(d.mine?' <span class="pill">kjo pajisje</span>':'')+'</td><td>'+safe(d.service.replace(/^.*?(apple|google|mozilla|windows).*$/,'$1'))+'</td><td>'+safe(d.user)+'</td><td>'+when(d.at)+'</td><td>'+when(d.last?.at)+'</td><td>'+st(d.last)+'</td></tr>'),'Asnjë pajisje nuk i ka ndezur njoftimet. Në telefon: shto CENB në Home Screen, hape nga ikona dhe shtyp 🔔 Njoftimet.');}catch{}}
async function pushTest(sub){sub??=await mySub();if(!sub)return toast('Ndiz fillimisht njoftimet në këtë pajisje (🔔 Njoftimet)',true);
 try{await api('push/test',{endpoint:sub.endpoint,delay:10});toast('Njoftimi vjen pas 10 sekondash: mbyll ekranin tani');setTimeout(()=>loadDevices(sub),13000);}catch(err){toast(err.message,true);}}
$('#pushTest')&&($('#pushTest').onclick=()=>pushTest());$('#pushRefresh')&&($('#pushRefresh').onclick=()=>loadDevices());
$('#pushBtn').onclick=async()=>{
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))
  return toast(/iPhone|iPad/.test(navigator.userAgent)?'Në iPhone: Share → Add to Home Screen, hap CENB nga ikona dhe shtyp sërish 🔔':'Ky shfletues nuk merr njoftime',true);
 if(Notification.permission==='default'){try{await enablePush();}catch(err){toast(err.message||'Njoftimet nuk u ndezën',true);}return;}
 try{const r=await swReg();await navigator.serviceWorker.ready;let sub=await r.pushManager.getSubscription();
  if(sub&&confirm('Njoftimet janë ON. Dërgo një njoftim prove pas 10 sekondash? Pasi shtyp OK, mbyll ekranin e telefonit.')){await pushTest(sub);return;}
  if(sub&&confirm('Të fiken njoftimet në këtë pajisje?')){await api('push/unsubscribe',{endpoint:sub.endpoint});await sub.unsubscribe();toast('Njoftimet u fikën në këtë pajisje');return pushState();}
  if(!sub)await enablePush();}
 catch(err){toast(err.message||'Njoftimet nuk u ndezën',true);}};
navigator.serviceWorker?.addEventListener('message',e=>{const id=e.data?.openTable;if(id)goTable(id);});

// Turning notifications on (the browser's "Allow" question comes from this tap).
// The permission is asked first, straight from the tap (iPhone refuses it after any waiting).
async function enablePush(){const asked=Notification.permission==='granted'?'granted':Notification.requestPermission();
 const r=await swReg();const perm=await asked;await navigator.serviceWorker.ready;
 if(perm!=='granted'){toast('Leja për njoftime nuk u dha. Aktivizoje te cilësimet e telefonit.',true);return pushState();}
 const {publicKey}=await api('push/key');const sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64key(publicKey)});
 const res=await api('push/subscribe',{subscription:sub.toJSON(),device:deviceName()});toast('Njoftimet u ndezën · '+res.devices+' pajisje');pushState();}
// As soon as CENB opens on a device without notifications: a card that asks for them (one tap).
const ASK_KEY='cenbPushAskLater';
function pushAsk(sub){const box=$('#pushAsk');if(!box)return;const hide=()=>{box.classList.add('hidden');box.innerHTML='';};
 let later=0;try{later=Number(localStorage.getItem(ASK_KEY))||0;}catch{}
 if(sub||Date.now()<later)return hide();
 const ios=/iPhone|iPad/.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
 const show=(html,warn=false)=>{box.className='pushAsk'+(warn?' warn':'');box.innerHTML='<span class="paIcon">🔔</span><div class="paText">'+html+'</div>'+(box.dataset.go?'<button type="button" class="paGo">Ndiz njoftimet</button>':'')+'<button type="button" class="paLater">Më vonë</button>';
  box.querySelector('.paLater').onclick=()=>{try{localStorage.setItem(ASK_KEY,String(Date.now()+24*3600000));}catch{}hide();};
  const go=box.querySelector('.paGo');if(go)go.onclick=async()=>{go.disabled=true;try{await enablePush();}catch(err){toast(err.message||'Njoftimet nuk u ndezën',true);}finally{go.disabled=false;}};};
 box.dataset.go='';
 if(ios&&!standalone)return show('<b>Njoftime për lojtarët realë në iPhone</b>Shtyp Share ⬆︎ → <b style="display:inline">Add to Home Screen</b>, pastaj hap CENB nga ikona e re dhe shtyp “Ndiz njoftimet”.',true);
 if(!supported)return hide();
 if(Notification.permission==='denied')return show('<b>Njoftimet janë të bllokuara në këtë pajisje</b>'+(ios?'Settings → Notifications → CENB → Allow Notifications (dhe Lock Screen).':'Te cilësimet e faqes / aplikacionit: Notifications → Allow, pastaj rihap CENB.'),true);
 // Already allowed but not on yet (e.g. after reinstalling): turned on without asking again.
 if(Notification.permission==='granted'&&!pushAsk.tried){pushAsk.tried=true;enablePush().catch(()=>{});return hide();}
 box.dataset.go='1';show('<b>Ndiz njoftimet në këtë pajisje</b>Merr njoftim në telefon (edhe me ekran të bllokuar) sa herë një lojtar real ulet në tavolinë.');}


let bonusData=null,bonusBusy=false;
const bonusName=c=>c.scope==='all'?'Të gjithë lojtarët':((c.scope==='agent'?bonusData.agents:bonusData.players).find(u=>u.id===c.target)?.name||c.target);
const bonusState=c=>!c.enabled?'paused':c.remaining>0?'active':'spent';
function bonusTargets(){const f=$('#bonusForm'),scope=f.scope.value,selected=f.target.value,q=$('#bonusRecipientSearch').value.trim().toLocaleLowerCase();
 $('#bonusTargetLabel').classList.toggle('hidden',scope==='all');f.target.required=scope!=='all';
 const recipients=(scope==='agent'?bonusData?.agents:bonusData?.players)||[],shown=recipients.filter(u=>u.name.toLocaleLowerCase().includes(q));
 f.target.innerHTML='<option value="">Zgjidh '+(scope==='agent'?'agjentin':'lojtarin')+'…</option>'+shown.map(u=>'<option value="'+safe(u.id)+'">'+safe(u.name)+'</option>').join('');
 if(shown.some(u=>u.id===selected))f.target.value=selected;
 $('#bonusAudienceHint').textContent=scope==='all'?'Përfshin të gjithë lojtarët realë, edhe ata që regjistrohen më vonë.':scope==='agent'?'Fondi ndahet mes lojtarëve të agjentit të zgjedhur, përfshirë ata offline.':shown.length+' lojtarë në listë · mund të zgjedhësh edhe lojtarë offline.';
 $$('[data-bonus-scope]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.bonusScope===scope));b.disabled=!!f.elements.namedItem('id').value;});
}
function renderBonusList(){if(!bonusData)return;const q=$('#bonusSearch').value.trim().toLocaleLowerCase(),status=$('#bonusStatus').value;
 const shown=bonusData.bonuses.filter(c=>(!status||bonusState(c)===status)&&bonusName(c).toLocaleLowerCase().includes(q));
 $('#bonusCount').textContent=bonusData.bonuses.length;
 $('#bonusList').innerHTML=shown.length?shown.map(c=>{const state=bonusState(c),used=c.bonus>0?Math.min(100,c.spent/c.bonus*100):0;
 return '<article class="bonusItem"><div class="bonusItemTop"><div class="bonusIdentity"><span class="bonusAvatar">'+(c.scope==='all'?'∀':c.scope==='agent'?'A':safe(bonusName(c).slice(0,1).toUpperCase()))+'</span><div><small>'+({all:'TË GJITHË LOJTARËT',agent:'LOJTARËT E AGJENTIT',user:'LOJTAR SPECIFIK'}[c.scope])+'</small><h4>'+safe(bonusName(c))+'</h4></div></div><span class="bonusBadge '+state+'">'+({active:'● Aktiv',paused:'Ⅱ Pezulluar',spent:'✓ Përfunduar'}[state])+'</span></div><div class="bonusAmounts"><div><small>Fondi total</small><strong>'+eur(c.bonus)+'</strong></div><div><small>Përdorur</small><strong>'+eur(c.spent)+'</strong></div><div class="bonusRemaining"><small>Mbetur</small><strong>'+eur(c.remaining)+'</strong></div></div><div class="bonusProgress" role="progressbar" aria-label="Fondi i përdorur" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(used)+'"><i style="width:'+used+'%"></i></div><div class="bonusMeta"><span>'+Math.round(used)+'% paguar · '+eur(c.reserved||0)+' rezervuar</span><span>'+(c.humanStyle?'Lojë humane':'Logjika standarde')+'</span></div><div class="bonusItemActions"><button type="button" class="gold" data-bonus-edit="'+safe(c.id)+'">＋ Shto fond / Ndrysho</button><button type="button" data-bonus-toggle="'+safe(c.id)+'">'+(c.enabled?'Pezullo':'Aktivizo')+'</button></div></article>';
 }).join(''):'<div class="bonusEmpty"><span>◇</span><h4>'+(bonusData.bonuses.length?'Asnjë bonus për këtë filtër':'Bonusi i parë fillon këtu')+'</h4><p>'+(bonusData.bonuses.length?'Ndrysho kërkimin ose gjendjen.':'Zgjidh përfituesit dhe cakto fondin në formular.')+'</p></div>';
}
function renderBonuses(r){bonusData=r;bonusTargets();const active=r.bonuses.filter(c=>bonusState(c)==='active').length;
 $('#bonusStats').innerHTML=[['Bonuse aktive',active,'green'],['Fondi total',eur(r.bonuses.reduce((n,c)=>n+c.bonus,0)),''],['Përdorur',eur(r.bonuses.reduce((n,c)=>n+c.spent,0)),''],['Fondi i mbetur',eur(r.bonuses.reduce((n,c)=>n+c.remaining,0)),'gold']].map(([label,value,color])=>'<div class="bonusStat '+color+'"><small>'+label+'</small><strong>'+value+'</strong></div>').join('');renderBonusList();}
async function loadBonuses(){if(bonusBusy)return;bonusBusy=true;$('#bonusRefresh').disabled=true;try{renderBonuses(await api('bots/bonuses'));}catch(e){toast(e.message,true);if(!bonusData)$('#bonusList').innerHTML='<div class="bonusEmpty">Ngarkimi dështoi. Shtyp Rifresko për ta provuar sërish.</div>';}finally{bonusBusy=false;$('#bonusRefresh').disabled=false;}}
function resetBonusForm(){const f=$('#bonusForm');f.reset();f.elements.namedItem('id').value='';f.target.disabled=false;$('#bonusRecipientSearch').disabled=false;$('#bonusRecipientSearch').value='';f.bonus.min='0.01';$('#bonusFormTitle').textContent='Krijo një bonus';$('#bonusSubmit').textContent='＋ Krijo bonusin';$('#bonusCancel').classList.add('hidden');$('#bonusFundHint').textContent='Një fond i përbashkët për përfituesit e zgjedhur.';bonusTargets();}
$('#bonusForm').scope.onchange=bonusTargets;
$$('[data-bonus-scope]').forEach(b=>b.onclick=()=>{const f=$('#bonusForm');f.scope.value=b.dataset.bonusScope;f.target.value='';$('#bonusRecipientSearch').value='';bonusTargets();});
$$('[data-bonus-amount]').forEach(b=>b.onclick=()=>{const f=$('#bonusForm');f.bonus.value=f.elements.namedItem('id').value?Math.round((Number(f.bonus.value||0)+Number(b.dataset.bonusAmount))*100)/100:b.dataset.bonusAmount;});
$('#bonusRecipientSearch').oninput=bonusTargets;$('#bonusSearch').oninput=renderBonusList;$('#bonusStatus').onchange=renderBonusList;$('#bonusRefresh').onclick=loadBonuses;$('#bonusCancel').onclick=resetBonusForm;
$('#bonusForm').onsubmit=async e=>{e.preventDefault();const f=e.target,b=$('#bonusSubmit');b.disabled=true;try{const r=await api('bots/bonus',{...(f.elements.namedItem('id').value?{id:f.elements.namedItem('id').value}:{}),scope:f.scope.value,target:f.target.value,bonus:f.bonus.value,humanStyle:f.humanStyle.checked});resetBonusForm();renderBonuses(r);toast('Bonusi u ruajt');}catch(e){toast(e.message,true);}finally{b.disabled=false;}};
$('#bonusList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.bonusToggle||b.dataset.bonusEdit,c=bonusData.bonuses.find(c=>c.id===id);if(!c)return;
 if(b.dataset.bonusEdit){resetBonusForm();const f=$('#bonusForm');f.elements.namedItem('id').value=id;f.scope.value=c.scope;bonusTargets();f.target.value=c.target;f.target.disabled=true;$('#bonusRecipientSearch').disabled=true;f.bonus.value=c.bonus;f.bonus.min=c.spent;f.humanStyle.checked=c.humanStyle;$('#bonusFormTitle').textContent='Ndrysho bonusin';$('#bonusSubmit').textContent='Ruaj ndryshimet';$('#bonusCancel').classList.remove('hidden');$('#bonusFundHint').textContent='Përdorur '+eur(c.spent)+'. Shumat e shpejta shtohen mbi fondin total. Përfituesit mbeten të njëjtë.';f.scrollIntoView({behavior:'smooth',block:'start'});f.bonus.focus({preventScroll:true});return;}
 b.disabled=true;try{renderBonuses(await api('bots/bonus',{id,action:'toggle'}));}catch(e){toast(e.message,true);b.disabled=false;}
};
