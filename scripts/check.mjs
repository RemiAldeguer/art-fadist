import { readFile, readdir, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

async function walk(dir) {
  const entries = await readdir(dir, {withFileTypes:true});
  return (await Promise.all(entries.map(e => e.isDirectory() ? walk(join(dir,e.name)) : join(dir,e.name)))).flat();
}
const catalogue=JSON.parse(await readFile('data/catalogue.json','utf8'));
assert.equal(catalogue.products.length,39);
assert.equal(catalogue.products.filter(p=>p.source==='instagram').length,15);
assert.equal(catalogue.products.filter(p=>p.type==='Framed print').length,4);
assert.equal(catalogue.products.filter(p=>!p.inStock).length,3);
assert.equal(new Set(catalogue.products.map(p=>p.slug)).size,catalogue.products.length);
const files=await walk('dist');
assert.equal(files.filter(f=>/^dist\/produit\/.+\/index\.html$/.test(f)).length, catalogue.products.length, 'Stale generated product pages');
let links=0;
for(const file of files.filter(f=>f.endsWith('.html'))) {
  const html=await readFile(file,'utf8');
  assert(!/lorem ipsum|Mauris blandit|Quisque volutpat/i.test(html),`Placeholder text in ${file}`);
  assert(html.includes('<title>'),`Missing title ${file}`);
  for (const [,href] of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    assert(!href.startsWith('https://art-fadist.com'), `Gallery links back to the former shop in ${file}: ${href}`);
  }
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,`Duplicate IDs ${file}`);
  for(const match of html.matchAll(/\b(?:href|src)="([^"#]+)"/g)) {
    const url=match[1];
    if(!url.startsWith('/') || url.startsWith('//')) continue;
    const path=url.split(/[?#]/)[0];
    const local=resolve('dist','.'+path+(path.endsWith('/')?'index.html':''));
    await access(local).catch(()=>assert.fail(`Broken local link ${url} in ${file}`));
    links++;
  }
  for (const img of html.matchAll(/<img\b([^>]+)>/g)) assert(/\balt="/.test(img[1]),`Missing image alt ${file}`);
  const nodes=jsonLd(html);
  const isRedirectStub=/http-equiv="refresh"/.test(html);
  if(!isRedirectStub) {
    // SEO / GEO basics on every page.
    assert(/<meta name="description" content="[^"]{50,}"/.test(html),`Missing or short meta description ${file}`);
    assert(/<meta property="og:image" content="https:\/\/art-fadist\.com\/[^"]+"/.test(html),`Missing og:image ${file}`);
    assert.equal((html.match(/<h1[\s>]/g)||[]).length,1,`Expected exactly one h1 in ${file}`);
    assert(!html.includes('—'),`Em dash in ${file}`);
    assert(!/googletagmanager|google-analytics/.test(html),`Google Analytics must only load after consent, from site.js: ${file}`);
    assert(nodes.some(n=>n['@type']==='Person' && n.name==='Rémi Aldeguer'),`Missing artist entity ${file}`);
    if(file!=='dist/404.html') assert(/<link rel="canonical" href="https:\/\/art-fadist\.com\/[^"]*">/.test(html),`Missing canonical ${file}`);
    else assert(html.includes('<meta name="robots" content="noindex">'),'404 page must not be indexed');
  }
}
function jsonLd(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{ const data=JSON.parse(m[1]); return data['@graph']||[data]; });
}
const findDeep=(nodes,type)=>{ for(const n of nodes){ if(n&&typeof n==='object'){ if(n['@type']===type) return n; const hit=findDeep(Object.values(n),type); if(hit) return hit; } } };
for(const p of catalogue.products) {
  await access(`dist${p.image}`).catch(()=>assert.fail(`Missing image for ${p.slug}`));
  if(p.source==='instagram') {
    // Works added from the artist's Instagram: no shop record, so no price or shop link.
    assert(p.price===null && !('shopUrl' in p),`Instagram work carries shop data ${p.slug}`);
    assert(new URL(p.instagramUrl).href.startsWith('https://www.instagram.com/art_fadist/p/'),`Invalid Instagram source ${p.slug}`);
  } else {
    assert(p.price>0 && p.currency==='EUR',`Invalid price ${p.slug}`);
    assert.equal(new URL(p.shopUrl).origin,'https://art-fadist.com');
  }
  const html=await readFile(`dist/produit/${p.slug}/index.html`,'utf8');
  if(!p.inStock) assert(!html.includes('buy-button'),`Sold-out work has purchase button ${p.slug}`);
  const enquiry=html.match(/class="button enquiry-button" href="([^"]+)"/);
  assert(enquiry, `Missing artwork enquiry for ${p.slug}`);
  const email=new URL(enquiry[1]);
  assert.equal(email.protocol,'mailto:');
  assert.equal(email.pathname,'contact.thefadist@gmail.com');
  assert.equal(email.searchParams.get('subject'),`Question about ${p.name}`);
  const artwork=findDeep(jsonLd(html),'VisualArtwork');
  assert(artwork && artwork.name===p.name,`Missing VisualArtwork for ${p.slug}`);
  assert(findDeep(jsonLd(html),'BreadcrumbList'),`Missing breadcrumb for ${p.slug}`);
  assert(!('offers' in artwork),`Gallery still publishes purchase offers for ${p.slug}`);
}
// Exhibitions, crawler files and redirects.
const {exhibitions}=JSON.parse(await readFile('data/exhibitions.json','utf8'));
const exhibitionsHtml=await readFile('dist/exhibitions/index.html','utf8');
for(const e of exhibitions) {
  assert(exhibitionsHtml.includes(`id="${e.slug}"`),`Exhibition missing from the page: ${e.slug}`);
  await access(`dist${e.image}`).catch(()=>assert.fail(`Missing exhibition image ${e.image}`));
  for(const a of e.press||[]) assert(exhibitionsHtml.includes(`href="${a.url}"`)&&/^https:\/\//.test(a.url),`Press article missing from the page: ${a.url}`);
}
assert.equal(jsonLd(exhibitionsHtml).flatMap(n=>n.mainEntity?.itemListElement||[]).filter(i=>i.item?.['@type']==='ExhibitionEvent').length,exhibitions.length,'Exhibition events in structured data');
const music=JSON.parse(await readFile('data/music.json','utf8'));
const musicHtml=await readFile('dist/music/index.html','utf8');
for(const r of music.releases) {
  assert(musicHtml.includes(`id="${r.slug}"`) && musicHtml.includes(r.spotifyId ? `https://open.spotify.com/album/${r.spotifyId}` : r.bandcampUrl),`Release missing from the music page: ${r.slug}`);
  await access(`dist${r.cover}`);
}
assert.equal(jsonLd(musicHtml).flatMap(n=>n.mainEntity?.itemListElement||[]).filter(i=>i.item?.['@type']==='MusicAlbum').length,music.releases.length,'Music albums in structured data');
assert(!/<iframe/i.test(musicHtml),'The music players must only load on request');
const aboutHtml=await readFile('dist/about/index.html','utf8');
const faqNode=jsonLd(aboutHtml).find(n=>n['@type']==='FAQPage');
assert(faqNode && faqNode.mainEntity.length>=5 && faqNode.mainEntity.every(q=>aboutHtml.includes(`<h3>${q.name}</h3>`)),'About page: every FAQ question must be visible');
for(const file of ['dist/index.html','dist/about/index.html']) assert(/<title>[^<]*Rémi Aldeguer[^<]*<\/title>/.test(await readFile(file,'utf8')),`The artist's name must be in the title of ${file}`);
const llms=await readFile('dist/llms.txt','utf8');
assert(llms.startsWith('# Art Fadist\n') && catalogue.products.every(p=>llms.includes(`/produit/${p.slug}/`)),'llms.txt must list every work');
const robots=await readFile('dist/robots.txt','utf8');
assert(robots.includes('Disallow: /api/') && robots.includes('Sitemap: https://art-fadist.com/sitemap.xml'),'robots.txt');
const sitemap=await readFile('dist/sitemap.xml','utf8');
for(const p of catalogue.products) assert(sitemap.includes(`https://art-fadist.com/produit/${p.slug}/</loc><lastmod>`),`Sitemap entry ${p.slug}`);
const redirects=await readFile('dist/_redirects','utf8');
for(const line of redirects.trim().split('\n')) { const [,to,code]=line.split(' '); assert.equal(code,'301'); await access(resolve('dist','.'+to+'index.html')).catch(()=>assert.fail(`Redirect to a missing page: ${line}`)); }
console.log(`Validated ${files.filter(f=>f.endsWith('.html')).length} pages, ${links} local links, all ${catalogue.products.length} product records and sold-out states.`);
