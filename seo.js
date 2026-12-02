// SEO: robots.txt, sitemap.xml and the guide pages (in English, for players everywhere) that search engines can read
// without running the app. Each guide is plain HTML made on the server from the list below.
export const SITE='https://suprempoker.com';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const UPDATED='2026-12-03';

// A guide: slug, title, description, h1, intro,
// sections [heading, html], frequent questions [question, answer] and related guides.
export const GUIDES=[
 {slug:'play-poker-online',title:'Play Poker Online – Texas Hold’em & Omaha on Mobile and PC | Suprem Poker',
  description:'Play poker online in real time: No Limit Texas Hold’em and Pot Limit Omaha on your phone, tablet or computer. Tables for 2, 4, 5, 6 or 9 players, no download, 18+.',
  h1:'Play poker online',intro:'Suprem Poker is a real-time online poker room: No Limit Texas Hold’em and Pot Limit Omaha on your phone, tablet and computer, straight from the browser – nothing to download.',
  sections:[
   ['Games you can play','<ul><li><a href="/texas-holdem-rules"><b>No Limit Texas Hold’em</b></a> – two hole cards, five on the board, and you can move all-in at any time.</li><li><a href="/omaha-poker-rules"><b>Pot Limit Omaha</b></a> – four hole cards, stronger hands and bigger pots, with bets capped at the pot.</li></ul><p>Tables seat 2 (heads-up), 4, 5, 6 or 9 players, with blinds from micro stakes for beginners upward.</p>'],
   ['How it works','<ol><li><b>Create your account</b> with a username and email.</li><li><b>Confirm your email</b> with the code we send you.</li><li><b>Pick a table</b> in the lobby and sit down: the hand starts as soon as two players are seated.</li></ol><p>Everything happens in real time: every action appears instantly on every screen.</p>'],
   ['A fair game','<p>Cards are shuffled with a cryptographic random number generator. Nobody – not players, not staff – can see another player’s cards before they are shown. A turn timer keeps the game moving, and blinds, side pots and split pots follow tournament-grade rules automatically.</p>'],
   ['Mobile poker that feels native','<p>The table adapts to every screen: big cards and one-handed controls on phones, the full table and hand statistics on desktop. Add Suprem Poker to your home screen and it opens like an app.</p>'],
   ['New to poker?','<ul><li><a href="/how-to-play-poker">How to play poker: a beginner’s guide</a></li><li><a href="/texas-holdem-rules">Texas Hold’em rules step by step</a></li><li><a href="/poker-hand-rankings">Poker hand rankings</a> – from high card to royal flush</li><li><a href="/omaha-poker-rules">Omaha poker rules</a></li><li><a href="/poker-glossary">Poker glossary</a> – blinds, flop, turn, river, all-in and more</li></ul>'],
   ['Play responsibly','<p>Suprem Poker is a private platform played with <b>virtual credit</b>, for adults over <b>18</b> only. Set limits, take breaks and stop when it is no longer fun.</p>']],
  faq:[['Do I need to download an app to play?','No. Suprem Poker runs in the browser on phones, tablets and computers; you can add it to your home screen to open it like an app.'],
   ['Which poker games are available?','No Limit Texas Hold’em and Pot Limit Omaha, at tables for 2, 4, 5, 6 or 9 players.'],
   ['Is the shuffle fair?','Yes. The deck is shuffled with a cryptographic random number generator, and nobody can see hidden cards before the showdown.'],
   ['How old do I have to be?','You must be over 18.']],
  related:['how-to-play-poker','texas-holdem-rules','poker-hand-rankings','poker-glossary']},

 {slug:'how-to-play-poker',title:'How to Play Poker – A Beginner’s Guide in 5 Minutes | Suprem Poker',
  description:'Learn how to play poker in five minutes: the goal, the blinds, the betting actions, the four betting rounds, the showdown and simple tips for your first hands.',
  h1:'How to play poker',intro:'New to poker? This guide covers everything you need for your first hand of Texas Hold’em, the most played poker game in the world.',
  sections:[
   ['The goal','<p>Win chips from the pot. You win either by having the best five-card hand at the end, or by betting so that every other player folds.</p>'],
   ['Your options on every turn','<ul><li><b>Fold</b> – give up the hand.</li><li><b>Check</b> – pass without betting, when nobody has bet yet.</li><li><b>Call</b> – match the current bet.</li><li><b>Bet / Raise</b> – put in chips, or increase someone else’s bet.</li><li><b>All-in</b> – bet every chip you have in front of you.</li></ul>'],
   ['How a hand goes','<ol><li>Two players post the <b>small blind</b> and <b>big blind</b>.</li><li>Everyone gets two private cards and the first betting round starts (<b>preflop</b>).</li><li>Three shared cards are dealt (<b>flop</b>), then a fourth (<b>turn</b>) and a fifth (<b>river</b>), each followed by a betting round.</li><li>If two or more players remain, cards are shown (<b>showdown</b>) and the best hand wins.</li></ol><p>Full details: <a href="/texas-holdem-rules">Texas Hold’em rules</a>.</p>'],
   ['Which hands win','<p>From strongest to weakest: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card. See the <a href="/poker-hand-rankings">poker hand rankings</a> with examples.</p>'],
   ['Five tips for your first sessions','<ol><li>Play fewer hands, but strong ones: big pairs and high cards like A-K, A-Q.</li><li>Play more hands from late position, fewer from early position.</li><li>Don’t chase every draw to the river.</li><li>Watch how opponents bet – it tells you a lot.</li><li>Start at the smallest blinds and take breaks.</li></ol>']],
  faq:[['What is the easiest poker game to learn?','Texas Hold’em: two cards each, five shared cards, and simple betting rounds.'],['How long does it take to learn poker?','A few minutes to learn the rules; much longer to master the strategy.']],
  related:['texas-holdem-rules','poker-hand-rankings','poker-glossary','play-poker-online']},

 {slug:'texas-holdem-rules',title:'Texas Hold’em Rules – How to Play Poker Step by Step | Suprem Poker',
  description:'Texas Hold’em rules explained: blinds, preflop, flop, turn, river, showdown, all-in and side pots. A clear beginner’s guide to No Limit Hold’em.',
  h1:'Texas Hold’em rules',intro:'Texas Hold’em is the most popular poker game in the world, and you can learn it in minutes: every player gets two private cards, five shared cards are dealt to the middle, and the best five-card hand wins – unless everyone else folds first.',
  sections:[
   ['The goal','<p>Win the chips in the pot, either by holding the best hand at the showdown or by making every other player fold.</p>'],
   ['The button and the blinds','<p>The dealer button moves one seat clockwise after every hand. The two players to its left post forced bets: the <b>small blind</b> and the <b>big blind</b> (usually twice the small blind). The big blind also sets the minimum bet.</p>'],
   ['Four betting rounds','<ol><li><b>Preflop</b> – two cards each; the player after the big blind acts first and can fold, call or raise.</li><li><b>Flop</b> – three community cards; players can now also check when nobody has bet.</li><li><b>Turn</b> – the fourth community card and another betting round.</li><li><b>River</b> – the fifth card and the last betting round.</li></ol>'],
   ['Showdown','<p>The remaining players show their cards. Each makes the best five-card hand from any combination of their two cards and the five on the board. The highest hand wins; equal hands split the pot. See the full <a href="/poker-hand-rankings">poker hand rankings</a>.</p>'],
   ['No Limit, all-in and side pots','<p>In No Limit Hold’em you can bet all your chips at any time (<b>all-in</b>). A raise must be at least the size of the previous bet or raise. When a player is all-in for less than the others, a <b>side pot</b> is made: that player can only win what they matched from each opponent.</p>'],
   ['Beginner tips','<ul><li>Play fewer, stronger hands.</li><li>Position matters: acting last gives you more information.</li><li>Folding on time saves more chips than any bluff wins.</li><li>Take a break after a big loss.</li></ul>']],
  faq:[['How many cards does each player get in Texas Hold’em?','Two private cards. Five community cards follow: three on the flop, one on the turn and one on the river.'],
   ['Do I have to use both of my cards?','No. Your hand is the best five cards out of the seven available; you may use two, one or none of your own cards.'],
   ['What happens when two hands are equal?','The highest unpaired card (the kicker) decides; if that is equal too, the pot is split.']],
  related:['poker-hand-rankings','omaha-poker-rules','how-to-play-poker','poker-glossary']},

 {slug:'poker-hand-rankings',title:'Poker Hand Rankings – From High Card to Royal Flush | Suprem Poker',
  description:'Poker hand rankings from best to worst: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card.',
  h1:'Poker hand rankings',intro:'In Texas Hold’em and Omaha the best five-card hand wins. Here is the full order, from the strongest hand to the weakest.',
  sections:[
   ['From strongest to weakest','<ol class="ranks"><li><b>Royal Flush</b> – A K Q J 10 of one suit.</li><li><b>Straight Flush</b> – five cards in a row of one suit.</li><li><b>Four of a Kind</b> – four cards of the same rank.</li><li><b>Full House</b> – three of a kind plus a pair.</li><li><b>Flush</b> – five cards of one suit.</li><li><b>Straight</b> – five cards in a row; the ace can be high (A-K-Q-J-10) or low (5-4-3-2-A).</li><li><b>Three of a Kind</b></li><li><b>Two Pair</b></li><li><b>One Pair</b></li><li><b>High Card</b></li></ol>'],
   ['Ties and kickers','<p>When two players hold the same kind of hand, the ranks decide; if the combination is identical, the highest remaining card (the <b>kicker</b>) decides. Suits never break a tie: equal hands split the pot.</p>'],
   ['Learn more','<ul><li><a href="/texas-holdem-rules">Texas Hold’em rules</a></li><li><a href="/omaha-poker-rules">Omaha poker rules</a> – in Omaha you must use exactly two cards from your hand</li></ul>']],
  faq:[['What is the best hand in poker?','A royal flush: ace, king, queen, jack and ten of the same suit.'],['Does a flush beat a straight?','Yes, a flush beats a straight.'],['Does a full house beat a flush?','Yes, a full house beats a flush.']],
  related:['texas-holdem-rules','omaha-poker-rules','poker-glossary','play-poker-online']},

 {slug:'omaha-poker-rules',title:'Omaha Poker Rules – How to Play Pot Limit Omaha (PLO) | Suprem Poker',
  description:'How to play Pot Limit Omaha: four hole cards, use exactly two from your hand and three from the board, pot-limit betting, and the key differences from Texas Hold’em.',
  h1:'Omaha poker rules',intro:'Pot Limit Omaha (PLO) is played like Texas Hold’em – blinds, flop, turn and river – with two big differences: every player gets four cards, and the largest bet is the size of the pot.',
  sections:[
   ['Four cards, exactly two','<p>You get <b>four</b> private cards and must make your five-card hand with <b>exactly two</b> of them and <b>exactly three</b> board cards. Four hearts on the board and one heart in your hand is <b>not</b> a flush.</p>'],
   ['Pot-limit betting','<p>The maximum bet or raise is the size of the pot at that moment, including your call. Hand rankings are the same as in Hold’em: see the <a href="/poker-hand-rankings">poker hand rankings</a>.</p>'],
   ['Omaha vs Hold’em','<ul><li>4 hole cards instead of 2.</li><li>Exactly 2 from the hand and 3 from the board.</li><li>Bets are capped at the pot size.</li><li>Winning hands are stronger on average.</li></ul>']],
  faq:[['How many cards do you get in Omaha?','Four private cards.'],['How many hole cards must you use in Omaha?','Exactly two, together with exactly three community cards.']],
  related:['texas-holdem-rules','poker-hand-rankings','how-to-play-poker','play-poker-online']},
 {slug:'poker-glossary',title:'Poker Glossary – Poker Terms Every Player Should Know | Suprem Poker',
  description:'Poker terms explained simply: blinds, button, check, call, raise, fold, all-in, flop, turn, river, pot, side pot, kicker, nuts, rake, tilt, heads-up and more.',
  h1:'Poker glossary',intro:'The words you will hear at every poker table, explained in one line each.',
  sections:[
   ['Actions','<dl><dt>Fold</dt><dd>Give up the hand and any claim to the pot.</dd><dt>Check</dt><dd>Pass without betting when nobody has bet.</dd><dt>Call</dt><dd>Match the last bet.</dd><dt>Bet</dt><dd>Make the first bet of a round.</dd><dt>Raise</dt><dd>Increase another player’s bet.</dd><dt>All-in</dt><dd>Bet all the chips in front of you.</dd></dl>'],
   ['Table and hand','<dl><dt>Button</dt><dd>The dealer position, which acts last after the flop; it moves one seat after each hand.</dd><dt>Small blind / Big blind</dt><dd>Forced bets of the two players after the button.</dd><dt>Preflop</dt><dd>The first betting round, before any community card.</dd><dt>Flop</dt><dd>The first three community cards.</dd><dt>Turn</dt><dd>The fourth community card.</dd><dt>River</dt><dd>The fifth and last community card.</dd><dt>Showdown</dt><dd>Showing the cards at the end of the hand.</dd></dl>'],
   ['Pots and chips','<dl><dt>Pot</dt><dd>All the bets in the hand.</dd><dt>Side pot</dt><dd>A separate pot when a player is all-in for less than the others.</dd><dt>Stack</dt><dd>The chips a player has in front of them.</dd><dt>Buy-in</dt><dd>The amount you sit down with.</dd><dt>Rake</dt><dd>The small share of the pot taken by the house.</dd></dl>'],
   ['More terms','<dl><dt>Kicker</dt><dd>The side card that breaks a tie.</dd><dt>Nuts</dt><dd>The best possible hand at that moment.</dd><dt>Heads-up</dt><dd>A game between two players.</dd><dt>Tilt</dt><dd>Playing badly out of frustration.</dd><dt>Bluff</dt><dd>Betting a weak hand to make others fold.</dd></dl><p>Rules in full: <a href="/texas-holdem-rules">Texas Hold’em rules</a> and <a href="/poker-hand-rankings">hand rankings</a>.</p>']],
  faq:[['What does all-in mean in poker?','Betting every chip you have in front of you.'],['What is the flop in poker?','The first three community cards dealt face up in the middle of the table.']],
  related:['how-to-play-poker','texas-holdem-rules','poker-hand-rankings','play-poker-online']},
];
const bySlug=new Map(GUIDES.map(g=>[g.slug,g]));

const CSS=`:root{color-scheme:dark;--bg:#050806;--card:#0d1512;--line:#1d2b25;--text:#e8f2ec;--muted:#9fb3a9;--accent:#53f5b1}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -10%,#12382a 0,#050806 55%) no-repeat,var(--bg);color:var(--text);font:17px/1.7 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--accent)}header,main,footer{max-width:860px;margin:0 auto;padding:0 18px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px}
header img{width:170px;height:auto;display:block}.cta{display:inline-block;background:var(--accent);color:#04140c;font-weight:800;text-decoration:none;border-radius:12px;padding:11px 18px}
nav.crumbs{font-size:14px;color:var(--muted);margin:6px 0 4px}nav.crumbs a{color:var(--muted)}h1{font-size:clamp(30px,6vw,46px);line-height:1.15;margin:8px 0 12px}h2{font-size:24px;margin:34px 0 8px}
.intro{font-size:19px;color:#cfe0d7}section,.faq,.related{border-top:1px solid var(--line)}dt{font-weight:800;margin-top:10px}dd{margin:0 0 6px;color:#cfe0d7}ol.ranks li{margin:6px 0}
.box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin:28px 0}.faq details{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:10px 0}.faq summary{font-weight:700;cursor:pointer}
.related ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:0;list-style:none}.related li a{display:block;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;text-decoration:none;color:var(--text);font-weight:700}
footer{color:var(--muted);font-size:14px;padding-top:30px;padding-bottom:40px;border-top:1px solid var(--line);margin-top:40px}footer nav a{margin-right:14px}.age{display:inline-block;border:2px solid var(--muted);border-radius:50%;width:34px;height:34px;line-height:30px;text-align:center;font-weight:800;margin-right:8px}`;

const T={en:{home:'Home',guides:'Guides',play:'Play now',cta:'Ready for the table?',ctaText:'Create your free account and take a seat at a Texas Hold’em or Omaha table in seconds.',faq:'Frequently asked questions',related:'Read next',resp:'Suprem Poker is a private platform played with virtual credit, for adults over 18 only. Play responsibly.',updated:'Updated'}};

export function guideHtml(g){const t=T.en,url=SITE+'/'+g.slug;
 const ld=[{'@context':'https://schema.org','@type':'Article',headline:g.h1,description:g.description,inLanguage:'en',dateModified:UPDATED,mainEntityOfPage:url,image:SITE+'/home-table.webp',author:{'@type':'Organization',name:'Suprem Poker',url:SITE},publisher:{'@type':'Organization',name:'Suprem Poker',logo:{'@type':'ImageObject',url:SITE+'/icon-512.png'}}},
  {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:t.home,item:SITE+'/'},{'@type':'ListItem',position:2,name:g.h1,item:url}]},
  ...(g.faq?.length?[{'@context':'https://schema.org','@type':'FAQPage',mainEntity:g.faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]:[])];
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(g.title)}</title><meta name="description" content="${esc(g.description)}"><link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large"><meta name="theme-color" content="#050806"><link rel="icon" type="image/png" href="/icon.png?v=2"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<meta property="og:type" content="article"><meta property="og:site_name" content="Suprem Poker"><meta property="og:title" content="${esc(g.title)}"><meta property="og:description" content="${esc(g.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/home-table.webp"><meta property="og:locale" content="en_US"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script><style>${CSS}</style></head>
<body><header><a href="/" aria-label="Suprem Poker"><img src="/logo.webp" alt="Suprem Poker" width="1000" height="235"></a><a class="cta" href="/">${t.play}</a></header>
<main><nav class="crumbs" aria-label="Breadcrumb"><a href="/">${t.home}</a> › ${esc(g.h1)}</nav><article><h1>${esc(g.h1)}</h1><p class="intro">${esc(g.intro)}</p>
${g.sections.map(([h,html])=>`<section><h2>${esc(h)}</h2>${html}</section>`).join('\n')}
<div class="box"><h2 style="margin-top:0">${t.cta}</h2><p>${t.ctaText}</p><a class="cta" href="/">${t.play}</a></div>
${g.faq?.length?`<div class="faq"><h2>${t.faq}</h2>${g.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`:''}
${g.related?.length?`<nav class="related" aria-label="${t.related}"><h2>${t.related}</h2><ul>${g.related.map(s=>bySlug.get(s)).filter(Boolean).map(r=>`<li><a href="/${r.slug}">${esc(r.h1)}</a></li>`).join('')}</ul></nav>`:''}
<p style="color:var(--muted);font-size:14px">${t.updated}: ${UPDATED}</p></article></main>
<footer><p><span class="age">18+</span>${t.resp}</p><nav aria-label="${t.guides}">${GUIDES.map(x=>`<a href="/${x.slug}">${esc(x.h1)}</a>`).join('')}</nav><p>© 2026 Suprem Poker</p></footer></body></html>`;}

export const robotsTxt=host=>/^cenb\./i.test(String(host||''))?'User-agent: *\nDisallow: /\n':`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /cenb\n\nSitemap: ${SITE}/sitemap.xml\n`;
export function sitemapXml(){const urls=[{loc:SITE+'/',pr:'1.0'},...GUIDES.map(g=>({loc:SITE+'/'+g.slug,pr:g.slug==='play-poker-online'?'0.9':'0.8'}))];
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`<url><loc>${u.loc}</loc><lastmod>${UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${u.pr}</priority></url>`).join('\n')+'\n</urlset>\n';}

// What the server sends for a path: a guide, robots.txt or sitemap.xml (null: not an SEO path).
export function seoResponse(host,pathname){
 if(pathname==='/robots.txt')return {type:'text/plain; charset=utf-8',body:robotsTxt(host)};
 if(/^cenb\./i.test(String(host||'')))return null;
 if(pathname==='/sitemap.xml')return {type:'application/xml; charset=utf-8',body:sitemapXml()};
 const g=bySlug.get(pathname.replace(/^\/|\/$/g,''));return g?{type:'text/html; charset=utf-8',body:guideHtml(g)}:null;}
