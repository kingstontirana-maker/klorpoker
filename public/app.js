import {qrSvg} from './qr.js';
import {gameInfo,renderCard,chipStack,TableVisuals,winningState,betLimits,describeHand,startingHand,preActionFor,seatLayout,sizedLayout,phoneLayout,feltBox,betPresets,TABLE_COLORS,tablePalette,paletteStyle} from './table-visuals.js';
import {AVATARS,avatarSvg} from './avatars.js';
import {icon as uiIcon,paintNavIcons} from './icons.js';
import {createCenterPanel} from './center-panel.js';
import {createCryptoAdmin} from './crypto-admin.js';
// Overview cards: the old symbols map to the line icons of the staff panel.
const STAT_ICONS={'∞':'infinity','↗':'wallet','♙':'users','↔':'transfer','％':'percent','◉':'eye','♠':'cards','◷':'history'};
const statIcon=c=>STAT_ICONS[c]?uiIcon(STAT_ICONS[c]):c;
paintNavIcons();
const $=s=>document.querySelector(s), api=async(path,body)=>{const response=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+token,'x-klor-visible':document.hidden?'0':'1'},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(response.status===401&&path!=='login'&&token){sessionEnded(data.error||'Your session has ended. Please sign in again.');}if(!response.ok)throw Error(response.status===404&&path.startsWith('bots')?'The running server has not loaded the Bots update. Restart the Node server, then refresh this page.':data.error||'Request failed');return data;};let token=sessionStorage.getItem('pokerToken')||'',profile=null,tableId=null,current=null,updating=false;// Every amount on screen is shown in euro.
// One number formatter for the whole page: toLocaleString with options builds a new one on
// every call, which made the lobby (hundreds of amounts each refresh) slow on phones.
// The page is refreshed every few seconds and most of what it writes is unchanged. A write
// of the same value still counts as a change for the browser (on <body> it restyled the
// whole page each time), so writes that change nothing are skipped.
{const hid=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'hidden');Object.defineProperty(HTMLElement.prototype,'hidden',{...hid,set(v){if(this.hidden!==!!v||typeof v==='string')hid.set.call(this,v);}});
 const txt=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');Object.defineProperty(Node.prototype,'textContent',{...txt,set(v){const s=v==null?'':String(v);if(this.nodeType===1&&this.childNodes.length===1&&this.firstChild.nodeType===3&&this.firstChild.nodeValue===s)return;txt.set.call(this,v);}});}
{const setA=Element.prototype.setAttribute;Element.prototype.setAttribute=function(name,value){if(this.getAttribute(name)===String(value))return;return setA.call(this,name,value);};}
const setData=(el,key,value)=>{if(el.dataset[key]!==value)el.dataset[key]=value;};
const MONEY=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=n=>{const v=Number(n||0);return (v<0?'-€':'€')+MONEY.format(Math.abs(v));};const toast=m=>{const t=$('#toast');([...document.querySelectorAll('dialog[open]')].pop()||document.body).append(t);t.textContent=m;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',2800);};const safe=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const card=renderCard;
// Each table lives in its own tab (/?table=ID); the main tab is the lobby.
// A table opens in the same tab (/?table=ID) and goes fullscreen on the same click.
let TABLE_MODE=new URLSearchParams(location.search).get('table');if(TABLE_MODE){tableId=TABLE_MODE;document.body.classList.add('tableTab');}
function goFullscreen(){const root=document.documentElement;if(document.fullscreenElement||!root.requestFullscreen)return;root.requestFullscreen({navigationUI:'hide'}).then(()=>{if(matchMedia('(pointer:coarse)').matches)screen.orientation?.lock?.('landscape').catch(()=>{});}).catch(()=>{});}
function openTableTab(id){if(matchMedia('(pointer:coarse)').matches)goFullscreen();TABLE_MODE=String(id);tableId=TABLE_MODE;current=null;document.body.classList.add('tableTab');history.pushState({table:TABLE_MODE},'','/?table='+encodeURIComponent(TABLE_MODE));setView();tableRefresh();keepAwake?.();}
function leaveTableTab(){TABLE_MODE=null;tableId=null;current=null;visuals.reset();document.body.classList.remove('tableTab');if(new URLSearchParams(location.search).get('table'))history.pushState({},'','/');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(profile)setView();refreshProfile().catch(()=>{});}
addEventListener('popstate',()=>{const id=new URLSearchParams(location.search).get('table');if(id&&profile?.user.role==='USER'){TABLE_MODE=id;tableId=id;document.body.classList.add('tableTab');setView();tableRefresh();}else if(TABLE_MODE)leaveTableTab();});
// Browsers allow fullscreen only after a click, so the table enters it on the first one.
// Browsers only grant fullscreen inside a user action, so every click, tap or key
// at the table re-enters it whenever it is not active (also after Esc).
const TOUCH=matchMedia('(pointer:coarse)').matches;
const enterFullscreen=()=>{if(TABLE_MODE&&TOUCH)goFullscreen();};
for(const type of ['pointerdown','keydown','touchend'])document.addEventListener(type,enterFullscreen,{capture:true});
// Turning the screen sideways: Android allows it inside fullscreen (one tap) and in the
// installed app (no tap at all). iPhone does not, so there the notice asks the player.
const lockLandscape=()=>screen.orientation?.lock?.('landscape').catch(()=>{});
const canRotate=!!(document.documentElement.requestFullscreen&&screen.orientation?.lock);
$('#rotateNow').hidden=!canRotate;if(TABLE_MODE)lockLandscape();
$('#rotateNow').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation.lock('landscape');}catch{toast('Turn your phone sideways to continue.');}};
const roleNames={CENTER:'Center',ADMIN:'Administrator',MANAGER:'Manager',AGENT:'Agent',USER:'Player'};
function setView(){const player=profile.user.role==='USER';if(!tableId)setChat(false);if(player&&TABLE_MODE&&!tableId){TABLE_MODE=null;document.body.classList.remove('tableTab');if(new URLSearchParams(location.search).get('table'))history.pushState({},'','/');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}if(!TABLE_MODE)tableId=null;{const wasHidden=$('#lobby').hidden;$('#lobby').hidden=!player||!!tableId;if(wasHidden&&!$('#lobby').hidden){busyRank=new Map();lobbySort={key:'busy',dir:1};setTimeout(renderLobbyList);}}$('.game').hidden=!player||!tableId;$('#sidebar').hidden=!player||!tableId;$('#backLobby').hidden=!player||!tableId;$('.selectWrap').hidden=true;$('#dashboard').hidden=player;$('#closeDashboard').hidden=!player;$('#adminToggle').hidden=true;$('#workspaceLabel').textContent=player?'Player area':'Panel · '+roleNames[profile.user.role];setData(document.body,'role',profile.user.role);setData(document.body,'view',player?(tableId?'table':'lobby'):'management');{const key=document.body.dataset.view+':'+(tableId||'');if(setView.key!==key){setView.key=key;requestAnimationFrame(tableId?layoutTable:fitPhone);}}if(!$('#lobby').hidden)iosHint();}
function showApp(){document.documentElement.classList.remove('preLaunch');profile&&($('#login').hidden=true,$('#app').hidden=false);if($('#authDialog').open)$('#authDialog').close();$('#userTag').textContent=profile.user.username+' · '+roleNames[profile.user.role];$('#udName').textContent=profile.user.username;$('#udRole').textContent=roleNames[profile.user.role];$('#udBalance').textContent=walletText();$('#udBalanceLabel').textContent=profile.user.unlimited?'Credit in circulation':'Wallet';document.body.classList.toggle('isPlayer',profile.user.role==='USER');document.body.classList.toggle('isCenter',profile.user.role==='CENTER');$('#balanceTag').textContent=walletText();$('#balanceTag').title=profile.user.unlimited?'Credit in circulation: all the credit the centre created that is out on the platform':'';$('#adminToggle').hidden=profile.user.role==='USER';}
// Cash-out with the agent: a card on top of the page, so it never stops a hand being played.
let cashoutShown=null,agentPending=null;
function renderCashout(){const c=profile?.user?.cashout,card=$('#cashoutCard');
 if(profile?.user?.role==='AGENT'){const n=profile.user.pendingCashouts||0;if(agentPending!==null&&n!==agentPending){if(n<agentPending)toast('A cash-out request was answered or ran out');api('users').then(r=>{managedChildren=r;renderChildren();}).catch(()=>{});}agentPending=n;}
 card.hidden=!c;if(!c){cashoutShown=null;return;}if(cashoutShown===c.id)return;cashoutShown=c.id;$('#cashoutAgent').textContent=c.agent;$('#cashoutAmount').textContent=fmt(c.amount);}
// Profile picture: the menu shows it, and the first sign-in offers the list.
const AVATAR_GROUPS=[...new Set(AVATARS.map(a=>a.group))];let shownAvatar=null,avatarPick=null,avatarFirst=false,avatarOffered=false;const plainCircles=new Map();
function renderMyAvatar(){const id=profile?.user?.avatar||'';if(id===shownAvatar)return;shownAvatar=id;document.querySelectorAll('.avatarCircle').forEach(c=>{if(!plainCircles.has(c))plainCircles.set(c,c.innerHTML);c.innerHTML=id?avatarSvg(id):plainCircles.get(c);c.classList.toggle('hasPhoto',!!id);});}
function setSeatAvatar(node,seat){const key=seat.avatar&&avatarSvg(seat.avatar)?seat.avatar:seat.username.slice(0,2).toUpperCase();if(node.dataset.face===key)return;node.dataset.face=key;if(key===seat.avatar)node.innerHTML=avatarSvg(key);else node.textContent=key;}
function drawAvatarGrid(){$('#avatarGrid').innerHTML=AVATAR_GROUPS.map(g=>'<h3>'+g+'</h3><div class="avatarGroup">'+AVATARS.filter(a=>a.group===g).map(a=>'<button type="button" class="avatarPick" data-avatar="'+a.id+'" aria-pressed="'+(a.id===avatarPick)+'" aria-label="'+a.name+'" title="'+a.name+'">'+a.svg+'</button>').join('')+'</div>').join('');$('#avatarSave').disabled=!avatarPick;}
function openAvatarPicker(first=false){avatarFirst=first;avatarPick=profile.user.avatar||null;$('#avatarLater').textContent=first?'Later':'Cancel';drawAvatarGrid();$('#avatarDialog').showModal();$('#avatarGrid').scrollTop=0;}
function offerAvatar(){const u=profile?.user;if(avatarOffered||u?.role!=='USER'||u.avatar||u.avatarAsked||profile.seatedTableId||document.querySelector('dialog[open]'))return;avatarOffered=true;openAvatarPicker(true);}
async function refreshProfile(){const oldSeats=new Set((profile?.myTables||[]).map(x=>x.id));profile=await api('state');renderCashout();renderMyAvatar();if(tableId&&oldSeats.has(tableId)&&!(profile.myTables||[]).some(x=>x.id===tableId)){tableId=null;current=null;visuals.reset();for(const id of ['#rebuyDialog','#chipDialog'])if($(id).open)$(id).close();toast(profile.lastTableExit?.reason==='IDLE_TABLE'?'You were removed from the table after 10 minutes without play. Your chips were returned to your wallet.':profile.lastTableExit?.reason==='INACTIVE'?'You left the table after two hands without acting. Your chips were returned to your wallet.':'You left the table. Your remaining chips were returned to your wallet.');}showApp();renderMyTables();const prev=$('#tables').value;setMarkup($('#tables'),profile.tables.map(t=>`<option value="${t.id}">${safe(t.name)} • ${fmt(t.sb)}/${fmt(t.bb)} • ${t.players}/${t.size}</option>`).join(''));$('#tables').value=profile.tables.some(t=>t.id===tableId)?tableId:profile.tables[0]?.id;setView();renderLobby();if(profile.user.role!=='USER'&&!$('#rakeForm').contains(document.activeElement)){$('#rakePct').value=profile.rakePercent;}if(profile.user.role!=='USER')renderManagedTables();if($('#chipDialog').open)syncDeposit('chip');}
const portraitQuery=window.matchMedia('(max-width:900px) and (orientation:portrait), (max-width:520px)');const isPortrait=()=>portraitQuery.matches;
// Phones in landscape get the app-style controls: round buttons, a bet panel on demand.
const phoneQuery=window.matchMedia('(max-height:560px) and (orientation:landscape)');const isPhone=()=>phoneQuery.matches;
const visuals=new TableVisuals($('#table'));
// Animations are part of the game feel; the ⋯ menu turns them off.
visuals.motion=sessionStorage.getItem('pokerMotion')!=='off';$('.game').classList.toggle('reducedMotion',!visuals.motion);
$('#motionToggle').setAttribute('aria-pressed',String(visuals.motion));$('#motionToggle').textContent=visuals.motion?'◉ Animations: On':'◉ Animations: Off';
let winnerFocus=null,actionBusy=false,betEditKey='',tableViewKey='',preAction=null,preActionHand=null,preActionBet=null,wasMyTurn=false,presetKey='',chatSeen=0,drawerTab='history';
const LIVE=['preflop','flop','turn','river'];
const markupCache=new WeakMap();
const setMarkup=(node,html)=>{if(markupCache.get(node)!==html){node.innerHTML=html;markupCache.set(node,html);}};
const handNames={'High Card':'High Card','One Pair':'One Pair','Two Pair':'Two Pair','Three of a Kind':'Three of a Kind','Straight':'Straight','Flush':'Flush','Full House':'Full House','Four of a Kind':'Four of a Kind','Straight Flush':'Straight Flush'};
let feltColor=null;
function render(t){if(t.color!==feltColor){feltColor=t.color;const g=$('.game');for(const [k,v] of Object.entries(tablePalette(t.color)))g.style.setProperty(k,v);}
 if(t.restarting&&!current?.restarting)toast('New hands are paused for a moment. Your chips are safe.');const previous=current;current=t;const newHand=!previous||previous.id!==t.id||previous.hand!==t.hand;if(newHand){winnerFocus=null;betEditKey='';}if(preActionHand!==t.hand+':'+t.phase){preAction=null;preActionHand=t.hand+':'+t.phase;}
 const mine=t.seats.find(s=>s?.isMe),seatIdx=t.seats.findIndex(s=>s?.isMe),win=winningState(t,winnerFocus);winnerFocus=win.selected;
 $('.game').classList.toggle('omaha',t.game==='omaha');$('#activeTableName').textContent=t.name;$('#tableHandInfo').textContent=(gameInfo(t.game).short?gameInfo(t.game).short+' · ':'')+'Hand #'+t.hand+' · '+(t.runout?'All-in · '+phaseLabel(t.phase):phaseLabel(t.phase));const collected=Math.max(0,Math.round((t.pot-t.seats.reduce((n,s)=>n+(s?.bet||0),0))*100)/100);$('#potValue').textContent=fmt(t.pot);$('.pot').classList.toggle('settled',t.phase==='finished');$('.pot').classList.toggle('empty',!(t.pot>0));setMarkup($('#potChips'),chipStack(collected));
 for(let i=0;i<5;i++){let slot=$('#community').children[i];if(!slot){slot=document.createElement('div');slot.className='boardSlot';$('#community').append(slot);}const code=t.board[i];setMarkup(slot,card(code,{winning:win.board.has(code),dim:!!win.hand&&!!code&&!win.board.has(code),index:i}));}
 if(tableViewKey!==t.id){$('#seats').replaceChildren();$('#tableBets').replaceChildren();tableViewKey=t.id;}
 const size=t.seats.length,stageStyle=$('.tableStage').style,layout=isPhone()&&!isPortrait()?phoneLayout(size,parseFloat(stageStyle.getPropertyValue('--felt-w'))||769,parseFloat(stageStyle.getPropertyValue('--felt-h'))||239,seatIdx>=0):sizedLayout(seatLayout(isPortrait(),isPhone(),$('.game').classList.contains('narrowFelt')),size),relativeOf=i=>seatIdx>=0?(i-seatIdx+layout.hero+size)%size:i;$('.game').classList.toggle('nineMax',size===9);{const felt=$('#table');if(layout.boardY!=null){felt.style.setProperty('--board-y',layout.boardY+'%');felt.style.setProperty('--pot-y',layout.potY+'%');}else{felt.style.removeProperty('--board-y');felt.style.removeProperty('--pot-y');}}
 // A seated player has no use for the other JOIN buttons.
 $('#table').classList.toggle('seated',seatIdx>=0);
 t.seats.forEach((seat,i)=>{
  let node=document.getElementById('seat-'+i);if(!node){node=document.createElement('div');node.id='seat-'+i;node.className='seat';$('#seats').append(node);}
  const relative=relativeOf(i);const [x,y]=layout.seats[relative];node.style.setProperty('--x',x+'%');node.style.setProperty('--y',y+'%');node.dataset.visualPosition=layout.slots[relative];node.dataset.side=layout.sides?.[relative]||'';node.dataset.inner=layout.inner?.[relative]||'';
  if(node.dataset.seatUser!==(seat?.id||'')){node.dataset.seatUser=seat?.id||'';node.innerHTML=seat?`<div class="avatarWrap"><svg class="turnRing" viewBox="0 0 100 100" aria-hidden="true"><circle class="timerTrack" cx="50" cy="50" r="45"/><circle class="timerProgress" cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="100"/></svg><div class="avatar"></div><span class="timerSeconds"></span><span class="winnerCrown" aria-label="Winner">♛</span></div><div class="seatName"><b></b><strong></strong></div><div class="seatCards"></div><div class="seatAction"></div><div class="blindBadge"></div><div class="winBadge" hidden></div>`:`<button class="emptySeat" data-pos="${i}" aria-label="JOIN · Sit in seat ${i+1}"><span aria-hidden="true">+</span><b>JOIN</b></button>`;}
  node.classList.toggle('me',!!seat?.isMe);node.classList.toggle('active',!!seat&&t.turn===i);node.classList.toggle('foldedSeat',!!seat?.folded);node.classList.toggle('winnerSeat',!!seat&&win.ids.includes(seat.id));node.classList.toggle('allInSeat',!!seat?.allIn&&t.phase!=='finished');
  if(seat){setSeatAvatar(node.querySelector('.avatar'),seat);node.querySelector('.avatar').style.setProperty('--avatar-hue',String((i*57+135)%360));node.querySelector('.seatName b').textContent=seat.username+(seat.isMe?' · YOU':'');node.querySelector('.seatName strong').textContent=fmt(seat.stack);const blind=t.phase!=='waiting'&&seat.inHand?(i===t.sbPos?'SB':i===t.bbPos?'BB':''):'';node.querySelector('.blindBadge').textContent=blind;node.querySelector('.blindBadge').hidden=!blind;
   const cards=seat.cards.length?seat.cards:Array(seat.cardCount).fill('BACK');setMarkup(node.querySelector('.seatCards'),cards.map((c,k)=>card(c,{winning:seat.id===win.selected&&win.cards.has(c),dim:!!win.hand&&c!=='BACK'&&!(seat.id===win.selected&&win.cards.has(c)),index:k})).join(''));
   const last=seat.lastAction,live=LIVE.includes(t.phase);const label=seat.leaving?'LEAVING':seat.sittingOut&&!(live&&seat.inHand&&!seat.folded)?'SIT OUT':live&&!seat.inHand?'WAITING':seat.folded?(last?.type||'FOLD'):t.phase==='finished'&&win.ids.includes(seat.id)?'':seat.allIn&&t.phase!=='finished'?'ALL-IN':t.phase==='finished'&&seat.folded===false&&seat.inHand?'':last?.type||'';node.classList.toggle('sittingOutSeat',seat.sittingOut||live&&!seat.inHand);const won=t.phase==='finished'&&win.ids.includes(seat.id)?t.lastResult?.payments?.[seat.id]:0,badge=node.querySelector('.winBadge');badge.hidden=!won;badge.textContent=won?'+'+fmt(won):'';node.classList.toggle('selectedWinner',!!won&&seat.id===win.selected);node.querySelector('.seatAction').textContent=label;node.querySelector('.seatAction').dataset.action=label;
  }
  let bet=document.getElementById('tableBet-'+i);if(!bet){bet=document.createElement('div');bet.id='tableBet-'+i;bet.className='tableBet';$('#tableBets').append(bet);}const [bx,by,align]=layout.bets[relative];bet.style.setProperty('--bx',bx+'%');bet.style.setProperty('--by',by+'%');bet.dataset.align=align||'';bet.hidden=!seat||!seat.bet||t.phase==='finished';if(seat)setMarkup(bet,chipStack(seat.bet,{compact:true})+`<span class="betAmount">${fmt(seat.bet)}</span>`);
 });
 const dealer=$('#dealerButton'),dealerSeat=t.button>=0&&t.seats[t.button];dealer.hidden=!dealerSeat;if(dealerSeat){const [dx,dy]=layout.dealer[relativeOf(t.button)];dealer.style.left=dx+'%';dealer.style.top=dy+'%';}
 $('#result').hidden=true;if(false){
  const result=t.lastResult;const payouts=Object.entries(result.payments).map(([id,n])=>{const seat=t.seats.find(s=>s?.id===id);const winner=win.ids.includes(id);return winner?`<button class="winnerChoice ${id===win.selected?'selected':''}" data-winner="${safe(id)}"><span>♛ ${safe(seat?.username||'Player')}</span><strong>+${fmt(n)}</strong><small>${describeHand(result.winningHands?.[id]?.score)||handNames[result.winningHands?.[id]?.rank]||'Won without showdown'}</small></button>`:`<span class="returnedChips">Returned to ${safe(seat?.username||'Player')}: ${fmt(n)}</span>`;}).join('');
  const pots=result.pots.filter(p=>!p.refunded).map((p,i)=>`<span>${i?'SIDE POT '+i:'MAIN POT'} <b>${fmt(p.amount)}</b></span>`).join('');setMarkup($('#result'),`<div class="winnerChoices">${payouts}</div>${result.pots.filter(p=>!p.refunded).length>1?`<div class="potBreakdown">${pots}</div>`:''}`);
 }
 const can=t.turn>=0&&t.seats[t.turn]?.isMe&&!actionBusy&&turnKey(t)!==actedKey&&(!t.actionDeadline||t.serverNow<t.actionDeadline),call=mine?Math.max(0,t.currentBet-mine.bet):0,limits=betLimits(t,mine);
 // The 'your turn' chime follows the previous player's sound, and stays quiet when a
 // chosen pre-action (e.g. Check/Fold) answers for you at once.
 if(can&&!wasMyTurn){turnShownAt=Date.now();if(!(preAction&&preActionFor(preAction,call)))visuals.turnChime();if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.([40,60,40]);}if(!can)$('.dock').classList.remove('sizing');wasMyTurn=!!can;
 const dock=$('.dock'),inPlay=!!mine&&LIVE.includes(t.phase)&&mine.inHand&&!mine.folded&&!mine.allIn&&!t.leaving&&!t.runout;dock.classList.toggle('myTurn',!!can);dock.classList.toggle('waitingTurn',inPlay&&!can&&t.turn>=0);dock.classList.toggle('idle',!inPlay||t.turn<0&&!can);
 $('#turnInfo').textContent=t.runout?'All-in · cards are being dealt':actionBusy||t.seats[t.turn]?.isMe&&turnKey(t)===actedKey?'Sending your action…':can?'YOUR TURN':t.turn>=0?(t.seats[t.turn]?.username||'Player')+' is acting':t.phase==='finished'?'Hand finished':'Waiting for players';
 $('#inactivityNotice').hidden=!(mine?.inactiveHands>0);$('#inactivityNotice').textContent=mine?.inactiveHands?'Timed out: '+mine.inactiveHands+'/3 hands · at 3 you leave the table':'';$('#handStrength').textContent=describeHand(t.myHandScore)||(mine?.inHand&&LIVE.includes(t.phase)&&startingHand(t.myCards))||(mine?'Your chips: '+fmt(mine.stack):'YOUR CARDS');
 $('#callSummary').textContent=t.leaving?'You folded · You leave at the end of the hand':t.timedOut?'You did not act in time · You are sitting out — press ↺ Back to play':t.sittingOut?'You are sitting out · No cards next hand':mine&&LIVE.includes(t.phase)&&!mine.inHand?'Waiting for the next hand'+(t.mustPost?' · You post a big blind to join':''):t.phase==='finished'?'Hand finished · Result credited':mine?call?'To call: '+fmt(Math.min(call,mine.stack))+(call>=mine.stack?' · All-in':''):'You can check for free':'Click JOIN to enter the game';$('#blindInfo').textContent='Blinds '+fmt(t.sb)+' / '+fmt(t.bb);
 for(const key of ['fold','check','call','raise','allIn'])$('#'+key).disabled=!can;$('#check').disabled=!can||call>0;$('#call').disabled=!can||call===0;$('#call').hidden=call===0;$('#check').hidden=call>0;setLabel($('#call span'),call?`Call <small>${fmt(Math.min(call,mine?.stack||0))}</small>`:'Call');$('#timeBank').hidden=!can||!(t.timeBank>0);$('#timeBank span').textContent='+'+Math.min(20,t.timeBank||0)+'s';$('#raise').disabled=!can||!limits.canRaise;$('#allIn').disabled=!can||!mine?.stack||limits.max>t.currentBet&&!limits.canRaise;$('#allIn').textContent=mine&&limits.max<Math.round((mine.stack+mine.bet)*100)/100?'Pot':'All-in';
 const range=$('#betRange'),input=$('#betInput'),editKey=[t.id,t.hand,t.phase,t.turn,t.currentBet].join(':');range.min=String(limits.min);range.max=String(limits.max);range.step='.01';input.min=range.min;input.max=range.max;const editing=document.activeElement===input||document.activeElement===range;let value=Number(input.value);if(!editing&&(editKey!==betEditKey||!Number.isFinite(value)||value<limits.min||value>limits.max))value=limits.min;if(!editing){input.value=String(value);range.value=String(value);}betEditKey=editKey;syncBetLabel();range.disabled=input.disabled=!can||!limits.canRaise;const presets=can?betPresets(t,mine):[],key=presets.map(p=>p.label+p.value).join('|');if(key!==presetKey){presetKey=key;$('#betPresets').innerHTML=presets.map(p=>`<button type="button" data-value="${p.value}">${p.label}</button>`).join('');}document.querySelectorAll('#betPresets button,#stepBetDown,#stepBetUp').forEach(b=>b.disabled=!can||!limits.canRaise);
 $('.handControls').setAttribute('aria-busy',String(actionBusy));$('#seatActions').textContent=mine?'Seated in seat '+(seatIdx+1)+' · '+fmt(mine.stack):'Choose one of the free seats';$('#topUp').disabled=!mine||!['waiting','finished'].includes(t.phase)&&mine.inHand;$('#leave').disabled=!mine||!!t.leaving;$('#sitOut').disabled=!mine||!!t.leaving;$('#sitOut').innerHTML=t.sittingOut?'↺ <span>Back</span>':'❚❚ <span>Sit out</span>';$('#sitOut').setAttribute('aria-pressed',String(!!t.sittingOut));$('#showCards').hidden=!t.canShow;dock.classList.toggle('hasExtras',!!t.canShow);$('#startHand').disabled=!mine||!['finished','waiting'].includes(t.phase)||t.seats.filter(s=>s&&s.stack>=t.bb&&!s.sittingOut).length<2;
 renderPreActions(t,mine,can,call);
 renderChat(t);updateRebuy(t);setMarkup($('#events'),t.events.map(e=>`<span><time>${new Date(e.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time>${safe(e.text)}</span>`).join(''));visuals.update(t);
}
$('#seats').addEventListener('click',e=>{const node=e.target.closest('.seat.winnerSeat');if(node&&current){winnerFocus=node.dataset.seatUser;render(current);}});
setInterval(()=>{if(!document.hidden&&tableId)visuals.tick();},100);
// Sound is on unless the player turned it off; browsers only allow audio after a
// first tap or key press, so it starts then.
const soundPref=()=>{try{return localStorage.getItem('klorSound')!=='off';}catch{return true;}};
const showSound=()=>{$('#soundToggle').setAttribute('aria-pressed',String(visuals.sound));$('#soundToggle').textContent=visuals.sound?'♫ Sound: On':'♫ Sound: Off';};
// Sound exists only at the table, for players: the home page, sign-in, lobby and every
// management panel stay silent. Turning it on plays nothing by itself.
const atTable=()=>document.body.dataset.view==='table'&&profile?.user.role==='USER';
// No zooming at the table. iPhone Safari ignores user-scalable=no for pinches and a quick
// double tap, and a zoomed table cannot be played (the canvas is already fitted to the
// screen). Pinch gestures are refused at the table, and if the page still ends up zoomed it
// is set back to its normal scale.
for(const type of ['gesturestart','gesturechange'])document.addEventListener(type,e=>{if(document.body.dataset.view==='table')e.preventDefault();},{passive:false});
window.visualViewport?.addEventListener('resize',()=>{if(document.body.dataset.view!=='table'||!(visualViewport.scale>1.01))return;const m=document.querySelector('meta[name=viewport]');if(!m)return;const c=m.content;m.content=c.replace(/maximum-scale=[\d.]+/,'maximum-scale=1.0');requestAnimationFrame(()=>{m.content=c;});});
// Phones allow audio only on the tap that ends (touchend/click), so every kind of tap
// is listened to; once the audio really runs nothing more happens. After the phone
// pauses audio (background, call), the next tap at the table resumes it.
const startSound=e=>{if(!atTable()||!soundPref()||e?.target?.closest?.('#soundToggle'))return;if(visuals.sound&&visuals.audio?.state==='running')return;visuals.enableSound().then(showSound);};
for(const type of ['pointerdown','pointerup','touchend','click','keydown'])addEventListener(type,startSound,true);
$('#soundToggle').onclick=async()=>{if(visuals.sound)visuals.sound=false;else if(!await visuals.enableSound())return toast('Sound is not supported in this browser.');try{localStorage.setItem('klorSound',visuals.sound?'on':'off');}catch{}showSound();};
$('#motionToggle').onclick=()=>{visuals.motion=!visuals.motion;sessionStorage.setItem('pokerMotion',visuals.motion?'on':'off');$('#motionToggle').setAttribute('aria-pressed',String(visuals.motion));$('#motionToggle').textContent=visuals.motion?'◉ Animations: On':'◉ Animations: Off';$('.game').classList.toggle('reducedMotion',!visuals.motion);};
$('#fullscreenToggle').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Full screen is not supported.')}};
async function applyTable(t){if(!tableId||String(t.id)!==String(tableId))return;render(t);if(current?.seats.every(s=>!s?.isMe)&&rebuyWasOpen){rebuyWasOpen=false;tableId=null;await refreshProfile();toast('Time is up. You left the table.');}}
async function tableRefresh(){if(!token||!profile||!tableId||profile.user.role!=='USER'||updating)return;updating=true;try{const t=await api('table/'+tableId+'/state');await applyTable(t);}catch(e){const offline=e instanceof TypeError;try{await refreshProfile();if(!profile.seatedTableId&&!offline){tableId=null;setView();if($('#rebuyDialog').open)$('#rebuyDialog').close();rebuyWasOpen=false;}}catch{}if(!offline)toast(e.message);}finally{updating=false;}}
// Back online: reconnect at once instead of waiting for the next try.
addEventListener('online',()=>{streamRetry=0;syncTableStream();tableRefresh();});addEventListener('offline',()=>{const b=$('#netBanner');if(b&&tableId)b.hidden=false;});
async function mutate(path,body){try{await api(path,body);await refreshProfile();await tableRefresh();}catch(e){toast(e.message);}}
async function signedIn(d){token=d.token;sessionStorage.setItem('pokerToken',token);profile=d;panelPage='overview';if(new URLSearchParams(location.search).get('ref'))history.replaceState({},'','/');showApp();await refreshProfile();if(profile.user.role!=='USER')await loadDashboard();await tableRefresh();offerAvatar();}
function deviceId(){try{let d=localStorage.getItem('klorDevice');if(!d){d=crypto.randomUUID();localStorage.setItem('klorDevice',d);}return d;}catch{return '';}}
$('#loginForm').onsubmit=async e=>{e.preventDefault();try{await signedIn(await api('login',{username:$('#username').value,password:$('#password').value,device:deviceId()}));}catch(err){toast(err.message)}};
// Registration: the details first, then the code that arrives by email.
const regDetails=()=>({device:deviceId(),username:$('#regUser').value.trim(),email:$('#regEmail').value.trim(),password:$('#regPass').value,adult:$('#regAdult').checked});
let regTimer=null;
function regStep(codeStep){$('#regFields').hidden=$('#regFields').disabled=codeStep;$('#regCodeFields').hidden=$('#regCodeFields').disabled=!codeStep;$('#regSubmit').textContent=codeStep?'Create account →':'Send code →';(codeStep?$('#regOtp'):$('#regUser')).focus();}
function regCountdown(){clearInterval(regTimer);let left=60;const b=$('#regResend'),show=()=>{b.disabled=left>0;b.textContent=left>0?'Send a new code ('+left+')':'Send a new code';};show();regTimer=setInterval(()=>{left--;show();if(left<=0)clearInterval(regTimer);},1000);}
async function regSend(){await api('register/start',regDetails());$('#regSentTo').textContent=$('#regEmail').value.trim();$('#regOtp').value='';regStep(true);regCountdown();}
$('#registerForm').onsubmit=async e=>{e.preventDefault();const button=$('#regSubmit');if($('#regFields').hidden===false&&$('#regPass').value!==$('#regPass2').value)return toast('The passwords do not match');button.disabled=true;try{if(!$('#regFields').hidden){await regSend();return;}await signedIn(await api('register/verify',{...regDetails(),code:$('#regOtp').value.trim()}));e.target.reset();regStep(false);toast('Welcome to Suprem Poker! Make a deposit to start playing.');}catch(err){toast(err.message)}finally{button.disabled=false;}};
$('#regResend').onclick=async()=>{try{await regSend();toast('A new code is on its way');}catch(err){toast(err.message);}};
$('#regBack').onclick=()=>regStep(false);
// Home page: the sign-in / register dialog.
function openAuth(tab){document.querySelectorAll('[data-auth-tab][role=tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.authTab===tab)));document.querySelectorAll('[data-auth-panel]').forEach(f=>f.hidden=f.dataset.authPanel!==tab);const d=$('#authDialog');if(!d.open)d.showModal();setTimeout(()=>(tab==='login'?$('#username'):$('#regFields').hidden?$('#regOtp'):$('#regUser')).focus(),50);}
document.addEventListener('click',e=>{const a=e.target.closest('[data-auth]');if(a){e.preventDefault();openAuth(a.dataset.auth);return;}const t=e.target.closest('[data-auth-tab]');if(t){e.preventDefault();openAuth(t.dataset.authTab);}});
$('#authClose').onclick=()=>$('#authDialog').close();
$('#authDialog').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
$('#logout').onclick=async()=>{stopRakeStream();stopInspect();stopTableStream();clearPlayerAlerts();document.body.dataset.view='login';try{await api('logout',{})}catch{}token='';profile=null;tableId=null;current=null;visuals.reset();if($('#rebuyDialog').open)$('#rebuyDialog').close();if($('#chipDialog').open)$('#chipDialog').close();sessionStorage.removeItem('pokerToken');document.documentElement.classList.remove('hasSession');if(TABLE_MODE)leaveTableTab();$('#app').hidden=true;$('#login').hidden=false;$('#dashboard').hidden=true;
 // Security: nothing of this account may stay in the page for the next one. The page is loaded
 // again from scratch, so lists, reports and drawers filled for this account are gone.
 wipePage();};
function wipePage(note){try{for(const k of Object.keys(sessionStorage))if(k!=='pokerMotion')sessionStorage.removeItem(k);if(note)sessionStorage.setItem('loginNote',note);}catch{}document.body.style.visibility='hidden';location.replace('/');}
$('#tables').onchange=()=>{tableId=$('#tables').value;tableRefresh();};$('#seats').onclick=e=>{const seat=e.target.closest('[data-pos]');if(!seat||profile.user.role!=='USER')return;openChipDialog('sit',Number(seat.dataset.pos));if(current&&LIVE.includes(current.phase))toast('A hand is in play. You get cards from the next hand.');};$('#startHand').onclick=()=>mutate('table/'+tableId+'/start',{});$('#leave').onclick=async()=>{const mine=current?.seats.find(s=>s?.isMe);if(mine&&LIVE.includes(current.phase)&&mine.inHand&&!mine.folded&&!confirm('Leaving during a hand folds your cards. Your chips return to your wallet when the hand ends. Continue?'))return;try{const r=await api('table/'+tableId+'/leave',{});if(r.pending){toast('You folded. You will leave when the hand ends.');await tableRefresh();return;}tableId=null;await refreshProfile();}catch(e){toast(e.message)}};
$('#sitOut').onclick=()=>mutate('table/'+tableId+'/sitout',{value:!current?.sittingOut});$('#showCards').onclick=()=>mutate('table/'+tableId+'/show',{});
// A button label is rewritten only when its text changes: replacing it during a tap
// would make the browser drop that tap.
function setLabel(el,html){if(el&&el.dataset.html!==html){el.innerHTML=html;el.dataset.html=html;}}
// One action per turn: once it is sent, that turn is answered, and the buttons stay usable
// for the next turn as soon as it arrives (the screen refreshes in the background).
// The buttons appear where the pre-action choices were: a tap in the first 0.4 s after
// they appear was meant for what was there before, so it does not count.
let turnShownAt=0;const TAP_GUARD_MS=400;
const turnKey=t=>t?t.id+':'+t.hand+':'+t.phase+':'+t.turn+':'+(t.actionDeadline||''):'';let actedKey='';
async function playAction(type,amount,chosenBefore=false){if(actionBusy||!current||!current.seats[current.turn]?.isMe||turnKey(current)===actedKey)return;if(!chosenBefore&&Date.now()-turnShownAt<TAP_GUARD_MS)return;const key=turnKey(current);actionBusy=true;render(current);
 try{await api('table/'+tableId+'/action',{type,amount});actedKey=key;}catch(e){toast(e.message);}finally{actionBusy=false;}
 if(current)render(current);tableRefresh();refreshProfile().catch(()=>{});}
for(const type of ['fold','check','call'])$('#'+type).onclick=()=>playAction(type);
// On a phone the first tap on Raise opens the bet panel and the second confirms it.
$('#raise').onclick=()=>{const dock=$('.dock');if(isPhone()&&!dock.classList.contains('sizing')){dock.classList.add('sizing');syncBetLabel();return;}dock.classList.remove('sizing');playAction('raise',Number($('#betInput').value));};
$('#closeSizing').onclick=()=>{$('.dock').classList.remove('sizing');syncBetLabel();};
$('#allIn').onclick=()=>{const mine=current?.seats.find(s=>s?.isMe);if(!mine)return;const target=betLimits(current,mine).max;playAction(target<=current.currentBet?'call':'raise',target);};
$('#betPresets').onclick=e=>{const button=e.target.closest('[data-value]');if(!button||button.disabled)return;$('#betInput').value=$('#betRange').value=button.dataset.value;syncBetLabel();};
$('#betRange').oninput=()=>{$('#betInput').value=$('#betRange').value;syncBetLabel();};$('#betInput').oninput=()=>{$('#betRange').value=$('#betInput').value;syncBetLabel();};
$('#adminToggle').onclick=()=>{$('#dashboard').hidden=false;loadDashboard()};$('#closeDashboard').onclick=()=>$('#dashboard').hidden=true;
let panelPage='overview',managedChildren=[];
const pageLabels={online:['Online now','Who is online right now and where: at a table, watching one, in the lobby or in the panel. It updates by itself every two seconds.'],spectators:['Spectators','Who is watching a table right now without sitting at it. It updates by itself every two seconds.'],results:['Results','How much a player, an agent or a manager won or lost, for the dates you choose. Rake is not here: it is on the Rake page.'],users:['All users','Every account on the platform: players, agents, managers and administrators. Open one to see everything about it and act on it.'],summary:['Report','The whole platform for any period: revenue, money in and out, play and where every euro is now.'],reports:['Player report','Activity of the players in your network.'],moderation:['Chat reports','Messages players reported at the tables.'],security:['Fair play','Signs of players working together or using several accounts.'],activity:['Activity log','Every change staff made: who, what and when.'],database:['Database','Every table of the database, live, with its columns and rows. Visible to the center only.'],revenue:['Revenue','Detailed report: how much revenue your network generated, from whom and how.'],rake:['Rake','Commission generated by the players in your network.'],overview:['Overview','Activity and status of your workspace.'],accounts:['Accounts & credit','Manage your accounts and their credit movements.'],history:['Credit history','Latest entries, newest first.'],tables:['Tables','Create tables and see their status.'],inspect:['Live inspection','Every table in real time, with every player\'s cards and win chances. Visible to the center only.'],settings:['Settings','Set the commission for every hand.'],crypto:['Crypto payments','USDT (TRC20) deposits into your wallet and withdrawals you pay by hand.'],hands:['Hand history','Every hand played on the platform, kept permanently. Visible to the center only.'],profile:['My account','Your details and role on the platform.']};
function openPanel(page){if(!pageLabels[page]||(['tables','settings','inspect','spectators','online','hands','crypto','security','activity','database','summary'].includes(page)&&profile.user.role!=='CENTER')||(page==='users'&&!['CENTER','ADMIN','MANAGER'].includes(profile.user.role)))page='overview';panelPage=page;document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);document.querySelectorAll('[data-panel]').forEach(el=>{el.classList.toggle('active',el.dataset.panel===page);if(el.dataset.panel===page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});$('#panelTitle').textContent=pageLabels[page][0];$('#panelDescription').textContent=pageLabels[page][1];$('#panelBreadcrumb').textContent=roleNames[profile.user.role].toUpperCase()+' / '+pageLabels[page][0].toUpperCase();if(page==='inspect')startInspect();else stopInspect();if(page==='spectators')startSpectators();else stopSpectators();if(page==='online')startOnline();else stopOnline();if(page==='revenue')loadRevenue();if(page==='results')loadResults();if(page==='hands')loadHands();if(page==='crypto')loadCryptoAdmin();if(page==='overview')loadAlerts();if(page==='reports')loadPlayerReport();if(page==='moderation')loadModeration();if(page==='security')loadSecurity();if(page==='activity')loadAudit();if(page==='database')loadDatabase();else stopDatabase();if(profile.user.role==='CENTER')centerPanel.onOpen(page);else if(page==='users'){centerPanel.loadUsers();$('#panelTitle').textContent='My network';$('#panelDescription').textContent='Everyone under you, at every level: agents, their players and the rest of your network. Open one to see its details; press 🌳 Hierarchy to see the tree.';$('#panelBreadcrumb').textContent=roleNames[profile.user.role].toUpperCase()+' / MY NETWORK';}}
const centerPanel=createCenterPanel({api,fmt,safe,toast,openPanel:p=>openPanel(p),roleNames,openHand:(id)=>openHand(id),role:()=>profile?.user.role});
$('#dashboard').addEventListener('click',e=>{const button=e.target.closest('[data-panel],[data-open-panel]');if(button)openPanel(button.dataset.panel||button.dataset.openPanel);});
const locked=c=>c.direct&&profile.user.role!=='CENTER';
function renderChildren(){const query=$('#accountSearch').value.trim().toLowerCase();const children=managedChildren.filter(c=>c.username.toLowerCase().includes(query));$('#children').innerHTML=children.map(c=>`<tr><td><div class="accountCell"><span class="accountAvatar">${safe(c.username[0].toUpperCase())}</span><strong>${safe(c.username)}</strong></div></td><td><span class="roleBadge">${roleNames[c.role]}</span>${c.share!=null?`<span class="shareBadge" title="Rake share">${c.share}%</span>`:''}</td><td class="balanceCell">${fmt(c.balance)}<small class="accountMeta">${c.blocked?'<b class="statusBlocked">● Blocked</b>':c.online?'<b class="statusOnline">● Online</b>':'○ Offline'} · ${c.lastLoginAt?'last sign-in '+new Date(c.lastLoginAt).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'never signed in'}</small></td><td><label class="srOnly" for="amount-${c.id}">Amount for ${safe(c.username)}</label><input class="transferAmount" type="number" step="0.01" min="0.01" placeholder="0.00" id="amount-${c.id}" ${c.cashout?'disabled':''}></td><td><div class="rowActions">${locked(c)?(c.cashout?`<small class="accountMeta">Waiting for the player: ${fmt(c.cashout.amount)}</small><button class="ghostButton" data-cashout-cancel="${c.id}">Cancel</button>`:`<button class="sendButton" data-cashout="${c.id}" title="The player must confirm before any money moves">↙ Cash-out</button>`):`<button class="sendButton" data-id="${c.id}" data-dir="send">+ Send</button><button data-id="${c.id}" data-dir="return">↙ Return</button>`}${c.role==='USER'?`<button class="ghostButton" data-manage="mute" data-user="${c.id}" data-name="${safe(c.username)}">🔇 ${c.mutedUntil?'Muted':'Mute'}</button>`:''}${locked(c)?'':`<button class="ghostButton" data-manage="password" data-user="${c.id}" data-name="${safe(c.username)}">🔑 Password</button><button class="ghostButton ${c.blocked?'':'dangerButton'}" data-manage="block" data-user="${c.id}" data-blocked="${c.blocked?1:0}" data-below="${c.below||0}" data-name="${safe(c.username)}">${c.blocked?'✓ Unblock':'⛔ Block'}</button>`}${c.share!=null?`<button class="ghostButton" data-manage="share" data-user="${c.id}" data-name="${safe(c.username)}" data-share="${c.share}">％ Share</button>`:''}</div></td></tr>`).join('')||`<tr><td colspan="5" class="emptyState"><span>♙</span><strong>${query?'No account found.':'No accounts yet.'}</strong><p>${query?'Try another name.':'Use the form above to create the first account.'}</p></td></tr>`;}
$('#accountSearch').oninput=renderChildren;
function renderManagedTables(){$('#managedTableCount').textContent=profile.tables.length+' TABLES';$('#managedTables').innerHTML=profile.tables.map(t=>`<div class="managedTable"><label class="tableIcon tableColorEdit" style="${paletteStyle(t.color)}" title="Change table colour">♠<input type="color" value="${safe(t.color||'#1f9d6b')}" data-color-table="${safe(t.id)}" aria-label="Colour of ${safe(t.name)}"></label><div><strong>${safe(t.name)}</strong><small><b class="gameTag ${t.game==='omaha'?'omaha':''}">${gameInfo(t.game).short}</b> Blinds ${fmt(t.sb)} / ${fmt(t.bb)}</small></div><span class="roleBadge">${t.players}/${t.size} players</span><span class="tableStatus">${phaseLabel(t.phase)}</span><span class="tableActions"><button type="button" class="ghostButton" data-table-edit="${safe(t.id)}">✎ Edit</button><button type="button" class="ghostButton dangerButton" data-table-close="${safe(t.id)}" ${t.players?'disabled title="Only an empty table can be closed"':''}>Close table</button></span></div>`).join('');}
// Edit or close a table (centre). The server refuses play changes while anyone is seated.
let editingTable=null;
$('#managedTables').addEventListener('click',async e=>{const ed=e.target.closest('[data-table-edit]'),cl=e.target.closest('[data-table-close]');const t=profile.tables.find(x=>x.id===(ed||cl)?.dataset[ed?'tableEdit':'tableClose']);if(!t)return;
 if(ed){editingTable=t.id;$('#teName').value=t.name;$('#teGame').value=t.game||'holdem';$('#teSb').value=t.sb;$('#teBb').value=t.bb;const busy=t.players>0;for(const id of ['#teGame','#teSb','#teBb'])$(id).disabled=busy;$('#teNote').textContent=busy?'Players are seated: only the name can change now. Game and blinds can change once the table is empty.':'The name can change at any time. Game and blinds can change only while nobody is seated.';$('#tableEditDialog').showModal();return;}
 if(!confirm(`Close ${t.name}? It disappears from the lobby. Its hand history is kept.`))return;try{await api('tables/delete',{id:t.id});await refreshProfile();await loadDashboard();toast(t.name+' was closed');}catch(err){toast(err.message);}});
$('#teClose').onclick=()=>$('#tableEditDialog').close();
$('#teForm').onsubmit=async e=>{e.preventDefault();const body={id:editingTable,name:$('#teName').value};if(!$('#teSb').disabled)Object.assign(body,{game:$('#teGame').value,sb:+$('#teSb').value,bb:+$('#teBb').value});try{await api('tables/update',body);$('#tableEditDialog').close();await refreshProfile();await loadDashboard();toast('Table saved');}catch(err){toast(err.message);}};
const phaseLabel=phase=>({waiting:'Waiting',finished:'Hand finished',preflop:'Preflop',flop:'Flop',turn:'Turn',river:'River'}[phase]||phase);
async function loadDashboard(){await refreshProfile();const role=profile.user.role;if(role==='USER')return;loadAlerts();$('#centerRake').hidden=role!=='CENTER';document.querySelectorAll('.centerOnly').forEach(el=>el.hidden=role!=='CENTER');$('#staffSection').hidden=false;if(role==='CENTER'){centerPanel.setupNav();$('#panelStats').hidden=true;}else if(role==='ADMIN'||role==='MANAGER'){centerPanel.setupStaff();$('#networkNav').hidden=false;}const myShare=profile.user.share;$('#navRole').textContent=roleNames[role]+(myShare!=null?' · '+myShare+'%':'');
 $('#newShareWrap').hidden=!['CENTER','ADMIN','MANAGER'].includes(role);$('#newShare').max=role==='CENTER'?'100':String(myShare||0);
 $('#newShareHint').textContent=role==='CENTER'?'The admin\'s share of the rake their network generates (0–100%).':role==='ADMIN'?'The manager\'s share of the rake from their network. Maximum: '+(myShare||0)+'% (your share).':role==='MANAGER'?'The agent\'s share of the rake from their players. Maximum: '+(myShare||0)+'% (your share).':'';$('#navUsername').textContent=profile.user.username;const childLabel={CENTER:'Administrators',ADMIN:'Managers',MANAGER:'Agents',AGENT:'Players'}[role];$('#accountsNavLabel').textContent=childLabel;$('#accountsTitle').textContent=role==='CENTER'?'Administrators and players who registered alone':'Your '+childLabel.toLowerCase();$('#createAccountTitle').textContent={CENTER:'Create administrator',ADMIN:'Create manager',MANAGER:'Create agent',AGENT:'Create player'}[role];$('#accountDetails').innerHTML=`<div><span>Username</span><strong>${safe(profile.user.username)}</strong></div><div><span>Role</span><strong>${roleNames[role]}</strong></div><div><span>${profile.user.unlimited?'Credit in circulation':'Wallet'}</span><strong>${walletText()}</strong></div>`;$('#signupCard').hidden=role!=='CENTER';$('#serverCard').hidden=role!=='CENTER';if(role==='CENTER'){loadSignupAgent();loadServerCard();}managedChildren=await api('users');renderChildren();const total=managedChildren.reduce((n,c)=>n+c.balance,0);$('#panelStats').innerHTML=[profile.user.unlimited?['Your wallet',fmt(profile.user.balance),'Unlimited · credit is created when needed · '+fmt(profile.user.created)+' created in all','∞']:['Your wallet',fmt(profile.user.balance),'Available credit','↗'],[childLabel,role==='CENTER'?managedChildren.filter(c=>c.role!=='USER').length:managedChildren.length,'Accounts you manage','♙'],['Credit held below you',fmt(total),'Current wallet balances','↔']].map(([label,value,note,icon])=>`<article class="statCard"><div><span>${label}</span><i>${statIcon(icon)}</i></div><strong>${value}</strong><small>${note}</small></article>`).join('');$('#ledger').hidden=false;const data=await api('ledger');const types={CRYPTO_DEPOSIT:'Crypto deposit',CRYPTO_WITHDRAW_HOLD:'Withdrawal requested',CRYPTO_WITHDRAW:'Crypto withdrawal paid',CRYPTO_WITHDRAW_REFUND:'Withdrawal rejected',CRYPTO_SETTINGS:'Crypto settings',BOT_FUND:'Bot funded',CENB_CREDIT:'Credit to CENB',CENB_RETURN:'Credit back from CENB',CENB_PROFIT:'CENB profit to the center',CENB_RAKE:'CENB bot rake to the center',CENB_RESTORE:'CENB bots re-credited',BOT_REFUND:'Bot refunded',BOT_MANAGE:'Bot settings',REGISTER:'Player registered',COMMISSION:'Rake commission',SHARE:'Share change',TRANSFER:'Transfer',RAKE:'Commission',BUY_IN:'Table buy-in',REBUY:'Top-up',CASH_OUT:'Table cash-out',BLOCK:'Account blocked',INSPECT:'Table inspection',UNBLOCK:'Account unblocked'};$('#ledgerRows').innerHTML=data.map(x=>`<tr><td>${new Date(x.time).toLocaleString('en-GB')}</td><td><span class="roleBadge">${types[x.type]||safe(x.type)}</span></td><td class="muted">${x.type==='SHARE'?(x.reason==='CAPPED'?'Capped automatically: ':'')+(x.oldShare??0)+'% → '+x.share+'%':x.type==='REGISTER'?'New player registered':x.type==='COMMISSION'?'Table #'+safe(x.tableId)+(x.hand?' · hand #'+x.hand:''):x.tableId?'Table #'+safe(x.tableId):x.from===profile.user.id?'Credit sent':x.to===profile.user.id?'Credit received':'Network movement'}</td><td class="number balanceCell">${['SHARE','REGISTER'].includes(x.type)?'—':(x.type==='COMMISSION'?'+':'')+fmt(x.amount)}</td></tr>`).join('')||'<tr><td colspan="4" class="emptyState"><strong>No credit movements yet.</strong><p>Transfers will appear here.</p></td></tr>';await loadRakeReport();openPanel(panelPage);}
$('#children').onclick=async e=>{const co=e.target.closest('button[data-cashout]'),cc=e.target.closest('button[data-cashout-cancel]');if(co||cc){try{if(co){await api('cashout/request',{userId:co.dataset.cashout,amount:Number($('#amount-'+co.dataset.cashout).value)});toast('Sent. The player must confirm it.');}else await api('cashout/cancel',{userId:cc.dataset.cashoutCancel});managedChildren=await api('users');renderChildren();await refreshProfile();}catch(err){toast(err.message);}return;}const m=e.target.closest('button[data-manage]');if(m){const name=m.dataset.name;try{if(m.dataset.manage==='share'){const limit=profile.user.role==='CENTER'?100:profile.user.share||0;const v=prompt(`${name}'s share of the rake (0–${limit}%). Now: ${m.dataset.share}%. Applies to future hands.`,m.dataset.share);if(v===null)return;const r=await api('users/share',{userId:m.dataset.user,share:v.replace(',','.')});toast(`${name}: ${r.share}%`+(r.capped?.length?` · capped at ${r.share}%: ${r.capped.join(', ')}`:''));await loadDashboard();return;}if(m.dataset.manage==='block'){const block=m.dataset.blocked!=='1',below=Number(m.dataset.below)||0;if(block&&!confirm(`Block ${name}? They will be signed out at once and their table chips returned to their wallet.`))return;const network=block&&below>0&&confirm(`Block everyone under ${name} too (${below} ${below>1?'accounts':'account'})?\n\nOK = the whole network\nCancel = only ${name}`);const r=await api('users/status',{userId:m.dataset.user,blocked:block,network});toast((block?`${name} was blocked`:`${name} was unblocked`)+(r.network?` · with ${r.network} ${r.network>1?'accounts':'account'} below`:''));}else if(m.dataset.manage==='mute'){const v=prompt(`Mute ${name} in chat for how many minutes? (0 removes the mute)`,'60');if(v===null)return;await api('users/mute',{userId:m.dataset.user,minutes:Number(v)});toast(Number(v)?`${name} is muted for ${Number(v)} minutes`:`${name} can write again`);}else{const pw=prompt(`New password for ${name}:`);if(!pw)return;await api('users/password',{userId:m.dataset.user,password:pw});toast(`${name}'s password was changed. They must sign in again.`);}await loadDashboard();}catch(err){toast(err.message);}return;}const b=e.target.closest('button[data-id]');if(!b)return;const amount=Number(document.getElementById('amount-'+b.dataset.id)?.value);if(!amount)return toast('Enter the credit amount');try{await api('transfer',{userId:b.dataset.id,direction:b.dataset.dir,amount});await loadDashboard();toast('Credit transferred');}catch(err){toast(err.message);}};
$('#createUser').onsubmit=async e=>{e.preventDefault();const credit=($('#newCredit').value||'').trim().replace(',','.');try{const r=await api('users/create',{username:$('#newUser').value,password:$('#newPassword').value,...(credit?{credit}:{}),...(!$('#newShareWrap').hidden?{share:$('#newShare').value}:{})});$('#newShare').value='0';$('#newUser').value='';$('#newPassword').value='';$('#newCredit').value='';await loadDashboard();toast(r.credit>0?'Account created with '+fmt(r.credit):'Account created');}catch(err){toast(err.message);}};
$('#rakeForm').onsubmit=async e=>{e.preventDefault();try{await api('rake',{percent:+$('#rakePct').value});await loadDashboard();toast('Settings saved');}catch(err){toast(err.message);}};
$('#tableForm').onsubmit=async e=>{e.preventDefault();try{await api('tables/create',{name:$('#tableName').value,sb:+$('#tableSb').value,bb:+$('#tableBb').value,color:$('#tableColor').value,game:$('#tableGame').value,size:+$('#tableSize').value});await refreshProfile();await loadDashboard();toast('Table created');}catch(err){toast(err.message);}};
// Hidden tabs keep checking in every few seconds so a player who just switched
// windows is not taken for someone who left the table.
for(const [id,accept] of [['#cashoutConfirm',true],['#cashoutDecline',false]])$(id).onclick=async()=>{const c=profile?.user?.cashout;if(!c)return;try{await api('cashout/respond',{id:c.id,accept});toast(accept?'Done. The amount left your wallet.':'Request declined');}catch(err){toast(err.message);}try{await refreshProfile();}catch{}};
let pollTick=0;setInterval(async()=>{if(!token||!profile)return;pollTick++;syncTableStream();if(document.hidden){if(pollTick%4===0){try{await refreshProfile();}catch{}}return;}const live=Date.now()-streamSeen<4000;if(!live||pollTick%4===0)await tableRefresh();if(!live||pollTick%3===0){try{await refreshProfile();}catch{}}},1300);
// Closing the page: the session goes offline at once (online again with its next request).
addEventListener('pagehide',()=>{if(token)navigator.sendBeacon?.('/api/bye',JSON.stringify({token}));});
addEventListener('pagehide',e=>{if(TABLE_MODE&&token&&!e.persisted&&current?.seats.some(s=>s?.isMe))navigator.sendBeacon?.('/api/table/'+encodeURIComponent(TABLE_MODE)+'/away',JSON.stringify({token}));});if(!token)checkLaunch();
if(token){refreshProfile().then(async()=>{if(profile.user.role!=='USER')await loadDashboard();await tableRefresh();offerAvatar();}).catch(()=>{token='';sessionStorage.removeItem('pokerToken');document.documentElement.classList.remove('hasSession');$('#login').hidden=false;}).finally(()=>document.documentElement.classList.add('ready'));}else document.documentElement.classList.add('ready');

function renderLobby(){if(profile.user.role!=='USER')return;$('#lobbyBalance').textContent=fmt(profile.user.balance);$('#tableCount').textContent=profile.tables.length;$('#creditNotice').textContent=profile.user.balance<=0?(profile.user.direct?'No credit · Make a deposit to play.':'No credit · Contact your agent to play.'):'Choose a table to continue';renderLobbyList();}
$('#lobbyTables').onclick=e=>{const b=e.target.closest('[data-table]');if(b)openTableTab(b.dataset.table);};
$('#backLobby').onclick=()=>{if(current?.seats.some(s=>s?.isMe))toast('You stay seated. You will be told here when it is your turn.');leaveTableTab();};
let rebuyWasOpen=false,rebuyKey='',rebuyDone='',rebuyClock=0,rebuyTimer=null;
function rebuyCountdown(){const t=current;if(!t?.rebuyDeadline)return;const left=Math.max(0,Math.ceil((t.rebuyDeadline-(Date.now()+rebuyClock))/1000));$('#rebuyMessage').innerHTML='Add chips within <b>'+left+' s</b> to keep your seat.';}
function updateRebuy(t){const dialog=$('#rebuyDialog'),key=t.id+':'+(t.rebuyDeadline||'');
 if(t.rebuyDeadline&&t.serverNow>=(t.rebuyAvailableAt||0)&&key!==rebuyDone){rebuyWasOpen=true;rebuyClock=t.serverNow-Date.now();
  if(!dialog.open||key!==rebuyKey){rebuyKey=key;const l=depositLimits('rebuy');syncDeposit('rebuy',Math.min(l.max,Math.max(l.min,Math.round(t.bb*50*100)/100)));dialog.showModal();clearInterval(rebuyTimer);rebuyTimer=setInterval(()=>{if(!dialog.open)return clearInterval(rebuyTimer);rebuyCountdown();refreshProfile().then(()=>dialog.open&&syncDeposit('rebuy')).catch(()=>{});},3000);}
  else syncDeposit('rebuy');rebuyCountdown();}
 else if(dialog.open){dialog.close();clearInterval(rebuyTimer);}}
$('#rebuyDialog').addEventListener('cancel',e=>e.preventDefault());
$('#rebuyForm').onsubmit=async e=>{e.preventDefault();if(!syncDeposit('rebuy'))return;const b=$('#rebuySubmit');b.disabled=true;try{await api('table/'+tableId+'/rebuy',{amount:Number($('#rebuyAmount').value)});rebuyDone=rebuyKey;rebuyWasOpen=false;$('#rebuyDialog').close();clearInterval(rebuyTimer);toast('Chips added · '+fmt(Number($('#rebuyAmount').value)));await refreshProfile();await tableRefresh();}catch(err){toast(err.message);syncDeposit('rebuy');}};
$('#rebuyLeave').onclick=async()=>{try{rebuyDone=rebuyKey;rebuyWasOpen=false;$('#rebuyDialog').close();clearInterval(rebuyTimer);await api('table/'+tableId+'/leave',{});rebuyWasOpen=false;tableId=null;await refreshProfile();}catch(err){toast(err.message);}};

let chipMode='sit',chipPosition=null;
function depositLimits(prefix){
 const room=profile.tables.find(t=>t.id===tableId),mine=current?.seats.find(s=>s?.isMe);
 if(!room)return {min:1,max:0};
 const sit=prefix==='chip'&&chipMode==='sit';
 return {min:sit?room.minBuyin:Math.max(.01,Math.round((room.bb-(mine?.stack||0))*100)/100),max:Math.max(0,Math.min(profile.user.balance,room.maxBuyin-(sit?0:mine?.stack||0)))};
}
const creditHelp=()=>profile.user.direct?'Make a deposit to play.':'Deposit or ask your agent for credit.';
function syncDeposit(prefix,value){
 const input=$('#'+prefix+'Amount'),range=$('#'+prefix+'Range'),wallet=Math.max(0,profile.user.balance),limits=depositLimits(prefix),can=limits.max>=limits.min&&limits.max>0;
 const mine=current?.seats.find(s=>s?.isMe);$('#'+prefix+'Wallet').textContent=fmt(wallet);$('#'+prefix+'Stack').textContent=fmt(prefix==='chip'&&chipMode==='sit'?0:mine?.stack||0);$('#'+prefix+'Limits').textContent=can?fmt(limits.min)+' – '+fmt(limits.max):'—';
 document.querySelectorAll('#'+prefix+'Dialog .chipDeposit,#'+(prefix==='chip'?'chipDialog':'rebuyDialog')+' .chipDeposit').forEach(b=>b.hidden=can);
 input.min=range.min=String(can?limits.min:0);input.max=range.max=String(can?limits.max:0);range.disabled=!can;
 if(value!==undefined)input.value=String(value);
 if(can)input.value=String(Math.min(limits.max,Math.max(limits.min,Number(input.value)||limits.min)));else input.value='0';
 const amount=Number(input.value);range.value=String(amount||0);
 $('#'+prefix+'RangeMax').textContent=fmt(wallet);$('#'+prefix+'Selected').textContent=fmt(amount||0);range.setAttribute('aria-valuetext',fmt(amount||0));
 const valid=input.value!==''&&Number.isFinite(amount)&&amount>=limits.min&&amount<=limits.max&&Math.abs(amount*100-Math.round(amount*100))<.000001;
 $('#'+prefix+'Submit').disabled=!valid;
 $('#'+prefix+'Validation').textContent=wallet===0?'Your wallet is empty. '+creditHelp():!can?(wallet<limits.min?'Your wallet ('+fmt(wallet)+') is below the minimum of '+fmt(limits.min)+'. '+creditHelp():'The table is already at its maximum for you.'):'';
 return valid;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-presets] [data-p]');if(!b)return;const prefix=b.closest('[data-presets]').dataset.presets,l=depositLimits(prefix);if(l.max<l.min)return;syncDeposit(prefix,b.dataset.p==='min'?l.min:b.dataset.p==='max'?l.max:Math.round((l.min+l.max)/2*100)/100);});
for(const prefix of ['chip','rebuy']){
 // The slider moves in whole euros (10 cents on small ranges); the ends stay exact,
 // so the minimum and the whole wallet can always be chosen.
 $('#'+prefix+'Range').oninput=e=>{const l=depositLimits(prefix),v=Number(e.target.value),step=l.max-l.min>=20?1:.1;let x=Math.round(v/step)*step;if(v>=l.max-step/2)x=l.max;else if(v<=l.min+step/2)x=l.min;syncDeposit(prefix,Math.round(Math.min(l.max,Math.max(l.min,x))*100)/100);};
 $('#'+prefix+'Amount').oninput=()=>syncDeposit(prefix);
}
function openChipDialog(mode,position=null){chipMode=mode;chipPosition=position;const room=profile.tables.find(t=>t.id===tableId);if(!room)return;const limits=depositLimits('chip');$('#chipDialogTitle').textContent=mode==='sit'?'Sit at '+room.name:'Add chips to the table';$('#chipDialog').classList.toggle('sitMode',mode==='sit');$('#chipDialogInfo').textContent='';refreshProfile().then(()=>$('#chipDialog').open&&syncDeposit('chip')).catch(()=>{});syncDeposit('chip',Math.min(limits.max,Math.max(limits.min,mode==='sit'?100:20)));$('#chipDialog').showModal();}
$('#topUp').onclick=()=>openChipDialog('rebuy');
$('#closeChipDialog').onclick=()=>$('#chipDialog').close();
$('#chipForm').onsubmit=async e=>{e.preventDefault();if(!syncDeposit('chip'))return;const button=$('#chipSubmit');button.disabled=true;try{const amount=Number($('#chipAmount').value);await api('table/'+tableId+'/'+chipMode,chipMode==='sit'?{position:chipPosition,buyin:amount,device:deviceId()}:{amount});$('#chipDialog').close();await refreshProfile();await tableRefresh();}catch(err){toast(err.message)}finally{syncDeposit('chip');}};

function stepBet(direction){if(!current)return;const mine=current.seats.find(s=>s?.isMe),limits=betLimits(current,mine);const value=Math.round(Math.max(limits.min,Math.min(limits.max,Number($('#betInput').value)+direction*current.bb))*100)/100;$('#betInput').value=$('#betRange').value=String(value);syncBetLabel();}
$('#stepBetDown').onclick=()=>stepBet(-1);$('#stepBetUp').onclick=()=>stepBet(1);


let lastPortrait=null;// Phones in landscape: lay the table out on a canvas of at least 730×365 and
// scale it to fill the screen exactly, so every element keeps its proportions.
// PCs and large tablets in landscape: the full table layout is drawn at 1000×760
// (or wider) and scaled to the window, so it fills the window the moment it opens
// and only scales evenly (never re-flows) when the window or full screen changes.
const FIT_W=730,FIT_H=420,DESK_W=1000,DESK_H=760;
// Safe-area insets (notch, rounded corners, home indicator) in CSS px.
let insetProbe=null;
function safeInsets(){if(!insetProbe){insetProbe=document.createElement('div');insetProbe.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(insetProbe);}
 const cs=getComputedStyle(insetProbe);return {t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0};}
function fitPhone(){const g=$('.game');if(!g)return;const table=document.body.dataset.view==='table',W=innerWidth,H=Math.min(innerHeight,window.visualViewport?.height||innerHeight);
 const phone=table&&isPhone(),desk=table&&!phone&&!isPortrait()&&W>DESK_W,ins=phone?safeInsets():{l:0,r:0,t:0,b:0};
 document.body.classList.toggle('fitPhone',phone);document.body.classList.toggle('fitDesk',desk);
 if(!phone&&!desk){for(const k of ['--fit-s','--fit-w','--fit-h','--fit-x','--fit-y'])g.style.removeProperty(k);return;}
 // Phones: the canvas is scaled into the safe area (inside the notch and the
 // home indicator), so those never eat into the felt; the strips outside are background.
 const sw=phone?W-ins.l-ins.r:W,sh=phone?H-ins.t-ins.b:H,s=phone?Math.min(sh/FIT_H,sw/FIT_W):Math.min(H/DESK_H,W/DESK_W);
 g.style.setProperty('--fit-x',(phone?ins.l:0)+'px');g.style.setProperty('--fit-y',(phone?ins.t:0)+'px');
 g.style.setProperty('--fit-s',String(s));g.style.setProperty('--fit-w',(phone?sw:W)/s+'px');g.style.setProperty('--fit-h',(phone?sh:H)/s+'px');}
// The felt must not move when the action panel below it changes height (your turn,
// pre-actions, waiting): the table is sized for the tallest panel this screen has needed,
// measured up front from a hidden copy in its "your turn" state.
let dockSpace={key:'',h:0};
function dockReserve(){const dock=$('.dock');if(!dock||!dock.offsetParent||['fixed','absolute'].includes(getComputedStyle(dock).position))return null;
 const key=innerWidth+'x'+innerHeight+':'+document.body.className;
 if(dockSpace.key!==key){let h=0;try{const copy=dock.cloneNode(true);copy.className='handControls dock myTurn';copy.style.cssText='position:absolute;left:0;right:0;bottom:0;visibility:hidden;pointer-events:none;animation:none';copy.setAttribute('aria-hidden','true');dock.parentElement.appendChild(copy);h=copy.offsetHeight;copy.remove();}catch{}dockSpace={key,h};}
 dockSpace.h=Math.max(dockSpace.h,dock.offsetHeight);return {dock:dock.offsetHeight,max:dockSpace.h};}
function layoutTable(){fitPhone();const stage=$('.tableStage');if(!stage||!stage.clientWidth)return;const portrait=isPortrait(),space=dockReserve(),height=space?Math.max(1,stage.clientHeight+space.dock-space.max):stage.clientHeight,box=feltBox(stage.clientWidth,height,portrait,isPhone());$('.game').style.setProperty('--stage-min',Math.ceil(box.minStage)+'px');stage.style.setProperty('--felt-w',box.width+'px');stage.style.setProperty('--felt-h',box.height+'px');stage.style.setProperty('--felt-top',box.top+'px');const narrow=portrait&&box.width<420;$('.game').classList.toggle('narrowFelt',narrow);const mode=portrait+':'+isPhone()+':'+narrow+(isPhone()?':'+Math.round(box.width)+'x'+Math.round(box.height):'');if(lastPortrait!==mode&&current)render(current);lastPortrait=mode;}
new ResizeObserver(layoutTable).observe($('.tableStage'));
// Backup for tabs that were opened in the background: measure again when shown.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestAnimationFrame(layoutTable);});addEventListener('pageshow',()=>requestAnimationFrame(layoutTable));
window.addEventListener('resize',layoutTable);

let rakeLoading=false,rakeStream=null,rakeRetry=null;
// The Rake page shows one period at a time (today by default), never the whole history.
const rkState={preset:'today',from:'',to:''};let rkStreamTimer=null;
async function loadRakeReport(){
 if(rakeLoading||!token||!profile||profile.user.role==='USER')return;
 rakeLoading=true;const requestedToken=token;
 try{
  const r=await api('rake/report',rkState.preset?{preset:rkState.preset}:{from:rkState.from,to:rkState.to});if(token!==requestedToken)return;renderRakeReport(r);startRakeStream();
 }catch(err){$('#rakeStatus').textContent='The report could not be loaded: '+err.message;}finally{rakeLoading=false;}
}
let lastRake=null;
function renderRakeReport(r){lastRake=r;const bots=botRakeOn()&&r.botTotal!=null;if(bots)r={...r,total:Math.round((r.total+r.botTotal)*100)/100,today:Math.round((r.today+r.botToday)*100)/100,hands:r.handsWithBots,rows:r.rows.map(x=>({...x,amount:Math.round((x.amount+(x.bot||0))*100)/100}))};else if(r.botTotal!=null)r={...r,rows:r.rows.filter(x=>x.amount>0)};$('#rakeBotsNote').textContent=lastRake.botTotal?(bots?'incl. '+fmt(lastRake.botTotal)+' from bots':fmt(lastRake.botTotal)+' from bots not shown'):'';
  $('#rakeScope').textContent=profile.user.role==='CENTER'?'All tables and the whole network.':'Only rake generated by players in your hierarchy.';
  const when=r.period?(r.period.from===r.period.to?r.period.from:r.period.from+' – '+r.period.to):'';
  if(r.period){$('#rkFrom').value=r.period.from;$('#rkTo').value=r.period.to;}document.querySelectorAll('#rkPresets [data-rk]').forEach(b=>b.classList.toggle('on',b.dataset.rk===rkState.preset));
  const cards=[['Rake generated',fmt(r.total),when||'generated','％'],['Hands with rake',r.hands,'In your network · '+(when||''),'♠']];
  const html=([label,value,note,icon])=>`<article class="statCard"><div><span>${label}</span><i>${statIcon(icon)}</i></div><strong>${value}</strong><small>${note}</small></article>`;
  $('#rakeStats').innerHTML=cards.map(html).join('');
  let overview=$('#overviewRake');if(!overview){overview=document.createElement('div');overview.id='overviewRake';$('#panelStats').append(overview);}overview.outerHTML=html(['Network rake',fmt(r.total),(when||'')+' · see the Rake section','％']).replace('<article ','<article id="overviewRake" ');
  $('#rakePolicy').textContent=`Rake ${r.percent}% of the pot, no cap per hand · No flop, no drop. The network's part is calculated from contributions to each pot and goes to each member's rake wallet; the rest goes to the Center.`;
  $('#rakeLegacy').hidden=!r.legacyTotal;$('#rakeLegacy').textContent=`${fmt(r.legacyTotal)} are older entries without a network split; they are only included in the Center's total.`;
  $('#rakeRows').innerHTML=r.rows.map(x=>`<tr><td>${new Date(x.time).toLocaleString('en-GB',{timeZone:'Europe/Berlin'})}</td><td>${safe(profile.tables.find(t=>t.id===x.tableId)?.name||'Table #'+x.tableId)}</td><td>${x.hand??'—'}</td><td class="number balanceCell">${fmt(x.amount)}</td></tr>`).join('')||'<tr><td colspan="4" class="emptyState">No rake recorded for your network yet.</td></tr>';
  $('#rakeStatus').textContent='Updated: '+new Date(r.serverNow||Date.now()).toLocaleTimeString('en-GB');
  renderRakeWallet(r.rakeWallet);
}
// The rake wallet: my earned rake (kept apart from credit, taken only by the member above me), and the
// wallets of the members directly under me, which only I can take.
function renderRakeWallet(w){const box=$('#rakeWalletBox');if(!box)return;if(!w){box.hidden=true;return;}box.hidden=false;const role=profile.user.role,mine=role!=='CENTER';
 box.innerHTML='<div class="sectionHead"><div><h2>Rake wallet</h2><p class="muted">'+(mine?'Your part of the rake stays here, apart from your credit. Only '+safe(w.canBeCollectedBy||'the member above you')+' can take it: they pay you for it and it becomes their credit.':'The rake wallets of your administrators. When you take one, the amount becomes your credit.')+'</p></div></div>'
  +(mine?'<div class="statsGrid"><article class="statCard"><div><span>In your rake wallet</span><i>'+statIcon('％')+'</i></div><strong>'+fmt(w.wallet)+'</strong><small>waiting to be taken</small></article><article class="statCard"><div><span>Your rake earned</span><i>'+statIcon('◷')+'</i></div><strong>'+fmt(w.earned)+'</strong><small>in the chosen period'+(w.toCredit>0?' · '+fmt(w.toCredit)+' of it went to your credit (before the rake wallet existed) · '+fmt(Math.max(0,w.earned-w.toCredit))+' to the wallet':'')+'</small></article></div>':'')
  +(w.team.length?'<h3>'+(role==='CENTER'?'Administrators':role==='ADMIN'?'Your managers':'Your agents')+'</h3><div class="tableScroll"><table class="dataTable"><thead><tr><th>Member</th><th class="number">Share</th><th class="number">Earned in the period</th><th class="number">Rake wallet now</th><th></th></tr></thead><tbody>'
   +w.team.map(x=>'<tr><td><b>'+safe(x.username)+'</b></td><td class="number">'+(x.share??0)+'%</td><td class="number">'+fmt(x.earned)+(x.toCredit>0?'<small class="accountMeta" title="Went to their credit, before the rake wallet existed">'+fmt(x.toCredit)+' to credit</small>':'')+'</td><td class="number balanceCell">'+fmt(x.wallet)+'</td><td>'+(x.wallet>0?'<button type="button" class="small" data-rake-collect="'+safe(x.id)+'" data-name="'+safe(x.username)+'" data-amount="'+x.wallet+'">Take</button>':'')+'</td></tr>').join('')+'</tbody></table></div>':'')
  +(w.collected.length?'<h3>Rake taken in the period</h3><div class="tableScroll"><table class="dataTable"><thead><tr><th>Date / Time</th><th>From</th><th>To</th><th class="number">Amount</th></tr></thead><tbody>'+w.collected.map(x=>'<tr><td>'+new Date(x.time).toLocaleString('en-GB',{timeZone:'Europe/Tirane'})+'</td><td>'+safe(x.from)+'</td><td>'+safe(x.to)+'</td><td class="number">'+fmt(x.amount)+'</td></tr>').join('')+'</tbody></table></div>':'');}
$('#rakeWalletBox')?.addEventListener('click',async e=>{const b=e.target.closest('[data-rake-collect]');if(!b||b.disabled)return;const all=Number(b.dataset.amount);
 const v=prompt('Take the rake wallet of '+b.dataset.name+'.\nYou pay them for it; the amount becomes your credit.\n\nAmount (€):',all.toFixed(2));if(v===null)return;const n=Number(String(v).replace(',','.'));if(!(n>0)||n>all){toast('Enter an amount from 0.01 to '+all.toFixed(2));return;}
 b.disabled=true;try{const r=await api('rake/collect',{userId:b.dataset.rakeCollect,amount:n});toast('Taken '+fmt(r.amount)+' from '+b.dataset.name+' · your credit '+fmt(r.balance));await loadRakeReport();await refreshProfile();}catch(err){toast(err.message);}finally{b.disabled=false;}});
$('#refreshRake').onclick=loadRakeReport;
// Phones: the panel's tables read as cards, so every cell carries the name of its column (data-label).
{const labelCells=()=>{for(const t of document.querySelectorAll('#dashboard table.dataTable')){const heads=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());if(!heads.length)continue;for(const tr of t.querySelectorAll('tbody tr,tfoot tr'))[...tr.children].forEach((td,i)=>{if(td.dataset.label!==heads[i]&&heads[i]!=null)td.dataset.label=heads[i];});}};
 let lt=null;const dash=document.querySelector('#dashboard');if(dash)new MutationObserver(()=>{clearTimeout(lt);lt=setTimeout(labelCells,80);}).observe(dash,{childList:true,subtree:true});}
$('#rkPresets')?.addEventListener('click',e=>{const b=e.target.closest('[data-rk]');if(!b)return;rkState.preset=b.dataset.rk;loadRakeReport();});
for(const id of ['#rkFrom','#rkTo'])$(id)?.addEventListener('change',()=>{rkState.preset='';rkState.from=$('#rkFrom').value;rkState.to=$('#rkTo').value||rkState.from;loadRakeReport();});
// ---- Results: won / lost for any dates, for one account and everyone under it ----
// During a redeploy the page can come from the new version and this script from the old one (or the
// reverse): if the page is older than this script, it is loaded again once.
if(!document.querySelector('[data-page="results"]')){try{if(!sessionStorage.getItem('pageReloaded')){sessionStorage.setItem('pageReloaded','1');location.reload();}}catch{}}else{try{sessionStorage.removeItem('pageReloaded');}catch{}}
const resState={preset:'today',from:'',to:'',userId:'',q:''};let resSeq=0;
const roleWord=r=>({ADMIN:'Admin',MANAGER:'Manager',AGENT:'Agent',USER:'Player',CENTER:'Center'})[r]||r;
const resSigned=v=>'<span class="'+(v>0?'resUp':v<0?'resDown':'')+'">'+(v>0?'+':v<0?'−':'')+fmt(Math.abs(v))+'</span>';
async function loadResults(){const seq=++resSeq;$('#resStatus').textContent='Loading…';
 try{const body={userId:resState.userId||undefined,q:resState.q||undefined,...(resState.preset?{preset:resState.preset}:{from:resState.from,to:resState.to})};const r=await api('results',body);if(seq!==resSeq)return;renderResults(r);}
 catch(err){if(seq===resSeq)$('#resStatus').textContent=err.message;}}
function renderResults(r){if(!$('#resRows'))return;$('#resFrom').value=r.from;$('#resTo').value=r.to;document.querySelectorAll('#resPresets [data-res]').forEach(b=>b.classList.toggle('on',b.dataset.res===resState.preset));
 $('#resPath').innerHTML=r.path.map((x,i)=>(i?'<span class="resSep">›</span>':'')+'<button type="button" class="linkBtn" data-res-open="'+safe(x.id)+'">'+safe(x.username)+' <small>'+roleWord(x.role)+'</small></button>').join('');
 const x=r.root,player=x.role==='USER',when=r.from===r.to?r.from:r.from+' – '+r.to;
 const card=(label,value,note)=>'<article class="statCard"><div><span>'+label+'</span></div><strong>'+value+'</strong><small>'+note+'</small></article>';
 $('#resCards').innerHTML=player?card(safe(x.username)+' · result',resSigned(x.result),when)+card('Hands played',x.hands,when)
  :card('Players\' result',resSigned(x.result),'all players under '+safe(x.username)+' · '+when)+card('Players won',resSigned(x.won),'the players who ended up')+card('Players lost',resSigned(x.lost),'the players who ended down')+card('Players · hands',x.active+' / '+x.players+' · '+x.hands,'played in the period / all');
 $('#resMatches').innerHTML=r.matches?('<article class="surface"><h2>Found</h2><div class="tableScroll"><table class="dataTable resTable"><tbody>'+(r.matches.map(resRow).join('')||'<tr><td class="emptyState">No one with this name in your network.</td></tr>')+'</tbody></table></div></article>'):'';
 $('#resListBox').hidden=player;$('#resListTitle').textContent='Under '+x.username;
 $('#resRows').innerHTML=r.children.map(resRow).join('')||'<tr><td colspan="6" class="emptyState">No one under this account.</td></tr>';
 $('#resDays').innerHTML=r.daily.map(d=>'<tr><td>'+d.day+'</td><td class="number">'+d.players+'</td><td class="number">'+d.hands+'</td><td class="number">'+resSigned(d.result)+'</td></tr>').join('')||'<tr><td colspan="4" class="emptyState">No hands in this period.</td></tr>';
 $('#resStatus').textContent='';}
function resRow(c){return '<tr class="clickRow" data-res-open="'+safe(c.id)+'"><td><b>'+safe(c.username)+'</b> <small class="muted">'+roleWord(c.role)+(c.parent?' · under '+safe(c.parent):'')+'</small></td><td class="number">'+(c.role==='USER'?'':c.active+' / '+c.players)+'</td><td class="number">'+(c.hands||'—')+'</td><td class="number">'+(c.role==='USER'?'':resSigned(c.won))+'</td><td class="number">'+(c.role==='USER'?'':resSigned(c.lost))+'</td><td class="number"><b>'+(c.hands?resSigned(c.result):'—')+'</b></td></tr>';}
$('[data-page="results"]')?.addEventListener('click',e=>{const o=e.target.closest('[data-res-open]');if(o){resState.userId=o.dataset.resOpen;resState.q='';$('#resSearch').value='';loadResults();return;}
 const p=e.target.closest('[data-res]');if(p){resState.preset=p.dataset.res;loadResults();}});
for(const id of ['#resFrom','#resTo'])$(id)?.addEventListener('change',()=>{resState.preset='';resState.from=$('#resFrom').value;resState.to=$('#resTo').value;loadResults();});
{let t=null;$('#resSearch')?.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>{resState.q=$('#resSearch').value.trim();loadResults();},300);});}
function stopRakeStream(){clearTimeout(rakeRetry);rakeRetry=null;rakeStream?.abort();rakeStream=null;}
async function startRakeStream(){
 if(rakeStream||!token||!profile||profile.user.role==='USER')return;
 clearTimeout(rakeRetry);rakeRetry=null;
 const controller=new AbortController(),session=token;rakeStream=controller;
 try{
  const response=await fetch('/api/rake/events',{headers:{Authorization:'Bearer '+session},signal:controller.signal});
  if([401,403].includes(response.status)){controller.abort();$('#rakeStatus').textContent='Sign in again to see live rake.';return;}
  if(!response.ok||!response.headers.get('content-type')?.includes('text/event-stream'))throw Error('Live connection unavailable');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
  while(!controller.signal.aborted){
   const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});
   let boundary;while((boundary=buffer.indexOf('\n\n'))>=0){
    const event=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);
    const data=event.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trim()).join('\n');
    if(data&&token===session&&profile?.user.role!=='USER'&&!rkStreamTimer)rkStreamTimer=setTimeout(()=>{rkStreamTimer=null;loadRakeReport();},5000);
   }
  }
 }catch(err){if(!controller.signal.aborted&&token===session)$('#rakeStatus').textContent='Live connection lost. Reconnecting…';}
 finally{
  if(rakeStream===controller)rakeStream=null;
  if(!controller.signal.aborted&&token===session&&profile?.user.role!=='USER')rakeRetry=setTimeout(startRakeStream,2000);
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&profile?.user.role!=='USER')loadRakeReport();});

// Bet vs raise follows the rules: the first wager of a street is a bet.
function syncBetLabel(){const value=Number($('#betInput').value)||0;$('#betLabel').textContent=fmt(value);if(!current)return;const mine=current.seats.find(s=>s?.isMe),limits=betLimits(current,mine);const capped=!!mine&&limits.max<Math.round((mine.stack+mine.bet)*100)/100,word=mine&&value>=limits.max?(capped?'Pot':'All-in'):current.legalActions?.isBet?'Bet':'Raise';setLabel($('#raise span'),isPhone()&&$('.dock').classList.contains('sizing')?`OK <small>${fmt(value)}</small>`:`${word} <small>${fmt(value)}</small>`);}
// Pre-selected actions fire once when the turn arrives; a changed bet cancels "Check".
function renderPreActions(t,mine,can,call){
 const box=$('#preActions'),eligibleNow=!!mine&&LIVE.includes(t.phase)&&mine.inHand&&!mine.folded&&!mine.allIn&&!t.leaving;
 if(preAction==='check'&&preActionBet!==null&&preActionBet!==t.currentBet)preAction=null;
 box.hidden=!eligibleNow||can;box.querySelectorAll('[data-pre]').forEach(i=>{i.checked=i.dataset.pre===preAction;});
 box.querySelector('[data-pre="check"]').parentElement.hidden=call>0;box.querySelector('[data-pre="call"]').parentElement.lastChild.textContent=call>0?' Call '+fmt(Math.min(call,mine?.stack||0)):' Call any bet';
 if(can&&preAction){const type=preActionFor(preAction,call);preAction=null;if(type)setTimeout(()=>playAction(type,undefined,true),0);}
}
$('#preActions').onchange=e=>{const input=e.target.closest('[data-pre]');if(!input)return;preAction=input.checked?input.dataset.pre:null;preActionBet=current?.currentBet??null;if(current)render(current);};
const rankingExamples=[['Royal Flush','As Ks Qs Js Ts','A to 10 of the same suit'],['Straight Flush','9h 8h 7h 6h 5h','Five cards in a row, same suit'],['Four of a Kind','Kc Kd Kh Ks 2d','Four cards of the same rank'],['Full House','Qh Qd Qs 7c 7d','Three of a kind + a pair'],['Flush','Ad Jd 8d 5d 2d','Five cards of the same suit'],['Straight','Tc 9d 8h 7s 6c','Five cards in a row; A-2-3-4-5 is the lowest'],['Three of a Kind','8c 8d 8s Kh 3d','Three cards of the same rank'],['Two Pair','Jh Jc 4s 4d Ac','Two different pairs'],['One Pair','Th Ts 9c 5d 2h','Two cards of the same rank'],['High Card','Ah Jd 8c 6s 3h','No combination; the highest card decides']];
$('#handRankings').innerHTML=rankingExamples.map(([name,cards,note])=>`<li><div class="rankingCards">${cards.split(' ').map(c=>card(c)).join('')}</div><div><strong>${name}</strong><small>${note}</small></div></li>`).join('');
document.addEventListener('click',e=>{if(e.target.closest('#rulesToggle,[data-open-rules]'))$('#rulesDialog').showModal();});
$('#closeRules').onclick=()=>$('#rulesDialog').close();

// Keyboard shortcuts for the acting player: F fold, C check/call, R bet/raise.
document.addEventListener('keydown',e=>{if(document.body.dataset.view!=='table'||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||document.querySelector('dialog[open]'))return;const key=e.key.toLowerCase(),target=key==='f'?'#fold':key==='c'?($('#call').hidden?'#check':'#call'):key==='r'?'#raise':null;if(!target)return;const button=$(target);if(button&&!button.disabled&&!button.hidden){e.preventDefault();button.click();}});
$('#timeBank').onclick=()=>mutate('table/'+tableId+'/timebank',{});
// History and chat drawer.
function setDrawer(open){$('#sidebar').classList.toggle('open',open);$('#drawerToggle').setAttribute('aria-expanded',String(open));}
// Table chat: a small window on the left that never blocks the table; the button shows
// how many messages arrived while it was closed.
function setChat(open){const pop=$('#chatPop');if(!pop)return;pop.hidden=!open;$('#chatFab').setAttribute('aria-expanded',String(open));$('#chatFab').classList.toggle('on',open);if(open){chatSeen=current?.chat?.at(-1)?.id||chatSeen;$('#chatBadge').hidden=true;const log=$('#chatLog');log.scrollTop=log.scrollHeight;}}
$('#chatFab').onclick=()=>setChat($('#chatPop').hidden);$('#chatClose').onclick=()=>setChat(false);
$('#chatPop').addEventListener('keydown',e=>{if(e.key==='Escape'){setChat(false);$('#chatFab').focus();}});
$('#drawerToggle').onclick=()=>setDrawer(!$('#sidebar').classList.contains('open'));$('#drawerClose').onclick=()=>setDrawer(false);
document.querySelectorAll('[data-drawer-tab]').forEach(tab=>tab.onclick=()=>{drawerTab=tab.dataset.drawerTab;document.querySelectorAll('[data-drawer-tab]').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));document.querySelectorAll('[data-drawer-panel]').forEach(p=>p.hidden=p.dataset.drawerPanel!==drawerTab);setDrawer(true);if(drawerTab==='chat')$('#chatInput').focus();});
// The chat is drawn again only when its messages change. Reading the scroll position forces
// the phone to lay out the whole page, so it is read only then, not on every table update.
const CHAT_TIME=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'});
function renderChat(t){const log=$('#chatLog'),hidden=hiddenChat(),mine=profile?.user.username,messages=t.chat||[];const html=(messages.filter(m=>!hidden.includes(m.user)).map(m=>`<p><b>${safe(m.user)}</b><span>${safe(m.text)}</span><time>${CHAT_TIME.format(new Date(m.at))}</time>${m.user!==mine?`<em class="chatTools"><button type="button" data-chat-report="${m.id}" title="Report this message" aria-label="Report this message">⚑</button><button type="button" data-chat-hide="${safe(m.user)}" title="Hide this player's messages" aria-label="Hide this player's messages">🔇</button></em>`:''}</p>`).join('')+(hidden.length?`<button type="button" class="chatShow" data-chat-show>${hidden.length} hidden · show again</button>`:'')||'<p class="muted">No messages yet. Say hello to the table!</p>');if(markupCache.get(log)!==html){const atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<30;setMarkup(log,html);if(atBottom)log.scrollTop=log.scrollHeight;}const latest=messages.at(-1)?.id||0,visible=!$('#chatPop').hidden;if(visible)chatSeen=latest;const unread=messages.filter(m=>m.id>chatSeen).length;$('#chatBadge').hidden=!unread;$('#chatBadge').textContent=unread>9?'9+':String(unread);}
function hiddenChat(){try{return JSON.parse(localStorage.getItem('klorChatHidden')||'[]');}catch{return [];}}
function setHiddenChat(list){try{localStorage.setItem('klorChatHidden',JSON.stringify(list));}catch{}if(current)renderChat(current);}
$('#chatLog').addEventListener('click',async e=>{const r=e.target.closest('[data-chat-report]'),h=e.target.closest('[data-chat-hide]');if(r){try{await api('table/'+tableId+'/report',{message:Number(r.dataset.chatReport)});toast('Thanks. Your report was sent.');}catch(err){toast(err.message);}}else if(h)setHiddenChat([...hiddenChat(),h.dataset.chatHide]);else if(e.target.closest('[data-chat-show]'))setHiddenChat([]);});
async function sendChat(text){if(!text.trim()||!tableId)return;try{await api('table/'+tableId+'/chat',{text});$('#chatInput').value='';await tableRefresh();const log=$('#chatLog');log.scrollTop=log.scrollHeight;}catch(e){toast(e.message);}}
$('#chatForm').onsubmit=e=>{e.preventDefault();sendChat($('#chatInput').value);};
document.querySelector('.quickChat').onclick=e=>{const b=e.target.closest('[data-chat]');if(b)sendChat(b.dataset.chat);};
document.addEventListener('click',e=>{const menu=document.querySelector('.moreMenu');if(menu?.open&&!menu.contains(e.target))menu.open=false;if(e.target.closest('.moreList button'))setTimeout(()=>{menu.open=false;},0);});

// During an all-in runout follow the server's street-by-street reveal closely.
setInterval(()=>{if(current?.runout&&!document.hidden)tableRefresh();},450);


// Keep the phone screen awake while a table is open.
let wakeLock=null;const keepAwake=async()=>{if(!TABLE_MODE||document.hidden||wakeLock||!navigator.wakeLock)return;try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch{}};
keepAwake();document.addEventListener('visibilitychange',keepAwake);document.addEventListener('pointerdown',keepAwake,{once:true});

// ---- Session end, idle sign-out and password change ----
// Grand opening: until the launch time the visitor sees the countdown, then the home page
// comes back by itself. The server's clock decides, so a wrong clock on the device does not matter.
let launchTimer=null;
async function checkLaunch(){try{const r=await fetch('/api/public/launch').then(x=>x.json()),offset=r.now-Date.now();if(!(r.at>r.now))return;
 const root=document.documentElement,box=document.querySelector('.opSparks');root.classList.add('preLaunch');
 if(box&&!box.childElementCount)box.innerHTML=Array.from({length:34},()=>'<i style="left:'+(Math.random()*100).toFixed(1)+'%;--s:'+(2+Math.random()*4).toFixed(1)+'px;--d:'+(9+Math.random()*12).toFixed(1)+'s;--w:-'+(Math.random()*20).toFixed(1)+'s;--x:'+((Math.random()-.5)*120).toFixed(0)+'px"></i>').join('');
 const shown={};const tick=()=>{const left=Math.max(0,r.at-(Date.now()+offset));if(!left){clearInterval(launchTimer);root.classList.remove('preLaunch');return;}
  const s=Math.floor(left/1000),v={d:Math.floor(s/86400),h:Math.floor(s/3600)%24,m:Math.floor(s/60)%60,s:s%60};
  for(const [k,n] of Object.entries(v)){const t=String(n).padStart(2,'0');if(shown[k]===t)continue;shown[k]=t;const el=document.querySelector('.opNum[data-unit="'+k+'"]');if(!el)continue;el.textContent=t;el.classList.remove('tick');void el.offsetWidth;el.classList.add('tick');}};
 tick();clearInterval(launchTimer);launchTimer=setInterval(tick,250);}catch{}}
function sessionEnded(message){if(!token)return;stopRakeStream?.();stopInspect();stopTableStream();clearPlayerAlerts();token='';profile=null;tableId=null;current=null;try{sessionStorage.removeItem('pokerToken');}catch{}document.documentElement.classList.remove('hasSession');if(typeof TABLE_MODE!=='undefined'&&TABLE_MODE)leaveTableTab();for(const id of ['#rebuyDialog','#chipDialog','#rulesDialog'])if($(id)?.open)$(id).close();try{document.body.dataset.view='login';document.body.classList.remove('tableTab');$('.game').hidden=true;$('#lobby').hidden=true;if(new URLSearchParams(location.search).get('table'))history.replaceState({},'','/');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}catch{}$('#app').hidden=true;$('#login').hidden=false;$('#dashboard').hidden=true;$('#password').value='';wipePage(message);}
// Signed in but untouched for 20 minutes outside a table: sign out.
const IDLE_SIGNOUT_MS=20*60000;let lastInput=Date.now();for(const type of ['pointerdown','keydown','touchstart','wheel'])addEventListener(type,()=>{lastInput=Date.now();},{passive:true,capture:true});
setInterval(async()=>{if(!token||!profile||Date.now()-lastInput<IDLE_SIGNOUT_MS)return;if(profile.seatedTableId)return;try{await api('logout',{});}catch{}sessionEnded('You were signed out automatically after 20 minutes of inactivity.');},30000);
$('#loginForm').addEventListener('submit',()=>{const n=$('#loginNotice');if(n)n.hidden=true;},{capture:true});
// Why the last session ended (shown once, after the page was loaded again).
try{const n=sessionStorage.getItem('loginNote');if(n){sessionStorage.removeItem('loginNote');const el=$('#loginNotice');if(el){el.textContent=n;el.hidden=false;}openAuth?.('login');}}catch{}
$('#passwordForm').onsubmit=async e=>{e.preventDefault();const next=$('#newPass').value;if(next!==$('#newPass2').value)return toast('The new passwords do not match');try{await api('password',{current:$('#curPass').value,next});e.target.reset();toast('Password changed. Your other sessions were closed.');}catch(err){toast(err.message);}};

// ---- Live table stream (server push); polling stays as a fallback ----
let tableStream=null,streamTable=null,streamSeen=0,streamRetry=0;
function stopTableStream(){tableStream?.abort();tableStream=null;streamTable=null;}
// The live connection stays open while the tab is in the background: switching tabs
// never makes a player "away". Only closing the page (or losing the network) does.
function syncTableStream(){const want=token&&profile?.user.role==='USER'&&tableId?String(tableId):null;if(want===streamTable&&tableStream)return;stopTableStream();if(want&&Date.now()>=streamRetry)startTableStream(want);}
async function startTableStream(id){const controller=new AbortController(),session=token;tableStream=controller;streamTable=id;
 try{const response=await fetch('/api/table/'+encodeURIComponent(id)+'/stream',{headers:{Authorization:'Bearer '+session},signal:controller.signal});
  if(response.status===401){const d=await response.json().catch(()=>({}));sessionEnded(d.error||'Your session has ended. Please sign in again.');return;}
  if(!response.ok||!response.headers.get('content-type')?.includes('text/event-stream'))throw Error('stream');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
  while(!controller.signal.aborted){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let cut;
   while((cut=buffer.indexOf('\n\n'))>=0){const chunk=buffer.slice(0,cut);buffer=buffer.slice(cut+2);streamSeen=Date.now();const data=chunk.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('');if(data&&token===session){try{await applyTable(JSON.parse(data));}catch{}}}}
 }catch{}finally{if(tableStream===controller){tableStream=null;streamTable=null;if(!controller.signal.aborted)streamRetry=Date.now()+2000;}}}
// A hidden screen is not a present player: the stream closes and the table is
// no longer polled, so after AWAY_MS the server sits the player out instead of
// taking blinds. Coming back reconnects at once and resumes play.
document.addEventListener('visibilitychange',()=>{syncTableStream();if(document.hidden)visuals.silence();else tableRefresh();});

// ---- Center: live inspection of every table (all hole cards, win chances) ----
let inspectStream=null,inspectRetry=null,inspectData=null;
function stopInspect(){clearTimeout(inspectRetry);inspectRetry=null;inspectStream?.abort();inspectStream=null;}
async function startInspect(){if(inspectStream||!token||profile?.user.role!=='CENTER')return;clearTimeout(inspectRetry);const controller=new AbortController(),session=token;inspectStream=controller;$('#inspectStatus').textContent='Duke u lidhur…';
 try{const response=await fetch('/api/inspect/stream',{headers:{Authorization:'Bearer '+session},signal:controller.signal});
  if(response.status===401){const d=await response.json().catch(()=>({}));sessionEnded(d.error||'Your session has ended. Please sign in again.');return;}
  if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Connection failed');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
  while(!controller.signal.aborted){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let cut;
   while((cut=buffer.indexOf('\n\n'))>=0){const chunk=buffer.slice(0,cut);buffer=buffer.slice(cut+2);const data=chunk.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('');if(data){inspectData=JSON.parse(data);inspectData.clock=Date.now()-inspectData.serverNow;renderInspect();}}}
 }catch(err){if(!controller.signal.aborted)$('#inspectStatus').textContent='Connection lost · reconnecting…';}
 finally{if(inspectStream===controller){inspectStream=null;if(!controller.signal.aborted&&panelPage==='inspect')inspectRetry=setTimeout(startInspect,2000);}}}
const inspectPhase={waiting:'Waiting',preflop:'Preflop',flop:'Flop',turn:'Turn',river:'River',finished:'Finished'};
function renderInspect(){const d=inspectData;if(!d)return;const activeOnly=$('#inspectActiveOnly').checked,playing=t=>['preflop','flop','turn','river'].includes(t.phase);
 const tables=d.tables.filter(t=>!activeOnly||t.seats.some(Boolean));const seated=d.tables.reduce((n,t)=>n+t.seats.filter(Boolean).length,0),inPlay=d.tables.reduce((n,t)=>n+t.seats.reduce((m,s)=>m+(s?s.stack+(playing(t)?s.committed:0):0),0),0),live=d.tables.filter(playing).length;
 $('#inspectStatus').innerHTML='<span class="liveDot"></span> Live · updated '+new Date().toLocaleTimeString('en-GB');
 $('#inspectStats').innerHTML=[['Tables',d.tables.length],['Hands in play',live],['Players seated',seated],['On tables',fmt(inPlay)]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('');
 const alerts=d.tables.flatMap(t=>(t.alerts||[]).map(a=>({...a,table:t.name})));$('#inspectAlerts').hidden=!alerts.length;
 $('#inspectAlerts').innerHTML=alerts.map(a=>'<p>⚠ <b>'+safe(a.table)+'</b>: '+a.names.map(safe).join(', ')+' are playing from the same IP address ('+safe(a.ip)+')</p>').join('');
 $('#inspectTables').innerHTML=tables.length?tables.map(t=>{const now=Date.now()-d.clock,left=t.deadline?Math.max(0,Math.ceil((t.deadline-now)/1000)):null,flagged=new Set((t.alerts||[]).flatMap(a=>a.names));
  const seats=t.seats.map((s,i)=>s?'<div class="iSeat'+(t.turn===i?' turn':'')+(s.folded?' folded':'')+(s.sittingOut?' out':'')+(t.result?.winnerIds?.includes(s.userId)?' won':'')+'">'
   +'<div class="iWho"><b>'+safe(s.username)+(s.bot?'<i class="iTag bot">BOT</i>':'')+(i===t.button?'<i class="iTag">D</i>':'')+(i===t.sbPos&&playing(t)?'<i class="iTag">SB</i>':'')+(i===t.bbPos&&playing(t)?'<i class="iTag">BB</i>':'')+(flagged.has(s.username)?'<i class="iTag warn">IP</i>':'')+'</b><small>'+(s.online?'● ':'○ ')+safe(s.ip||'—')+'</small></div>'
   +'<div class="iCards">'+(s.cards.length?s.cards.map(c=>renderCard(c)).join(''):'<span class="iSlot"></span><span class="iSlot"></span>')+'</div>'
   +'<div class="iNums"><strong>'+fmt(s.stack)+'</strong><small>'+(playing(t)&&s.committed?'in pot '+fmt(s.committed):s.sittingOut?'sitting out':'')+'</small></div>'
   +'<div class="iInfo">'+(playing(t)&&s.inHand&&!s.folded?'<div class="iEq">'+(s.equity!=null?'<span style="width:'+s.equity+'%"></span><em>'+s.equity.toFixed(1)+'%</em>':'<em>…</em>')+'</div>':'')+'<small>'+[s.made,s.lastAction?s.lastAction.type+(s.lastAction.amount?' '+fmt(s.lastAction.amount):''):'',t.result?.payments?.[s.userId]?'+'+fmt(t.result.payments[s.userId]):''].filter(Boolean).map(safe).join(' · ')+'</small></div>'
   +'</div>':'').join('');
  return '<article class="iTable"><header><div><h3>'+safe(t.name)+'</h3><small><b class="gameTag '+(t.game==='omaha'?'omaha':'')+'">'+gameInfo(t.game).short+'</b> Blinds '+fmt(t.sb)+'/'+fmt(t.bb)+' · Hand #'+t.hand+'</small></div><span class="iPhase '+t.phase+'">'+(inspectPhase[t.phase]||t.phase)+(left!=null?' · '+left+'s':'')+'</span></header>'
   +'<div class="iBoard">'+[0,1,2,3,4].map(k=>t.board[k]?renderCard(t.board[k]):'<span class="iSlot"></span>').join('')+'<div class="iPot"><small>Pot</small><strong>'+fmt(t.pot)+'</strong>'+(t.result?.rake?'<small>rake '+fmt(t.result.rake)+'</small>':'')+'</div></div>'
   +'<div class="iSeats">'+(seats||'<p class="muted">No players seated.</p>')+'</div>'
   +'<details class="iLog"><summary>Latest events</summary>'+t.events.map(e=>'<p><time>'+new Date(e.at).toLocaleTimeString('en-GB')+'</time> '+safe(e.text)+'</p>').join('')+'</details></article>';}).join(''):'<article class="surface"><p class="muted">No tables with players right now.</p></article>';}
$('#inspectActiveOnly').onchange=renderInspect;
setInterval(()=>{if(panelPage==='inspect'&&inspectData&&!document.hidden)renderInspect();},1000);
document.addEventListener('visibilitychange',()=>{if(panelPage!=='inspect'||profile?.user.role!=='CENTER')return;if(document.hidden)stopInspect();else startInspect();});

// A tab left open can outlive its server session while background polling is
// throttled. The instant it regains focus we re-check the session; a 401 routes
// through api() -> sessionEnded(), so a dead session can never keep a live UI.
let revalidating=false;
async function revalidateSession(){if(!token||!profile||revalidating)return;revalidating=true;try{await refreshProfile();}catch{}finally{revalidating=false;}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)revalidateSession();});
addEventListener('focus',revalidateSession);addEventListener('pageshow',revalidateSession);

window.visualViewport?.addEventListener('resize',layoutTable);// Some browsers (notably iOS Safari) report the new size late after a rotation
// or a fullscreen change, so the layout is measured again a moment later too.
for(const ev of ['orientationchange','fullscreenchange'])(ev==='fullscreenchange'?document:window).addEventListener(ev,()=>{for(const ms of [100,350,800])setTimeout(layoutTable,ms);});

// ---- Table colour: presets, a custom colour and a live preview ----
function setTableColor(hex){$('#tableColor').value=hex;$('#tableColorPreview').setAttribute('style',paletteStyle(hex));document.querySelectorAll('#tableSwatches button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===hex)));}
$('#tableSwatches').innerHTML=TABLE_COLORS.map(([hex,name])=>`<button type="button" class="swatch" data-color="${hex}" title="${name}" aria-label="${name}" style="${paletteStyle(hex)}"><i></i><span>${name}</span></button>`).join('');
$('#tableSwatches').onclick=e=>{const b=e.target.closest('[data-color]');if(b)setTableColor(b.dataset.color);};
$('#tableColor').oninput=e=>setTableColor(e.target.value);
setTableColor(TABLE_COLORS[0][0]);
// Recolour an existing table from the list.
$('#managedTables').addEventListener('change',async e=>{const i=e.target.closest('[data-color-table]');if(!i)return;try{await api('tables/color',{id:i.dataset.colorTable,color:i.value});await refreshProfile();await loadDashboard();toast('Table colour changed');}catch(err){toast(err.message);}});

// ---- Revenue report: how much, from whom and how, with date filters ----
const revTz='Europe/Tirane',revDay=d=>new Intl.DateTimeFormat('en-CA',{timeZone:revTz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const revAdd=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
const revRoleNames={BOTS:'House',CENTER:'Center',ADMIN:'Admin',AGENT:'Agent',USER:'Player',LEGACY:'Archive'};
const revChildLabel={CENTER:'admins',ADMIN:'managers',MANAGER:'agents',AGENT:'players'};
// Only the latest request is shown, even if replies arrive out of order.
let revSeq=0;
let revState={preset:'30',from:null,to:null,scope:null},revData=null,revTimer=null;
function revPreset(p){const t=revDay(new Date());const y=t.slice(0,4),m=t.slice(0,7);
 if(p==='today')return [t,t];if(p==='yesterday'){const d=revAdd(t,-1);return [d,d];}if(p==='7')return [revAdd(t,-6),t];if(p==='30')return [revAdd(t,-29),t];
 if(p==='month')return [m+'-01',t];if(p==='lastMonth'){const last=revAdd(m+'-01',-1);return [last.slice(0,7)+'-01',last];}if(p==='year')return [y+'-01-01',t];return ['all',t];}
function revDelta(cur,prev){if(!prev)return cur?'<em class="up">new</em>':'<em>—</em>';const d=Math.round((cur-prev)/prev*1000)/10;return '<em class="'+(d>=0?'up':'down')+'">'+(d>=0?'▲ ':'▼ ')+Math.abs(d)+'%</em>';}
async function loadRevenue(){if(!profile||profile.user.role==='USER')return;
 if(revState.preset){const [f,t]=revPreset(revState.preset);revState.from=f;revState.to=t;}
 $('#revStatus').textContent='Loading…';
 const seq=++revSeq;try{const data=await api('revenue',{from:revState.from,to:revState.to,scope:revState.scope||undefined,includeBots:botRakeOn()});if(seq!==revSeq)return;revData=data;revState.from=revData.from;revState.to=revData.to;$('#revFrom').value=revData.from;$('#revTo').value=revData.to;renderRevenue();$('#revStatus').textContent='Updated '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false});}
 catch(err){$('#revStatus').textContent=err.message;if(revState.scope){revState.scope=null;}}
 clearInterval(revTimer);revTimer=setInterval(()=>{if(panelPage==='revenue'&&!document.hidden&&revState.to===revDay(new Date()))loadRevenue();},30000);}
function renderRevenue(){const d=revData;if(!d)return;$('#revBotsNote').textContent=d.totals.botRake?(d.totals.includeBots?'incl. '+fmt(d.totals.botRake)+' from bots':fmt(d.totals.botRake)+' from bots not shown'):'';
 document.querySelectorAll('#revPresets button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset===revState.preset)));
 $('#revPath').innerHTML=d.path.map((p,i)=>(i?'<span>›</span>':'')+(i<d.path.length-1?'<button type="button" data-scope="'+safe(p.id)+'">':'<b>')+'<small>'+revRoleNames[p.role]+'</small> '+safe(p.username)+(i<d.path.length-1?'</button>':'</b>')).join('');
 const fmtD=s=>s.split('-').reverse().join('.'),range=fmtD(d.from)+' – '+fmtD(d.to);
 const own=d.root.id===profile.user.id;
 const k=[['Rake generated',fmt(d.totals.rake),revDelta(d.totals.rake,d.previous.rake)+'<small>compared with '+fmtD(d.previous.from)+' – '+fmtD(d.previous.to)+' ('+fmt(d.previous.rake)+')</small>'],
  [own?'Your earnings':d.root.username+'\'s earnings',fmt(d.totals.earned),revDelta(d.totals.earned,d.previous.earned)+'<small>'+(d.root.role==='CENTER'?'rake after network commissions':(d.root.share??0)+'% share of the network rake')+'</small>'],
  ...(d.root.role!=='AGENT'?[['Network commissions',fmt(d.totals.paidToNetwork),'<small>'+(d.root.role==='CENTER'?'paid to admins and agents':'paid to agents')+'</small>']]:[]),
  ['Hands with rake',d.totals.hands.toLocaleString('en-US'),revDelta(d.totals.hands,d.previous.hands)],
  ['Contributing players',d.totals.players,'<small>players who paid rake</small>'],
  ['Average rake / hand',fmt(d.totals.avgPerHand),'<small>'+d.totals.tables+' active tables</small>']];
 $('#revKpis').innerHTML=k.map(([l,v,s])=>'<div class="statCard revKpi"><small>'+l+'</small><strong>'+v+'</strong><div>'+s+'</div></div>').join('');
 // chart
 $('#revChartTitle').textContent=d.bucket==='month'?'Revenue by month':'Revenue by day';$('#revChartNote').textContent=range+' · '+(d.root.role==='CENTER'?'rake received by the center':'rake generated by '+d.root.username+'\'s network');
 const s=d.series,max=Math.max(...s.map(x=>x.rake),0.01),W=Math.max(s.length*22,320),H=180,bw=W/s.length,every=Math.ceil(s.length/12);
 const label=x=>d.bucket==='month'?x.key.slice(5)+'/'+x.key.slice(2,4):x.key.slice(8)+'.'+x.key.slice(5,7);
 $('#revChart').innerHTML='<svg viewBox="0 0 '+W+' '+(H+24)+'" preserveAspectRatio="none" role="img" aria-label="Revenue chart">'+[.25,.5,.75,1].map(f=>'<line x1="0" x2="'+W+'" y1="'+(H-H*f)+'" y2="'+(H-H*f)+'" class="grid"/>').join('')+s.map((x,i)=>{const h=Math.max(x.rake?2:0,x.rake/max*(H-8));return '<g><rect x="'+(i*bw+bw*.15)+'" y="'+(H-h)+'" width="'+(bw*.7)+'" height="'+h+'" rx="3"><title>'+(d.bucket==='month'?x.key:fmtD(x.key))+': '+fmt(x.rake)+' · '+x.hands+' hands</title></rect>'+(i%every===0?'<text x="'+(i*bw+bw/2)+'" y="'+(H+16)+'">'+label(x)+'</text>':'')+'</g>';}).join('')+'</svg><div class="revMax">max. '+fmt(max)+'</div>';
 // who
 $('#revChildNote').textContent=d.byChild.length?'Split by '+d.root.username+'\'s '+(revChildLabel[d.root.role]||'members')+(d.root.role!=='AGENT'?' · click to open their network':''):'';
 $('#revChildren').innerHTML=d.byChild.length?d.byChild.map(c=>'<div class="revRow'+(c.id&&c.role!=='USER'&&c.role!=='LEGACY'?' drill" data-scope="'+safe(c.id)+'" role="button" tabindex="0':'')+'"><div class="revWho"><b>'+safe(c.username)+'</b><small><i class="roleTag">'+revRoleNames[c.role]+(c.sharePct!=null?' · '+c.sharePct+'%':'')+'</i> '+c.hands+' hands'+(c.role!=='USER'&&c.role!=='LEGACY'?' · '+c.players+' players':'')+(c.earned?' · branch commission '+fmt(c.earned):'')+'</small></div><div class="revBar"><span style="width:'+c.share+'%"></span></div><div class="revAmt"><b>'+fmt(c.rake)+'</b><small>'+c.share+'%</small></div></div>').join(''):'<p class="muted">No members at this level.</p>';
 // how
 $('#revTables').innerHTML=d.byTable.length?d.byTable.map(t=>'<div class="revRow"><div class="revWho"><b><i class="dot" style="background:'+safe(t.color||'#1f9d6b')+'"></i>'+safe(t.name)+'</b><small>Blinds '+fmt(t.sb)+'/'+fmt(t.bb)+' · '+t.hands+' hands · '+fmt(t.hands?t.rake/t.hands:0)+'/hand</small></div><div class="revBar"><span style="width:'+t.share+'%"></span></div><div class="revAmt"><b>'+fmt(t.rake)+'</b><small>'+t.share+'%</small></div></div>').join(''):'<p class="muted">No hands with rake in this period.</p>';
 const hm=Math.max(...d.hours.map(h=>h.rake),0.01);
 $('#revHours').innerHTML=d.hours.map(h=>'<div class="hr" title="'+String(h.hour).padStart(2,'0')+':00 – '+fmt(h.rake)+' · '+h.hands+' hands"><span style="height:'+Math.max(h.rake?4:0,h.rake/hm*100)+'%"></span><small>'+(h.hour%3===0?String(h.hour).padStart(2,'0'):'')+'</small></div>').join('');
 renderRevenuePlayers();
 $('#revRecent').innerHTML=d.recent.length?d.recent.map(r=>'<tr><td>'+new Date(r.time).toLocaleString('en-GB',{timeZone:revTz,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})+'</td><td>'+safe(r.table)+'</td><td>#'+(r.hand??'—')+'</td><td class="wrap">'+r.parts.map(p=>(p.player?safe(p.player):'archive')+' <b>'+fmt(p.amount)+'</b>').join(' · ')+'</td><td class="number">'+fmt(r.amount)+'</td></tr>').join(''):'<tr><td colspan="5" class="muted">No hands with rake in this period.</td></tr>';
}
function renderRevenuePlayers(){const q=($('#revSearch').value||'').trim().toLowerCase(),list=(revData?.byPlayer||[]).filter(p=>!q||[p.username,p.agent,p.manager,p.admin].some(x=>(x||'').toLowerCase().includes(q)));
 $('#revPlayers').innerHTML=list.length?list.map((p,i)=>'<tr><td>'+(i+1)+'</td><td><b>'+safe(p.username)+'</b></td><td>'+safe(p.agent||'—')+'</td><td>'+safe(p.manager||'—')+'</td><td>'+safe(p.admin||'—')+'</td><td class="number">'+p.hands+'</td><td class="number">'+fmt(p.rake)+'</td><td class="number">'+p.share+'%</td></tr>').join(''):'<tr><td colspan="7" class="muted">'+(q?'No results.':'No player paid rake in this period.')+'</td></tr>';}
$('#revPresets').onclick=e=>{const b=e.target.closest('[data-preset]');if(!b)return;revState.preset=b.dataset.preset;loadRevenue();};
$('#revRange').onsubmit=e=>{e.preventDefault();revState.preset=null;revState.from=$('#revFrom').value;revState.to=$('#revTo').value;loadRevenue();};
$('#revSearch').oninput=renderRevenuePlayers;
const revDrill=e=>{const b=e.target.closest('[data-scope]');if(!b||(e.type==='keydown'&&e.key!=='Enter'))return;revState.scope=b.dataset.scope===profile.user.id?null:b.dataset.scope;loadRevenue();};
for(const id of ['#revChildren','#revPath']){$(id).addEventListener('click',revDrill);$(id).addEventListener('keydown',revDrill);}
$('#revExport').onclick=async()=>{try{$('#revStatus').textContent='Preparing the file…';const r=await api('revenue',{from:revState.from,to:revState.to,scope:revState.scope||undefined,detail:true});
 const esc=v=>{const s=String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const lines=[['Date','Time','Table','Hand','Player','Agent','Manager','Admin','Rake (€)'].join(';'),...r.rows.map(x=>{const dt=new Date(x.time);return [revDay(dt).split('-').reverse().join('.'),dt.toLocaleTimeString('en-GB',{timeZone:revTz,hour12:false}),x.table,x.hand??'',x.player,x.agent||'',x.manager||'',x.admin||'',String(x.amount.toFixed(2)).replace('.',',')].map(esc).join(';');}),'',['Total','','','','','','',String(r.rows.reduce((n,x)=>n+x.amount,0).toFixed(2)).replace('.',',')].join(';')];
 const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='suprem-revenue-'+r.root.username+'-'+r.from+'_'+r.to+'.csv';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 $('#revStatus').textContent=r.rows.length+' rows exported';}catch(err){$('#revStatus').textContent=err.message;}};

// iPhone/iPad: Safari cannot go full screen, but a Home Screen web app opens without
// Safari's bars, so the table gets the whole screen. Shown once, in the lobby.
function iosHint(){try{if(localStorage.getItem('klorA2HS'))return;}catch{}
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),standalone=navigator.standalone||matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
 if(!ios||standalone||$('#a2hs'))return;const b=document.createElement('div');b.id='a2hs';b.className='a2hs';b.setAttribute('role','note');
 b.innerHTML='<div><b>Full screen on iPhone</b><span>Safari does not allow full screen. Tap <i>Share</i> <em>□↑</em> → <i>Add to Home Screen</i> and open Suprem Poker from the icon: the table fills the screen, without Safari\'s bars.</span></div><button type="button" aria-label="Close">✕</button>';
 b.querySelector('button').onclick=()=>{b.remove();try{localStorage.setItem('klorA2HS','1');}catch{}};$('#lobby').prepend(b);}

// ---- Lobby: one responsive list of all tables, with search, filters and sorting ----
// The list is refreshed every few seconds. Rebuilding it whole replaced every button under
// the player's finger (a tap that started on the old button was lost) and made the phone
// lay out the full page again each time. patchMarkup changes only what differs: a status,
// a player count, a button label; everything else stays the same element.
function morphNode(from,to){
 if(from.nodeType!==to.nodeType||from.nodeName!==to.nodeName){from.replaceWith(to.cloneNode(true));return;}
 if(from.nodeType===3||from.nodeType===8){if(from.nodeValue!==to.nodeValue)from.nodeValue=to.nodeValue;return;}
 if(from.nodeType!==1)return;
 for(const {name} of [...from.attributes])if(!to.hasAttribute(name))from.removeAttribute(name);
 for(const {name,value} of [...to.attributes])if(from.getAttribute(name)!==value)from.setAttribute(name,value);
 morphChildren(from,to);}
function morphChildren(from,to){const a=[...from.childNodes],b=[...to.childNodes];
 for(let i=0;i<b.length;i++){if(i<a.length)morphNode(a[i],b[i]);else from.appendChild(b[i].cloneNode(true));}
 for(let i=b.length;i<a.length;i++)a[i].remove();}
function patchMarkup(node,html){if(node.__markup===html)return;node.__markup=html;const tpl=document.createElement('template');tpl.innerHTML=html;if(!node.firstChild){node.replaceChildren(tpl.content);return;}morphChildren(node,tpl.content);}
// Opening order: tables with players first (the fullest on top), then the empty ones by id.
// The order is taken when the lobby opens and kept while the player stays, so rows never
// move under a finger; it is taken again the next time the lobby opens.
let busyRank=new Map();const rankBusy=()=>{busyRank=new Map([...profile.tables].sort((a,b)=>b.players-a.players||(Number(a.id)||0)-(Number(b.id)||0)).map((t,i)=>[t.id,i]));};
let lobbySort={key:'busy',dir:1},lobbyTab='holdem';try{const saved=sessionStorage.getItem('klorLobbyTab');if(['holdem','omaha','tournaments'].includes(saved))lobbyTab=saved;}catch{}
const LOBBY_LIVE=['preflop','flop','turn','river'];
const stakeTier=bb=>bb<=.1?'micro':bb<=.5?'low':bb<=2?'mid':'high';
function renderLobbyList(){if(!profile||!$('#lobbyTables')||$('#lobby').hidden)return;
 const q=($('#lobbySearch')?.value||'').trim().toLowerCase(),size=Number($('#lobbySize')?.value)||0,stake=$('#lobbyStake')?.value||'',hideFull=$('#lobbyHideFull')?.checked,hideEmpty=$('#lobbyHideEmpty')?.checked,game=lobbyTab;
 for(const g of ['holdem','omaha'])document.querySelectorAll('[data-tab-count="'+g+'"]').forEach(n=>n.textContent=profile.tables.filter(t=>(t.game||'holdem')===g).length);
 document.querySelectorAll('[data-lobby-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.lobbyTab===game)));$('.lobbyTools').hidden=game==='tournaments';
 if(game==='tournaments'){$('#lobbyTables').innerHTML='<div class="lobbyList llSoon"><div class="llSoonIcon" aria-hidden="true">🏆</div><h3>Tournaments</h3><p>No tournaments are scheduled right now. Sit & Go and scheduled tournaments will be listed here.</p><button type="button" class="primary" data-lobby-tab="holdem">Play cash tables ↗</button></div>';return;}
 const list=profile.tables.filter(t=>(!q||t.name.toLowerCase().includes(q)||String(t.id).includes(q.replace('#','')))&&(!size||t.size===size)&&(!stake||stakeTier(t.bb)===stake)&&(!hideFull||t.players<t.size)&&(!hideEmpty||t.players>0)&&(t.game||'holdem')===game);
 if(lobbySort.key==='busy'&&!busyRank.size)rankBusy();
 const val={busy:t=>busyRank.has(t.id)?busyRank.get(t.id):1e6+(Number(t.id)||0),id:t=>Number(t.id)||0,name:t=>t.name.toLowerCase(),blinds:t=>t.bb,buyin:t=>t.minBuyin,players:t=>t.players,status:t=>LOBBY_LIVE.includes(t.phase)?1:0};
 list.sort((a,b)=>{const x=val[lobbySort.key](a),y=val[lobbySort.key](b);return ((x>y)-(x<y))*lobbySort.dir||(Number(a.id)-Number(b.id));});
 const mineAt=id=>(profile.myTables||[]).some(x=>x.id===id),canPlay=t=>!(profile.user.balance<=0&&!mineAt(t.id));
 const head=[['id','ID'],['name','Table'],['blinds','Blinds'],['buyin','Buy-in'],['players','Players']];
 const arrow=k=>lobbySort.key===k?(lobbySort.dir>0?' ▲':' ▼'):'';
 patchMarkup($('#lobbyTables'),'<div class="lobbyList" role="table" aria-label="Tables"><div class="llHead" role="row">'+head.map(([k,l])=>'<button type="button" role="columnheader" class="llSort'+(lobbySort.key===k?' on':'')+'" data-sort="'+k+'" aria-sort="'+(lobbySort.key===k?(lobbySort.dir>0?'ascending':'descending'):'none')+'">'+l+arrow(k)+'</button>').join('')+'<span role="columnheader" class="llHeadAct"></span></div>'
  +(list.length?list.map(t=>{const seated=mineAt(t.id),wl=(profile.waitlists||[]).find(w=>w.tableId===t.id),ok=canPlay(t),playing=LOBBY_LIVE.includes(t.phase);
   const seats=Array.from({length:t.size},(_,i)=>'<i'+(i<t.players?' class="on"':'')+'></i>').join('');
   return '<div class="llRow'+(seated?' seated':'')+(ok?'':' locked')+'" role="row"'+(ok?' data-table="'+safe(t.id)+'"':'')+' style="'+paletteStyle(t.color)+'">'
    +'<span class="llId" role="cell">#'+safe(t.id)+'</span>'
    +'<span class="llName" role="cell"><i class="llDot" aria-hidden="true"></i><b>'+safe(t.name)+'</b><b class="gameTag '+(t.game==='omaha'?'omaha':'')+'" title="'+gameInfo(t.game).name+'">'+gameInfo(t.game).short+'</b><b class="gameTag sizeTag">'+(t.size===2?'Heads-up':t.size+'-max')+'</b>'+(seated?'<em>seated here</em>':'')+'</span>'
    +'<span class="llBlinds" role="cell"><small>Blinds</small>'+fmt(t.sb)+' / '+fmt(t.bb)+'</span>'
    +'<span class="llBuyin" role="cell"><small>Buy-in</small>'+fmt(t.minBuyin)+' – '+fmt(t.maxBuyin)+'</span>'
    +'<span class="llPlayers" role="cell"><small>Players</small><span class="llSeats" aria-hidden="true">'+seats+'</span>'+t.players+'/'+t.size+(t.bots?'<i class="botTag" title="'+t.bots+' bot'+(t.bots>1?'s':'')+' at this table">'+t.bots+' BOT</i>':'')+'</span>'
    
    +'<span class="llAct" role="cell">'+(!seated&&t.players>=t.size&&ok?(wl?'<button class="ghostButton llWait on" data-wait="leave" data-wait-table="'+safe(t.id)+'" title="Leave the waiting list">#'+wl.position+' in line ✕</button>':'<button class="ghostButton llWait" data-wait="join" data-wait-table="'+safe(t.id)+'">Wait for a seat'+(t.waiting?' · '+t.waiting:'')+'</button>'):'')+'<button class="primary" '+(ok?'data-table="'+safe(t.id)+'"':'disabled title="Your credit is zero"')+'>'+(seated?'Go to table':t.players>=t.size?'Watch':'Open')+' <span>↗</span></button></span></div>';}).join('')
   :'<p class="llEmpty">'+(profile.tables.some(t=>(t.game||'holdem')===game)?'No table matches your search.':'No '+(game==='omaha'?'Omaha':'Texas Hold’em')+' tables yet.')+'</p>')+'</div>');}
$('#lobbyTables').addEventListener('click',e=>{const s=e.target.closest('[data-sort]');if(!s)return;e.stopPropagation();const k=s.dataset.sort;lobbySort=lobbySort.key===k?{key:k,dir:-lobbySort.dir}:{key:k,dir:k==='players'||k==='status'?-1:1};renderLobbyList();},true);
for(const id of ['#lobbySearch','#lobbySize','#lobbyStake'])$(id).addEventListener('input',renderLobbyList);
// Hide full / Hide empty: remembered on this device, applied on every lobby refresh.
for(const id of ['lobbyHideFull','lobbyHideEmpty']){const box=$('#'+id);try{box.checked=localStorage.getItem('klor_'+id)==='1';}catch{}
 box.addEventListener('change',()=>{try{localStorage.setItem('klor_'+id,box.checked?'1':'0');}catch{}renderLobbyList();});}
// Lobby tabs: Texas Hold'em, Omaha and Tournaments (remembered for this browser tab).
$('#lobby').addEventListener('click',e=>{const b=e.target.closest('[data-lobby-tab]');if(!b)return;lobbyTab=b.dataset.lobbyTab;try{sessionStorage.setItem('klorLobbyTab',lobbyTab);}catch{}renderLobbyList();});

// ---- Centre: money check and updates without cutting a hand ----
let serverTimer=null;
function renderServerCard(s){clearTimeout(serverTimer);const m=s.money;
 $('#moneyStatus').innerHTML=m.ok?'<b class="statusOnline">● Money check OK</b> · '+fmt(m.total)+' in wallets, at the tables and in withdrawals waiting. Checked every minute.':'<b class="statusBlocked">● Money check failed</b> · the total changed by '+fmt(m.mismatch.difference)+' on '+new Date(m.mismatch.at).toLocaleString('en-GB')+'. Nothing was changed automatically. Check the activity log and the credit history first.';
 $('#moneyAccept').hidden=m.ok;
 $('#maintStatus').textContent=!s.on?'Hands run normally. Before a Redeploy, press the button: new hands stop and the running ones finish.':s.live?'No new hands start. '+s.live+(s.live>1?' hands are':' hand is')+' still being played…':'Safe to Redeploy now: no hand is running. Players keep their seats and chips.';
 $('#maintToggle').textContent=s.on?'Cancel and resume hands':'Prepare for an update';$('#maintToggle').className=s.on?'ghostButton':'primary';
 if(s.on&&!$('#serverCard').hidden)serverTimer=setTimeout(loadServerCard,3000);}
async function loadServerCard(){try{renderServerCard(await api('maintenance/status'));}catch(err){toast(err.message);}}
$('#maintToggle').onclick=async()=>{try{const on=$('#maintToggle').textContent.startsWith('Prepare');renderServerCard(await api('maintenance',{on}));toast(on?'New hands are stopped':'Hands run normally again');}catch(err){toast(err.message);}};
$('#moneyAccept').onclick=async()=>{if(!confirm('Accept the current total as correct? Do this only after you have checked what changed.'))return;try{renderServerCard(await api('money/accept'));loadAlerts();}catch(err){toast(err.message);}};
// ---- Centre: the agent who receives every new player ----
async function loadSignupAgent(){try{const r=await api('signup/agents'),s=$('#signupAgent');s.innerHTML='<option value="">Choose an agent</option>'+r.agents.map(a=>'<option value="'+safe(a.id)+'">'+safe(a.username)+'</option>').join('');s.value=r.agentId||'';$('#signupStatus').textContent=!r.agentId?'Registration is closed until you choose an agent.':!r.mail?'Registration cannot send email yet: set SMTP_USER and SMTP_PASS on the server (a Gmail address with an app password, or the support mailbox).':'Registration is open. New players go to this agent.';}catch(err){toast(err.message);}}
$('#signupAgent').onchange=async e=>{if(!e.target.value)return loadSignupAgent();try{await api('signup/agent',{id:e.target.value});toast('New players now go to this agent');}catch(err){toast(err.message);}loadSignupAgent();};
// ---- Center: hand history (every hand, all cards and actions) ----
let handsList=[],handsSeq=0;
const suitsTxt={s:'♠',h:'♥',d:'♦',c:'♣'},cardTxt=c=>(c[0]==='T'?'10':c[0])+suitsTxt[c[1]];
const cardsHtml=cards=>'<span class="hCards">'+(cards||[]).map(c=>'<b class="'+('hd'.includes(c[1])?'red':'')+'">'+cardTxt(c)+'</b>').join('')+'</span>';
function handQuery(){const day=v=>v?new Date(v+'T00:00:00').getTime():undefined;return {table:$('#hfTable').value||undefined,player:$('#hfPlayer').value.trim()||undefined,from:day($('#hfFrom').value),to:$('#hfTo').value?day($('#hfTo').value)+86400000-1:undefined};}
async function loadHands(more=false){if(profile?.user.role!=='CENTER')return;
 const sel=$('#hfTable'),keep=sel.value;sel.innerHTML='<option value="">All tables</option>'+profile.tables.map(t=>'<option value="'+safe(t.id)+'">'+safe(t.name)+(gameInfo(t.game).short?' · '+gameInfo(t.game).short:'')+'</option>').join('');sel.value=keep;
 const seq=++handsSeq;$('#hfStatus').textContent='Loading…';
 try{const r=await api('hands',{...handQuery(),before:more&&handsList.length?handsList.at(-1).id:undefined,limit:50});if(seq!==handsSeq)return;handsList=more?handsList.concat(r.hands):r.hands;
  $('#hfTotal').textContent=(r.total||0).toLocaleString('en-US')+' HANDS STORED';$('#handMore').hidden=!r.more;$('#hfStatus').textContent=handsList.length?handsList.length+' shown':'';
  $('#handRows').innerHTML=handsList.length?handsList.map(h=>'<tr class="handRow" data-hand="'+h.id+'" tabindex="0"><td class="muted">'+h.id+'</td><td>'+new Date(h.at).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</td><td><b class="gameTag '+(h.game==='omaha'?'omaha':'')+'">'+gameInfo(h.game).short+'</b>'+safe(h.table)+'</td><td>#'+h.hand+'</td><td class="wrap">'+h.players.map(n=>safe(n)+((h.bots||[]).includes(n)?'<i class="botTag">BOT</i>':'')).join(', ')+'</td><td>'+(h.board.length?cardsHtml(h.board):'<span class="muted">—</span>')+'</td><td>'+(h.winners||[]).map(safe).join(' & ')+'</td><td class="number">'+fmt(h.pot)+'</td><td class="number">'+fmt(h.rake)+'</td></tr>').join(''):'<tr><td colspan="9" class="emptyState"><strong>No hands found.</strong><p>Hands appear here as soon as they are played.</p></td></tr>';
 }catch(err){$('#hfStatus').textContent=err.message;}}
$('#handFilter').onsubmit=e=>{e.preventDefault();loadHands();};
$('#handMore').onclick=()=>loadHands(true);
const streetName={preflop:'PRE-FLOP',flop:'FLOP',turn:'TURN',river:'RIVER'};
function handText(h){const g=gameInfo(h.game),L=[];
 L.push('Suprem Poker Hand #'+h.id+' · '+h.table+' (table #'+h.tableId+', hand #'+h.hand+')');
 L.push(g.name+' · Blinds €'+h.sb.toFixed(2)+'/€'+h.bb.toFixed(2)+' · Rake '+h.rakePercent+'% · '+new Date(h.startedAt).toLocaleString('en-GB'));
 L.push('Seat '+h.button+' is the button');
 for(const p of h.players)L.push('Seat '+p.seat+': '+p.username+(p.bot?' (bot)':'')+' (€'+p.stack.toFixed(2)+') ['+p.cards.map(cardTxt).join(' ')+']');
 let street='';
 for(const a of h.actions){if(a.street!==street&&a.type!=='BOARD'){street=a.street;if(street==='preflop')L.push('*** '+streetName[street]+' ***');}
  if(a.type==='BOARD'){street=a.street;L.push('*** '+streetName[a.street]+' *** ['+a.board.map(cardTxt).join(' ')+']');continue;}
  const amt=a.amount!=null?' €'+a.amount.toFixed(2):'',to=a.to!=null?' to €'+a.to.toFixed(2):'';
  const verb={SB:'posts small blind',BB:'posts big blind',POST:'posts a big blind to join',FOLD:'folds','AUTO-FOLD':'folds (timed out)',CHECK:'checks','AUTO-CHECK':'checks (timed out)',CALL:'calls',BET:'bets',RAISE:'raises'}[a.type]||a.type.toLowerCase();
  L.push(a.username+': '+verb+(a.type==='RAISE'?amt.replace(' €',' by €')+to:amt)+(a.allIn?' and is all-in':'')+(a.left?' (left the table)':''));}
 if(h.showdown){L.push('*** SHOWDOWN ***');for(const s of h.shown)L.push(s.username+': shows ['+s.cards.map(cardTxt).join(' ')+'] · '+s.rank);for(const p of h.players)if(!p.folded&&!h.shown.some(s=>s.username===p.username))L.push(p.username+': mucks');}
 L.push('*** SUMMARY ***');L.push('Total pot €'+h.pot.toFixed(2)+' · Rake €'+h.rake.toFixed(2)+(h.board.length?' · Board ['+h.board.map(cardTxt).join(' ')+']':''));
 h.pots.forEach((p,i)=>L.push((p.refunded?'Uncalled bet €'+p.amount.toFixed(2)+' returned to ':(i?'Side pot':'Main pot')+' €'+p.amount.toFixed(2)+' won by ')+p.winners.join(' & ')));
 for(const p of h.players)L.push('Seat '+p.seat+': '+p.username+' · €'+p.stack.toFixed(2)+' → €'+p.end.toFixed(2)+' ('+(p.result>=0?'+':'')+p.result.toFixed(2)+')'+(h.winningHands?.[p.username]?' · '+h.winningHands[p.username].rank:''));
 return L.join('\n');}
async function openHand(id,route='hands/get'){try{const h=await api(route,{id});const g=gameInfo(h.game);
 $('#handBody').innerHTML='<span class="eyebrow">HAND #'+h.id+' · '+g.name.toUpperCase()+'</span><h2 id="handTitle">'+safe(h.table)+' · hand #'+h.hand+'</h2><p class="muted">'+new Date(h.startedAt).toLocaleString('en-GB')+' · Blinds '+fmt(h.sb)+' / '+fmt(h.bb)+' · Button seat '+h.button+'</p>'
  +'<div class="hhBoard"><small>Board</small>'+(h.board.length?h.board.map(c=>renderCard(c)).join(''):'<span class="muted">no flop</span>')+'<div class="hhPot"><small>Pot</small><strong>'+fmt(h.pot)+'</strong><small>rake '+fmt(h.rake)+'</small></div></div>'
  +'<div class="hhPlayers">'+h.players.map(p=>'<div class="hhPlayer'+(h.winners.includes(p.username)?' won':'')+(p.folded?' folded':'')+'"><div><b>'+safe(p.username)+(p.bot?'<i class="botTag">BOT</i>':'')+'</b><small>Seat '+p.seat+(p.seat===h.button?' · D':'')+'</small></div><div class="hhCards">'+(p.cards.length?p.cards.map(c=>renderCard(c)).join(''):'<span class="muted">not shown</span>')+'</div><div class="hhRes"><small>'+fmt(p.stack)+' → '+fmt(p.end)+'</small><strong class="'+(p.result>0?'up':p.result<0?'down':'')+'">'+(p.result>0?'+':'')+fmt(p.result)+'</strong>'+(h.winningHands?.[p.username]?'<em>'+safe(h.winningHands[p.username].rank)+'</em>':'')+'</div></div>').join('')+'</div>'
  +'<pre class="hhLog">'+safe(handText(h))+'</pre><div class="hhActions"><button type="button" class="primary" id="hhDownload">⬇ Download .txt</button></div>';
 $('#hhDownload').onclick=()=>{const blob=new Blob([handText(h)+'\n'],{type:'text/plain;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='suprem-hand-'+h.id+'.txt';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);};
 $('#handDialog').showModal();}catch(err){toast(err.message);}}
$('#handRows').addEventListener('click',e=>{const r=e.target.closest('[data-hand]');if(r)openHand(Number(r.dataset.hand));});
$('#handRows').addEventListener('keydown',e=>{const r=e.target.closest('[data-hand]');if(r&&e.key==='Enter')openHand(Number(r.dataset.hand));});
$('#handClose').onclick=()=>$('#handDialog').close();

// ---- Crypto payments: players deposit / withdraw USDT (TRC20) ----
let cryptoInfo=null,cryptoTab='deposit',cryptoActive=null,cryptoTimer=null;
const copyText=async(v,label)=>{try{await navigator.clipboard.writeText(v);}catch{}toast(label+' copied');};
const shortTx=tx=>tx?tx.slice(0,10)+'…'+tx.slice(-6):'—',txLink=tx=>tx?'<a href="https://tronscan.org/#/transaction/'+safe(tx)+'" target="_blank" rel="noopener">'+shortTx(tx)+'</a>':'—';
const cryptoStatus={open:'Waiting for payment',credited:'Credited',expired:'Expired',cancelled:'Cancelled',pending:'Waiting for approval',approved:'Approved · being paid',verifying:'Payment being confirmed',paid:'Paid',rejected:'Rejected'};
async function loadWallet(){if(profile?.user.role!=='USER')return;try{cryptoInfo=await api('crypto');$('#udCryptoNote').textContent=cryptoInfo.config.enabled?'USDT':'soon';}catch{}}
async function openCrypto(tab){await loadWallet();if(!cryptoInfo?.config.enabled){$('#cryptoBody').innerHTML='<div class="cdPay"><span class="eyebrow">COMING SOON</span><p>Crypto deposits and withdrawals are not open yet. '+(profile.user.direct?'Please try again soon.':'To add credit now, contact your agent.')+'</p></div>';$('#cryptoHistory').innerHTML='';document.querySelectorAll('[data-crypto-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.cryptoTab===tab)));$('#cryptoDialog').showModal();return;}cryptoTab=tab;renderCrypto();$('#cryptoDialog').showModal();clearInterval(cryptoTimer);cryptoTimer=setInterval(async()=>{if(!$('#cryptoDialog').open)return clearInterval(cryptoTimer);const before=JSON.stringify(cryptoInfo.deposits.map(d=>d.status));await loadWallet();if(JSON.stringify(cryptoInfo.deposits.map(d=>d.status))!==before){if(cryptoInfo.deposits.some(d=>d.status==='credited'&&before.includes('open')))toast('Deposit received and credited');await refreshProfile();renderCrypto();}else renderCountdown();},15000);}
function renderCountdown(){const n=$('#cdLeft');if(n&&cryptoActive){const ms=cryptoActive.expiresAt-Date.now();n.textContent=ms>0?Math.floor(ms/60000)+' min':'expired';}}
function renderCrypto(){const c=cryptoInfo.config;document.querySelectorAll('[data-crypto-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.cryptoTab===cryptoTab)));
 cryptoActive=cryptoInfo.deposits.find(d=>d.status==='open')||null;
 if(cryptoTab==='deposit'){
  $('#cryptoBody').innerHTML=cryptoActive?'<div class="cdPay"><span class="eyebrow">SEND EXACTLY</span><button type="button" class="cdAmount" data-copy="'+cryptoActive.amount+'">'+cryptoActive.amount+' <small>USDT</small></button><p class="muted">≈ '+fmt(Math.floor(Number(cryptoActive.amount)*cryptoActive.rate*100)/100)+' credit · rate €'+cryptoActive.rate+' per USDT</p><div class="cdQr" title="Scan with your wallet app">'+qrSvg(c.address)+'<small>Scan the address with your wallet</small></div><label><span>To this address · network <b>TRC20 (Tron)</b></span><button type="button" class="cdAddr" data-copy="'+safe(c.address)+'">'+safe(c.address)+' <span>Copy</span></button></label><ul class="cdNotes"><li>Send <b>USDT on TRC20 only</b>. Another network or token cannot be recovered.</li><li>Only real USDT counts: it is checked on the blockchain itself. Fake tokens and "flash USDT" are refused automatically.</li><li>Send <b>exactly '+cryptoActive.amount+'</b> USDT — the decimals identify your payment. If your exchange takes a fee, add it on top.</li><li>Credited automatically after the network confirms it (usually 1–3 minutes). Time left: <b id="cdLeft"></b></li></ul><div class="cdBtns"><button type="button" class="primary" id="cdCheck">I have paid · check now</button><button type="button" class="ghostButton" id="cdCancel">Cancel</button></div></div>'
   :'<form id="cdForm" class="authForm"><label>Amount in USDT<input id="cdAmount" type="number" min="'+c.minDeposit+'" step="1" value="'+Math.max(c.minDeposit,50)+'" required></label><p class="muted" id="cdEuro"></p><button class="hBtn em">Get payment details →</button><small>Minimum '+c.minDeposit+' · maximum '+c.maxDeposit+' USDT · rate €'+c.rateIn+' per USDT · network TRC20 (Tron)</small></form>';
  renderCountdown();
 }else{
  const pending=cryptoInfo.withdrawals.find(w=>['pending','approved','verifying'].includes(w.status)),step=pending?['pending','approved','verifying'].indexOf(pending.status):0;
  $('#cryptoBody').innerHTML=pending?'<div class="cdPay"><span class="eyebrow">WITHDRAWAL IN PROGRESS</span><div class="cdAmount">'+fmt(pending.euro)+' <small>→ '+pending.usdt+' USDT</small></div><ol class="cwSteps">'+['Requested','Approved by the center','Paid and confirmed on the chain'].map((l,i)=>'<li class="'+(i<step+1?'done':i===step+1?'now':'')+'">'+l+'</li>').join('')+'</ol><p class="muted">To '+safe(pending.address)+'. The credit is held until the payment is confirmed. '+(pending.status==='pending'?'You can cancel it until the center approves it.':'')+'</p>'+(pending.status==='pending'?'<div class="cdBtns"><button type="button" class="ghostButton" id="cwCancel" data-id="'+safe(pending.id)+'">Cancel the withdrawal</button></div>':'')+'</div>'
   :'<form id="cwForm" class="authForm"><label>Amount (€)<input id="cwAmount" type="number" min="'+c.minWithdraw+'" step="0.01" max="'+profile.user.balance+'" required></label><p class="muted" id="cwUsdt">Wallet: '+fmt(profile.user.balance)+'</p><label>Your USDT TRC20 address<input id="cwAddress" placeholder="T…" autocomplete="off" spellcheck="false" required></label><button class="hBtn em">Request withdrawal →</button><small>Minimum '+fmt(c.minWithdraw)+(c.dailyWithdraw?' · up to '+fmt(c.dailyWithdraw)+' a day':'')+' · rate €'+c.rateOut+' per USDT · chips on a table are not included · every withdrawal is approved by the center</small></form>';
 }
 const rows=[...cryptoInfo.deposits.map(d=>({at:d.createdAt,t:'Deposit',a:d.amount+' USDT',s:d.status,v:d.credited!=null?fmt(d.credited):'',tx:d.tx})),...cryptoInfo.withdrawals.map(w=>({at:w.createdAt,t:'Withdrawal',a:fmt(w.euro)+' → '+w.usdt+' USDT',s:w.status,v:w.note||'',tx:w.tx}))].sort((a,b)=>b.at-a.at).slice(0,8);
 $('#cryptoHistory').innerHTML=rows.length?'<h3>History</h3>'+rows.map(r=>'<div class="chRow"><span><b>'+r.t+'</b><small>'+new Date(r.at).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</small></span><span>'+r.a+'</span><span class="chS '+r.s+'">'+cryptoStatus[r.s]+(r.v?' · '+safe(r.v):'')+'</span><span>'+txLink(r.tx)+'</span></div>').join(''):'';
}
document.addEventListener('click',e=>{const o=e.target.closest('[data-crypto-open]');if(o)openCrypto(o.dataset.cryptoOpen);const t=e.target.closest('[data-crypto-tab]');if(t){cryptoTab=t.dataset.cryptoTab;if(cryptoInfo?.config.enabled)renderCrypto();else openCrypto(cryptoTab);}const c=e.target.closest('#cryptoDialog [data-copy]');if(c)copyText(c.dataset.copy,c.classList.contains('cdAmount')?'Amount':'Address');});
$('#cryptoClose').onclick=()=>$('#cryptoDialog').close();
$('#cryptoDialog').addEventListener('input',e=>{if(e.target.id==='cdAmount'){const v=Number(e.target.value)||0;$('#cdEuro').textContent=v?'≈ '+fmt(Math.floor(v*cryptoInfo.config.rateIn*100)/100)+' credit (plus a few cents from the unique amount)':'';}if(e.target.id==='cwAmount'){const v=Number(e.target.value)||0;$('#cwUsdt').textContent='You receive ≈ '+(v/cryptoInfo.config.rateOut).toFixed(2)+' USDT · wallet '+fmt(profile.user.balance);}});
$('#cryptoDialog').addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{
 if(e.target.id==='cdForm')await api('crypto/deposit',{amount:Number($('#cdAmount').value)});
 else if(e.target.id==='cwForm'){await api('crypto/withdraw',{amount:Number($('#cwAmount').value),address:$('#cwAddress').value.trim()});await refreshProfile();toast('Withdrawal requested');}
 await loadWallet();renderCrypto();}catch(err){toast(err.message);}finally{b.disabled=false;}});
$('#cryptoDialog').addEventListener('click',async e=>{if(e.target.id==='cdCheck'){try{const r=await api('crypto/check',{});await loadWallet();await refreshProfile();renderCrypto();toast(r.credited?'Deposit received and credited':'Not received yet. It usually takes 1–3 minutes after you send.');}catch(err){toast(err.message);}}
 if(e.target.id==='cwCancel'&&confirm('Cancel this withdrawal? The credit returns to your wallet.')){try{await api('crypto/withdraw/cancel',{id:e.target.dataset.id});await refreshProfile();await loadWallet();renderCrypto();toast('Withdrawal cancelled · credit returned');}catch(err){toast(err.message);}}
 if(e.target.id==='cdCancel'&&cryptoActive&&confirm('Cancel this deposit? Do not cancel if you already sent the USDT.')){try{await api('crypto/cancel',{id:cryptoActive.id});await loadWallet();renderCrypto();}catch(err){toast(err.message);}}});
// Show the wallet buttons whenever the lobby is rendered for a player.
{const _renderLobby=renderLobby;renderLobby=function(){_renderLobby();if(profile?.user.role==='USER'&&!cryptoInfo)loadWallet();};}

// ---- Center: the crypto desk (public/crypto-admin.js) ----
const cryptoAdmin=createCryptoAdmin({api,fmt,safe,toast,qrSvg,refreshProfile,openUser:id=>centerPanel.openUser(id)});
async function loadCryptoAdmin(){if(profile?.user.role!=='CENTER')return;await cryptoAdmin.load();}
setInterval(()=>{if(panelPage==='crypto'&&!document.hidden&&profile?.user.role==='CENTER'&&!cryptoAdmin.isEditing())loadCryptoAdmin();},20000);

// ---- Account menu: the emerald avatar in the header ----
$('#avatarGrid').onclick=e=>{const b=e.target.closest('[data-avatar]');if(!b)return;avatarPick=b.dataset.avatar;document.querySelectorAll('.avatarPick').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('#avatarSave').disabled=false;};
$('#avatarLater').onclick=()=>$('#avatarDialog').close();
$('#avatarSave').onclick=async()=>{if(!avatarPick)return;const b=$('#avatarSave');b.disabled=true;try{await api('profile/avatar',{id:avatarPick});avatarFirst=false;$('#avatarDialog').close();await refreshProfile();toast('Your picture is saved');}catch(err){toast(err.message);b.disabled=false;}};
$('#avatarDialog').addEventListener('close',()=>{if(!avatarFirst)return;avatarFirst=false;api('profile/avatar',{skip:true}).then(refreshProfile).catch(()=>{});});
const userDrop=$('#userDrop'),avatarBtn=$('#avatarBtn');
// The centre has no wallet: it creates credit, so it sees the credit in circulation on the platform.
function walletText(){const u=profile?.user;return u?.unlimited?fmt(u.circulation||0):fmt(u?.balance||0);}
function setUserMenu(open){userDrop.hidden=!open;avatarBtn.setAttribute('aria-expanded',String(open));if(open){$('#udBalance').textContent=walletText();if(profile?.user.role==='USER')loadWallet();}}
avatarBtn.onclick=e=>{e.stopPropagation();setUserMenu(userDrop.hidden);};
document.addEventListener('click',e=>{if(!userDrop.hidden&&!e.target.closest('#userMenu'))setUserMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!userDrop.hidden){setUserMenu(false);avatarBtn.focus();}});
userDrop.addEventListener('click',async e=>{const b=e.target.closest('[data-um]');if(!b)return;setUserMenu(false);const k=b.dataset.um;if(k==='photo')return openAvatarPicker();
 if(k==='deposit'||k==='withdraw')openCrypto(k);
 else if(k==='history')openTransactions();
 else if(k==='myhands')openMyHands();
 else if(k==='rules')$('#rulesDialog').showModal();
 else if(k==='password'){$('#pwForm').reset();$('#pwDialog').showModal();}
 else if(k==='panel'){$('#dashboard').hidden=false;openPanel('overview');}
 else if(k==='crypto'){$('#dashboard').hidden=false;openPanel('crypto');}});
$('#pwClose').onclick=()=>$('#pwDialog').close();$('#txClose').onclick=()=>$('#txDialog').close();
$('#pwForm').onsubmit=async e=>{e.preventDefault();if($('#pwNew').value!==$('#pwNew2').value)return toast('The new passwords do not match');try{await api('password',{current:$('#pwCur').value,next:$('#pwNew').value});$('#pwDialog').close();toast('Password changed. Your other sessions were closed.');}catch(err){toast(err.message);}};
const txNames={TRANSFER:'Credit transfer',BUY_IN:'Table buy-in',REBUY:'Table top-up',CASH_OUT:'Left a table',CRYPTO_DEPOSIT:'Crypto deposit',CRYPTO_WITHDRAW_HOLD:'Withdrawal requested',CRYPTO_WITHDRAW:'Withdrawal paid',CRYPTO_WITHDRAW_REFUND:'Withdrawal rejected · refunded',REGISTER:'Account created',RAKE_COLLECT:'Rake wallet taken',RAKE_TO_WALLET:'Rake of 28 Nov moved to the rake wallet'};
async function openTransactions(){$('#txRows').innerHTML='<p class="muted">Loading…</p>';$('#txDialog').showModal();
 try{const rows=(await api('ledger')).filter(x=>txNames[x.type]),me=profile.user.id;
  $('#txRows').innerHTML=rows.length?rows.map(x=>{const inflow=x.to===me&&x.type!=='CRYPTO_WITHDRAW_HOLD',sign=x.type==='REGISTER'?'':inflow?'+':'−';
   const ref=x.tableId?'Table #'+safe(x.tableId):x.usdt?x.usdt+' USDT':x.type==='TRANSFER'?(x.cash?'Cash-out with your agent':inflow?'From your agent':'Returned to your agent'):'';
   return '<div class="txRow"><span><b>'+txNames[x.type]+'</b><small>'+new Date(x.time).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})+(ref?' · '+ref:'')+'</small></span><strong class="'+(sign==='+'?'up':sign?'down':'')+'">'+(x.type==='REGISTER'?'':sign+fmt(Math.abs(x.amount)))+'</strong></div>';}).join(''):'<p class="muted">No transactions yet.</p>';
 }catch(err){$('#txRows').innerHTML='<p class="muted">'+safe(err.message)+'</p>';}}

// ---- Center: include or leave out the rake paid by bots, live, on every report ----
const BOT_RAKE_KEY='klorBotRake';
function botRakeOn(){try{return localStorage.getItem(BOT_RAKE_KEY)==='on';}catch{return false;}}
function syncBotToggles(){for(const id of ['#revBots','#rakeBots'])if($(id))$(id).checked=botRakeOn();}
for(const id of ['#revBots','#rakeBots'])$(id)?.addEventListener('change',e=>{try{localStorage.setItem(BOT_RAKE_KEY,e.target.checked?'on':'off');}catch{}syncBotToggles();if(lastRake)renderRakeReport(lastRake);if(panelPage==='revenue')loadRevenue();});
syncBotToggles();

// ---- Several tables at once and the waiting list ----
let turnAlert=null,turnTitle=document.title,offerShown='';
// Signing out (or a non-player account) ends every player notice: the blinking tab
// title, the held-seat offer and the bar of open tables.
function clearPlayerAlerts(){clearInterval(turnAlert);turnAlert=null;document.title=turnTitle;clearInterval(renderMyTables.t);for(const id of ['#seatOffer','#myTablesBar','#myTablesStrip']){const n=$(id);if(n)n.hidden=true;}}
function renderMyTables(){if(profile?.user.role!=='USER'){clearPlayerAlerts();return;}const mine=profile.myTables||[],bar=$('#myTablesBar'),strip=$('#myTablesStrip');
 const chip=x=>'<button type="button" class="mtChip'+(x.id===tableId?' here':'')+(x.myTurn?' turn':'')+'" data-goto="'+safe(x.id)+'"><b class="gameTag '+(x.game==='omaha'?'omaha':'')+'">'+gameInfo(x.game).short+'</b><span>'+safe(x.name)+'</span><em>'+fmt(x.stack)+'</em>'+(x.myTurn&&x.id!==tableId?'<i>YOUR TURN</i>':'')+'</button>';
 bar.hidden=mine.length<2;setMarkup(bar,mine.map(chip).join('')+(mine.length<(profile.maxTables||4)?'<button type="button" class="mtChip add" data-goto="lobby" title="Open another table">＋ Table</button>':''));
 strip.hidden=mine.length<2;setMarkup(strip,mine.length>=2?'<span>Your tables</span>'+mine.map(chip).join(''):'');
 // Your turn at a table that is not on screen: say so, in the tab title too.
 const waiting=mine.filter(x=>x.myTurn&&x.id!==tableId);
 if(waiting.length){if(!turnAlert){visuals.beep('turn');let on=false;turnAlert=setInterval(()=>{on=!on;document.title=on?'● Your turn · '+waiting[0].name:turnTitle;},900);}}
 else if(turnAlert){clearInterval(turnAlert);turnAlert=null;document.title=turnTitle;}
 // A seat held for you on a waiting list.
 const offer=(profile.waitlists||[]).find(w=>w.offerUntil&&w.offerUntil>Date.now()),box=$('#seatOffer');
 if(offer){box.hidden=false;box.innerHTML='<div><b>A seat is free at '+safe(offer.name)+'</b><span>It is held for you for <strong id="offerLeft"></strong>. Open the table and press JOIN.</span></div><button type="button" class="primary" data-goto="'+safe(offer.tableId)+'">Take the seat ↗</button><button type="button" class="ghostButton" data-wait="leave" data-wait-table="'+safe(offer.tableId)+'">No thanks</button>';
  const tick=()=>{const n=$('#offerLeft');if(n)n.textContent=Math.max(0,Math.ceil((offer.offerUntil-Date.now())/1000))+' s';};tick();clearInterval(renderMyTables.t);renderMyTables.t=setInterval(tick,1000);
  if(offerShown!==offer.tableId+offer.offerUntil){offerShown=offer.tableId+offer.offerUntil;visuals.beep('turn');}}
 else{box.hidden=true;clearInterval(renderMyTables.t);}
}
document.addEventListener('click',async e=>{const g=e.target.closest('[data-goto]');if(g){e.preventDefault();e.stopPropagation();if(g.dataset.goto==='lobby'){leaveTableTab();return;}if(g.dataset.goto!==tableId)openTableTab(g.dataset.goto);return;}
 const w=e.target.closest('[data-wait]');if(w){e.preventDefault();e.stopPropagation();try{const r=await api('table/'+w.dataset.waitTable+'/waitlist',{join:w.dataset.wait==='join'});if(w.dataset.wait==='join')toast('You are #'+r.position+' on the waiting list. We will hold a seat for you.');await refreshProfile();}catch(err){toast(err.message);}}},true);


// ---- A player's own hands and numbers ----
const money2=n=>(n>0?'+':'')+fmt(n);let mhDays=0,mhBefore=null;
async function openMyHands(){$('#myHandsDialog').showModal();loadMyStats();$('#mhRows').innerHTML='<p class="muted">Loading…</p>';mhBefore=null;await loadMyHands(true);}
async function loadMyStats(){try{const s=await api('my/stats',{days:mhDays}),pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';$('#mhStats').innerHTML=[['Won / lost',money2(s.net),s.net>0?'up':s.net<0?'down':''],['Hands',s.hands,''],['Hands won',pct(s.won,s.hands),''],['Played voluntarily',pct(s.vpip,s.hands),''],['Best hand',money2(s.best),'up'],['Worst hand',money2(s.worst),'down']].map(([a,b,c])=>'<div><small>'+a+'</small><strong class="'+c+'">'+b+'</strong></div>').join('');}catch(err){toast(err.message);}}
async function loadMyHands(reset){try{const d=await api('my/hands',{before:reset?undefined:mhBefore,limit:25}),rows=d.hands.map(h=>'<button type="button" class="mhRow" data-my-hand="'+h.id+'"><span class="mhCards">'+h.cards.map(c=>renderCard(c)).join('')+'</span><span class="mhInfo"><b>'+safe(h.table)+'</b><small>'+new Date(h.at).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · Pot '+fmt(h.pot)+(h.folded?' · folded':'')+'</small></span><strong class="'+(h.result>0?'up':h.result<0?'down':'')+'">'+money2(h.result)+'</strong></button>').join('');$('#mhRows').innerHTML=(reset?'':$('#mhRows').innerHTML)+rows;if(reset&&!d.hands.length)$('#mhRows').innerHTML='<p class="muted">No hands yet. Your hands appear here after you play.</p>';if(d.hands.length)mhBefore=d.hands.at(-1).id;$('#mhMore').hidden=!d.more;}catch(err){toast(err.message);}}
$('#mhClose').onclick=()=>$('#myHandsDialog').close();$('#mhMore').onclick=()=>loadMyHands(false);
$('#mhRows').addEventListener('click',e=>{const r=e.target.closest('[data-my-hand]');if(r)openHand(Number(r.dataset.myHand),'my/hands/get');});
document.querySelector('.mhPeriod').addEventListener('click',e=>{const b=e.target.closest('[data-mh-days]');if(!b)return;mhDays=Number(b.dataset.mhDays);document.querySelectorAll('[data-mh-days]').forEach(x=>x.classList.toggle('on',x===b));loadMyStats();});

// ---- Panel: what needs attention ----
async function loadAlerts(){try{const {alerts}=await api('alerts',{}),box=$('#alertRows'),nav=$('#navAlerts');$('#alertCount').textContent=alerts.length?alerts.length+(alerts.length>1?' ITEMS':' ITEM'):'ALL CLEAR';box.innerHTML=alerts.length?alerts.map(a=>'<button type="button" class="alertRow '+a.level+'" data-open-panel="'+safe(a.panel)+'"><i></i><span>'+safe(a.text)+'</span><b>↗</b></button>').join(''):'<p class="muted">Nothing needs you right now.</p>';nav.hidden=!alerts.length;nav.textContent=alerts.length;}catch{}}
setInterval(()=>{if(profile&&profile.user.role!=='USER'&&!document.hidden)loadAlerts();},30000);

// ---- Panel: player report ----
let reportData=[];
async function loadPlayerReport(){try{const d=await api('reports/players',{days:Number($('#reportDays').value)});reportData=d.rows.sort((a,b)=>b.hands-a.hands);const active=reportData.filter(r=>r.hands>0),sum=k=>reportData.reduce((n,r)=>n+r[k],0);$('#reportStats').innerHTML=[['Players',reportData.length,'In your network','♙'],['Active',active.length,'Played in this period','◉'],['Hands',sum('hands'),'Hand seats played','♠'],['Rake',fmt(sum('rake')),'Generated by them','％']].map(([l,v,n,i])=>'<article class="statCard"><div><span>'+l+'</span><i>'+statIcon(i)+'</i></div><strong>'+v+'</strong><small>'+n+'</small></article>').join('');const when=t=>t?new Date(t).toLocaleDateString('en-GB'):'–';$('#reportRows').innerHTML=reportData.map(r=>'<tr><td><strong>'+safe(r.username)+'</strong>'+(r.blocked?' <b class="statusBlocked">Blocked</b>':'')+'</td><td>'+safe(r.agent)+'</td><td>'+fmt(r.balance)+'</td><td>'+r.hands+'</td><td class="'+(r.net>0?'up':r.net<0?'down':'')+'">'+money2(r.net)+'</td><td>'+fmt(r.rake)+'</td><td>'+when(r.lastPlayed)+'</td></tr>').join('')||'<tr><td colspan="7" class="muted">No players yet.</td></tr>';}catch(err){toast(err.message);}}
$('#reportDays').onchange=loadPlayerReport;
$('#reportCsv').onclick=()=>{const q=v=>'"'+String(v).replace(/"/g,'""')+'"',lines=[['Player','Agent','Wallet','Hands','Won or lost','Rake','Last played','Last sign-in','Registered','Blocked'].map(q).join(',')],day=t=>t?new Date(t).toISOString().slice(0,10):'';for(const r of reportData)lines.push([r.username,r.agent,r.balance,r.hands,r.net,r.rake,day(r.lastPlayed),day(r.lastLogin),day(r.registered),r.blocked?'yes':'no'].map(q).join(','));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/csv;charset=utf-8'}));a.download='suprem-players-'+new Date().toISOString().slice(0,10)+'.csv';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);};

// ---- Panel: chat reports ----
async function loadModeration(){try{const status=$('#modStatus').value,{reports}=await api('moderation',{status});$('#modRows').innerHTML=reports.map(r=>'<div class="adminRow"><div><b>'+safe(r.target)+'</b> <small>'+safe(r.table)+' · reported by '+safe(r.reporter)+' · '+new Date(r.at).toLocaleString('en-GB')+'</small><p class="quote">'+safe(r.message)+'</p>'+(r.outcome?'<small>'+safe(r.outcome)+' by '+safe(r.resolvedBy)+'</small>':'')+'</div>'+(status==='open'?'<div class="rowActions"><button class="ghostButton" data-mod="'+r.id+'" data-min="0">Dismiss</button><button class="ghostButton" data-mod="'+r.id+'" data-min="60">Mute 1 hour</button><button class="ghostButton dangerButton" data-mod="'+r.id+'" data-min="1440">Mute 24 hours</button></div>':'')+'</div>').join('')||'<p class="muted">Nothing here.</p>';}catch(err){toast(err.message);}}
$('#modStatus').onchange=loadModeration;
$('#modRows').addEventListener('click',async e=>{const b=e.target.closest('[data-mod]');if(!b)return;try{await api('moderation/resolve',{id:Number(b.dataset.mod),minutes:Number(b.dataset.min)});await loadModeration();loadAlerts();toast('Done');}catch(err){toast(err.message);}});

// ---- Panel: fair play ----
async function loadSecurity(){try{const d=await api('security',{days:Number($('#secDays').value)}),group=list=>list.map(g=>'<div class="adminRow"><div><b>'+g.users.map(safe).join(', ')+'</b></div></div>').join('')||'<p class="muted">None found.</p>';$('#secSignals').innerHTML=d.signals.map(s=>'<div class="adminRow"><div><span class="levelTag '+s.level+'">'+(s.level==='high'?'High':'Check')+'</span> <b>'+s.players.map(safe).join(' + ')+'</b><small>'+s.hands+' hands together · '+s.together+'% of their hands'+(s.flow?' · '+fmt(s.flow)+' moved to '+safe(s.winner):'')+'</small><p>'+s.reasons.map(safe).join(' · ')+'</p></div><div class="rowActions"><button class="ghostButton" data-sec-player="'+safe(s.players[0])+'">View hands</button></div></div>').join('')||'<p class="muted">No signals in this period. Pairs need at least '+d.limits.minHands+' hands together.</p>';$('#secDevices').innerHTML=group(d.sharedDevices);$('#secIps').innerHTML=group(d.sharedIps);}catch(err){toast(err.message);}}
$('#secDays').onchange=loadSecurity;
$('#secSignals').addEventListener('click',e=>{const b=e.target.closest('[data-sec-player]');if(!b)return;$('#hfPlayer').value=b.dataset.secPlayer;openPanel('hands');});

// ---- Panel: activity log ----
const auditNames={login:'Signed in',rake:'Changed the rake','tables/create':'Created a table','tables/update':'Edited a table','tables/delete':'Closed a table','tables/color':'Changed a table colour','users/create':'Created an account','users/password':'Reset a password','users/status':'Blocked or unblocked','users/share':'Changed a share','users/mute':'Muted in chat',transfer:'Moved credit','signup/agent':'Chose the sign-up agent',maintenance:'Stopped or resumed new hands','money/accept':'Accepted the money total','invite/reset':'Made a new invite link','moderation/resolve':'Handled a chat report','bots/create':'Created a bot','bots/configure':'Changed a bot','bots/status':'Started or stopped a bot','bots/delete':'Deleted a bot','bots/guard':'Changed house protection','bots/settings':'Changed bot settings','crypto/settings':'Changed crypto settings','crypto/assign':'Assigned a crypto transfer','crypto/ignore':'Ignored a crypto transfer','crypto/withdrawal':'Handled a withdrawal'};
$('#auditAction').innerHTML+=Object.entries(auditNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
let auditBeforeId=null;
const auditDetail=d=>Object.entries(d||{}).filter(([k])=>!['userId','id'].includes(k)).map(([k,v])=>safe(k)+': '+safe(typeof v==='object'?JSON.stringify(v):String(v))).join(' · ');
async function loadAudit(more){try{const d=await api('audit',{actor:$('#auditActor').value,action:$('#auditAction').value,before:more?auditBeforeId:undefined}),rows=d.rows.map(r=>'<tr><td>'+new Date(r.at).toLocaleString('en-GB')+'</td><td><strong>'+safe(r.actor||'')+'</strong></td><td>'+safe(auditNames[r.action]||r.action)+'</td><td>'+safe(r.target||'–')+'</td><td class="muted">'+auditDetail(r.details)+'</td></tr>').join('');$('#auditRows').innerHTML=(more?$('#auditRows').innerHTML:'')+rows;if(!more&&!d.rows.length)$('#auditRows').innerHTML='<tr><td colspan="5" class="muted">Nothing found.</td></tr>';if(d.rows.length)auditBeforeId=d.rows.at(-1).id;$('#auditMore').hidden=!d.more;}catch(err){toast(err.message);}}
$('#auditFilter').onsubmit=e=>{e.preventDefault();loadAudit();};$('#auditMore').onclick=()=>loadAudit(true);

// ---- Database (centre): every table, live; rows can be changed, added and deleted ----
// While a row is being edited or added, the live refresh pauses so nothing overwrites the form.
const dbView={table:'users',offset:0,q:'',timer:null,busy:false,open:new Set(),page:null,rule:null,editing:null,adding:false};const DB_PAGE=50;
const DB_KEYCOL={users:'id',game_tables:'id',settings:'key',ledger:'seq'};
// Columns that are shown but never written from here.
const DB_LOCKED={users:['id','salt','passHash','parent_id'],game_tables:['id'],settings:['key'],ledger:['seq'],sessions:[],hands:[],hand_players:[],chat_reports:['id'],audit:[],meta:[]};
const dbKeyOf=i=>{const p=dbView.page,col=DB_KEYCOL[p.table];return col?p.rows[i][p.columns.indexOf(col)]:p.rowids[i];};
const dbLocked=c=>(DB_LOCKED[dbView.table]||[]).includes(c);
function stopDatabase(){clearTimeout(dbView.timer);dbView.timer=null;}
function renderDatabase(){const p=dbView.page,rule=dbView.rule||{};if(!p)return;
 const actions=rule.update||rule.delete;
 setMarkup($('#dbHeadRow'),'<tr>'+(actions?'<th class="dbAct"></th>':'')+p.columns.map(c=>'<th>'+safe(c)+(dbLocked(c)?' <i class="dbLock" title="Not editable here">🔒</i>':'')+'</th>').join('')+'</tr>');
 const cell=(v,k)=>{if(v===null||v===undefined)return '<td class="dbNull">NULL</td>';const s=String(v),long=s.length>60,open=dbView.open.has(k);return '<td'+(long?' class="dbLong'+(open?' open':'')+'" data-db-cell="'+safe(k)+'"':'')+'>'+safe(s)+'</td>';};
 const input=(c,v)=>dbLocked(c)||v==='••••••'?'<td class="dbRO">'+safe(v==null?'NULL':String(v))+'</td>':'<td><textarea class="dbInput" data-col="'+safe(c)+'" rows="1" spellcheck="false">'+safe(v==null?'':String(v))+'</textarea></td>';
 let body='';
 if(dbView.adding){body+='<tr class="dbEditRow"><td class="dbAct"><button type="button" class="dbBtn ok" data-db-save="new" title="Add">✓</button><button type="button" class="dbBtn" data-db-cancel title="Cancel">✕</button></td>'+p.columns.map(c=>dbLocked(c)&&!(dbView.table==='settings'&&c==='key')||(dbView.table==='users'&&['salt','passHash','parent_id','id'].includes(c))?'<td class="dbRO">auto</td>':'<td><textarea class="dbInput" data-col="'+safe(c)+'" rows="1" spellcheck="false" placeholder="'+safe(c)+'"></textarea></td>').join('')+'</tr>';
  if(dbView.table==='users')body+='<tr class="dbEditRow"><td class="dbAct"></td><td colspan="'+p.columns.length+'"><label class="dbPass">Password for the new account <input type="text" id="dbNewPass" autocomplete="new-password" placeholder="any password"></label> <small>Fill username, role (ADMIN, AGENT or USER), parentId and balance (cents).</small></td></tr>';}
 body+=p.rows.map((r,i)=>{const key=dbKeyOf(i),editing=dbView.editing!==null&&String(dbView.editing)===String(key);
  const act=actions?'<td class="dbAct">'+(editing?'<button type="button" class="dbBtn ok" data-db-save="'+safe(key)+'" title="Save">✓</button><button type="button" class="dbBtn" data-db-cancel title="Cancel">✕</button>':(rule.update?'<button type="button" class="dbBtn" data-db-edit="'+safe(key)+'" title="Edit">✎</button>':'')+(rule.delete?'<button type="button" class="dbBtn del" data-db-del="'+safe(key)+'" title="Delete">🗑</button>':''))+'</td>':'';
  return '<tr'+(editing?' class="dbEditRow" data-row="'+i+'"':'')+'>'+act+r.map((v,j)=>editing?input(p.columns[j],v):cell(v,key+':'+p.columns[j])).join('')+'</tr>';}).join('');
 if(!p.rows.length&&!dbView.adding)body='<tr><td class="muted" colspan="'+(p.columns.length+1)+'">'+(dbView.q?'No row matches this search.':'This table is empty.')+'</td></tr>';
 setMarkup($('#dbRows'),body);
 $('#dbAdd').hidden=!rule.insert;$('#dbAdd').disabled=dbView.adding;
 $('#dbRules').textContent=rule.update||rule.insert||rule.delete?'Editable: '+[rule.update&&'change',rule.insert&&'add',rule.delete&&'delete'].filter(Boolean).join(' · ')+'. Every change is saved in the Activity log.':dbView.table==='audit'?'Read-only: the activity log records every change, including the ones made here.':'Read-only table.';}
async function loadDatabase(force){stopDatabase();if(panelPage!=='database'||profile?.user.role!=='CENTER')return;
 const paused=dbView.editing!==null||dbView.adding;
 if((force||!paused)&&!document.hidden&&!dbView.busy){dbView.busy=true;try{
  const [list,page]=await Promise.all([api('db/tables',{}),api('db/rows',{table:dbView.table,offset:dbView.offset,limit:DB_PAGE,q:dbView.q})]);
  setMarkup($('#dbTables'),list.tables.map(t=>'<button type="button" role="tab" aria-selected="'+(t.name===dbView.table)+'" data-db-table="'+safe(t.name)+'">'+safe(t.name)+'<b>'+t.rows.toLocaleString('en-US')+'</b></button>').join(''));
  dbView.rule=list.tables.find(t=>t.name===dbView.table)?.edit||{};dbView.page=page;renderDatabase();
  const from=page.total?page.offset+1:0,to=Math.min(page.total,page.offset+page.rows.length);
  $('#dbInfo').textContent=page.table+' · '+page.total.toLocaleString('en-US')+' rows'+(dbView.q?' matching “'+dbView.q+'”':'')+' · '+page.columns.length+' columns · newest first';
  $('#dbPage').textContent=from+'–'+to+' of '+page.total.toLocaleString('en-US');$('#dbPrev').disabled=page.offset<=0;$('#dbNext').disabled=to>=page.total;
  $('#dbLive').classList.remove('off');$('#dbLive').lastChild.textContent='Live · '+new Date(page.serverNow).toLocaleTimeString('en-GB');
 }catch(err){$('#dbLive').classList.add('off');$('#dbLive').lastChild.textContent='Not updating';if(err.status===404){dbView.table='users';dbView.offset=0;}}finally{dbView.busy=false;}}
 if(paused&&!force){$('#dbLive').classList.add('off');$('#dbLive').lastChild.textContent='Paused while editing';}
 if(panelPage==='database')dbView.timer=setTimeout(()=>loadDatabase(),2000);}
const dbReset=()=>{dbView.editing=null;dbView.adding=false;};
$('#dbTables').addEventListener('click',e=>{const b=e.target.closest('[data-db-table]');if(!b||b.dataset.dbTable===dbView.table)return;if((dbView.editing!==null||dbView.adding)&&!confirm('Leave without saving your change?'))return;dbReset();dbView.table=b.dataset.dbTable;dbView.offset=0;dbView.q='';$('#dbSearch').value='';dbView.open.clear();$('#dbRows').replaceChildren();markupCache.delete($('#dbRows'));loadDatabase(true);});
$('#dbPrev').onclick=()=>{dbReset();dbView.offset=Math.max(0,dbView.offset-DB_PAGE);loadDatabase(true);};$('#dbNext').onclick=()=>{dbReset();dbView.offset+=DB_PAGE;loadDatabase(true);};
{let t;$('#dbSearch').addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>{dbReset();dbView.q=$('#dbSearch').value.trim();dbView.offset=0;loadDatabase(true);},300);});}
$('#dbAdd').onclick=()=>{dbView.editing=null;dbView.adding=true;renderDatabase();$('#dbRows .dbInput')?.focus();};
$('#dbRows').addEventListener('click',async e=>{
 const c=e.target.closest('[data-db-cell]');if(c){const k=c.dataset.dbCell;if(dbView.open.has(k))dbView.open.delete(k);else dbView.open.add(k);c.classList.toggle('open');return;}
 const ed=e.target.closest('[data-db-edit]');if(ed){dbView.adding=false;dbView.editing=ed.dataset.dbEdit;renderDatabase();$('#dbRows .dbEditRow .dbInput')?.focus();return;}
 if(e.target.closest('[data-db-cancel]')){dbReset();renderDatabase();loadDatabase(true);return;}
 const del=e.target.closest('[data-db-del]');if(del){const key=del.dataset.dbDel;if(!confirm('Delete this row from '+dbView.table+' ('+key+')? This cannot be undone.'))return;
  try{await api('db/edit',{table:dbView.table,action:'delete',key});toast('Row deleted');}catch(err){toast(err.message);}loadDatabase(true);return;}
 const sv=e.target.closest('[data-db-save]');if(!sv)return;const isNew=sv.dataset.dbSave==='new',row=sv.closest('tr'),values={};
 if(isNew){for(const i of row.querySelectorAll('.dbInput'))if(i.value.trim()!=='')values[i.dataset.col]=i.value;const pass=$('#dbNewPass');if(pass)values.password=pass.value;}
 else{const idx=Number(row.dataset.row),orig=dbView.page.rows[idx];for(const i of row.querySelectorAll('.dbInput')){const j=dbView.page.columns.indexOf(i.dataset.col),before=orig[j]==null?'':String(orig[j]);if(i.value!==before)values[i.dataset.col]=i.value===''&&orig[j]==null?null:i.value;}
  if(!Object.keys(values).length){dbReset();renderDatabase();return;}
  if(!confirm('Save '+Object.keys(values).length+' change'+(Object.keys(values).length>1?'s':'')+' in '+dbView.table+'?\n\n'+Object.entries(values).map(([k,v])=>k+' → '+String(v).slice(0,80)).join('\n')))return;}
 sv.disabled=true;try{await api('db/edit',{table:dbView.table,action:isNew?'insert':'update',key:isNew?undefined:sv.dataset.dbSave,values});toast(isNew?'Row added':'Saved');dbReset();}catch(err){toast(err.message);sv.disabled=false;return;}
 loadDatabase(true);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&panelPage==='database')loadDatabase();});

// ---- Spectators: users watching a table without a seat, live (every two seconds while the page is open) ----
let specTimer=null,specSeq=0;
function stopSpectators(){clearTimeout(specTimer);specTimer=null;specSeq++;}
function startSpectators(){stopSpectators();const seq=specSeq;
 const tick=async()=>{if(seq!==specSeq)return;
  try{if(!document.hidden){const r=await api('spectators');if(seq!==specSeq)return;renderSpectators(r);}}
  catch(err){if(seq===specSeq){$('#specStatus').textContent=err.message;$('#specDot')?.classList.add('off');}}
  if(seq===specSeq)specTimer=setTimeout(tick,2000);};
 tick();}
function renderSpectators(r){const list=r.spectators||[],now=r.now||Date.now();
 const dur=t=>{const s=Math.max(0,Math.round((now-t)/1000));return s<60?s+' s':s<3600?Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s':Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min';};
 $('#specDot')?.classList.remove('off');
 $('#specStatus').textContent='Live · '+new Date(now).toLocaleTimeString('en-GB')+' · updates every 2 seconds';
 const tables=new Set(list.map(x=>x.tableId)).size;
 $('#specStats').innerHTML='<div class="statCard"><small>Watching now</small><strong>'+list.length+'</strong></div><div class="statCard"><small>Tables watched</small><strong>'+tables+'</strong></div><div class="statCard"><small>Also seated elsewhere</small><strong>'+list.filter(x=>x.seatedAt).length+'</strong></div>';
 $('#specList').innerHTML=list.length?'<table class="dataTable"><thead><tr><th>User</th><th>Agent</th><th>Watching</th><th>Stakes</th><th>Players</th><th>For</th><th>Credit</th><th>Seated at</th></tr></thead><tbody>'
  +list.map(x=>'<tr><td><b>'+safe(x.username)+'</b>'+(x.screens>1?' <span class="pill">'+x.screens+' screens</span>':'')+'</td><td>'+safe(x.parent||'—')+'</td><td>'+safe(x.table)+(x.game==='omaha'?' <span class="pill">PLO</span>':'')+'</td><td>'+fmt(x.sb)+' / '+fmt(x.bb)+'</td><td>'+x.players+' / '+x.seats+'</td><td>'+dur(x.since)+'</td><td>'+fmt(x.balance)+'</td><td>'+(x.seatedAt?safe(x.seatedAt):'<span class="muted">—</span>')+'</td></tr>').join('')+'</tbody></table>'
  :'<p class="muted specEmpty">Nobody is watching a table right now.</p>';}

// ---- Online now: everyone online, live (every two seconds while the page is open) ----
let onTimer=null,onSeq=0,onFilter='';
function stopOnline(){clearTimeout(onTimer);onTimer=null;onSeq++;}
function startOnline(){stopOnline();const seq=onSeq;
 const tick=async()=>{if(seq!==onSeq)return;
  try{if(!document.hidden){const r=await api('online');if(seq!==onSeq)return;renderOnline(r);}}
  catch(err){if(seq===onSeq){$('#onStatus').textContent=err.message;$('#onDot')?.classList.add('off');}}
  if(seq===onSeq)onTimer=setTimeout(tick,2000);};
 tick();}
let onLast=null;
function renderOnline(r){onLast=r;const c=r.counts,now=r.now;$('#onDot')?.classList.remove('off');
 $('#onStatus').textContent='Live · '+new Date(now).toLocaleTimeString('en-GB')+' · updates every 2 seconds';
 const card=(k,label,n)=>'<button type="button" class="statCard onCard'+(onFilter===k?' on':'')+'" data-on="'+k+'"><small>'+label+'</small><strong>'+n+'</strong></button>';
 $('#onStats').innerHTML=card('','Online now',c.all)+card('players','Players',c.players)+card('seated','At a table',c.seated)+card('watching','Only watching',c.watching)+card('staff','Staff',c.staff);
 const rows=r.rows.filter(x=>!onFilter||(onFilter==='players'&&x.role==='USER')||(onFilter==='seated'&&x.seated.length)||(onFilter==='watching'&&!x.seated.length&&x.watching.length)||(onFilter==='staff'&&x.role!=='USER'));
 const ago=t=>{if(!t)return '—';const s=Math.max(0,Math.round((now-t)/1000));return s<5?'now':s<60?s+' s ago':Math.floor(s/60)+' min ago';};
 const where=x=>x.seated.length?'<b class="statusOnline">Playing</b> · '+x.seated.map(safe).join(', '):x.watching.length?'Watching · '+x.watching.map(safe).join(', '):x.role==='USER'?'Lobby':'Panel';
 $('#onList').innerHTML=rows.length?'<table class="dataTable"><thead><tr><th>User</th><th>Role</th><th>Agent</th><th>Where</th><th>Screen</th><th>Last activity</th><th>Credit</th></tr></thead><tbody>'
  +rows.map(x=>'<tr><td><b>'+safe(x.username)+'</b>'+(x.devices>1?' <span class="pill">'+x.devices+' devices</span>':'')+'</td><td>'+safe(roleNames[x.role]||x.role)+'</td><td>'+safe(x.parent||'—')+'</td><td>'+where(x)+'</td><td>'+(x.front?'<span class="statusOnline">● Open in front</span>':'<span class="muted">In the background</span>')+'</td><td>'+ago(x.lastSeen)+'</td><td>'+fmt(x.balance)+'</td></tr>').join('')+'</tbody></table>'
  :'<p class="muted specEmpty">Nobody'+(onFilter?' in this group':'')+' is online right now.</p>';}
document.addEventListener('click',e=>{const b=e.target.closest('#onStats [data-on]');if(!b)return;onFilter=onFilter===b.dataset.on?'':b.dataset.on;if(onLast)renderOnline(onLast);});
