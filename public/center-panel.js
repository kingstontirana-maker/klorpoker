// The centre's panel: grouped menu with sub-tabs, every user of the platform with a full
// profile, one clear report and a dashboard that answers "how are we doing" at a glance.
import {icon} from './icons.js';

export function createCenterPanel({api,fmt,safe,toast,openPanel,roleNames,openHand,role=()=>'CENTER'}){
 const $=s=>document.querySelector(s);
 // Administrators and managers see their own network here, read-only; the centre sees everything and acts.
 const staff=()=>role()!=='CENTER';
 const when=t=>t?new Date(t).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
 const day=d=>{const [y,m,dd]=d.split('-');return dd+'.'+m+'.'+y;};
 const ago=t=>{if(!t)return 'never';const s=Math.max(0,(Date.now()-t)/1000);return s<90?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago';};
 const signed=n=>'<b class="'+(n>0?'up':n<0?'down':'')+'">'+(n>0?'+':'')+fmt(n)+'</b>';
 const delta=(cur,prev)=>{if(!prev&&!cur)return '<em class="flat">—</em>';if(!prev)return '<em class="up">new</em>';const p=Math.round((cur-prev)/Math.abs(prev)*100);return '<em class="'+(p>0?'up':p<0?'down':'flat')+'">'+(p>0?'▲ ':p<0?'▼ ':'')+Math.abs(p)+'%</em>';};
 const SUIT={s:'♠',h:'♥',d:'♦',c:'♣'},card=c=>'<b class="ccard'+('hd'.includes(c[1])?' red':'')+'">'+(c[0]==='T'?'10':c[0])+SUIT[c[1]]+'</b>';
 const roleBadge=(r,share)=>'<span class="roleBadge role'+r+'">'+(roleNames[r]||r)+'</span>'+(share!=null?'<span class="shareBadge" title="Rake share">'+share+'%</span>':'');
 const kpi=(label,value,note='',cls='')=>'<div class="statCard ckpi '+cls+'"><small>'+label+'</small><strong>'+value+'</strong>'+(note?'<div>'+note+'</div>':'')+'</div>';

 // ---- Menu: eight groups instead of sixteen pages ----
 const GROUPS=[
  {id:'home',label:'Dashboard',icon:'overview',pages:[['overview','Dashboard']]},
  {id:'people',label:'Users',icon:'users',pages:[['users','All users'],['online','Online now'],['results','Results'],['accounts','Create & credit']]},
  {id:'money',label:'Reports',icon:'revenue',pages:[['summary','Report'],['rake','Rake wallets'],['history','Credit movements']]},
  {id:'play',label:'Tables',icon:'table',pages:[['tables','Tables'],['inspect','Live'],['spectators','Spectators'],['hands','Hand history']]},
  {id:'pay',label:'Payments',icon:'crypto',pages:[['crypto','Crypto payments']]},
  {id:'safe',label:'Security',icon:'shield',pages:[['security','Fair play'],['moderation','Chat reports'],['activity','Activity log']]},
  {id:'sys',label:'System',icon:'settings',pages:[['settings','Commission'],['database','Database']]},
  {id:'me',label:'My account',icon:'account',pages:[['profile','My account']]}];
 const groupOf=page=>GROUPS.find(g=>g.pages.some(([p])=>p===page));
 function setupNav(){
  const nav=$('.panelNav nav');if(!nav)return;
  for(const el of nav.children)if(!el.dataset.group)el.hidden=true;
  if(!nav.querySelector('[data-group]')){
   nav.insertAdjacentHTML('beforeend',GROUPS.map(g=>'<button type="button" class="navItem centerGroup" data-panel="'+g.pages[0][0]+'" data-group="'+g.id+'"><span class="navIcon">'+icon(g.icon)+'</span> '+g.label+'</button>').join(''));
   const alerts=$('#navAlerts');if(alerts)nav.querySelector('[data-group="home"]').append(alerts);}
  if(!$('#subTabs'))$('.dashHead')?.insertAdjacentHTML('afterend','<nav id="subTabs" class="subTabs" aria-label="Section" hidden></nav>');
  ensurePages();}
 function onOpen(page){
  const g=groupOf(page);
  document.querySelectorAll('.navItem[data-group]').forEach(b=>{const on=b.dataset.group===g?.id;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const bar=$('#subTabs');if(bar){bar.hidden=!g||g.pages.length<2;bar.innerHTML=g&&g.pages.length>1?g.pages.map(([p,l])=>'<button type="button" data-panel="'+p+'"'+(p===page?' class="on" aria-current="page"':'')+'>'+l+'</button>').join(''):'';}
  if(page==='overview'){const t=$('#panelTitle');if(t)t.textContent='Dashboard';const d=$('#panelDescription');if(d)d.textContent='How the platform is doing today, at a glance.';}
  if(page==='users')loadUsers();if(page==='summary')loadReport();if(page==='overview')loadHome();}

 // ---- Pages made here ----
 function ensurePages(){
  // The centre's dashboard boxes follow whoever is signed in now (another account may have used this page before).
  const home=$('#homeKpis');if(staff()&&home){$('.homeChart')?.remove();home.remove();}
  if(!staff()&&!$('#homeKpis'))$('[data-page="overview"]').insertAdjacentHTML('afterbegin','<div id="homeKpis" class="homeKpis"></div><article class="surface homeChart"><div class="sectionHead"><div><h2>Last 14 days</h2><p class="muted">What the centre kept each day, after the network\'s shares.</p></div><button type="button" class="ghostButton" data-panel="summary">Open the report →</button></div><div id="homeChart" class="cbars"></div></article>');
  if($('[data-page="users"]'))return;
  $('[data-page="overview"]').insertAdjacentHTML('afterend',`
<section class="panelPage" data-page="users" hidden>
 <div id="uCounts" class="uCounts"></div>
 <article class="surface"><div class="uTools">
  <input type="search" id="uSearch" placeholder="Search name or email…" autocomplete="off">
  <select id="uRole"><option value="">Every role</option><option value="USER">Players</option><option value="AGENT">Agents</option><option value="MANAGER">Managers</option><option value="ADMIN">Administrators</option></select>
  <select id="uStatus"><option value="">Any status</option><optgroup label="Now"><option value="online">Online now</option><option value="playing">At a table</option><option value="blocked">Blocked</option><option value="credit">With credit</option><option value="nocredit">No credit</option></optgroup><optgroup label="In the period"><option value="active">Played</option><option value="idle">Did not play</option><option value="winners">Won</option><option value="losers">Lost</option><option value="new">New accounts</option><option value="signedin">Signed in</option></optgroup><optgroup label="Account"><option value="direct">Registered alone</option><option value="never">Never signed in</option></optgroup></select>
  <select id="uUnder"><option value="">Whole platform</option></select>
  <select id="uPeriod" title="The period of hands, won / lost and rake"><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7d">Last 7 days</option><option value="30d" selected>Last 30 days</option><option value="month">This month</option><option value="lastmonth">Last month</option><option value="">Dates…</option></select>
  <label class="uDate">From<input type="date" id="uFrom"></label><label class="uDate">To<input type="date" id="uTo"></label>
  <select id="uSort"><option value="balance">Sort: wallet</option><option value="rake">Sort: rake</option><option value="hands">Sort: hands</option><option value="net">Sort: won / lost</option><option value="login">Sort: last sign-in</option><option value="name">Sort: name</option></select>
  <button type="button" class="ghostButton" id="uTree" aria-pressed="false">🌳 Hierarchy</button><button type="button" class="ghostButton" id="uCsv">⬇ CSV</button></div>
  <p class="muted" id="uInfo"></p>
  <div class="tableScroll"><table class="dataTable uTable"><thead><tr><th>Account</th><th>Role</th><th>Network</th><th>Wallet</th><th>On tables</th><th>Hands</th><th>Won / lost</th><th>Rake</th><th>Last seen</th></tr></thead><tbody id="uRows"></tbody></table></div>
  <button type="button" class="ghostButton uMore" id="uMore" hidden>Show more</button><div id="uTreeBox" class="uTree" hidden></div></article>
</section>
<section class="panelPage" data-page="summary" hidden>
 <article class="surface revFilters"><div id="sPresets" class="revPresets" role="group" aria-label="Period">
  <button type="button" data-p="today">Today</button><button type="button" data-p="yesterday">Yesterday</button><button type="button" data-p="7d">Last 7 days</button><button type="button" data-p="30d" aria-pressed="true">Last 30 days</button><button type="button" data-p="month">This month</button><button type="button" data-p="lastmonth">Last month</button></div>
  <form id="sRange" class="revRange"><label>From<input type="date" id="sFrom" required></label><label>To<input type="date" id="sTo" required></label><button class="primary">Apply</button><button type="button" id="sCsv" class="ghostButton">⬇ Download CSV</button><span id="sStatus" class="muted" role="status"></span></form></article>
 <div id="sBody"></div>
</section>
<dialog id="userDrawer" class="userDrawer"><div id="udBody"></div></dialog>`);
  bindUsers();bindReport();}

 // ---- Dashboard ----
 async function loadHome(){
  try{const [t,w]=await Promise.all([api('center/report',{preset:'today'}),api('center/report',{from:new Date(Date.now()-13*864e5).toLocaleDateString('en-CA',{timeZone:'Europe/Tirane'}),to:new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Tirane'})})]);
   if(!$('#homeKpis'))return;const c=t.current,b=t.before,dir=dirCache;
   $('#homeKpis').innerHTML=[
    kpi('Centre kept today',fmt(c.center),delta(c.center,b.center)+'<small>yesterday '+fmt(b.center)+'</small>','hero'),
    kpi('Rake from players',fmt(c.rake),delta(c.rake,b.rake)+'<small>'+fmt(c.shares)+' to the network</small>'),
    kpi('Players today',c.players,'<small>'+c.newPlayers+' new · '+c.humanHands+' hands with players</small>'),
    kpi('Online now',dir?dir.counts.online:'…','<small>'+(dir?dir.counts.playing+' at a table':'')+'</small>'),
    kpi('Credit in circulation',fmt(t.now.total),'<small>players '+fmt(t.now.players)+' · tables '+fmt(t.now.onTables)+' · created today '+fmt(c.created)+'</small>'),
    kpi('Deposits today',fmt(c.deposits),'<small>'+c.depositCount+' · withdrawals '+fmt(c.withdrawals)+'</small>'),
    kpi('Withdrawals to pay',t.pending.withdrawals,t.pending.withdrawals?'<small><button type="button" class="linkBtn" data-panel="crypto">'+fmt(t.pending.amount)+' · open payments →</button></small>':'<small>nothing waiting</small>',t.pending.withdrawals?'warn':''),
    kpi('CENB bots today',signed(c.cenbResult),'<small>against real players · their rake '+fmt(c.bots)+' stays in CENB</small>')].join('');
   bars($('#homeChart'),w.daily.map(d=>({label:day(d.day).slice(0,5),value:d.center,note:fmt(d.center)+' kept · '+fmt(d.rake)+' rake · '+d.players+' players'})));
   if(!dir)loadDir().then(()=>{if($('[data-page="overview"]').hidden===false)loadHome();});
  }catch(err){toast(err.message);}}
 function bars(el,rows){const max=Math.max(...rows.map(r=>r.value),0);
  el.innerHTML=rows.map(r=>'<div class="cbar" title="'+safe(r.label+' · '+r.note)+'"><i style="height:'+(max>0?Math.max(2,Math.round(r.value/max*100)):2)+'%"></i><small>'+safe(r.label)+'</small></div>').join('')+'<span class="cbarMax">max '+fmt(max)+'</span>';}

 // ---- Every user ----
 let dirCache=null,uLimit=100;
 async function loadDir(){const pr=$('#uPeriod')?.value;dirCache=await api(staff()?'network/users':'center/users',pr?{preset:pr}:{from:$('#uFrom').value,to:$('#uTo').value||$('#uFrom').value});if(dirCache.period){$('#uFrom').value=dirCache.period.from;$('#uTo').value=dirCache.period.to;}return dirCache;}
 async function loadUsers(){try{$('#uInfo').textContent='Loading…';await loadDir();fillUnder();renderUsers();}catch(err){toast(err.message);}}
 function fillUnder(){const sel=$('#uUnder'),keep=sel.value,members=dirCache.rows.filter(r=>r.role!=='USER').sort((a,b)=>['ADMIN','MANAGER','AGENT'].indexOf(a.role)-['ADMIN','MANAGER','AGENT'].indexOf(b.role)||a.username.localeCompare(b.username));
  sel.innerHTML='<option value="">'+(staff()?'Whole network':'Whole platform')+'</option>'+members.map(s=>'<option value="'+safe(s.id)+'">Under '+safe(roleNames[s.role])+' '+safe(s.username)+' ('+s.below+')</option>').join('');sel.value=keep;}
 function filtered(){const q=$('#uSearch').value.trim().toLowerCase(),role=$('#uRole').value,st=$('#uStatus').value,under=dirCache.rows.find(r=>r.id===$('#uUnder').value);
  // Staff are sorted by what their players did.
  const v=(r,k)=>r.team?r.team[k]:r[k];
  const sorts={balance:(a,b)=>b.balance+b.chips-a.balance-a.chips,rake:(a,b)=>v(b,'rake')-v(a,'rake'),hands:(a,b)=>v(b,'hands')-v(a,'hands'),net:(a,b)=>v(b,'net')-v(a,'net'),login:(a,b)=>(b.lastLoginAt||0)-(a.lastLoginAt||0),name:(a,b)=>a.username.localeCompare(b.username)};
  return dirCache.rows.filter(r=>(!q||r.username.toLowerCase().includes(q)||(r.email||'').toLowerCase().includes(q))&&(!role||r.role===role)
   &&(!st||(st==='online'&&r.online)||(st==='playing'&&r.tables.length)||(st==='blocked'&&r.blocked)||(st==='direct'&&r.direct)||(st==='never'&&!r.lastLoginAt)||(st==='idle'&&!v(r,'hands'))||(st==='active'&&v(r,'hands')>0)||(st==='winners'&&v(r,'net')>0)||(st==='losers'&&v(r,'net')<0)
    ||(st==='new'&&r.created>=dirCache.since)||(st==='signedin'&&r.lastLoginAt>=dirCache.since)||(st==='credit'&&r.balance+r.chips>0)||(st==='nocredit'&&!(r.balance+r.chips>0)))
   &&(!under||r.parent?.id===under.id||r.agent===under.username||r.manager===under.username||r.admin===under.username)).sort(sorts[$('#uSort').value]||sorts.balance);}
 let treeMode=false;
 function renderTree(){const rows=dirCache.rows,q=$('#uSearch').value.trim().toLowerCase(),kids=new Map(),order=['ADMIN','MANAGER','AGENT','USER'];
  for(const r of rows){const p=r.parent?.id||'';(kids.get(p)||kids.set(p,[]).get(p)).push(r);}
  for(const list of kids.values())list.sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role)||a.username.localeCompare(b.username));
  const total=new Map(),sum=r=>{if(total.has(r.id))return total.get(r.id);let t={credit:r.balance+r.chips,players:r.role==='USER'?1:0,online:r.online?1:0};for(const k of kids.get(r.id)||[]){const s=sum(k);t={credit:t.credit+s.credit,players:t.players+s.players,online:t.online+s.online};}total.set(r.id,t);return t;};
  const hit=r=>q&&(r.username.toLowerCase().includes(q)||(r.email||'').toLowerCase().includes(q));
  const has=r=>hit(r)||(kids.get(r.id)||[]).some(has);
  const line=r=>{const t=sum(r);return '<span class="utName'+(hit(r)?' hit':'')+'"><button type="button" class="linkBtn" data-user="'+safe(r.id)+'">'+safe(r.username)+'</button>'+roleBadge(r.role,r.share)+(r.blocked?' <b class="statusBlocked">Blocked</b>':'')+(r.online?' <b class="statusOnline">●</b>':'')+'</span>'
   +'<span class="utNums"><span>wallet <b>'+fmt(r.balance)+'</b></span>'+(r.chips?'<span>tables <b>'+fmt(r.chips)+'</b></span>':'')+(r.role!=='USER'?'<span>network <b>'+fmt(t.credit-r.balance-r.chips)+'</b></span><span><b>'+t.players+'</b> players'+(t.online?' · '+t.online+' online':'')+'</span>':'<span>'+(r.hands?r.hands+' hands · '+(r.net>=0?'+':'')+fmt(r.net):'no hands')+'</span>')+'</span>';};
  const node=(r,depth)=>{const k=kids.get(r.id)||[];if(q&&!has(r))return '';
   return k.length?'<details class="utNode"'+(depth<1||q?' open':'')+'><summary>'+line(r)+'</summary><div class="utKids">'+k.map(x=>node(x,depth+1)).join('')+'</div></details>':'<div class="utLeaf">'+line(r)+'</div>';};
  const rootId=staff()?dirCache.root?.id:rows.find(r=>r.parent?.role==='CENTER')?.parent.id;
  const top=kids.get(rootId)||[];
  $('#uTreeBox').innerHTML='<div class="utRoot">'+(staff()?'You · '+safe(dirCache.root?.username||'')+' · '+safe(roleNames[dirCache.root?.role]||''):'Centre')+'</div>'+(top.map(r=>node(r,0)).join('')||'<p class="muted">No accounts below.</p>');}
 // Administrators, managers and agents do not play: their columns show what their players did in the period.
 function teamCells(r){const t=r.team;return '<td class="num" title="Hands of its players">'+(t.hands?t.hands+'<small class="accountMeta">'+t.players+' player'+(t.players===1?'':'s')+'</small>':'—')+'</td><td class="num" title="What its players won or lost">'+(t.hands?signed(t.net):'—')+'</td><td class="num">'+(t.rake||r.earned?(t.rake?'<span title="Rake its players paid">'+fmt(t.rake)+'</span>':'')+(r.earned?'<small class="accountMeta" title="Its share of the rake">'+fmt(r.earned)+' earned</small>':''):'—')+'</td>';}
 function renderUsers(){if(treeMode){$('#uTreeBox').hidden=false;document.querySelector('.uTable').closest('.tableScroll').hidden=true;$('#uMore').hidden=true;}else{$('#uTreeBox').hidden=true;document.querySelector('.uTable').closest('.tableScroll').hidden=false;}
  const d=dirCache,c=d.counts,rows=filtered();
  $('#uCounts').innerHTML=[['All accounts',c.all,''],['Players',c.USER,'USER'],['Agents',c.AGENT,'AGENT'],...(staff()&&role()!=='ADMIN'?[]:[['Managers',c.MANAGER,'MANAGER']]),...(staff()?[]:[['Administrators',c.ADMIN,'ADMIN']]),['Online now',c.online,'online'],['At a table',c.playing,'playing'],['Blocked',c.blocked,'blocked']]
   .map(([l,n,f])=>'<button type="button" class="uCount'+((f&&($('#uRole').value===f||$('#uStatus').value===f))||(!f&&!$('#uRole').value&&!$('#uStatus').value)?' on':'')+'" data-uf="'+f+'"><strong>'+n+'</strong><small>'+l+'</small></button>').join('');
  const sum=rows.reduce((n,r)=>n+r.balance+r.chips,0);
  $('#uInfo').innerHTML=rows.length+' of '+d.rows.length+' accounts · credit of the ones shown '+fmt(sum)+' (wallets + chips) · hands, won / lost and rake '+(d.period?(d.period.from===d.period.to?'on '+d.period.from:'from '+d.period.from+' to '+d.period.to):'over the last '+d.days+' days');
  $('#uRows').innerHTML=rows.slice(0,uLimit).map(r=>'<tr data-user="'+safe(r.id)+'" tabindex="0"><td><div class="accountCell"><span class="accountAvatar">'+safe(r.username[0].toUpperCase())+'</span><div><strong>'+safe(r.username)+'</strong>'+(r.email?'<small class="accountMeta">'+safe(r.email)+'</small>':'')+'</div></div></td>'
   +'<td>'+roleBadge(r.role,r.share)+(r.blocked?' <b class="statusBlocked">Blocked</b>':'')+'</td>'
   +'<td class="uNet">'+[r.agent&&'<span>A · '+safe(r.agent)+'</span>',r.manager&&'<span>M · '+safe(r.manager)+'</span>',r.admin&&'<span>AD · '+safe(r.admin)+'</span>'].filter(Boolean).join('')+(r.parent?.role==='CENTER'?'<span>Centre</span>':'')+(r.below?'<small>'+r.below+' below</small>':'')+'</td>'
   +'<td class="num">'+fmt(r.balance)+'</td><td class="num">'+(r.chips?fmt(r.chips)+'<small class="accountMeta">'+safe(r.tables.join(', '))+'</small>':'—')+'</td>'+(r.team?teamCells(r):'<td class="num">'+(r.hands||'—')+'</td><td class="num">'+(r.hands?signed(r.net):'—')+'</td><td class="num">'+fmt(r.rake)+'</td>')
   +'<td>'+(r.online?'<b class="statusOnline">● Online</b>':'<span class="muted">'+ago(r.lastLoginAt)+'</span>')+'</td></tr>').join('')||'<tr><td colspan="9" class="emptyState"><strong>No account matches.</strong></td></tr>';
  $('#uMore').hidden=treeMode||rows.length<=uLimit;$('#uMore').textContent='Show more ('+(rows.length-uLimit)+')';if(treeMode)renderTree();}
 function bindUsers(){
  $('#uTree').onclick=()=>{treeMode=!treeMode;$('#uTree').setAttribute('aria-pressed',String(treeMode));$('#uTree').classList.toggle('on',treeMode);if(dirCache)renderUsers();};
  $('#uTreeBox').onclick=e=>{const b=e.target.closest('[data-user]');if(b){e.preventDefault();openUser(b.dataset.user);}};
  for(const id of ['#uSearch','#uRole','#uStatus','#uUnder','#uSort'])$(id).addEventListener('input',()=>{uLimit=100;if(dirCache)renderUsers();});
  $('#uPeriod').onchange=loadUsers;for(const id of ['#uFrom','#uTo'])$(id).onchange=()=>{$('#uPeriod').value='';loadUsers();};$('#uMore').onclick=()=>{uLimit+=200;renderUsers();};
  $('#uCounts').onclick=e=>{const b=e.target.closest('[data-uf]');if(!b)return;const f=b.dataset.uf;$('#uRole').value=['USER','AGENT','MANAGER','ADMIN'].includes(f)?f:'';$('#uStatus').value=['online','playing','blocked'].includes(f)?f:'';renderUsers();};
  $('#uRows').onclick=e=>{const tr=e.target.closest('[data-user]');if(tr)openUser(tr.dataset.user);};
  $('#uRows').onkeydown=e=>{if(e.key==='Enter'){const tr=e.target.closest('[data-user]');if(tr)openUser(tr.dataset.user);}};
  $('#uCsv').onclick=()=>csv('users',['Account','Email','Role','Share %','Agent','Manager','Administrator','Wallet','On tables','Hands','Won / lost','Rake','Earned','Last sign-in','Blocked'],filtered().map(r=>[r.username,r.email||'',roleNames[r.role],r.share??'',r.agent||'',r.manager||'',r.admin||'',r.balance,r.chips,r.hands,r.net,r.rake,r.earned,r.lastLoginAt?new Date(r.lastLoginAt).toISOString():'',r.blocked?'yes':'']));
  $('#userDrawer').addEventListener('click',drawerClick);
  $('#userDrawer').addEventListener('close',()=>{openId=null;});}

 // ---- One user in full ----
 let openId=null,openData=null;
 const TYPES={TRANSFER:'Credit',RAKE:'Rake',RAKE_TO_WALLET:'Rake to wallet',RAKE_COLLECT:'Rake wallet taken',CRYPTO_DEPOSIT:'Crypto deposit',CRYPTO_WITHDRAW:'Crypto withdrawal',CRYPTO_WITHDRAW_HOLD:'Withdrawal requested',CRYPTO_WITHDRAW_REFUND:'Withdrawal refunded',BUY_IN:'Buy-in',CASH_OUT:'Left table',REBUY:'Rebuy',BLOCK:'Blocked',UNBLOCK:'Unblocked',SHARE:'Share changed',MINT:'Credit created',ADJUST:'Adjustment',REGISTER:'Registered'};
 async function openUser(id){openId=id;const dlg=$('#userDrawer');if(!dlg.open)dlg.showModal();$('#udBody').innerHTML='<p class="muted udLoading">Loading…</p>';
  try{const a=await api(staff()?'network/user':'center/user',{id});if(openId!==id)return;openData=a;renderUser(a);}catch(err){$('#udBody').innerHTML='<p class="muted">'+safe(err.message)+'</p>';}}
 function renderUser(a){const u=a.user,isPlayer=u.role==='USER',s30=a.stats30,all=a.statsAll;
  const chain=(staff()?a.path.map((p,i)=>i===0?{username:p.username,role:p.role}:p):[{username:'Centre',role:'CENTER'},...a.path.filter(p=>p.role!=='CENTER')]).map(p=>p.id?'<button type="button" class="chainBtn" data-open="'+safe(p.id)+'">'+safe(roleNames[p.role])+' · '+safe(p.username)+'</button>':'<span class="chainBtn">'+(p.role==='CENTER'?'Centre':safe(roleNames[p.role])+' · '+safe(p.username)+' (you)')+'</span>').join('<i>›</i>');
  $('#udBody').innerHTML='<header class="udHead"><span class="accountAvatar big">'+safe(u.username[0].toUpperCase())+'</span><div><h2>'+safe(u.username)+'</h2><p>'+roleBadge(u.role,u.share)+' '+(u.blocked?'<b class="statusBlocked">● Blocked</b>':u.online?'<b class="statusOnline">● Online</b>':'<span class="muted">○ last sign-in '+ago(u.lastLoginAt)+'</span>')+(u.mutedUntil?' <span class="muted">🔇 muted until '+when(u.mutedUntil)+'</span>':'')+'</p>'
   +(u.email?'<p class="muted">'+safe(u.email)+' · registered alone</p>':'')+'</div><button type="button" class="udClose" data-ud="close" aria-label="Close">✕</button></header>'
   +'<div class="udChain">'+chain+'</div>'
   +'<div class="udKpis">'+kpi('Wallet',fmt(u.balance))+kpi('On tables',fmt(u.chips),u.tables.length?'<small>'+safe(u.tables.join(', '))+'</small>':'')
   +(isPlayer?kpi('Rake · 30 days',fmt(a.rake30))+kpi('Won / lost · 30 days',s30?signed(s30.net):'—','<small>'+(s30?.hands||0)+' hands</small>')
     :kpi('Earned · 30 days',fmt(a.earned30),'<small>its share of the rake</small>')+kpi('Its network',a.network.players+' players','<small>'+a.network.accounts+' accounts · credit '+fmt(a.network.balance)+' · rake 30 d '+fmt(a.network.rake)+'</small>'))+'</div>'
   +(staff()?'<p class="muted udHint">View only. You manage the accounts directly under you in <b>Accounts</b>.</p>':'<div class="udActions"><label>Amount (€)<input type="number" id="udAmount" min="0.01" step="0.01" placeholder="0.00"></label><button type="button" class="sendButton" data-ud="send">+ Send credit</button><button type="button" data-ud="return">↙ Take back</button>'
   +'<button type="button" class="ghostButton" data-ud="password">🔑 New password</button>'+(isPlayer?'<button type="button" class="ghostButton" data-ud="mute">🔇 '+(u.mutedUntil?'Unmute':'Mute')+'</button>':'')
   +(u.share!=null&&a.path.length===1?'<button type="button" class="ghostButton" data-ud="share">％ Share</button>':'')
   +'<button type="button" class="ghostButton '+(u.blocked?'':'dangerButton')+'" data-ud="block">'+(u.blocked?'✓ Unblock':'⛔ Block')+'</button></div>'
   +'<p class="muted udHint">The centre can act on every account. Credit sent is created by the centre; credit taken back leaves circulation. Both are written in the credit history.</p>')
   +(isPlayer&&all?'<h3>Play</h3><div class="udStats"><div><small>Hands · all time</small><b>'+all.hands+'</b></div><div><small>Won / lost · all time</small>'+signed(all.net)+'</div><div><small>Hands won</small><b>'+(all.hands?Math.round(all.won/all.hands*100):0)+'%</b></div><div><small>Plays the hand (VPIP)</small><b>'+(all.hands?Math.round(all.vpip/all.hands*100):0)+'%</b></div><div><small>Best hand</small>'+signed(all.best)+'</div><div><small>Worst hand</small>'+signed(all.worst)+'</div></div>'
    +'<div class="tableScroll"><table class="dataTable"><thead><tr><th>When</th><th>Table</th><th>Cards</th><th>Result</th></tr></thead><tbody>'+(a.hands.map(h=>'<tr data-hand="'+h.id+'" class="clickRow"><td>'+when(h.time)+'</td><td>'+safe(h.table)+'</td><td>'+h.cards.map(card).join('')+'</td><td class="num">'+signed(h.result)+'</td></tr>').join('')||'<tr><td colspan="4" class="muted">No hands yet.</td></tr>')+'</tbody></table></div>':'')
   +(a.children.length?'<h3>Directly below ('+a.children.length+')</h3><div class="udChildren">'+a.children.map(c=>'<button type="button" data-open="'+safe(c.id)+'"><b>'+safe(c.username)+'</b><small>'+safe(roleNames[c.role])+' · '+fmt(c.balance)+(c.blocked?' · blocked':c.online?' · online':'')+'</small></button>').join('')+'</div>':'')
   +'<h3>Credit movements</h3><div class="tableScroll"><table class="dataTable"><thead><tr><th>When</th><th>What</th><th>Details</th><th>Amount</th></tr></thead><tbody>'+(a.ledger.map(x=>'<tr><td>'+when(x.time)+'</td><td>'+safe(TYPES[x.type]||x.type)+(x.cash?' · cash-out':'')+'</td><td class="muted">'+safe(x.type==='RAKE'?(x.table||'')+(x.hand?' · hand '+x.hand:''):[x.from&&'from '+x.from,x.to&&'to '+x.to].filter(Boolean).join(' '))+'</td><td class="num">'+(x.amount?signed(x.amount):'—')+'</td></tr>').join('')||'<tr><td colspan="4" class="muted">Nothing yet.</td></tr>')+'</tbody></table></div>'
   +'<h3>Sign-ins</h3><p class="muted">Last sign-in '+when(u.lastLoginAt)+' · account since '+when(u.created)+(u.devices==null?'':' · '+u.devices+' device'+(u.devices===1?'':'s'))+(u.ips.length?' · addresses: '+u.ips.map(safe).join(', '):'')+'</p>';}
 async function drawerClick(e){
  if(e.target===$('#userDrawer')){$('#userDrawer').close();return;}
  const o=e.target.closest('[data-open]');if(o){openUser(o.dataset.open);return;}
  const h=e.target.closest('[data-hand]');if(h&&openHand){openHand(Number(h.dataset.hand));return;}
  const b=e.target.closest('[data-ud]');if(!b||!openData)return;const u=openData.user,act=b.dataset.ud;
  if(act==='close'){$('#userDrawer').close();return;}
  try{
   if(act==='send'||act==='return'){const amount=Number(($('#udAmount').value||'').replace(',','.'));if(!(amount>0)){toast('Enter the amount');return;}
    if(!confirm((act==='send'?'Send '+fmt(amount)+' to ':'Take back '+fmt(amount)+' from ')+u.username+'?'))return;await api('transfer',{userId:u.id,direction:act,amount});toast(act==='send'?'Sent '+fmt(amount)+' to '+u.username:'Took back '+fmt(amount)+' from '+u.username);}
   else if(act==='password'){const pw=prompt('New password for '+u.username+'. They will be signed out everywhere.');if(!pw)return;await api('users/password',{userId:u.id,password:pw});toast('Password changed');}
   else if(act==='mute'){const v=u.mutedUntil?'0':prompt('Mute '+u.username+' in chat for how many minutes?','60');if(v===null)return;await api('users/mute',{userId:u.id,minutes:Number(v)});toast(Number(v)?u.username+' muted':u.username+' can write again');}
   else if(act==='share'){const v=prompt(u.username+'\'s share of the rake (0–100%). Now: '+u.share+'%. Applies to future hands.',String(u.share));if(v===null)return;const r=await api('users/share',{userId:u.id,share:v.replace(',','.')});toast(u.username+': '+r.share+'%');}
   else if(act==='block'){const block=!u.blocked,below=openData.network?.accounts||0;if(block&&!confirm('Block '+u.username+'? They are signed out at once and their table chips go back to their wallet.'))return;
    const network=block&&below>0&&confirm('Block everyone under '+u.username+' too ('+below+')?\n\nOK = the whole network\nCancel = only '+u.username);const r=await api('users/status',{userId:u.id,blocked:block,network});toast((block?u.username+' blocked':u.username+' unblocked')+(r.network?' · with '+r.network+' below':''));}
   await openUser(u.id);dirCache=null;if(!$('[data-page="users"]').hidden)loadUsers();
  }catch(err){toast(err.message);}}

 // ---- The report ----
 let rep=null,repBody={preset:'30d'};
 function bindReport(){
  $('#sPresets').onclick=e=>{const b=e.target.closest('[data-p]');if(!b)return;repBody={preset:b.dataset.p};loadReport();};
  $('#sRange').onsubmit=e=>{e.preventDefault();repBody={from:$('#sFrom').value,to:$('#sTo').value};loadReport();};
  $('#sCsv').onclick=()=>{if(!rep)return;csv('report-'+rep.from+'-'+rep.to,['Day','Rake from players','To the network','Centre kept','Bot rake','Hands','Hands with players','Players','New players','Deposits','Withdrawals','Credit sent to network','Credit returned'],
   rep.daily.map(d=>[d.day,d.rake,d.shares,d.center,d.bots,d.hands,d.humanHands,d.players,d.newPlayers,d.deposits,d.withdrawals,d.toNetwork,d.fromNetwork]));};
  $('#sBody').addEventListener('click',e=>{const t=e.target.closest('[data-toggle]');if(t){const id=t.dataset.toggle;repOpen.has(id)?repOpen.delete(id):repOpen.add(id);if(rep)renderReport(rep);return;}const o=e.target.closest('[data-open]');if(o)openUser(o.dataset.open);});}
 async function loadReport(){
  document.querySelectorAll('#sPresets [data-p]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.p===repBody.preset)));
  $('#sStatus').textContent='Loading…';
  try{rep=await api('center/report',repBody);if(!repOpen.size)for(const x of rep.network)if(x.role!=='AGENT')repOpen.add(x.id);$('#sFrom').value=rep.from;$('#sTo').value=rep.to;$('#sStatus').textContent='Updated '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});renderReport(rep);}catch(err){$('#sStatus').textContent=err.message;}}
 // One clear report: what came in (rake), who got what (the network tree), what the centre kept.
 let repOpen=new Set(),repQuery='';
 function renderReport(r){const c=r.current,b=r.before,n=r.now;
  const label=r.from===r.to?day(r.from):day(r.from)+' – '+day(r.to);
  // The tree: administrators → managers → agents → players, from the centre down.
  const kids=new Map(),add=(pid,x)=>(kids.get(pid||'')||kids.set(pid||'',[]).get(pid||'')).push(x);
  const staffIds=new Set(r.network.map(x=>x.id));
  for(const x of r.network)add(staffIds.has(x.parentId)?x.parentId:'',{...x,kind:'staff'});
  for(const p of r.players)add(staffIds.has(p.parentId)?p.parentId:'',{...p,kind:'player'});
  for(const l of kids.values())l.sort((x,y)=>(x.kind===y.kind?0:x.kind==='staff'?-1:1)||y.rake-x.rake||(y.hands||0)-(x.hands||0)||x.username.localeCompare(y.username));
  const q=repQuery.trim().toLowerCase(),match=x=>x.username.toLowerCase().includes(q),has=x=>match(x)||(kids.get(x.id)||[]).some(has);
  const row=(x,depth)=>{const k=x.kind==='staff'?kids.get(x.id)||[]:[];if(q&&!has(x))return '';const open=q||repOpen.has(x.id);
   const name='<span class="rpName" style="padding-left:'+(depth*18)+'px">'+(k.length?'<button type="button" class="rpToggle" data-toggle="'+safe(x.id)+'" aria-expanded="'+open+'">'+(open?'▾':'▸')+'</button>':'<i class="rpDot"></i>')
    +'<button type="button" class="linkBtn" data-open="'+safe(x.id)+'">'+safe(x.username)+'</button>'+(x.kind==='staff'?roleBadge(x.role):'<span class="muted rpSmall">player</span>')+'</span>';
   const line='<tr class="'+(x.kind==='staff'?'rpStaff rp'+x.role:'rpPlayer')+(q&&match(x)?' rpHit':'')+'"><td>'+name+'</td>'
    +'<td class="num">'+(x.kind==='staff'?(x.share??0)+'%':'')+'</td>'
    +'<td class="num">'+(x.kind==='staff'?(x.active||0)+' / '+x.players:'')+'</td>'
    +'<td class="num">'+(x.hands||'—')+'</td><td class="num">'+(x.hands?signed(x.result||0):'—')+'</td>'
    +'<td class="num"><b>'+fmt(x.rake)+'</b></td><td class="num">'+(x.kind==='staff'?(x.earned?'<b class="up">'+fmt(x.earned)+'</b>':fmt(0)):'')+'</td></tr>';
   return line+(open?k.map(y=>row(y,depth+1)).join(''):'');};
  const top=kids.get('')||[];
  $('#sBody').innerHTML=
   '<p class="sPeriod">Period <b>'+label+'</b></p>'
   +'<div class="sHero">'+kpi('Rake from players',fmt(c.rake),delta(c.rake,b.rake)+'<small>'+c.rakeHands+' hands with rake</small>','hero')
    +kpi('Paid to the network',fmt(c.shares),'<small>admins '+fmt(c.byRole.ADMIN)+' · managers '+fmt(c.byRole.MANAGER)+' · agents '+fmt(c.byRole.AGENT)+'</small>')
    +kpi('Centre kept',fmt(c.center),delta(c.center,b.center)+'<small>rake − network</small>')
    +kpi('Players · hands',c.players+' · '+c.humanHands,'<small>'+c.newPlayers+' new players</small>')+'</div>'
   +'<article class="surface"><div class="sectionHead"><div><h2>Who brought the rake, and who earned what</h2><p class="muted">Click ▸ to open a member and see who is under it, down to the players. <b>Rake</b> = what its players paid. <b>Earned</b> = its own part of that rake.</p></div>'
    +'<input type="search" id="rpSearch" class="rpSearch" placeholder="Find an agent or player…" value="'+safe(repQuery)+'"></div>'
    +'<div class="tableScroll"><table class="dataTable rpTable"><thead><tr><th>Who</th><th class="num">Share</th><th class="num">Players played / all</th><th class="num">Hands</th><th class="num">Players won / lost</th><th class="num">Rake</th><th class="num">Earned</th></tr></thead><tbody>'
    +(top.map(x=>row(x,0)).join('')||'<tr><td colspan="7" class="muted">No accounts yet.</td></tr>')
    +'</tbody><tfoot><tr><td>Total</td><td></td><td></td><td></td><td></td><td class="num"><b>'+fmt(c.rake)+'</b></td><td class="num">'+fmt(c.shares)+'</td></tr></tfoot></table></div>'
    +'<p class="muted sNote">Centre kept '+fmt(c.center)+' = rake '+fmt(c.rake)+' − paid to the network '+fmt(c.shares)+'. The CENB bots paid '+fmt(c.bots)+' rake; it stays in CENB and is not counted here.</p></article>'
   +'<article class="surface"><div class="sectionHead"><div><h2>Day by day</h2></div></div><div class="tableScroll"><table class="dataTable sDaily"><thead><tr><th>Day</th><th class="num">Rake</th><th class="num">Network</th><th class="num">Centre kept</th><th class="num">Hands</th><th class="num">Players</th></tr></thead><tbody>'
    +r.daily.slice().reverse().filter(d=>d.rake||d.humanHands).map(d=>'<tr><td>'+day(d.day)+'</td><td class="num">'+fmt(d.rake)+'</td><td class="num">'+fmt(d.shares)+'</td><td class="num"><b>'+fmt(d.center)+'</b></td><td class="num">'+d.humanHands+'</td><td class="num">'+d.players+'</td></tr>').join('')
    +'</tbody></table>'+(r.daily.some(d=>d.rake||d.humanHands)?'':'<p class="muted">No play in this period.</p>')+'</div></article>'
   +'<details class="surface rpMore"><summary><b>Credit</b> · created '+fmt(c.created)+' · returned '+fmt(c.returned)+' · in circulation now '+fmt(n.total)+'</summary><table class="dataTable sTable"><tbody>'
    +[['Credit given to the network',c.toNetwork],['Crypto deposits',c.deposits],['Credit given to CENB',c.toCenb],['Returned by the network',-c.fromNetwork],['Crypto withdrawals',-c.withdrawals],['Returned by CENB',-c.fromCenb]].map(([l,v])=>'<tr><td>'+l+'</td><td class="num">'+fmt(v)+'</td></tr>').join('')
    +'</tbody></table><table class="dataTable sTable"><tbody>'+[['Players\' wallets',n.players],['On the tables',n.onTables+n.pots],['Agents',n.agents],['Managers',n.managers],['Administrators',n.admins],['CENB',n.cenb.wallet+n.cenb.rake+n.cenb.bots],['Withdrawals waiting',n.held]].map(([l,v])=>'<tr><td>'+l+'</td><td class="num">'+fmt(v)+'</td></tr>').join('')
    +'<tr class="strong"><td>In circulation now</td><td class="num">'+fmt(n.total)+'</td></tr></tbody></table></details>';
  const sIn=$('#rpSearch');sIn.oninput=()=>{repQuery=sIn.value;const pos=sIn.selectionStart;renderReport(r);const x=$('#rpSearch');x.focus();x.setSelectionRange(pos,pos);};}
 function csv(name,head,rows){const esc=v=>{const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const blob=new Blob(['﻿'+[head,...rows].map(r=>r.map(esc).join(',')).join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}

 // Administrators and managers: the network page and the profile drawer, without the centre's menu.
 function setupStaff(){ensurePages();}
 return {setupNav,onOpen,openUser,setupStaff,loadUsers};
}
