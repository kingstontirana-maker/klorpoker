// SEO: robots.txt, sitemap.xml and the guide pages (in English, for players everywhere) that search engines can read
// without running the app. Each guide is plain HTML made on the server from the list below.
import {createHash} from 'node:crypto';
export const SITE='https://suprempoker.com';
// IndexNow (Bing, Yandex, Seznam, Naver): a public key, served at /<key>.txt to prove the site is ours.
export const INDEXNOW_KEY='0405b5ecc4ce7fbfa2c3dc7f6b5ab1c0';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const UPDATED='2026-12-26';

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
   ['Real money with crypto','<p>Play for <a href="/real-money-poker">real money</a> with a <a href="/crypto-poker">crypto cashier</a>: deposit and withdraw <a href="/usdt-poker">USDT</a> on the Tron network (TRC20). See <a href="/crypto-poker-deposits-withdrawals">how deposits and withdrawals work</a>.</p>'],
   ['Play responsibly','<p>Suprem Poker is for adults over <b>18</b> only. Set a budget, take breaks and stop when it is no longer fun.</p>']],
  faq:[['Do I need to download an app to play?','No. Suprem Poker runs in the browser on phones, tablets and computers; you can add it to your home screen to open it like an app.'],
   ['Which poker games are available?','No Limit Texas Hold’em and Pot Limit Omaha, at tables for 2, 4, 5, 6 or 9 players.'],
   ['Is the shuffle fair?','Yes. The deck is shuffled with a cryptographic random number generator, and nobody can see hidden cards before the showdown.'],
   ['How old do I have to be?','You must be over 18.']],
  related:['real-money-poker','crypto-poker','how-to-play-poker','texas-holdem-rules']},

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
 {slug:'poker-odds-and-outs',title:'Poker Odds and Outs – The Rule of 2 and 4 Explained | Suprem Poker',
  description:'Learn to count outs and turn them into odds with the rule of 2 and 4. Flush draw, straight draw and gutshot odds, with a quick reference table.',
  h1:'Poker odds and outs',intro:'Knowing your chances of hitting a draw is the single most useful piece of poker math. It takes two steps: count your outs, then turn them into a percentage.',
  sections:[
   ['What is an out?','<p>An <b>out</b> is a card still in the deck that improves your hand to one you expect to win. With four hearts after the flop, the nine hearts you have not seen are your outs to a flush.</p>'],
   ['The rule of 2 and 4','<ul><li>On the <b>flop</b>, with two cards to come: outs × <b>4</b> ≈ your chance to hit by the river.</li><li>On the <b>turn</b>, with one card to come: outs × <b>2</b> ≈ your chance to hit on the river.</li></ul><p>It is an estimate, close enough to decide at the table.</p>'],
   ['Common draws','<table><thead><tr><th>Draw</th><th>Outs</th><th>Flop → river</th><th>Turn → river</th></tr></thead><tbody><tr><td>Flush draw</td><td>9</td><td>35%</td><td>20%</td></tr><tr><td>Open-ended straight draw</td><td>8</td><td>31.5%</td><td>17%</td></tr><tr><td>Two overcards</td><td>6</td><td>24%</td><td>13%</td></tr><tr><td>Gutshot straight draw</td><td>4</td><td>16.5%</td><td>9%</td></tr><tr><td>Flush + open-ended draw</td><td>15</td><td>54%</td><td>33%</td></tr></tbody></table>'],
   ['Don’t count dirty outs','<p>Some outs help you but help your opponent more – for example a card that completes your straight but also puts four of a suit on the board. Discount those when the action suggests a stronger hand.</p>'],
   ['Put it to work','<p>Odds only matter compared with the price you are paying. The next step is <a href="/pot-odds">pot odds</a>: whether a call is worth it.</p>']],
  faq:[['What is the rule of 2 and 4 in poker?','A quick estimate: multiply your outs by 4 on the flop (two cards to come) or by 2 on the turn (one card to come) to get your approximate percentage to hit.'],
   ['How many outs does a flush draw have?','Nine outs: thirteen cards of the suit minus the four you can already see.']],
  related:['pot-odds','poker-hand-rankings','best-starting-hands-texas-holdem','poker-glossary']},

 {slug:'pot-odds',title:'Pot Odds in Poker – When a Call Is Worth It | Suprem Poker',
  description:'Pot odds tell you how often a call must win to break even. Learn the simple formula, see worked examples and compare pot odds with your chance to hit.',
  h1:'Pot odds',intro:'Pot odds compare the price of a call with what you can win. If your chance to win is higher than the share of the pot you must put in, the call is profitable in the long run.',
  sections:[
   ['The formula','<p><b>Required equity = amount to call ÷ (pot after your call)</b></p><p>Example: the pot is 80, your opponent bets 20 (pot now 100). You must call 20 to win 120 in total. 20 ÷ 120 = <b>16.7%</b>. If your hand wins more often than that, calling makes money over time.</p>'],
   ['Compare with your outs','<p>With a flush draw on the turn you hit about 20% of the time (<a href="/poker-odds-and-outs">rule of 2 and 4</a>). Against a required 16.7%, the call is good. Against a pot-sized bet (required 33%) it is not – unless you expect to win more later.</p>'],
   ['Quick reference','<table><thead><tr><th>Bet size</th><th>Equity you need to call</th></tr></thead><tbody><tr><td>¼ pot</td><td>17%</td></tr><tr><td>⅓ pot</td><td>20%</td></tr><tr><td>½ pot</td><td>25%</td></tr><tr><td>¾ pot</td><td>30%</td></tr><tr><td>Pot</td><td>33%</td></tr><tr><td>2× pot</td><td>40%</td></tr></tbody></table>'],
   ['Implied odds','<p>Sometimes the pot odds are not quite there, but you will win extra chips on later streets when you hit. These <b>implied odds</b> justify calling with draws that are well hidden, like a small pocket pair hoping for a set.</p>']],
  faq:[['How do you calculate pot odds?','Divide the amount you must call by the total pot after your call. The result is the share of the time you must win to break even.'],
   ['What equity do I need to call a pot-sized bet?','About 33%.']],
  related:['poker-odds-and-outs','poker-positions','how-to-bluff-in-poker','poker-glossary']},

 {slug:'best-starting-hands-texas-holdem',title:'Best Starting Hands in Texas Hold’em – Which Hands to Play | Suprem Poker',
  description:'The best Texas Hold’em starting hands, grouped from premium to playable, how position changes them, and the odds of being dealt pocket aces or any pair.',
  h1:'Best starting hands in Texas Hold’em',intro:'Most of your results are decided before the flop: by which two cards you choose to play. Here are the strongest hands and how to use them.',
  sections:[
   ['Premium hands','<p><b>AA, KK, QQ, AK</b> – raise with them from any position, and re-raise when someone raised before you.</p>'],
   ['Strong hands','<p><b>JJ, TT, AQ, AJ suited, KQ suited</b> – raise first in from most positions; be more careful against heavy action.</p>'],
   ['Playable hands','<p>Middle pairs (99–66), suited aces (A9s–A2s), suited connectors (T9s, 98s, 87s) and broadways like KJ, QJ. Play them mostly from late position, where you act after your opponents. See <a href="/poker-positions">poker positions</a>.</p>'],
   ['Hands that cost the most','<p>Offsuit hands with a weak kicker (K7o, Q5o, J4o) look playable but often win small pots and lose big ones. Fold them, especially early.</p>'],
   ['How often you get them','<table><thead><tr><th>Hand</th><th>Chance per hand</th></tr></thead><tbody><tr><td>Pocket aces</td><td>0.45% (1 in 221)</td></tr><tr><td>Any pocket pair</td><td>5.9% (1 in 17)</td></tr><tr><td>Ace-King</td><td>1.2% (1 in 83)</td></tr><tr><td>Any suited hand</td><td>23.5%</td></tr></tbody></table>']],
  faq:[['What is the best starting hand in Texas Hold’em?','Pocket aces (AA).'],['How often are you dealt pocket aces?','About once every 221 hands.']],
  related:['poker-positions','texas-holdem-rules','poker-odds-and-outs','how-to-play-poker']},

 {slug:'poker-positions',title:'Poker Positions Explained – Button, Blinds, UTG and Cutoff | Suprem Poker',
  description:'Poker table positions explained: under the gun, middle position, hijack, cutoff, button and the blinds, and why acting last is worth so much.',
  h1:'Poker positions explained',intro:'Where you sit relative to the dealer button changes how you should play every hand. Acting after your opponents means you see what they do before you decide.',
  sections:[
   ['The positions at a 9-player table','<ol><li><b>Small blind (SB)</b> and <b>big blind (BB)</b> – post the blinds; they act last preflop but first after the flop.</li><li><b>Under the gun (UTG)</b> – first to act preflop; play your tightest range here.</li><li><b>UTG+1, middle position (MP), lojack</b> – still early: open slightly more hands.</li><li><b>Hijack (HJ)</b> and <b>cutoff (CO)</b> – late position; widen your range.</li><li><b>Button (BTN)</b> – the best seat: you act last on every street after the flop.</li></ol>'],
   ['Why position wins','<ul><li>You see your opponents’ actions before you decide.</li><li>You control the pot size: check behind to take a free card, or bet when they show weakness.</li><li>Bluffs work better because you act with more information.</li></ul>'],
   ['Short-handed and heads-up','<p>At 6-player tables the early seats disappear, so every hand is played wider. Heads-up, the button posts the small blind, acts first before the flop and last after it. More in <a href="/heads-up-poker-strategy">heads-up poker strategy</a>.</p>']],
  faq:[['What is the best position in poker?','The button, because it acts last on the flop, turn and river.'],['What does UTG mean?','Under the gun: the first player to act before the flop, sitting just after the big blind.']],
  related:['best-starting-hands-texas-holdem','heads-up-poker-strategy','how-to-bluff-in-poker','texas-holdem-rules']},

 {slug:'how-to-bluff-in-poker',title:'How to Bluff in Poker – When It Works and When It Doesn’t | Suprem Poker',
  description:'How to bluff in poker: the best spots, semi-bluffs with draws, bet sizing, the board textures that help, and the opponents you should never bluff.',
  h1:'How to bluff in poker',intro:'A bluff is a bet with a weak hand to make a better hand fold. Done in the right spot it wins pots you could never win at showdown; done in the wrong one it burns chips.',
  sections:[
   ['Good bluffing spots','<ul><li><b>In position</b>, when your opponent checks to you.</li><li><b>Against few opponents</b> – bluffing three players at once rarely works.</li><li><b>When your story makes sense</b>: your earlier bets should fit the strong hand you are representing.</li><li><b>On scary cards</b> – an ace or a card that completes an obvious draw.</li></ul>'],
   ['The semi-bluff','<p>Betting with a draw (for example a flush draw) wins two ways: your opponent folds now, or you hit later. It is the most profitable kind of bluff. Count your chances with the <a href="/poker-odds-and-outs">rule of 2 and 4</a>.</p>'],
   ['Sizing','<p>Your bluff only needs to work a certain share of the time. A half-pot bet must work 33% of the time to break even; a pot-sized bet must work 50% of the time. Bet the size you would use with a real hand, so your bets don’t give you away.</p>'],
   ['Who not to bluff','<p>Players who call everything, beginners who “want to see” your cards, and anyone who has already put most of their chips in the pot.</p>']],
  faq:[['What is a semi-bluff?','A bet with a hand that is not best now but can improve, such as a flush or straight draw.'],['How often does a bluff need to work?','For a half-pot bet, 33% of the time; for a pot-sized bet, 50%.']],
  related:['poker-positions','pot-odds','poker-odds-and-outs','poker-glossary']},

 {slug:'heads-up-poker-strategy',title:'Heads-Up Poker Strategy – How to Win One-on-One | Suprem Poker',
  description:'Heads-up poker strategy: how the blinds work with two players, which hands to play from the button, aggression, and adjusting to your opponent.',
  h1:'Heads-up poker strategy',intro:'Heads-up means just two players at the table. Hand values change completely: you play far more hands, and aggression is rewarded.',
  sections:[
   ['How the blinds work heads-up','<p>The player on the <b>button posts the small blind</b>, acts <b>first before the flop</b> and <b>last after the flop</b>. The other player posts the big blind.</p>'],
   ['Play many more hands','<p>You pay a blind every hand, so waiting for premium cards is too expensive. From the button, raising most hands – any ace, any pair, most kings and suited or connected cards – is standard.</p>'],
   ['Be the aggressor','<p>With two players, most hands miss the flop. The player who bets first usually takes the pot. Follow up your preflop raise with small bets on dry boards.</p>'],
   ['Adjust to your opponent','<ul><li>Against someone who folds a lot: raise and bluff more.</li><li>Against someone who calls everything: bet your good hands bigger and bluff less.</li></ul><p>Suprem Poker has heads-up tables for 2 players – see <a href="/play-poker-online">play poker online</a>.</p>']],
  faq:[['Who acts first in heads-up poker?','The button (who posts the small blind) acts first before the flop and last on later streets.']],
  related:['poker-positions','best-starting-hands-texas-holdem','how-to-bluff-in-poker','play-poker-online']},

 {slug:'poker-bankroll-management',title:'Poker Bankroll Management – How to Protect Your Chips | Suprem Poker',
  description:'Poker bankroll management made simple: how many buy-ins to keep, when to move up or down in stakes, and how to handle downswings and tilt.',
  h1:'Poker bankroll management',intro:'Even the best players lose for days at a time. Bankroll management means playing at stakes small enough that a bad run never knocks you out of the game.',
  sections:[
   ['How many buy-ins','<p>A common guideline for cash games is to keep <b>20 to 30 buy-ins</b> for the stakes you play. If a full buy-in at your table is 100, that is 2,000–3,000 in your bankroll.</p>'],
   ['Moving up and down','<ul><li>Move up when you have the buy-ins for the next level and you are winning at yours.</li><li>Move down without ego when your bankroll drops below the guideline.</li></ul>'],
   ['Downswings and tilt','<p>Variance is part of poker. Set a stop-loss for each session, take breaks after big pots, and never play to “win it back”.</p>'],
   ['Play responsibly','<p>Suprem Poker is for adults over 18 only. Only play with money you can afford to lose, set limits before you sit down and stop when it is no longer fun.</p>']],
  faq:[['How many buy-ins do I need for poker?','A common guideline for cash games is 20 to 30 buy-ins for your stakes.']],
  related:['pot-odds','how-to-play-poker','poker-glossary','play-poker-online']},

 {slug:'no-limit-vs-pot-limit',title:'No Limit vs Pot Limit Poker – What Is the Difference? | Suprem Poker',
  description:'No Limit vs Pot Limit poker explained: how much you can bet in each, how to calculate a pot-sized raise, and why Omaha is usually played pot limit.',
  h1:'No Limit vs Pot Limit',intro:'The betting structure decides how much you can bet. Texas Hold’em is usually No Limit; Omaha is usually Pot Limit.',
  sections:[
   ['No Limit','<p>You can bet any amount from the minimum up to <b>all your chips</b> at any time. A raise must be at least as big as the previous bet or raise.</p>'],
   ['Pot Limit','<p>The biggest bet or raise allowed is the <b>size of the pot</b>. For a raise, you first count your call into the pot, then raise by that total.</p><p>Example: the pot is 10 and your opponent bets 5. You call 5 (pot becomes 20), then raise 20: your maximum raise is to <b>25</b>.</p>'],
   ['Why Omaha is pot limit','<p>With four cards each, <a href="/omaha-poker-rules">Omaha</a> hands run close together and pots grow fast. The pot limit keeps the game playable without unlimited all-ins before the flop.</p>'],
   ['Which to start with','<p>Most players learn <a href="/texas-holdem-rules">No Limit Texas Hold’em</a> first, then try Pot Limit Omaha for bigger action.</p>']],
  faq:[['What is the maximum bet in pot limit?','The size of the pot, counting your call first when you raise.'],['Can you go all-in in pot limit?','Only if your chips are less than or equal to a pot-sized bet.']],
  related:['omaha-poker-rules','texas-holdem-rules','texas-holdem-vs-omaha','poker-glossary']},

 {slug:'texas-holdem-vs-omaha',title:'Texas Hold’em vs Omaha – Which Poker Game Should You Play? | Suprem Poker',
  description:'Texas Hold’em vs Omaha compared: hole cards, how hands are made, betting limits, hand strength and variance, and which game suits beginners.',
  h1:'Texas Hold’em vs Omaha',intro:'Both games use blinds, a flop, a turn and a river. The differences are in your hand – and they change how strong a winning hand needs to be.',
  sections:[
   ['Side by side','<table><thead><tr><th></th><th>Texas Hold’em</th><th>Omaha</th></tr></thead><tbody><tr><td>Hole cards</td><td>2</td><td>4</td></tr><tr><td>Cards used from your hand</td><td>0, 1 or 2</td><td>Exactly 2</td></tr><tr><td>Usual betting</td><td>No Limit</td><td>Pot Limit</td></tr><tr><td>Typical winning hand</td><td>Top pair or better</td><td>Two pair, straights, flushes</td></tr><tr><td>Swings</td><td>Medium</td><td>Bigger</td></tr></tbody></table>'],
   ['Which is better for beginners?','<p><a href="/texas-holdem-rules">Texas Hold’em</a>: fewer combinations to read and simpler hand values. Once you are comfortable, <a href="/omaha-poker-rules">Omaha</a> offers more action and bigger pots.</p>'],
   ['The trap for Hold’em players','<p>In Omaha you must use exactly two cards from your hand. A single ace of hearts with four hearts on the board is not a flush.</p>']],
  faq:[['Is Omaha harder than Texas Hold’em?','Usually yes: four hole cards create many more combinations, and hands are closer in value.']],
  related:['omaha-poker-rules','texas-holdem-rules','no-limit-vs-pot-limit','poker-hand-rankings']},

 {slug:'is-online-poker-fair',title:'Is Online Poker Fair? How Card Shuffling Works | Suprem Poker',
  description:'Is online poker rigged? How a fair online shuffle works, why cryptographic randomness matters, what bad beats really mean, and how Suprem Poker deals cards.',
  h1:'Is online poker fair?',intro:'Every poker player has felt “that was rigged” after a bad beat. Here is how a fair online deal works, and what to look for in a poker room.',
  sections:[
   ['How the deck is shuffled','<p>A fair poker room shuffles with an algorithm that gives every order of the 52 cards the same chance. Suprem Poker uses the <b>Fisher–Yates shuffle</b> driven by a <b>cryptographic random number generator</b> – the same kind of randomness used to protect passwords and payments. A fresh deck is shuffled for every hand.</p>'],
   ['Nobody sees hidden cards','<p>Your hole cards are sent only to you. Other players, spectators and staff cannot see them before the showdown.</p>'],
   ['Why bad beats feel so common','<ul><li>Online you play many more hands per hour, so rare events show up more often.</li><li>We remember painful losses far better than the times our aces held.</li><li>A 20% draw still hits one time in five.</li></ul><p>Understand the numbers with <a href="/poker-odds-and-outs">poker odds and outs</a>.</p>'],
   ['Fair play at the table','<p>Rules such as the turn timer, the time bank, side pots and split pots are applied automatically, the same for every player.</p>']],
  faq:[['Is online poker rigged?','A fair poker room shuffles with a proven algorithm and cryptographic randomness, so every card order is equally likely. Bad beats happen because many hands are played, not because the deck is fixed.'],
   ['How does Suprem Poker shuffle the cards?','With the Fisher–Yates shuffle and a cryptographic random number generator, with a new shuffle for every hand.']],
  related:['poker-odds-and-outs','play-poker-online','how-to-play-poker','texas-holdem-rules']},

 {slug:'mobile-poker',title:'Mobile Poker – Play on Your Phone or Tablet, No Download | Suprem Poker',
  description:'Play online poker on your phone or tablet straight from the browser: no app store download, one-handed controls, iPad and Android tablet support, real money tables.',
  h1:'Mobile poker on your phone and tablet',intro:'You don’t need an app store download to play poker on your phone or tablet. Suprem Poker runs in the mobile browser with a table built for touch screens, from small phones to large tablets.',
  alt:{de:'de/poker-mobil-spielen'},
  sections:[
   ['Built for phones','<ul><li>Big cards and buttons you can reach with one thumb.</li><li>A bet slider and quick bet sizes for fast decisions.</li><li>Portrait and landscape layouts.</li></ul>'],
   ['Online poker on a tablet','<p>On an iPad or Android tablet the table uses the larger screen: bigger cards, more room for the bet controls and a clear view of every seat, even at 9-player tables. Open the site in Safari or Chrome and play – no app needed.</p>'],
   ['Add it to your home screen','<p><b>iPhone and iPad:</b> open the site in Safari, tap Share, then “Add to Home Screen”. <b>Android:</b> open it in Chrome, tap the menu, then “Add to Home screen”. It opens full screen like an app.</p>'],
   ['Which devices work?','<ul><li>iPhone and iPad with an up-to-date Safari.</li><li>Android phones and tablets with Chrome or another modern browser.</li><li>Windows, Mac and Linux computers.</li></ul>'],
   ['Tips for mobile poker','<ul><li>Use Wi-Fi or a stable mobile connection – the turn timer keeps running.</li><li>Keep your time bank for big decisions.</li><li>Start at a 6-player or heads-up table if your screen is small.</li></ul>'],
   ['Switch devices any time','<p>Start on your computer and continue on your phone with the same account. More on the games in <a href="/play-poker-online">play poker online</a> and the <a href="/real-money-poker-app">real money poker app</a>.</p>']],
  faq:[['Do I need to download an app to play poker on my phone?','No. Suprem Poker works in the mobile browser, and you can add it to your home screen to open it like an app.'],
   ['Can I play poker on a tablet?','Yes. Suprem Poker works on iPad and Android tablets in the browser, with a layout that uses the larger screen.'],
   ['Can I play for real money on mobile?','Yes. The same account, cashier and real money tables are available on your phone and tablet.']],
  related:['real-money-poker-app','play-poker-online','how-to-play-poker','is-online-poker-fair']},

 {slug:'poker-etiquette',title:'Poker Etiquette – Table Manners for Online Poker | Suprem Poker',
  description:'Online poker etiquette: act in turn, don’t slow-roll, keep the chat friendly, use your time bank wisely and respect other players at the table.',
  h1:'Poker etiquette',intro:'Good manners make every table more fun. These are the unwritten rules most players expect online.',
  sections:[
   ['At the table','<ul><li><b>Act in reasonable time.</b> Take a moment on big decisions, but don’t stall every hand – save the time bank for when you need it.</li><li><b>Don’t slow-roll.</b> If you have the winning hand at showdown, show it right away.</li><li><b>Don’t sit out for long</b> at a busy table; let someone else play.</li></ul>'],
   ['In the chat','<ul><li>Keep it friendly – no insults after a bad beat.</li><li>Don’t give advice about a hand that is still in play.</li><li>Report abusive messages instead of answering them.</li></ul>'],
   ['Fair play','<p>One account per player, and never share information about hands with other players at the same table.</p>']],
  faq:[['What is slow-rolling in poker?','Taking a long time to show the winning hand at showdown. It is considered bad manners.']],
  related:['poker-glossary','how-to-play-poker','play-poker-online','texas-holdem-rules']},
 {slug:'real-money-poker',title:'Real Money Poker Online – Play Texas Hold’em & Omaha with USDT | Suprem Poker',
  description:'Play poker online for real money: No Limit Texas Hold’em and Pot Limit Omaha with USDT deposits and withdrawals, real-time tables and a cryptographic shuffle.',
  h1:'Real money poker online',intro:'Suprem Poker is a real-money poker room: you deposit USDT, play No Limit Texas Hold’em and Pot Limit Omaha against real players, and withdraw your winnings in USDT.',
  sections:[
   ['How real money play works','<ol><li><b>Create your account</b> and confirm your email.</li><li><b>Deposit USDT</b> on the Tron network (TRC20) from the cashier. Your balance is shown in euros.</li><li><b>Pick a table</b> by game, stakes and table size, and buy in.</li><li><b>Withdraw</b> your balance back to your own USDT TRC20 address whenever you like.</li></ol><p>Step-by-step details: <a href="/crypto-poker-deposits-withdrawals">deposits and withdrawals</a>. New to it? Read <a href="/start-playing-poker-for-real-money">how to start playing poker for real money</a>.</p>'],
   ['Games and stakes','<ul><li><a href="/texas-holdem-real-money">Texas Hold’em for real money</a> and <a href="/omaha-poker-real-money">Pot Limit Omaha for real money</a>.</li><li>Tables for 2 (heads-up), 4, 5, 6 or 9 players.</li><li>Stakes from <a href="/micro-stakes-poker">micro stakes</a> (€0.01/€0.02) upward, so you can start small.</li><li>Play on your phone with the <a href="/real-money-poker-app">real money poker app</a>.</li></ul>'],
   ['Why play here','<ul><li><b>Real-time tables</b> on phone, tablet and PC, no download.</li><li><b>A fair deal</b>: the Fisher–Yates shuffle with a cryptographic random number generator, a new shuffle every hand. See <a href="/is-online-poker-fair">is online poker fair?</a></li><li><b>Fast crypto cashier</b>: USDT deposits are credited automatically as soon as the transfer is final on the blockchain.</li><li><b>No hidden cards</b>: nobody, staff included, sees your hole cards.</li></ul>'],
   ['Before you play for real money','<ul><li>Learn the basics first: <a href="/how-to-play-poker">how to play poker</a> and <a href="/poker-hand-rankings">hand rankings</a>.</li><li>Start at the lowest stakes and follow simple <a href="/poker-bankroll-management">bankroll management</a>.</li><li>Only play with money you can afford to lose.</li></ul>'],
   ['Play responsibly','<p>Real money poker is for adults over <b>18</b> only, where it is permitted. Set a budget before you sit down, take breaks, and stop when it is no longer fun. If gambling is causing you problems, contact a support service such as <a href="https://www.gamblersanonymous.org/" rel="nofollow noopener">Gamblers Anonymous</a>.</p>']],
  faq:[['Can I play poker online for real money on Suprem Poker?','Yes. You deposit USDT (TRC20), play at real-money Texas Hold’em and Omaha tables, and withdraw to your own USDT address.'],
   ['Which currency do I deposit?','USDT on the Tron network (TRC20). Your balance is shown in euros at the rate shown in the cashier.'],
   ['How do I withdraw my winnings?','Request a withdrawal in the cashier with your USDT TRC20 address; after review it is paid in USDT to that address.'],
   ['What is the minimum deposit?','The current minimum deposit and withdrawal are shown in the cashier.']],
  related:['crypto-poker','crypto-poker-deposits-withdrawals','usdt-poker','is-online-poker-fair']},

 {slug:'crypto-poker',title:'Crypto Poker – Play Online Poker with USDT, Bitcoin & Crypto | Suprem Poker',
  description:'Crypto poker explained: fund your account with USDT, play Texas Hold’em and Omaha for real money and withdraw to your own wallet. Coins, fees and safety.',
  h1:'Crypto poker',intro:'Crypto poker means you fund your poker account and cash out with cryptocurrency instead of a bank card. On Suprem Poker the cashier works with USDT, the most used stablecoin, and you can use Bitcoin, Ethereum or almost any coin by swapping it to USDT first.',
  alt:{de:'de/krypto-poker',ru:'ru/kripto-poker'},
  sections:[
   ['What is crypto poker?','<p>At a crypto poker site you send cryptocurrency to the cashier, your balance is credited, and you play normal cash games: <a href="/texas-holdem-real-money">No Limit Texas Hold’em</a> and <a href="/omaha-poker-real-money">Pot Limit Omaha</a>. When you want to cash out, the site sends crypto back to your own wallet. No bank card, no bank transfer and no card details shared with the poker room.</p>'],
   ['Which coins can I use?','<table><thead><tr><th>Coin</th><th>How to play with it</th></tr></thead><tbody><tr><td><b>USDT (Tether) on Tron – TRC20</b></td><td>Deposit directly in the cashier.</td></tr><tr><td><b>Bitcoin (BTC)</b></td><td>Swap BTC to USDT on an exchange or in your wallet, then deposit. See <a href="/bitcoin-poker">Bitcoin poker</a>.</td></tr><tr><td><b>Ethereum (ETH)</b></td><td>Swap ETH to USDT and send it on TRC20. See <a href="/ethereum-poker">Ethereum poker</a>.</td></tr><tr><td>USDT on other networks (ERC20, BEP20…)</td><td>Move it to the Tron network first – only TRC20 is credited.</td></tr><tr><td>Other coins (LTC, SOL, TRX, XRP…)</td><td>Swap to USDT TRC20 first.</td></tr></tbody></table>'],
   ['Why USDT instead of Bitcoin','<p>USDT is a <b>stablecoin</b>: it follows the US dollar, so your bankroll does not jump up and down with the crypto market while you play. On the Tron network (TRC20) transfers are fast and network fees are low. More in <a href="/usdt-poker">USDT poker</a>.</p>'],
   ['How crypto deposits work','<ol><li>In the cashier, choose how many USDT you want to deposit.</li><li>You get the platform’s TRC20 address and an exact amount to send (with a few cents added, which ties the transfer to your request).</li><li>Send exactly that amount of USDT on the Tron network.</li><li>As soon as the transfer is final on the blockchain, your balance is credited automatically.</li></ol>'],
   ['How crypto withdrawals work','<p>Request a withdrawal and enter your own USDT TRC20 address (it starts with “T”). The amount is held, reviewed, then paid in USDT to your address; the withdrawal is marked paid once the blockchain shows the full amount arrived.</p>'],
   ['Crypto poker vs card deposits','<table><thead><tr><th></th><th>Crypto (USDT)</th><th>Bank card</th></tr></thead><tbody><tr><td>Card details shared</td><td>No</td><td>Yes</td></tr><tr><td>Deposit speed</td><td>Minutes</td><td>Instant, but often declined for poker</td></tr><tr><td>Withdrawals</td><td>Straight to your wallet</td><td>Bank transfer, often days</td></tr><tr><td>Works across borders</td><td>Yes</td><td>Depends on your bank</td></tr></tbody></table><p>Full comparison: <a href="/crypto-vs-card-poker-deposits">crypto vs card deposits</a>.</p>'],
   ['How to choose a crypto poker site','<ul><li><b>A stablecoin cashier</b>, so your bankroll keeps its value.</li><li><b>Clear withdrawal rules</b> – how requests are reviewed and paid.</li><li><b>A fair shuffle</b> from a cryptographic random number generator (see <a href="/fair-play">fair play</a>).</li><li><b>Low stakes</b> to start small, and tables on your phone.</li><li><b>Responsible gaming</b> information and a way to contact support.</li></ul>'],
   ['Safety built in','<ul><li>Only real USDT is credited: fake tokens, “flash USDT” and failed transfers are never accepted.</li><li>Every transaction is recorded, so a transfer can never be counted twice.</li><li>Deposits are checked on the blockchain itself, not on a screenshot.</li></ul>'],
   ['Important','<p>Send USDT <b>only on the Tron network (TRC20)</b>. Tokens sent on another network (for example ERC20 or BEP20) do not arrive at the right place and may be lost. Crypto transfers cannot be reversed, so always double-check the address and the amount.</p>']],
  faq:[['What is crypto poker?','Online poker where deposits and withdrawals are made with cryptocurrency. On Suprem Poker the cashier uses USDT on the Tron network (TRC20).'],
   ['Can I deposit Bitcoin or Ethereum?','The cashier accepts USDT (TRC20). Swap your Bitcoin, Ethereum or other coins to USDT on an exchange or in your wallet, then deposit the USDT.'],
   ['How long does a crypto deposit take?','It is credited automatically once the transfer is final on the Tron blockchain, usually within a few minutes.'],
   ['Is crypto poker real money poker?','Yes. You play real money cash games, and your balance can be withdrawn to your own crypto wallet.'],
   ['Is crypto poker legal?','It depends on the country you live in. Check the rules where you are before you play; Suprem Poker is for adults over 18 only.']],
  related:['usdt-poker','bitcoin-poker','ethereum-poker','crypto-poker-deposits-withdrawals']},

 {slug:'usdt-poker',title:'USDT Poker – Play Poker with Tether (USDT TRC20) | Suprem Poker',
  description:'USDT and Tether poker on the Tron network (TRC20): why a stablecoin is the easiest way to fund online poker, networks compared, fees, and your first deposit.',
  h1:'USDT poker (Tether, TRC20)',intro:'USDT (Tether) is the most used stablecoin in online poker. On Suprem Poker you deposit and withdraw USDT on the Tron network and play Texas Hold’em and Omaha for real money in real time.',
  sections:[
   ['Why poker players use USDT','<ul><li><b>Stable value</b> – 1 USDT follows 1 US dollar, so your bankroll stays predictable.</li><li><b>Low fees</b> on the Tron network (TRC20).</li><li><b>Fast</b> – a transfer is final within minutes.</li><li><b>Available everywhere</b> – you can buy USDT on almost every exchange and in many wallet apps.</li></ul>'],
   ['USDT networks compared','<table><thead><tr><th>Network</th><th>Accepted at Suprem Poker</th><th>Typical fees</th></tr></thead><tbody><tr><td><b>Tron (TRC20)</b></td><td><b>Yes</b></td><td>Low</td></tr><tr><td>Ethereum (ERC20)</td><td>No</td><td>Often much higher</td></tr><tr><td>BNB Smart Chain (BEP20)</td><td>No</td><td>Low</td></tr><tr><td>Solana, Polygon and others</td><td>No</td><td>Varies</td></tr></tbody></table><p>It is the same USDT on every network, but a transfer only arrives if both sides use the same network. Always choose <b>TRC20</b>.</p>'],
   ['Tether poker vs Bitcoin poker','<p>With Bitcoin, the value of your bankroll changes with the BTC price – you can win at the table and still lose money if the price drops. With Tether, 100 USDT stays about 100 dollars. That is why the Suprem Poker cashier uses USDT and why Bitcoin players swap to USDT first (see <a href="/bitcoin-poker">Bitcoin poker</a>).</p>'],
   ['Your first USDT deposit, step by step','<ol><li>Buy USDT on an exchange or in a wallet app (guide: <a href="/how-to-buy-usdt-for-poker">how to buy USDT</a>).</li><li>Create your Suprem Poker account and open the cashier.</li><li>Choose the amount; copy the TRC20 address and the exact amount shown.</li><li>Send that exact amount on the <b>Tron (TRC20)</b> network.</li><li>Your balance is credited automatically once the transfer is final.</li></ol>'],
   ['Getting USDT','<ol><li>Buy USDT on an exchange or in a wallet app.</li><li>Choose the <b>Tron (TRC20)</b> network when you send it.</li><li>Make sure you have a little TRX in the sending wallet if it needs it for network fees.</li></ol>'],
   ['Start playing','<p>Pick a <a href="/texas-holdem-rules">Texas Hold’em</a> or <a href="/omaha-poker-rules">Omaha</a> table at the stakes that suit you – from <a href="/micro-stakes-poker">micro stakes</a> upward. When you cash out, your USDT goes back to your own TRC20 address.</p>']],
  faq:[['Is USDT TRC20 the same as USDT ERC20?','It is the same token on different networks. Suprem Poker accepts USDT on Tron (TRC20) only; always choose TRC20 when you send.'],
   ['What is Tether poker?','Online poker funded with Tether (USDT), a stablecoin that follows the US dollar. At Suprem Poker you deposit and withdraw USDT on the Tron network.'],
   ['Why use USDT for poker?','Its value follows the US dollar, fees on Tron are low and transfers are quick.'],
   ['Can I withdraw my winnings in USDT?','Yes. Withdrawals are paid in USDT to the TRC20 address you enter, after review.']],
  related:['crypto-poker','crypto-poker-deposits-withdrawals','how-to-buy-usdt-for-poker','bitcoin-poker']},

 {slug:'crypto-poker-deposits-withdrawals',title:'How to Deposit and Withdraw USDT at an Online Poker Site | Suprem Poker',
  description:'Step-by-step guide to depositing and withdrawing USDT (TRC20) at Suprem Poker: exact amounts, the right network, confirmation times and common mistakes.',
  h1:'Crypto deposits and withdrawals',intro:'A clear walkthrough of the cashier: how to deposit USDT, how to withdraw it, and the mistakes to avoid.',
  sections:[
   ['Deposit in 4 steps','<ol><li>Sign in and open the <b>cashier</b>, then choose <b>Deposit</b>.</li><li>Enter the amount of USDT. You receive the deposit address and the <b>exact amount</b> to send – for example 50.37 USDT.</li><li>From your wallet or exchange, send <b>exactly that amount</b> of USDT on the <b>Tron (TRC20)</b> network to that address.</li><li>Wait for the transfer to become final on the blockchain; your balance is credited automatically, in euros at the rate shown.</li></ol><p>A deposit request stays open for a few hours. If it expires, simply create a new one.</p>'],
   ['Withdraw in 3 steps','<ol><li>Open the cashier and choose <b>Withdraw</b>.</li><li>Enter the amount in euros and your own <b>USDT TRC20 address</b> (it starts with “T”). The amount is held from your balance.</li><li>After review, the USDT is sent to your address. The withdrawal shows as paid once the blockchain confirms the full amount arrived.</li></ol><p>Chips on a table are not part of your balance: leave the table first.</p>'],
   ['Common mistakes','<ul><li><b>Wrong network</b> – sending on ERC20, BEP20 or another chain instead of TRC20.</li><li><b>Wrong amount</b> – the exact amount (with its cents) links the transfer to your request; send it exactly.</li><li><b>Exchange fees</b> – some exchanges take their fee from the amount sent; make sure the amount that arrives is the exact amount.</li><li><b>Wrong withdrawal address</b> – double-check it; blockchain payments cannot be reversed.</li></ul>']],
  faq:[['Which network should I use to deposit?','Tron (TRC20) only.'],['Why must I send an exact amount?','The few cents added to your amount identify your transfer, so it is credited to your account automatically.'],
   ['How are withdrawals paid?','In USDT on the Tron network, to the TRC20 address you enter, after the request is reviewed.']],
  related:['crypto-poker','usdt-poker','real-money-poker','poker-bankroll-management']},
 {slug:'texas-holdem-real-money',title:'Texas Hold’em Real Money – Play No Limit Hold’em Online | Suprem Poker',
  description:'Play Texas Hold’em for real money online: No Limit Hold’em cash tables from €0.01/€0.02 blinds, 2 to 9 players, crypto deposits and fast play on mobile and PC.',
  h1:'Texas Hold’em for real money',intro:'No Limit Texas Hold’em is the most played real money poker game in the world. On Suprem Poker you can sit at a real money Hold’em table in seconds, on your phone or computer.',
  sections:[
   ['Real money Hold’em tables','<ul><li><b>No Limit Texas Hold’em</b> cash games – sit down and leave whenever you like.</li><li>Tables for <b>2 (heads-up), 4, 5, 6 or 9 players</b>.</li><li>Blinds from <b>€0.01/€0.02</b> for beginners up to high stakes for experienced players.</li></ul>'],
   ['How to start','<ol><li>Create your account and confirm your email.</li><li>Fund it with a <a href="/crypto-poker">crypto deposit</a>.</li><li>Choose a Hold’em table by stakes and size, buy in and play.</li><li>Withdraw your winnings in crypto whenever you want.</li></ol>'],
   ['Tips for real money Hold’em','<ul><li>Play tight from early position and wider on the button – see <a href="/poker-positions">poker positions</a>.</li><li>Know which <a href="/best-starting-hands-texas-holdem">starting hands</a> to play.</li><li>Use <a href="/pot-odds">pot odds</a> before calling with draws.</li><li>Start at micro stakes and move up with your bankroll.</li></ul>'],
   ['Fair and fast','<p>Every hand is dealt from a freshly shuffled deck using a cryptographic random number generator, and nobody sees your hole cards. Tables run in real time with a turn timer and a time bank.</p>']],
  faq:[['Can I play Texas Hold’em for real money online?','Yes. Suprem Poker has real money No Limit Texas Hold’em cash tables, funded with crypto deposits.'],
   ['What are the lowest stakes?','Tables start at €0.01/€0.02 blinds.']],
  related:['real-money-poker','micro-stakes-poker','best-starting-hands-texas-holdem','crypto-poker']},

 {slug:'omaha-poker-real-money',title:'Omaha Poker Real Money – Play Pot Limit Omaha Online | Suprem Poker',
  description:'Play Pot Limit Omaha for real money: PLO cash tables for 2 to 9 players, bigger pots than Hold’em, crypto deposits and withdrawals, on mobile and PC.',
  h1:'Omaha poker for real money',intro:'Pot Limit Omaha (PLO) is the action game of poker: four hole cards, more draws and bigger pots. Suprem Poker runs real money PLO tables alongside Hold’em.',
  sections:[
   ['Real money PLO tables','<ul><li><b>Pot Limit Omaha</b> cash games for 2 to 9 players.</li><li>Stakes for every bankroll, from micro blinds upward.</li><li>The same crypto cashier as all real money games.</li></ul>'],
   ['Why players love PLO','<ul><li>Four hole cards mean many more playable hands.</li><li>Draws are bigger, so pots grow fast.</li><li>Pot-limit betting keeps the game deep and full of decisions.</li></ul><p>New to it? Read the <a href="/omaha-poker-rules">Omaha rules</a> and <a href="/texas-holdem-vs-omaha">Hold’em vs Omaha</a>.</p>'],
   ['Before you play PLO for money','<ul><li>Remember: you must use <b>exactly two</b> hole cards.</li><li>Swings are bigger than in Hold’em – keep more buy-ins (see <a href="/poker-bankroll-management">bankroll management</a>).</li><li>Prefer hands whose four cards work together.</li></ul>']],
  faq:[['Can I play Omaha poker for real money?','Yes. Suprem Poker has real money Pot Limit Omaha cash tables.'],['Is Omaha riskier than Hold’em?','Swings are usually bigger, because hands run closer together and pots grow faster.']],
  related:['omaha-poker-rules','real-money-poker','no-limit-vs-pot-limit','crypto-poker']},

 {slug:'bitcoin-poker',title:'Bitcoin Poker – Play Online Poker with BTC (via USDT) | Suprem Poker',
  description:'Bitcoin poker explained: how BTC poker sites work, why a stablecoin cashier protects your bankroll, and how to swap Bitcoin to USDT and play on Suprem Poker.',
  h1:'Bitcoin poker',intro:'Bitcoin poker means playing online poker funded with crypto instead of a bank card. Here is how it works, why a stable bankroll matters, and how to use your BTC to play real money Texas Hold’em and Omaha on Suprem Poker.',
  sections:[
   ['How Bitcoin poker sites work','<p>You send crypto to the poker site, play, and withdraw back to your own wallet. No card details, no bank transfer, and payouts go straight to your wallet.</p>'],
   ['Why our cashier uses a stablecoin','<p>Bitcoin’s price can move 5% or more in a day. If your poker bankroll is in BTC, you can lose money while you are winning at the tables. Suprem Poker’s cashier uses <a href="/usdt-poker">USDT</a>, a stablecoin that follows the US dollar, so your bankroll keeps its value.</p>'],
   ['An example','<p>Say you deposit Bitcoin worth $500 and finish the session exactly even. If BTC fell 8% in the meantime, your bankroll is now worth about $460 – a $40 loss you never played for. With USDT, the same session ends at $500.</p>'],
   ['Three ways to turn BTC into USDT','<ol><li><b>A crypto exchange</b> – sell BTC for USDT, then withdraw the USDT on <b>TRC20</b> to the cashier address.</li><li><b>Swap inside your wallet</b> – many wallet apps can swap BTC to USDT on Tron directly.</li><li><b>An instant swap service</b> – send BTC, receive USDT TRC20 at the address you give.</li></ol><p>Whichever you use, the USDT must arrive on the <b>Tron (TRC20)</b> network. Walkthrough: <a href="/crypto-poker-deposits-withdrawals">deposits and withdrawals</a>.</p>'],
   ['Playing Texas Hold’em with Bitcoin','<p>Once your USDT is credited, choose a <a href="/texas-holdem-real-money">real money Texas Hold’em</a> or <a href="/omaha-poker-real-money">Omaha</a> table, from €0.01/€0.02 blinds up to high stakes. When you cash out you receive USDT, which you can swap back to BTC whenever you like.</p>'],
   ['Is Bitcoin poker anonymous?','<p>Not fully. You still need a poker account, and every blockchain transfer is public on the chain. What crypto does avoid is sharing your bank card details with the poker room.</p>']],
  faq:[['Can I deposit Bitcoin directly?','The cashier accepts USDT on the Tron network (TRC20). Swap your Bitcoin to USDT first, then deposit it.'],
   ['Why not keep my poker bankroll in Bitcoin?','Its price moves a lot; a stablecoin like USDT keeps your bankroll stable while you play.'],
   ['Can I get my winnings back in Bitcoin?','Withdrawals are paid in USDT (TRC20). You can swap the USDT back to Bitcoin on an exchange or in your wallet.']],
  related:['crypto-poker','usdt-poker','ethereum-poker','crypto-poker-deposits-withdrawals']},

 {slug:'real-money-poker-app',title:'Real Money Poker App – Play on iPhone & Android, No Download | Suprem Poker',
  description:'A real money poker app without the app store: play Texas Hold’em and Omaha for real money on iPhone and Android, install to your home screen in seconds.',
  h1:'Real money poker app',intro:'Many real money poker apps are not available in app stores. Suprem Poker works straight from your phone’s browser and installs to your home screen like an app – no download, no store.',
  sections:[
   ['Install in seconds','<ul><li><b>iPhone:</b> open suprempoker.com in Safari, tap Share, then <b>Add to Home Screen</b>.</li><li><b>Android:</b> open it in Chrome, tap the menu, then <b>Add to Home screen</b> or <b>Install app</b>.</li></ul><p>It opens full screen with its own icon, just like an app.</p>'],
   ['Made for playing on your phone','<ul><li>Big cards and one-thumb controls.</li><li>A bet slider and quick bet sizes.</li><li>Real money Hold’em and Omaha tables, and the crypto cashier, all in the app.</li></ul>'],
   ['Always up to date','<p>There is nothing to update: every time you open it you have the newest version. Your account works the same on phone, tablet and PC. More: <a href="/mobile-poker">mobile poker</a>.</p>']],
  faq:[['Is there a real money poker app for iPhone?','Yes, Suprem Poker works on iPhone from Safari and can be added to the home screen like an app.'],['Do I need to download anything?','No. It runs in the browser; adding it to the home screen is optional.']],
  related:['mobile-poker','real-money-poker','crypto-poker','texas-holdem-real-money']},

 {slug:'micro-stakes-poker',title:'Micro Stakes Poker Online – Real Money from €0.01/€0.02 | Suprem Poker',
  description:'Play micro stakes poker online for real money from €0.01/€0.02 blinds: the best way to learn, how much bankroll you need and tips to beat low stakes games.',
  h1:'Micro stakes poker',intro:'Micro stakes are the smallest real money games. They are the best place to learn poker with real money on the line while risking very little.',
  sections:[
   ['How low can you go?','<p>Suprem Poker tables start at <b>€0.01/€0.02</b> blinds. With a typical 100 big blind buy-in, that is a €2 seat at a real money table.</p>'],
   ['Bankroll for micro stakes','<p>Keep about 20–30 buy-ins for the level you play. At €0.01/€0.02 that is roughly €40–€60. See <a href="/poker-bankroll-management">bankroll management</a>.</p>'],
   ['How to beat low stakes','<ul><li><b>Value bet more, bluff less</b> – players at micro stakes call too often.</li><li>Play strong <a href="/best-starting-hands-texas-holdem">starting hands</a> and use position.</li><li>Don’t pay off big bets on the river without a strong hand.</li><li>Avoid tilt: small stakes still deserve full attention.</li></ul>'],
   ['Move up when you are ready','<p>When you have the bankroll for the next level and you are winning at yours, take a shot higher. If it goes badly, move back down – there is no shame in it.</p>']],
  faq:[['What are micro stakes in poker?','The smallest real money games; on Suprem Poker tables start at €0.01/€0.02 blinds.'],['How much do I need to start?','A seat at €0.01/€0.02 can cost about €2; a bankroll of €40–€60 follows the usual guideline.']],
  related:['texas-holdem-real-money','poker-bankroll-management','start-playing-poker-for-real-money','real-money-poker']},

 {slug:'start-playing-poker-for-real-money',title:'How to Start Playing Poker for Real Money – Beginner’s Guide | Suprem Poker',
  description:'How to start playing poker for real money: learn the rules, choose your game and stakes, make your first crypto deposit, and avoid the mistakes beginners make.',
  h1:'How to start playing poker for real money',intro:'Moving from free poker to real money is a big step. This guide takes you through it safely, from your first deposit to your first session.',
  sections:[
   ['1. Know the game','<p>Learn the <a href="/texas-holdem-rules">Texas Hold’em rules</a> and the <a href="/poker-hand-rankings">hand rankings</a> until you never hesitate about who wins.</p>'],
   ['2. Set a budget','<p>Decide how much you can afford to lose, and treat it as the cost of entertainment. Never deposit money you need for anything else.</p>'],
   ['3. Make your first deposit','<p>Create your account and fund it with a <a href="/crypto-poker">crypto deposit</a>. Follow the <a href="/crypto-poker-deposits-withdrawals">step-by-step deposit guide</a> and use the right network.</p>'],
   ['4. Start at micro stakes','<p>Begin at the lowest blinds (<a href="/micro-stakes-poker">micro stakes</a>) and choose a 6-player or 9-player table, where you can play fewer hands and learn.</p>'],
   ['5. Common beginner mistakes','<ul><li>Playing too many hands.</li><li>Calling to “see what they have”.</li><li>Moving up in stakes after one good session.</li><li>Chasing losses.</li></ul>']],
  faq:[['How do I start playing poker for real money?','Learn the rules, set a budget, make a crypto deposit and start at the lowest stakes.'],['Is real money poker for beginners?','Yes, at micro stakes you can learn while risking very little.']],
  related:['micro-stakes-poker','real-money-poker','how-to-play-poker','crypto-poker-deposits-withdrawals']},

 {slug:'crypto-vs-card-poker-deposits',title:'Crypto vs Card Deposits at Poker Sites – Which Is Better? | Suprem Poker',
  description:'Crypto vs bank card deposits for online poker: speed, fees, privacy of your bank details, payout times and volatility, and why stablecoins are popular with players.',
  h1:'Crypto vs card deposits for poker',intro:'More and more poker players fund their accounts with crypto instead of bank cards. Here is how the two compare.',
  sections:[
   ['Side by side','<table><thead><tr><th></th><th>Crypto (stablecoin)</th><th>Bank card</th></tr></thead><tbody><tr><td>Deposit speed</td><td>Minutes</td><td>Instant to minutes</td></tr><tr><td>Withdrawals</td><td>Straight to your wallet</td><td>Often days, sometimes refused by the bank</td></tr><tr><td>Card details shared</td><td>No</td><td>Yes</td></tr><tr><td>Network fees</td><td>Low on Tron</td><td>Sometimes card or currency fees</td></tr><tr><td>Value changes</td><td>None with a stablecoin</td><td>None</td></tr></tbody></table>'],
   ['Why stablecoins win for poker','<p>Volatile coins like Bitcoin can change your bankroll’s value while you play. Stablecoins such as <a href="/usdt-poker">USDT</a> keep the speed of crypto without the price swings.</p>'],
   ['What to watch out for','<ul><li>Always use the network the cashier asks for.</li><li>Double-check addresses: blockchain payments cannot be reversed.</li><li>Keep your wallet’s recovery phrase safe and private.</li></ul>']],
  faq:[['Is crypto better than a bank card for poker?','For many players, yes: withdrawals go straight to your wallet and no card details are shared. A stablecoin removes price swings.']],
  related:['crypto-poker','usdt-poker','bitcoin-poker','crypto-poker-deposits-withdrawals']},

 {slug:'how-to-buy-usdt-for-poker',title:'How to Buy USDT (TRC20) for Online Poker – Step by Step | Suprem Poker',
  description:'How to buy USDT and send it on the Tron (TRC20) network to fund your poker account: choosing an exchange, network fees, TRX for gas and common mistakes.',
  h1:'How to buy USDT for poker',intro:'Never bought crypto before? Funding a poker account with USDT takes three steps: buy it, choose the right network, and send it.',
  sections:[
   ['1. Buy USDT','<p>Open an account at a well-known crypto exchange or wallet app that is available in your country, and buy USDT (Tether) with your bank card or bank transfer.</p>'],
   ['2. Choose the Tron (TRC20) network','<p>When you withdraw or send USDT, the exchange asks which network to use. Choose <b>TRC20 (Tron)</b>. The Suprem Poker cashier only accepts USDT on Tron.</p>'],
   ['3. Send the exact amount','<p>In the poker cashier, start a deposit and copy the address and the exact amount. Paste them into the exchange’s withdrawal form. Check that the amount that arrives is the exact amount – some exchanges subtract their fee. Details: <a href="/crypto-poker-deposits-withdrawals">deposits and withdrawals</a>.</p>'],
   ['Sending from your own wallet','<p>Wallet apps on Tron need a little <b>TRX</b> for network fees. Keep a few TRX in the wallet next to your USDT.</p>']],
  faq:[['Which network should I choose for USDT?','Tron (TRC20).'],['Do I need TRX?','If you send from your own Tron wallet, yes – a small amount of TRX pays the network fee. Exchanges usually handle the fee for you.']],
  related:['usdt-poker','crypto-poker-deposits-withdrawals','crypto-poker','bitcoin-poker']},

 {slug:'ethereum-poker',title:'Ethereum Poker – Play Online Poker with ETH (via USDT) | Suprem Poker',
  description:'Ethereum poker: how to use ETH to play online poker for real money, swap Ethereum to USDT on the Tron network, avoid ERC20 mistakes and withdraw your winnings.',
  h1:'Ethereum poker',intro:'Holding Ethereum and want to play poker with it? At Suprem Poker you swap ETH to USDT, send it on the Tron network and play real money Texas Hold’em and Omaha – here is how, step by step.',
  sections:[
   ['How Ethereum poker works here','<p>The Suprem Poker cashier works with <a href="/usdt-poker">USDT on Tron (TRC20)</a>. ETH is not credited directly, so you convert it first. The benefit: your bankroll stays stable in dollars instead of moving with the ETH price while you play.</p>'],
   ['From ETH to the poker table','<ol><li>Swap ETH to <b>USDT</b> on an exchange or in your wallet.</li><li>Withdraw or send the USDT on the <b>Tron (TRC20)</b> network – not on Ethereum (ERC20).</li><li>In the cashier, send the exact amount shown to the TRC20 address shown.</li><li>Your balance is credited automatically once the transfer is final.</li></ol>'],
   ['The ERC20 mistake to avoid','<p>USDT also exists on Ethereum as an ERC20 token. If you send ERC20 USDT to a TRC20 address, it does not arrive and may be lost. Always pick <b>TRC20</b> in the network menu before you confirm.</p>'],
   ['Fees','<p>Sending USDT on Tron usually costs much less than sending tokens on Ethereum, which is one reason many crypto poker players prefer TRC20.</p>'],
   ['Cashing out','<p>Withdrawals are paid in USDT (TRC20) to your own address after review. You can swap the USDT back to ETH whenever you like.</p>']],
  faq:[['Can I deposit ETH directly at Suprem Poker?','No. Swap your Ethereum to USDT and send it on the Tron network (TRC20).'],
   ['Can I send USDT ERC20?','No. Only USDT on the Tron network (TRC20) is credited.']],
  related:['crypto-poker','usdt-poker','bitcoin-poker','how-to-buy-usdt-for-poker']},

 {slug:'blockchain-poker',title:'Blockchain Poker – How Crypto Poker Uses the Blockchain | Suprem Poker',
  description:'Blockchain poker explained: what the blockchain does at a crypto poker site, how on-chain deposits are checked, how cards are shuffled and what to look for.',
  h1:'Blockchain poker',intro:'“Blockchain poker” is often used for any poker site that takes crypto. Here is what the blockchain really does at a crypto poker room like Suprem Poker – and what it does not.',
  sections:[
   ['What runs on the blockchain','<p>The <b>money</b>. Deposits and withdrawals are USDT transfers on the Tron blockchain, and every transfer has a public transaction ID that anyone can look up. Suprem Poker checks each deposit on the blockchain itself – fake tokens, “flash USDT” and failed transfers are never credited, and no transfer can be counted twice.</p>'],
   ['What runs on the poker server','<p>The <b>game</b>. Cards, bets and pots are handled by the poker server in real time, because a blockchain is far too slow for a hand that takes seconds. The deck is shuffled with the Fisher–Yates algorithm and a cryptographic random number generator, with a fresh deck every hand – see <a href="/fair-play">fair play</a>.</p>'],
   ['Why it matters to players','<ul><li><b>Fast payouts</b> straight to your wallet.</li><li><b>Proof of payment</b>: every withdrawal has a transaction ID.</li><li><b>No bank card</b> details shared with the poker room.</li></ul>'],
   ['Getting started','<p>Get USDT on the Tron network (<a href="/how-to-buy-usdt-for-poker">how to buy USDT</a>), create your account and follow the <a href="/crypto-poker-deposits-withdrawals">deposit steps</a>.</p>']],
  faq:[['Is Suprem Poker a blockchain poker site?','Payments run on the Tron blockchain in USDT; the games run in real time on the poker server with a cryptographic shuffle.'],
   ['Can I check my deposit on the blockchain?','Yes. Every USDT transfer has a transaction ID you can look up on a Tron block explorer.']],
  related:['crypto-poker','usdt-poker','fair-play','is-online-poker-fair']},
];

// The guides' index: one page that links to every guide (good for readers and for search engines).
GUIDES.push({slug:'poker-guides',title:'Poker Guides – Rules, Hand Rankings, Odds and Strategy | Suprem Poker',
 description:'Every Suprem Poker guide in one place: Texas Hold’em and Omaha rules, hand rankings, odds and outs, pot odds, positions, bluffing and bankroll management.',
 h1:'Poker guides',intro:'Everything you need to learn poker and play better, from your very first hand to the math behind every call.',
 sections:[['All guides','<ul class="guideList">'+GUIDES.map(g=>'<li><a href="/'+g.slug+'"><b>'+esc(g.h1)+'</b></a> – '+esc(g.description)+'</li>').join('')+'</ul>']],faq:[],related:[]});
// Trust pages: who we are, fair play, responsible gaming, the cashier and how to reach us.
const RG_HELP='<ul><li><a href="https://www.gamblingtherapy.org/" rel="nofollow noopener">Gambling Therapy</a> – free, confidential online support in many languages, worldwide.</li><li><a href="https://www.gamblersanonymous.org/" rel="nofollow noopener">Gamblers Anonymous</a> – meetings and peer support around the world.</li><li><a href="https://www.gamcare.org.uk/" rel="nofollow noopener">GamCare</a> – advice and support (UK).</li><li><a href="https://www.ncpgambling.org/" rel="nofollow noopener">National Council on Problem Gambling</a> – help line 1-800-GAMBLER (USA).</li></ul>';
export const INFO=[
 {slug:'about-us',schema:'AboutPage',title:'About Suprem Poker – Real Money & Crypto Poker Room Online',
  description:'Who we are and how Suprem Poker works: real money Texas Hold’em and Omaha in your browser, crypto deposits in USDT, reviewed withdrawals and a fair, provable shuffle.',
  h1:'About Suprem Poker',intro:'Suprem Poker is an online poker room for real money, built for players who want fast games, fast crypto payments and a clean table on any device.',
  sections:[
   ['What we offer','<ul><li><b>No Limit Texas Hold’em</b> and <b>Pot Limit Omaha</b> cash games.</li><li>Tables for 2, 4, 5, 6 or 9 players.</li><li>Stakes from €0.01/€0.02 up to €100/€200.</li><li>Play in the browser on phone, tablet or computer – no download.</li></ul>'],
   ['Crypto payments','<p>Deposits and withdrawals are made in <b>USDT</b>. A deposit is credited automatically once the transfer is final on the network; withdrawals are reviewed and then paid to your own wallet. Read more in <a href="/deposits-and-withdrawals">deposits and withdrawals</a>.</p>'],
   ['Fair cards','<p>Every hand is dealt from a fresh deck shuffled with the Fisher–Yates algorithm and a cryptographic random number generator. See <a href="/fair-play">fair play</a>.</p>'],
   ['Adults only','<p>Suprem Poker is for players aged 18 and over. We want poker to stay fun: read our <a href="/responsible-gaming">responsible gaming</a> page.</p>']],
  faq:[['Is Suprem Poker real money poker?','Yes. You deposit USDT, play cash games against other players and withdraw your balance to your own crypto wallet.'],
   ['Do I need to download an app?','No. Suprem Poker runs in the browser on phones, tablets and computers, and you can add it to your home screen.']],
  related:['fair-play','deposits-and-withdrawals','responsible-gaming','contact']},
 {slug:'fair-play',schema:'WebPage',title:'Fair Play at Suprem Poker – Shuffle, Card Security and Table Rules',
  description:'How Suprem Poker keeps games fair: a cryptographic shuffle for every hand, hole cards only you can see, automatic table rules and checked withdrawals.',
  h1:'Fair play',intro:'A poker room is only worth playing if the deal is fair. This is how cards are dealt and how the table rules work at Suprem Poker.',
  sections:[
   ['The shuffle','<p>A new deck is shuffled for every hand with the <b>Fisher–Yates</b> algorithm driven by a <b>cryptographic random number generator</b>, so every order of the 52 cards is equally likely. Nobody can choose or predict the next card. More in <a href="/is-online-poker-fair">is online poker fair?</a></p>'],
   ['Your cards are private','<p>Your hole cards are sent only to your device. Other players and spectators cannot see them unless they are shown at the showdown.</p>'],
   ['The same rules for everyone','<p>Turn timers, the time bank, all-ins, side pots and split pots are handled by the server, exactly the same way for every player at the table.</p>'],
   ['One account, one session','<p>An account can be signed in on one device at a time: signing in somewhere else closes the old session.</p>'],
   ['Checked withdrawals','<p>Withdrawals are reviewed, with a risk check, before they are paid, to protect player balances.</p>']],
  faq:[['How are the cards shuffled at Suprem Poker?','With the Fisher–Yates shuffle and a cryptographic random number generator, with a fresh deck for every hand.'],
   ['Can anyone see my hole cards?','No. Your hole cards are sent only to you and are shown to others only if they are revealed at the showdown.']],
  related:['is-online-poker-fair','about-us','poker-etiquette','deposits-and-withdrawals']},
 {slug:'responsible-gaming',schema:'WebPage',noCta:true,title:'Responsible Gaming – Play Poker Safely | Suprem Poker',
  description:'Responsible gaming at Suprem Poker: 18+ only, simple rules to keep poker fun, warning signs of problem gambling and free organisations that can help you.',
  h1:'Responsible gaming',intro:'Poker should be entertainment. These simple habits help you keep it that way, and if it stops being fun, help is available.',
  sections:[
   ['18+ only','<p>You must be at least 18 years old, and of legal age where you live, to play at Suprem Poker.</p>'],
   ['Keep it fun','<ul><li>Decide your budget before you play, and only use money you can afford to lose.</li><li>Never chase losses.</li><li>Set a time limit and take regular breaks.</li><li>Don’t play when you are upset, tired or have been drinking.</li><li>Keep a <a href="/poker-bankroll-management">bankroll</a> separate from money for bills and savings.</li></ul>'],
   ['Warning signs','<ul><li>Playing longer or with more money than you planned.</li><li>Borrowing money or selling things to play.</li><li>Hiding how much you play from family or friends.</li><li>Feeling restless or irritable when you try to stop.</li></ul>'],
   ['Taking a break or closing your account','<p>If you want to take a break or close your account, <a href="/contact">contact us</a> and we will help.</p>'],
   ['Where to get help',RG_HELP]],
  faq:[['How do I close my Suprem Poker account?','Contact us through the channels on our contact page and ask for your account to be closed.'],
   ['Where can I get help with problem gambling?','Free, confidential help is available from organisations such as Gambling Therapy, Gamblers Anonymous, GamCare and the National Council on Problem Gambling.']],
  related:['poker-bankroll-management','about-us','contact','fair-play']},
 {slug:'deposits-and-withdrawals',schema:'WebPage',title:'Deposits and Withdrawals – Crypto Cashier (USDT) | Suprem Poker',
  description:'How the Suprem Poker cashier works: deposit USDT on the Tron network (TRC20), automatic credit once the transfer is final, and reviewed withdrawals to your wallet.',
  h1:'Deposits and withdrawals',intro:'Suprem Poker uses crypto for fast payments. Here is exactly how money gets in and out of your account.',
  sections:[
   ['Deposits','<ol><li>Open the cashier and choose <b>Deposit</b>.</li><li>Copy your deposit address – it is for <b>USDT on the Tron network (TRC20)</b> only.</li><li>Send USDT from your wallet or exchange.</li><li>Your balance is credited automatically once the transfer is final on the network.</li></ol><p><b>Important:</b> send only USDT on TRC20. Other coins or networks cannot be credited. New to crypto? Read <a href="/how-to-buy-usdt-for-poker">how to buy USDT</a>.</p>'],
   ['Withdrawals','<ol><li>Open the cashier and choose <b>Withdraw</b>.</li><li>Enter the amount and your own TRC20 USDT address.</li><li>The request is reviewed, with a risk check, and then paid to your wallet.</li></ol><p>Double-check the address: crypto transfers cannot be reversed.</p>'],
   ['Minimums and limits','<p>The minimum deposit, the minimum withdrawal and any daily limit are shown in the cashier before you confirm.</p>'],
   ['Why crypto','<p>No bank card is needed, deposits arrive fast and fees on the Tron network are low. Compare options in <a href="/crypto-vs-card-poker-deposits">crypto vs card deposits</a>.</p>']],
  faq:[['Which crypto can I deposit at Suprem Poker?','USDT on the Tron network (TRC20). Other coins or networks cannot be credited.'],
   ['How are withdrawals paid?','In USDT to the TRC20 address you enter, after the request has been reviewed.']],
  related:['crypto-poker-deposits-withdrawals','how-to-buy-usdt-for-poker','usdt-poker','about-us']},
 {slug:'contact',schema:'ContactPage',title:'Contact Suprem Poker – Support and Questions',
  description:'How to contact Suprem Poker: questions about your account, deposits and withdrawals, taking a break or closing your account, and partnerships with the poker room.',
  h1:'Contact us',intro:'Questions about your account, the cashier or the games? Get in touch and we will help.',
  sections:[
   ['How to reach us','<p>Send us a message on Instagram: <a href="https://www.instagram.com/suprempoker/" rel="noopener">@suprempoker</a>.</p>'],
   ['Help us help you','<ul><li>Your username (never your password).</li><li>For payments: the date, the amount and the transaction ID.</li><li>A short description or a screenshot of the problem.</li></ul><p>We will never ask for your password.</p>'],
   ['Before you write','<p>Many answers are already here: <a href="/deposits-and-withdrawals">deposits and withdrawals</a>, <a href="/fair-play">fair play</a>, <a href="/responsible-gaming">responsible gaming</a> and our <a href="/poker-guides">poker guides</a>.</p>']],
  faq:[['Will Suprem Poker ever ask for my password?','No. Never share your password with anyone, including people who say they are from support.']],
  related:['about-us','deposits-and-withdrawals','responsible-gaming','fair-play']}];
// Pages in other languages (hreflang pairs with the English page given in en).
export const LANG=[
 {slug:'de/poker-mobil-spielen',lang:'de',en:'mobile-poker',title:'Poker mobil spielen – Texas Hold’em auf Handy & Tablet | Suprem Poker',
  description:'Poker mobil spielen ohne Download: Texas Hold’em und Omaha im Browser auf Handy und Tablet, mit Echtgeld-Tischen und Krypto-Einzahlung in USDT.',
  h1:'Poker mobil spielen',intro:'Bei Suprem Poker spielst du Poker direkt im Browser deines Handys oder Tablets – ohne App-Store und ohne Download. Der Tisch ist für Touchscreens gebaut, vom kleinen Handy bis zum großen Tablet.',
  sections:[
   ['Für das Handy gebaut','<ul><li>Große Karten und Knöpfe, die du mit einem Daumen erreichst.</li><li>Ein Einsatz-Regler und schnelle Einsatzgrößen.</li><li>Hoch- und Querformat.</li></ul>'],
   ['Poker auf dem Tablet','<p>Auf dem iPad oder einem Android-Tablet nutzt der Tisch den größeren Bildschirm: größere Karten, mehr Platz für die Bedienung und ein klarer Blick auf jeden Platz, auch an 9er-Tischen.</p>'],
   ['Wie eine App auf dem Startbildschirm','<p><b>iPhone und iPad:</b> Seite in Safari öffnen, auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. <b>Android:</b> in Chrome das Menü öffnen, dann „Zum Startbildschirm hinzufügen“. Danach öffnet sich Suprem Poker im Vollbild wie eine App.</p>'],
   ['Spiele und Einsätze','<ul><li><b>No Limit Texas Hold’em</b> und <b>Pot Limit Omaha</b> als Cash Games.</li><li>Tische für 2, 4, 5, 6 oder 9 Spieler.</li><li>Blinds ab €0,01/€0,02.</li></ul>'],
   ['Einzahlen mit Krypto','<p>Die Kasse arbeitet mit <b>USDT im Tron-Netzwerk (TRC20)</b>. Eine Einzahlung wird automatisch gutgeschrieben, sobald die Überweisung auf der Blockchain endgültig ist. Mehr dazu unter <a href="/de/krypto-poker">Krypto-Poker</a>.</p>'],
   ['Tipps für mobiles Poker','<ul><li>Nutze WLAN oder eine stabile Verbindung – der Zug-Timer läuft weiter.</li><li>Spare die Zeitbank für große Entscheidungen.</li><li>Auf kleinen Bildschirmen sind 6er- oder Heads-up-Tische am übersichtlichsten.</li></ul>']],
  faq:[['Brauche ich eine App, um mobil Poker zu spielen?','Nein. Suprem Poker läuft im Browser des Handys, und du kannst es wie eine App auf den Startbildschirm legen.'],
   ['Kann ich auf dem Tablet Poker spielen?','Ja, auf dem iPad und auf Android-Tablets im Browser.'],
   ['Kann ich mobil um Echtgeld spielen?','Ja. Konto, Kasse und Echtgeld-Tische sind auf Handy und Tablet dieselben.']],
  related:['de/krypto-poker']},
 {slug:'de/krypto-poker',lang:'de',en:'crypto-poker',title:'Krypto-Poker – Online Poker mit USDT, Bitcoin & Krypto | Suprem Poker',
  description:'Krypto-Poker erklärt: Konto mit USDT (TRC20) aufladen, Texas Hold’em und Omaha um Echtgeld spielen und Gewinne auf die eigene Wallet auszahlen.',
  h1:'Krypto-Poker',intro:'Beim Krypto-Poker zahlst du mit Kryptowährung statt mit Bankkarte ein und aus. Bei Suprem Poker arbeitet die Kasse mit USDT, dem meistgenutzten Stablecoin – Bitcoin, Ethereum und andere Coins tauschst du vorher einfach in USDT.',
  sections:[
   ['Warum USDT statt Bitcoin','<p>USDT ist ein <b>Stablecoin</b> und folgt dem US-Dollar. Deine Bankroll schwankt also nicht mit dem Kryptomarkt, während du spielst. Im Tron-Netzwerk (TRC20) sind Überweisungen schnell und die Gebühren niedrig.</p>'],
   ['Einzahlen in 4 Schritten','<ol><li>In der Kasse den Betrag in USDT wählen.</li><li>Du erhältst die TRC20-Adresse und einen genauen Betrag (mit ein paar Cent, die die Überweisung deiner Anfrage zuordnen).</li><li>Genau diesen Betrag in USDT im <b>Tron-Netzwerk (TRC20)</b> senden.</li><li>Sobald die Überweisung endgültig ist, wird dein Guthaben automatisch gutgeschrieben.</li></ol>'],
   ['Auszahlen','<p>Gib den Betrag und deine eigene USDT-TRC20-Adresse (beginnt mit „T“) an. Der Betrag wird reserviert, geprüft und dann in USDT an deine Adresse gezahlt.</p>'],
   ['Bitcoin, Ethereum und andere Coins','<p>Tausche BTC, ETH oder andere Coins an einer Börse oder in deiner Wallet in <b>USDT</b> und sende sie im <b>TRC20</b>-Netzwerk. USDT in anderen Netzwerken (ERC20, BEP20) wird nicht gutgeschrieben.</p>'],
   ['Sicherheit','<ul><li>Nur echte USDT werden gutgeschrieben – gefälschte Token und „Flash-USDT“ nie.</li><li>Jede Einzahlung wird direkt auf der Blockchain geprüft.</li><li>Jede Karte kommt aus einem neu gemischten Deck mit kryptografischem Zufallsgenerator.</li></ul>'],
   ['Verantwortungsvoll spielen','<p>Nur ab 18 Jahren. Spiele nur mit Geld, dessen Verlust du dir leisten kannst, und informiere dich über die Regeln in deinem Land.</p>']],
  faq:[['Was ist Krypto-Poker?','Online-Poker, bei dem Ein- und Auszahlungen mit Kryptowährung erfolgen. Bei Suprem Poker mit USDT im Tron-Netzwerk (TRC20).'],
   ['Kann ich Bitcoin einzahlen?','Die Kasse nimmt USDT (TRC20). Tausche Bitcoin vorher in USDT.'],
   ['Wie schnell kommt eine Einzahlung an?','Automatisch, sobald die Überweisung auf der Tron-Blockchain endgültig ist – meist innerhalb weniger Minuten.']],
  related:['de/poker-mobil-spielen']},
 {slug:'ru/kripto-poker',lang:'ru',en:'crypto-poker',title:'Крипто покер – покер на USDT, биткоин и криптовалюту | Suprem Poker',
  description:'Крипто покер онлайн: пополнение в USDT (TRC20), Техасский холдем и Омаха на реальные деньги, вывод выигрыша на свой криптокошелёк. Как это работает.',
  h1:'Крипто покер',intro:'Крипто покер — это онлайн-покер, где пополнение и вывод идут в криптовалюте, а не через банковскую карту. В Suprem Poker касса работает с USDT — самым популярным стейблкоином. Биткоин, Эфир и другие монеты сначала обмениваются на USDT.',
  sections:[
   ['Почему USDT, а не биткоин','<p>USDT — <b>стейблкоин</b>, привязанный к доллару США. Ваш банкролл не меняется вместе с курсом криптовалют, пока вы играете. В сети Tron (TRC20) переводы быстрые, а комиссии низкие.</p>'],
   ['Пополнение за 4 шага','<ol><li>В кассе выберите сумму в USDT.</li><li>Вы получите адрес TRC20 и точную сумму (с несколькими центами, по которым перевод привязывается к вашей заявке).</li><li>Отправьте ровно эту сумму USDT в сети <b>Tron (TRC20)</b>.</li><li>Как только перевод станет окончательным в блокчейне, баланс пополнится автоматически.</li></ol>'],
   ['Вывод средств','<p>Укажите сумму и свой адрес USDT TRC20 (начинается с «T»). Сумма резервируется, проверяется и затем выплачивается в USDT на ваш адрес.</p>'],
   ['Биткоин, Эфир и другие монеты','<p>Обменяйте BTC, ETH или другие монеты на <b>USDT</b> на бирже или в кошельке и отправьте их в сети <b>TRC20</b>. USDT в других сетях (ERC20, BEP20) не зачисляется.</p>'],
   ['Игры и ставки','<ul><li><b>Безлимитный Техасский холдем</b> и <b>Пот-лимит Омаха</b>.</li><li>Столы на 2, 4, 5, 6 или 9 игроков.</li><li>Блайнды от €0,01/€0,02.</li><li>Игра в браузере на телефоне, планшете и компьютере, без скачивания.</li></ul>'],
   ['Безопасность','<ul><li>Зачисляются только настоящие USDT — поддельные токены и «flash USDT» никогда.</li><li>Каждое пополнение проверяется прямо в блокчейне.</li><li>Колода перемешивается заново в каждой раздаче с криптографическим генератором случайных чисел.</li></ul>'],
   ['Ответственная игра','<p>Только для лиц старше 18 лет. Играйте только на те деньги, потерю которых можете себе позволить, и проверьте правила в своей стране.</p>']],
  faq:[['Что такое крипто покер?','Онлайн-покер, где пополнение и вывод идут в криптовалюте. В Suprem Poker — в USDT в сети Tron (TRC20).'],
   ['Можно ли пополнить биткоином?','Касса принимает USDT (TRC20). Сначала обменяйте биткоин на USDT.'],
   ['Как быстро зачисляется депозит?','Автоматически, как только перевод станет окончательным в блокчейне Tron, обычно за несколько минут.']],
  related:[]}];
const ALL=[...GUIDES,...INFO,...LANG];
const bySlug=new Map(ALL.map(g=>[g.slug,g]));

const CSS=`:root{color-scheme:dark;--bg:#050806;--card:#0d1512;--line:#1d2b25;--text:#e8f2ec;--muted:#9fb3a9;--accent:#53f5b1}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -10%,#12382a 0,#050806 55%) no-repeat,var(--bg);color:var(--text);font:17px/1.7 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--accent)}header,main,footer{max-width:860px;margin:0 auto;padding:0 18px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px}
header img{width:170px;height:auto;display:block}.cta{display:inline-block;background:var(--accent);color:#04140c;font-weight:800;text-decoration:none;border-radius:12px;padding:11px 18px}
nav.crumbs{font-size:14px;color:var(--muted);margin:6px 0 4px}nav.crumbs a{color:var(--muted)}h1{font-size:clamp(30px,6vw,46px);line-height:1.15;margin:8px 0 12px}h2{font-size:24px;margin:34px 0 8px}
.intro{font-size:19px;color:#cfe0d7}section,.faq,.related{border-top:1px solid var(--line)}dt{font-weight:800;margin-top:10px}dd{margin:0 0 6px;color:#cfe0d7}ol.ranks li{margin:6px 0}
.box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin:28px 0}.faq details{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:10px 0}.faq summary{font-weight:700;cursor:pointer}
.related ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:0;list-style:none}.related li a{display:block;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;text-decoration:none;color:var(--text);font-weight:700}
footer{color:var(--muted);font-size:14px;padding-top:30px;padding-bottom:40px;border-top:1px solid var(--line);margin-top:40px}footer nav a{margin-right:14px}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:15px}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:var(--card)}.age{display:inline-block;border:2px solid var(--muted);border-radius:50%;width:34px;height:34px;line-height:30px;text-align:center;font-weight:800;margin-right:8px}`;

const T={en:{home:'Home',guides:'Guides',play:'Play now',cta:'Ready for the table?',ctaText:'Create your free account and take a seat at a Texas Hold’em or Omaha table in seconds.',faq:'Frequently asked questions',related:'Read next',resp:'Suprem Poker is a real money poker room for adults over 18 only. Only play with money you can afford to lose. Play responsibly.',updated:'Updated',guidesAll:'All poker guides'},
 de:{home:'Startseite',guides:'Ratgeber',play:'Jetzt spielen',cta:'Bereit für den Tisch?',ctaText:'Erstelle dein kostenloses Konto und setz dich in Sekunden an einen Texas-Hold’em- oder Omaha-Tisch.',faq:'Häufige Fragen',related:'Weiterlesen',resp:'Suprem Poker ist ein Echtgeld-Pokerraum nur für Erwachsene ab 18 Jahren. Spiele nur mit Geld, dessen Verlust du dir leisten kannst. Spiele verantwortungsvoll.',updated:'Aktualisiert',guidesAll:'Alle Poker-Ratgeber (Englisch)'},
 ru:{home:'Главная',guides:'Гайды',play:'Играть',cta:'Готовы сесть за стол?',ctaText:'Создайте бесплатный аккаунт и сядьте за стол Техасского холдема или Омахи за несколько секунд.',faq:'Частые вопросы',related:'Читайте также',resp:'Suprem Poker — покер-рум на реальные деньги только для лиц старше 18 лет. Играйте только на те деньги, потерю которых можете себе позволить. Играйте ответственно.',updated:'Обновлено',guidesAll:'Все гайды по покеру (англ.)'}};
const LOCALE={en:'en_US',de:'de_DE',ru:'ru_RU'};
// hreflang: an English page and its translations point at each other; x-default is the English page.
function alternates(g){const en=g.lang&&g.lang!=='en'?bySlug.get(g.en):g;if(!en)return [];const set=[['en',en.slug],...LANG.filter(x=>x.en===en.slug).map(x=>[x.lang,x.slug])];
 return set.length>1?[...set,['x-default',en.slug]]:[];}

export function guideHtml(g){const lang=g.lang||'en',t=T[lang],url=SITE+'/'+g.slug,alt=alternates(g);
 const ld=[{'@context':'https://schema.org','@type':g.schema||'Article',headline:g.h1,description:g.description,inLanguage:lang,dateModified:UPDATED,mainEntityOfPage:url,image:SITE+'/home-table.webp',author:{'@type':'Organization',name:'Suprem Poker',url:SITE},publisher:{'@type':'Organization',name:'Suprem Poker',url:SITE,sameAs:['https://www.instagram.com/suprempoker/'],logo:{'@type':'ImageObject',url:SITE+'/icon-512.png'}}},
  {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:t.home,item:SITE+'/'},{'@type':'ListItem',position:2,name:g.h1,item:url}]},
  ...(g.faq?.length?[{'@context':'https://schema.org','@type':'FAQPage',mainEntity:g.faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]:[])];
 return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(g.title)}</title><meta name="description" content="${esc(g.description)}"><link rel="canonical" href="${url}">${alt.map(([l,s])=>`<link rel="alternate" hreflang="${l}" href="${SITE}/${s}">`).join('')}
<meta name="robots" content="index,follow,max-image-preview:large"><meta name="theme-color" content="#050806"><link rel="icon" type="image/png" href="/icon.png?v=2"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<meta property="og:type" content="article"><meta property="og:site_name" content="Suprem Poker"><meta property="og:title" content="${esc(g.title)}"><meta property="og:description" content="${esc(g.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/home-table.webp"><meta property="og:locale" content="${LOCALE[lang]}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script><style>${CSS}</style></head>
<body><header><a href="/" aria-label="Suprem Poker"><img src="/logo.webp" alt="Suprem Poker" width="1000" height="235"></a><a class="cta" href="/">${t.play}</a></header>
<main><nav class="crumbs" aria-label="Breadcrumb"><a href="/">${t.home}</a> › ${esc(g.h1)}</nav><article><h1>${esc(g.h1)}</h1><p class="intro">${esc(g.intro)}</p>
${g.sections.map(([h,html])=>`<section><h2>${esc(h)}</h2>${html}</section>`).join('\n')}
${g.noCta?'':`<div class="box"><h2 style="margin-top:0">${t.cta}</h2><p>${t.ctaText}</p><a class="cta" href="/">${t.play}</a></div>`}
${g.faq?.length?`<div class="faq"><h2>${t.faq}</h2>${g.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`:''}
${g.related?.length?`<nav class="related" aria-label="${t.related}"><h2>${t.related}</h2><ul>${g.related.map(s=>bySlug.get(s)).filter(Boolean).map(r=>`<li><a href="/${r.slug}">${esc(r.h1)}</a></li>`).join('')}</ul></nav>`:''}
<p style="color:var(--muted);font-size:14px">${t.updated}: ${UPDATED}</p></article></main>
<footer><p><span class="age">18+</span>${t.resp}</p><nav aria-label="${t.guides}">${(lang==='en'?GUIDES:[...LANG.filter(x=>x.lang===lang),{slug:'poker-guides',h1:t.guidesAll}]).map(x=>`<a href="/${x.slug}">${esc(x.h1)}</a>`).join('')}</nav><nav aria-label="Suprem Poker"><p>${INFO.map(x=>`<a href="/${x.slug}">${esc(x.h1)}</a>`).join('')}</p></nav><p>© 2026 Suprem Poker</p></footer></body></html>`;}

export const robotsTxt=host=>/^cenb\./i.test(String(host||''))?'User-agent: *\nDisallow: /\n':`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /cenb\n\nSitemap: ${SITE}/sitemap.xml\n`;
export function sitemapXml(){const urls=[{loc:SITE+'/',pr:'1.0'},...ALL.map(g=>({loc:SITE+'/'+g.slug,pr:g.slug==='play-poker-online'?'0.9':'0.8'}))];
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`<url><loc>${u.loc}</loc><lastmod>${UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${u.pr}</priority></url>`).join('\n')+'\n</urlset>\n';}

// What the server sends for a path: a guide, robots.txt or sitemap.xml (null: not an SEO path).
export function seoResponse(host,pathname){
 if(pathname==='/robots.txt')return {type:'text/plain; charset=utf-8',body:robotsTxt(host)};
 if(/^cenb\./i.test(String(host||'')))return null;
 if(pathname==='/sitemap.xml')return {type:'application/xml; charset=utf-8',body:sitemapXml()};
 if(pathname==='/'+INDEXNOW_KEY+'.txt')return {type:'text/plain; charset=utf-8',body:INDEXNOW_KEY};
 const g=bySlug.get(pathname.replace(/^\/|\/$/g,''));return g?{type:'text/html; charset=utf-8',body:guideHtml(g)}:null;}

// IndexNow: every public URL, and a fingerprint of all page contents, so the server tells
// search engines about the pages only when something changed since the last time it did.
export const indexNowUrls=()=>[SITE+'/',...ALL.map(g=>SITE+'/'+g.slug)];
export const seoFingerprint=()=>createHash('sha256').update(sitemapXml()+ALL.map(guideHtml).join('')).digest('hex').slice(0,32);
export const indexNowBody=()=>({host:new URL(SITE).host,key:INDEXNOW_KEY,keyLocation:SITE+'/'+INDEXNOW_KEY+'.txt',urlList:indexNowUrls()});
