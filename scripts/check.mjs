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
  const schema=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if(schema) JSON.parse(schema[1]);
}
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
  const artwork=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(artwork['@type'],'VisualArtwork');
  assert(!('offers' in artwork),`Gallery still publishes purchase offers for ${p.slug}`);
}
console.log(`Validated ${files.filter(f=>f.endsWith('.html')).length} pages, ${links} local links, all ${catalogue.products.length} product records and sold-out states.`);
