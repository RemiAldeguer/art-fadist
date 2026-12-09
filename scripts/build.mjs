import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

const catalogue = JSON.parse(await readFile('data/catalogue.json', 'utf8'));
const products = catalogue.products;
const homeSource = await readFile('src/home.html', 'utf8');
// These directories contain only generated pages; keep all original assets.
for (const directory of ['produit', 'categorie-produit', 'journal']) {
  await rm(`dist/${directory}`, {recursive:true, force:true});
}
await mkdir('dist', {recursive:true});
await writeFile('dist/styles.css', await readFile('src/styles.css'));
await writeFile('dist/site.js', await readFile('src/site.js'));
const header = homeSource.match(/<header class="site-header">[\s\S]*?<\/header>/)[0]
  .replace('<nav aria-label="Main navigation">', '<nav aria-label="Main navigation">')
  + `<nav id="mobile-menu" class="mobile-menu" aria-label="Mobile navigation" hidden><a href="/collection/">The collection</a><a href="/prints/">Framed prints</a><a href="/about/">Meet Fadist</a><a href="/custom-portrait/">Custom portrait</a><a href="/journal/">Journal</a><a href="/contact/">Contact</a></nav>`;
const footer = homeSource.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pathFor = p => `/produit/${p.slug}/`;

async function save(path, content) {
  await mkdir(dirname(`dist${path}`), {recursive:true});
  await writeFile(`dist${path}`, content);
}
function layout(title, description, main, path = '/', extra = '') {
  const canonical = `https://art-fadist.com${path}`;
  let navigationPath = path;
  if (path.startsWith('/produit/')) navigationPath = products.find(p=>pathFor(p)===path)?.type === 'Framed print' ? '/prints/' : '/collection/';
  if (path.startsWith('/categorie-produit/')) navigationPath = path.includes('/prints/') ? '/prints/' : '/collection/';
  const pageHeader = header.replace(/href="([^"]+)"/g, (match, href) => href === navigationPath ? `${match} aria-current="${href === path ? 'page' : 'location'}"` : match);
  const pageKind = path === '/' ? 'home' : 'page';
  return `<!doctype html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#08090d"><title>${escape(title)} | Art Fadist</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${canonical}"><link rel="icon" href="/assets/favicon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="/styles.css">${extra}</head><body data-page="${pageKind}"><a class="skip-link" href="#main">Skip to content</a><canvas class="psy-canvas" aria-hidden="true"></canvas><div class="grain" aria-hidden="true"></div><div class="cursor-aura" aria-hidden="true"></div><svg class="fx" aria-hidden="true" focusable="false"><filter id="boil" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="2" seed="1" result="n"><animate attributeName="seed" values="1;5;9;13;17;21" dur="0.9s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></svg>${pageHeader}<main id="main">${main}</main>${footer}<script src="/site.js" defer></script></body></html>\n`;
}
function card(p, i = products.indexOf(p)) {
  const number = String(products.indexOf(p) + 1).padStart(2, '0');
  return `<article class="work-card" style="--i:${i % 6}"><a href="${pathFor(p)}"><div class="work-image"><img src="${p.image}" alt="${escape(p.name)} by Rémi Aldeguer" width="1200" height="1200" loading="lazy" decoding="async"><span class="sheen" aria-hidden="true"></span>${!p.inStock ? '<span class="stock-badge">Sold out</span>' : ''}</div><div class="work-info"><h3>${escape(p.name)}</h3><span class="work-number" aria-hidden="true">N°${number}</span></div><p class="work-type">${p.type}${p.dimensions ? ` · ${escape(p.dimensions)}` : ''}</p></a></article>`;
}
const bySlug = slug => products.find(p => p.slug === slug);
const featured = ['mind-maze', 'triality', 'the-evil-ones', 'waves', 'ruthless-nature', 'dolly'].map(bySlug);
const prints = products.filter(p => p.type === 'Framed print');
const marqueeRow = list => list.map(p => `<span>${escape(p.name)}</span><i aria-hidden="true">✦</i>`).join('');
const marquee = `<div class="marquee" aria-hidden="true"><div class="marquee-band band-a"><div class="marquee-track">${marqueeRow(products.slice(0, 12)).repeat(2)}</div></div><div class="marquee-band band-b"><div class="marquee-track reverse">${marqueeRow(products.slice(12)).repeat(2)}</div></div></div>`;
const kaleidoscope = `<section class="kaleido-section"><div class="kaleido" style="--k-img:url('/assets/works/mind-maze.jpg')" aria-hidden="true">${Array.from({length:12}, (_, i) => `<span class="slice" style="--n:${i}"></span>`).join('')}<span class="kaleido-core"></span></div><div class="kaleido-copy wrap"><p class="eyebrow">Mind maze · Acrylic on canvas</p><h2>Lose yourself<br><span class="trip trip--sun">in the maze.</span></h2><p>One painting, folded twelve times.</p><a class="button" href="/produit/mind-maze/">See the real painting <span aria-hidden="true">→</span></a></div></section>`;
const printFan = `<section class="print-promo wrap"><div class="print-fan">${prints.map((p, i) => `<a href="${pathFor(p)}" style="--f:${i - (prints.length - 1) / 2}"><img src="${p.image}" alt="${escape(p.name)}, framed print by Rémi Aldeguer" width="1200" height="1200" loading="lazy"></a>`).join('')}</div><div><p class="eyebrow">A creature to call your own</p><h2>Small frame.<br><span class="trip trip--sky">Whole new world.</span></h2><p class="bubble">${prints.length} creatures, framed at 30 × 40 cm and ready to meet you.</p><a class="button" href="/prints/">Explore framed prints <span aria-hidden="true">→</span></a></div></section>`;
let home = homeSource.match(/<main id="main">([\s\S]*?)<\/main>/)[1]
  .replace('<!-- featured -->', featured.map((p, i) => card(p, i)).join(''))
  .replace('<!-- marquee -->', marquee)
  .replace('<!-- kaleidoscope -->', kaleidoscope)
  .replace('<!-- prints -->', printFan);
await save('/index.html', layout('Find your inner creature', 'Original paintings, creatures and framed prints by Rémi Aldeguer. Discover the Art Fadist gallery.', home));

const categories = [
  ['all','All works'], ['abstract','Paintings'], ['creatures','Creatures'], ['portrait','Portraits'], ['disease','Disease'], ['liminal-visions','Liminal visions'], ['prints','Framed prints']
];
const matchCategory = (p, cat) => cat === 'all' || (cat === 'abstract' ? p.type !== 'Framed print' : p.categories.includes(cat));
async function collection(path, category = 'all') {
  const list = products.filter(p => matchCategory(p,category));
  const title = category === 'all' ? 'The collection' : categories.find(c => c[0] === category)?.[1] || 'The collection';
  const description = category === 'prints' ? 'Four creatures, ready to find a home. Discover the framed prints collection and contact the artist.' : 'Original paintings, cubist creatures and portraits. Find the one that speaks to you.';
  const filters = categories.map(([slug,label]) => `<a href="${slug === 'all' ? '/collection/' : slug === 'prints' ? '/prints/' : `/categorie-produit/${slug}/`}" ${category===slug?`aria-current="${category==='prints'&&path!=='/prints/'?'location':'page'}"`:''}>${label}<span>${products.filter(p=>matchCategory(p,slug)).length}</span></a>`).join('');
  await save(`${path}index.html`, layout(title, description, `<section class="page-intro wrap"><p class="eyebrow">FADIST ART GALLERY</p><h1>${title}</h1><p>${description}</p></section><section class="catalogue wrap"><nav class="category-filters" aria-label="Filter collection">${filters}</nav><div class="catalogue-count">${list.length} works</div><div class="works-grid">${list.map((p, i) => card(p, i)).join('')}</div></section>`, path));
}
await collection('/collection/');
await collection('/prints/','prints');
for (const [slug] of categories.filter(c=>c[0]!=='all')) await collection(`/categorie-produit/${slug}/`, slug);

for (const p of products) {
  const available = p.inStock;
  const related = products.filter(item=>item.slug!==p.slug && item.type===p.type).slice(0,3);
  const back = p.type === 'Framed print' ? '/prints/' : '/collection/';
  const productJson = { '@context':'https://schema.org', '@type':'VisualArtwork', name:p.name, image:`https://art-fadist.com${p.image}`, description:p.description || `${p.type} by Rémi Aldeguer. ${p.dimensions}`, creator:{'@type':'Person',name:'Rémi Aldeguer'}, ...(p.medium ? {artMedium:p.medium} : {}) };
  const main = `<div class="wrap breadcrumb"><a href="${back}">← Back to ${p.type==='Framed print'?'framed prints':'the collection'}</a></div><section class="product-detail wrap"><div class="product-image"><a class="portal" href="${p.image}" target="_blank" rel="noopener" aria-label="View ${escape(p.name)} full image"><img src="${p.image}" alt="${escape(p.name)}, ${p.type.toLowerCase()} by Rémi Aldeguer" width="1200" height="1200" fetchpriority="high"></a><span class="image-hint">Open image to see the details</span></div><div class="product-copy"><p class="eyebrow">${p.type.toUpperCase()}</p><h1>${escape(p.name)}</h1>${available?'':'<p class="availability sold">Sold out</p>'}${p.description?`<p class="product-description">${escape(p.description)}</p>`:''}<dl class="product-facts"><div><dt>Artist</dt><dd>Rémi Aldeguer</dd></div>${p.medium?`<div><dt>Medium</dt><dd>${escape(p.medium)}</dd></div>`:''}${p.dimensions?`<div><dt>${p.type==='Framed print'?'Frame size':'Dimensions'}</dt><dd>${escape(p.dimensions)}</dd></div>`:''}<div><dt>Collection</dt><dd>${p.categories.filter(c=>c!=='abstract'&&c!=='prints').map(c=>categories.find(x=>x[0]===c)?.[1]).filter(Boolean).join(', ') || 'Paintings'}</dd></div></dl><a class="button enquiry-button" href="mailto:contact.thefadist@gmail.com?subject=${encodeURIComponent(`Question about ${p.name}`)}">Ask about this work <span aria-hidden="true">→</span></a><p class="purchase-note">For details, availability or a custom piece, get in touch with the artist. This opens your email app.</p></div></section><section class="collection-section wrap"><div class="section-heading"><h2>You may also like</h2></div><div class="works-grid">${related.map((p, i) => card(p, i)).join('')}</div></section>`;
  await save(`${pathFor(p)}index.html`, layout(p.name, `${p.type} by Rémi Aldeguer. ${p.dimensions} Discover ${p.name} at Art Fadist.`, main, pathFor(p), `<script type="application/ld+json">${JSON.stringify(productJson).replace(/</g,'\\u003c')}</script>`));
}

const about = `<section class="page-intro wrap"><p class="eyebrow">THE ARTIST BEHIND ART FADIST</p><h1>Meet Fadist.</h1></section><section class="about-layout wrap"><img class="about-portrait" src="/assets/artist.jpg" width="1080" height="720" alt="Rémi Aldeguer painting" fetchpriority="high"><div class="prose"><h2>Greetings,<br>fellow creature lovers.</h2><p>I’m Rémi Aldeguer, the artist behind Art Fadist. I’m fascinated by human nature and its intricacies.</p><p>My work aims to capture the essence of a movement, the furtive impulse of an individual’s soul, and freeze it as a cubist creature: a condensed emotional snapshot.</p><p>This palette of emotions, usually fragmented in its manifestation, is revealed in its totality, offering a unique contemplative beauty.</p><a class="text-link" href="/collection/">Explore my creatures</a></div></section><section class="about-notes wrap"><div><p class="eyebrow">MADE FOR YOU</p><h2>Your own creature.</h2><p>I also make custom creature portraits and canvases based on your ideas.</p><a class="text-link" href="/custom-portrait/">Ask for a custom portrait</a></div><div><p class="eyebrow">FADIST, IN MUSIC</p><h2>Another way to feel.</h2><p>Discover the music of Fadist.</p><a class="text-link" href="https://open.spotify.com/artist/4WyzSCRjXfXwgNqwMCyc4y" target="_blank" rel="noopener noreferrer">Listen on Spotify</a><a class="text-link music-link" href="https://soundcloud.com/thefadist" target="_blank" rel="noopener noreferrer">Listen on SoundCloud</a></div></section>`;
await save('/about/index.html', layout('Meet Fadist', 'Meet Rémi Aldeguer, the artist behind the cubist creatures of Art Fadist.', about, '/about/'));

function contactForm(portrait = false) {
  return `<form class="contact-form" data-email-form="${portrait?'portrait':'contact'}"><div class="form-row"><div><label for="name">Your name <span aria-hidden="true">*</span></label><input id="name" name="name" autocomplete="name" required maxlength="120"></div><div><label for="email">Your email <span aria-hidden="true">*</span></label><input id="email" name="email" type="email" autocomplete="email" required maxlength="200"></div></div>${portrait?`<label for="portraitType">Type of portrait</label><select id="portraitType" name="portraitType"><option>Creature portrait</option><option>Abstract portrait</option><option>Realistic portrait</option></select><label class="checkbox-label"><input type="checkbox" name="gift" value="yes"> It’s a gift</label>`:''}<label for="message">${portrait?'Tell me about your ideas':'Your message'} <span aria-hidden="true">*</span></label><textarea id="message" name="message" rows="5" required maxlength="1600" placeholder="${portrait?'Your personality, what you love, an idea you have in mind…':'A question about a work, an exhibition, or a collaboration…'}"></textarea><p class="form-note">This opens a draft in your email app. Send it there to complete your request.</p><button class="button" type="submit">Open email draft</button><p id="form-status" class="form-status" role="status" aria-live="polite"></p><p class="direct-email">You can also write directly to <a href="mailto:contact.thefadist@gmail.com">contact.thefadist@gmail.com</a>.</p></form>`;
}
await save('/contact/index.html', layout('Contact', 'Contact Rémi Aldeguer about a painting, a custom piece, an exhibition or a collaboration.', `<section class="page-intro wrap"><p class="eyebrow">LET’S MAKE A CONNECTION</p><h1>Let’s talk.</h1><p>A custom piece, a question about a work,<br>or simply something you want to share.</p></section><section class="contact-layout wrap"><div><h2>Hello, creature.</h2><p>I’d love to hear from you.</p><a class="text-link" href="https://www.instagram.com/art_fadist/" target="_blank" rel="noopener noreferrer">Find me on Instagram</a></div>${contactForm()}</section>`, '/contact/'));
await save('/custom-portrait/index.html', layout('Custom creature portrait', 'Commission a personalized creature, abstract or realistic portrait inspired by your personality and what you love.', `<section class="page-intro wrap"><p class="eyebrow">A CREATURE, JUST FOR YOU</p><h1>Your own inner creature.</h1><p>A personalized portrait based on your personality<br>and what you love.</p></section><section class="custom-layout wrap"><div><img src="/assets/custom-portrait.jpg" width="1200" height="1200" alt="Example of a personalized Art Fadist portrait" fetchpriority="high"><p class="image-hint">Every portrait starts with your ideas.</p></div><div><h2>Tell me your story.</h2><p class="custom-description">Choose a creature, abstract or realistic portrait. Share your ideas and let’s talk about your custom work.</p>${contactForm(true)}</div></section>`, '/custom-portrait/'));

const articlePath = '/journal/exposition-sucy-en-brie/';
const articleTitle = 'Exposition à la galerie éphémère de Sucy-en-Brie';
const articleCopy = 'À Sucy-en-Brie, du 19 au 24 décembre, s’est déroulée la première exposition organisée par Le 12, accueillant les artistes Théotime Plumet, Hugo Besson et Rémi Aldeguer.';
await save('/journal/index.html', layout('Journal', 'Exhibitions and news from the world of Art Fadist.', `<section class="page-intro wrap"><p class="eyebrow">FROM THE WORLD OF FADIST</p><h1>Journal.</h1><p>Exhibitions and moments beyond the frame.</p></section><section class="journal-list wrap"><article><a class="journal-image" href="${articlePath}"><img src="/assets/exhibition.jpg" width="1024" height="598" alt="Art Fadist exhibition at Sucy-en-Brie" loading="lazy"></a><div><p class="eyebrow">EXHIBITION · BY RÉMI ALDEGUER</p><h2><a href="${articlePath}">${articleTitle}</a></h2><p lang="fr">${articleCopy}</p><a class="text-link" href="${articlePath}">Read the story</a></div></article></section>`, '/journal/'));
await save(`${articlePath}index.html`, layout(articleTitle, articleCopy, `<div class="wrap breadcrumb"><a href="/journal/">Back to the journal</a></div><article class="article wrap" lang="fr"><p class="eyebrow">EXPOSITION · RÉMI ALDEGUER</p><h1>${articleTitle}</h1><img src="/assets/exhibition.jpg" width="1024" height="598" alt="Exposition des œuvres à Sucy-en-Brie" fetchpriority="high"><div class="prose"><h2>Exposition à la maison éphémère de Sucy-en-Brie</h2><p>${articleCopy}</p></div></article>`, articlePath));
await save('/404.html', layout('Page not found', 'Return to the Art Fadist gallery.', `<section class="page-intro wrap not-found"><p class="eyebrow">404</p><h1>This creature<br>has wandered off.</h1><p>The page you are looking for could not be found.</p><a class="button" href="/">Back to the gallery</a></section>`, '/404.html'));

// Keep the existing public paths available for a future domain migration.
const aliases = {'/about-me/':'/about/','/get-your-custom-creature-portrait/':'/custom-portrait/','/blog/':'/journal/','/exposition-a-la-galerie-ephemere-de-sucy-en-brie/':articlePath};
for(const [from,to] of Object.entries(aliases)) await save(`${from}index.html`, `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="https://art-fadist.com${to}"><title>Art Fadist</title></head><body><a href="${to}">Continue to Art Fadist</a></body></html>\n`);
const routes=['/','/collection/','/prints/','/about/','/contact/','/custom-portrait/','/journal/',articlePath,...categories.filter(c=>c[0]!=='all').map(([slug])=>`/categorie-produit/${slug}/`),...products.map(pathFor)];
await save('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(route=>`<url><loc>https://art-fadist.com${route}</loc></url>`).join('')}</urlset>\n`);
await save('/robots.txt','User-agent: *\nAllow: /\nSitemap: https://art-fadist.com/sitemap.xml\n');
console.log(`Generated ${routes.length} routes and ${products.length} product pages.`);
