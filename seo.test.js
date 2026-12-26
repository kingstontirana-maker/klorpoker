import test from 'node:test';
import assert from 'node:assert/strict';
import {GUIDES,INFO,LANG,guideHtml,robotsTxt,sitemapXml,seoResponse,SITE,INDEXNOW_KEY,indexNowBody,seoFingerprint} from './seo.js';
const ALL=[...GUIDES,...INFO,...LANG];

test('SEO: every guide is a full page with its own title, description, canonical, one h1 and structured data',()=>{
 const titles=new Set(),descs=new Set();
 for(const g of ALL){const h=guideHtml(g);
  assert.match(h,new RegExp('^<!doctype html>\\n<html lang="'+(g.lang||'en')+'">'));assert.equal((h.match(/<h1>/g)||[]).length,1,g.slug+': one h1');
  assert.ok(h.includes(`<link rel="canonical" href="${SITE}/${g.slug}">`));
  assert.ok(g.title.length<=90,g.slug+' title length');assert.ok(g.description.length>=110&&g.description.length<=170,g.slug+' description length '+g.description.length);
  assert.ok(!titles.has(g.title)&&!descs.has(g.description),'unique title and description');titles.add(g.title);descs.add(g.description);
  const ld=JSON.parse(h.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);assert.deepEqual(ld.map(x=>x['@type']).slice(0,2),[g.schema||'Article','BreadcrumbList']);
  for(const r of g.related)assert.ok(ALL.some(x=>x.slug===r),g.slug+' links to '+r);
  for(const [,href] of h.matchAll(/href="\/([a-z\/-]*)"/g))assert.ok(href===''||ALL.some(x=>x.slug===href),g.slug+' has a broken link /'+href);
  assert.match(h,/18\+/,'responsible play notice');}
});

test('SEO: sitemap lists the home page and every guide; robots points to it; the CENB domain is not indexed',()=>{
 const xml=sitemapXml();assert.ok(xml.includes(`<loc>${SITE}/</loc>`));for(const g of ALL)assert.ok(xml.includes(`<loc>${SITE}/${g.slug}</loc>`));
 assert.match(robotsTxt('suprempoker.com'),/Disallow: \/api\/\nDisallow: \/cenb\n\nSitemap: https:\/\/suprempoker\.com\/sitemap\.xml/);
 assert.equal(robotsTxt('cenb.suprempoker.com'),'User-agent: *\nDisallow: /\n');
 assert.equal(seoResponse('cenb.suprempoker.com','/texas-holdem-rules'),null);assert.equal(seoResponse('cenb.suprempoker.com','/sitemap.xml'),null);
 assert.match(seoResponse('suprempoker.com','/texas-holdem-rules/').body,/Texas Hold’em rules/);
 assert.equal(seoResponse('suprempoker.com','/lobby'),null);assert.equal(seoResponse('suprempoker.com','/'),null,'the app keeps the home page');
});

test('SEO: trust pages are linked from every guide, and the IndexNow key and URL list are served',()=>{
 for(const s of ['about-us','fair-play','responsible-gaming','deposits-and-withdrawals','contact'])assert.ok(INFO.some(x=>x.slug===s),s);
 const h=guideHtml(GUIDES[0]);for(const i of INFO)assert.ok(h.includes(`href="/${i.slug}"`),'guide footer links to '+i.slug);
 assert.ok(!guideHtml(INFO.find(x=>x.slug==='responsible-gaming')).includes('class="cta" href="/">Play now</a></div>'),'no sales box on responsible gaming');
 assert.ok(!h.includes('virtual credit'));
 assert.equal(seoResponse('suprempoker.com','/'+INDEXNOW_KEY+'.txt').body,INDEXNOW_KEY);assert.equal(seoResponse('cenb.suprempoker.com','/'+INDEXNOW_KEY+'.txt'),null);
 const b=indexNowBody();assert.equal(b.host,'suprempoker.com');assert.equal(b.keyLocation,SITE+'/'+INDEXNOW_KEY+'.txt');assert.equal(b.urlList.length,1+ALL.length);
 assert.ok(b.urlList.every(u=>u.startsWith(SITE+'/')));assert.match(seoFingerprint(),/^[0-9a-f]{32}$/);assert.equal(seoFingerprint(),seoFingerprint());
});

test('SEO: translated pages have their language, and hreflang links point both ways with an English x-default',()=>{
 const links=h=>[...h.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)">/g)].map(m=>m[1]+' '+m[2]).sort();
 for(const g of LANG){const h=guideHtml(g),en=GUIDES.find(x=>x.slug===g.en);assert.ok(en,g.slug+' has an English page');
  assert.ok(h.startsWith('<!doctype html>\n<html lang="'+g.lang+'">'));assert.deepEqual(links(h),links(guideHtml(en)),g.slug+' and '+en.slug+' list the same alternates');
  assert.ok(links(h).includes('x-default '+SITE+'/'+en.slug));assert.ok(links(h).includes(g.lang+' '+SITE+'/'+g.slug));
  assert.equal(seoResponse('suprempoker.com','/'+g.slug).body,h);}
 assert.deepEqual(links(guideHtml(GUIDES.find(x=>x.slug==='pot-odds'))),[],'pages without translations have no hreflang');
});
