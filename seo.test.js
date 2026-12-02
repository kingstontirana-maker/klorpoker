import test from 'node:test';
import assert from 'node:assert/strict';
import {GUIDES,guideHtml,robotsTxt,sitemapXml,seoResponse,SITE} from './seo.js';

test('SEO: every guide is a full page with its own title, description, canonical, one h1 and structured data',()=>{
 const titles=new Set(),descs=new Set();
 for(const g of GUIDES){const h=guideHtml(g);
  assert.match(h,/^<!doctype html>\n<html lang="en">/);assert.equal((h.match(/<h1>/g)||[]).length,1,g.slug+': one h1');
  assert.ok(h.includes(`<link rel="canonical" href="${SITE}/${g.slug}">`));
  assert.ok(g.title.length<=90,g.slug+' title length');assert.ok(g.description.length>=110&&g.description.length<=170,g.slug+' description length '+g.description.length);
  assert.ok(!titles.has(g.title)&&!descs.has(g.description),'unique title and description');titles.add(g.title);descs.add(g.description);
  const ld=JSON.parse(h.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);assert.deepEqual(ld.map(x=>x['@type']).slice(0,2),['Article','BreadcrumbList']);
  for(const r of g.related)assert.ok(GUIDES.some(x=>x.slug===r),g.slug+' links to '+r);
  for(const [,href] of h.matchAll(/href="\/([a-z-]*)"/g))assert.ok(href===''||GUIDES.some(x=>x.slug===href),g.slug+' has a broken link /'+href);
  assert.match(h,/18\+/,'responsible play notice');}
});

test('SEO: sitemap lists the home page and every guide; robots points to it; the CENB domain is not indexed',()=>{
 const xml=sitemapXml();assert.ok(xml.includes(`<loc>${SITE}/</loc>`));for(const g of GUIDES)assert.ok(xml.includes(`<loc>${SITE}/${g.slug}</loc>`));
 assert.match(robotsTxt('suprempoker.com'),/Disallow: \/api\/\nDisallow: \/cenb\n\nSitemap: https:\/\/suprempoker\.com\/sitemap\.xml/);
 assert.equal(robotsTxt('cenb.suprempoker.com'),'User-agent: *\nDisallow: /\n');
 assert.equal(seoResponse('cenb.suprempoker.com','/texas-holdem-rules'),null);assert.equal(seoResponse('cenb.suprempoker.com','/sitemap.xml'),null);
 assert.match(seoResponse('suprempoker.com','/texas-holdem-rules/').body,/Texas Hold’em rules/);
 assert.equal(seoResponse('suprempoker.com','/lobby'),null);assert.equal(seoResponse('suprempoker.com','/'),null,'the app keeps the home page');
});
