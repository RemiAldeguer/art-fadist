import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, basename } from 'node:path';

const catalogue = JSON.parse(await readFile('data/catalogue.json', 'utf8'));
const products = catalogue.products;
const homeSource = await readFile('src/home.html', 'utf8');
// Audience measurement (data/analytics.json). Both ids are public values printed in the pages, not secrets; each stays off while empty.
// GA_ID in the environment overrides the Google id, to try the consent banner locally.
const analytics = JSON.parse(await readFile('data/analytics.json', 'utf8'));
const GA_ID = process.env.GA_ID ?? analytics.googleAnalyticsId;
const CF_BEACON = analytics.cloudflareBeaconToken;
for (const [name, value, shape] of [['googleAnalyticsId', GA_ID, /^G-[A-Z0-9]{6,}$/], ['cloudflareBeaconToken', CF_BEACON, /^[a-f0-9]{32}$/]]) if (value && !shape.test(value)) throw new Error(`data/analytics.json: unexpected ${name}`);
const { exhibitions } = JSON.parse(await readFile('data/exhibitions.json', 'utf8'));
const music = JSON.parse(await readFile('data/music.json', 'utf8'));
// These directories contain only generated pages; keep all original assets.
for (const directory of ['produit', 'categorie-produit', 'journal', 'exhibitions', 'music', 'about-me', 'get-your-custom-creature-portrait', 'blog', 'exposition-a-la-galerie-ephemere-de-sucy-en-brie']) {
  await rm(`dist/${directory}`, {recursive:true, force:true});
}
await mkdir('dist', {recursive:true});
await writeFile('dist/styles.css', await readFile('src/styles.css'));
await writeFile('dist/site.js', await readFile('src/site.js'));
const header = homeSource.match(/<header class="site-header">[\s\S]*?<\/header>/)[0]
  .replace('<nav aria-label="Main navigation">', '<nav aria-label="Main navigation">')
  + `<nav id="mobile-menu" class="mobile-menu" aria-label="Mobile navigation" hidden><a href="/collection/">The collection</a><a href="/prints/">Framed prints</a><a href="/about/">Meet Fadist</a><a href="/exhibitions/">Exhibitions</a><a href="/music/">Music</a><a href="/custom-portrait/">Custom portrait</a><a href="/journal/">Journal</a><a href="/contact/">Contact</a></nav>`;
const footer = homeSource.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pathFor = p => `/produit/${p.slug}/`;

// SEO and GEO: one identity for the artist and the site, reused by every page's structured data.
const SITE = 'https://art-fadist.com';
const abs = path => SITE + path;
const INSTAGRAM = 'https://www.instagram.com/art_fadist/';
const SOUNDCLOUD = 'https://soundcloud.com/thefadist';
const SPOTIFY = 'https://open.spotify.com/artist/4WyzSCRjXfXwgNqwMCyc4y';
const ARTIST_ID = `${SITE}/#artist`;
const WEBSITE_ID = `${SITE}/#website`;
const artist = { '@type':'Person', '@id':ARTIST_ID, name:'Rémi Aldeguer', givenName:'Rémi', familyName:'Aldeguer', alternateName:['Fadist','Art Fadist','The Fadist','Remi Aldeguer'], jobTitle:['Painter','Musician'], hasOccupation:[{ '@type':'Occupation', name:'Painter' }, { '@type':'Occupation', name:'Musician' }], homeLocation:{ '@type':'Country', name:'France' }, description:'Rémi Aldeguer is a painter and musician based in France, known as Fadist. As Art Fadist he paints cubist creatures in acrylic on canvas and in digital painting, with framed prints and custom creature portraits; as The Fadist he releases music.', url:abs('/about/'), mainEntityOfPage:abs('/about/'), image:abs('/assets/artist.jpg'), email:'mailto:contact.thefadist@gmail.com', sameAs:[INSTAGRAM, SPOTIFY, SOUNDCLOUD, music.links.bandcamp, music.links.youtube], knowsAbout:['Painting','Acrylic painting','Digital painting','Cubism','Portrait painting','Contemporary art','Music'] };
const website = { '@type':'WebSite', '@id':WEBSITE_ID, url:abs('/'), name:'Art Fadist', alternateName:['Rémi Aldeguer','Fadist Art Gallery'], description:'The online gallery of the painter and musician Rémi Aldeguer, known as Fadist.', inLanguage:'en', publisher:{'@id':ARTIST_ID}, about:{'@id':ARTIST_ID} };
const ld = data => JSON.stringify(data).replace(/</g, '\\u003c');
const breadcrumb = items => ({ '@type':'BreadcrumbList', itemListElement:items.map(([name, path], i) => ({ '@type':'ListItem', position:i + 1, name, item:abs(path) })) });

// Real pixel size of a JPEG or PNG in dist/, for width/height attributes and Open Graph.
const sizes = new Map();
function imageSize(src) {
  if (sizes.has(src)) return sizes.get(src);
  let size = { width:1200, height:1200 };
  try {
    const b = readFileSync(`dist${src}`);
    if (b[0] === 0xFF && b[1] === 0xD8) {
      for (let i = 2; i + 9 < b.length;) {
        if (b[i] !== 0xFF) { i++; continue; }
        const marker = b[i + 1];
        if (marker === 0xFF) { i++; continue; }
        if (marker >= 0xC0 && marker <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marker)) { size = { height:b.readUInt16BE(i + 5), width:b.readUInt16BE(i + 7) }; break; }
        i += 2 + b.readUInt16BE(i + 2);
      }
    } else if (b.toString('ascii', 1, 4) === 'PNG') size = { width:b.readUInt32BE(16), height:b.readUInt32BE(20) };
  } catch {}
  sizes.set(src, size);
  return size;
}
// Cards load a 640 px thumbnail (scripts/thumbs.sh) and the full image only on large screens.
const thumbFor = src => { const thumb = `/assets/works/thumb/${basename(src)}`; return existsSync(`dist${thumb}`) ? thumb : null; };
function workImage(p, alt, attrs = 'loading="lazy" decoding="async"') {
  const full = imageSize(p.image);
  const thumb = thumbFor(p.image);
  const srcset = thumb ? ` srcset="${thumb} ${imageSize(thumb).width}w, ${p.image} ${full.width}w" sizes="(max-width: 640px) 92vw, (max-width: 1100px) 46vw, 30vw"` : '';
  return `<img src="${thumb || p.image}"${srcset} alt="${alt}" width="${full.width}" height="${full.height}" ${attrs}>`;
}

async function save(path, content) {
  await mkdir(dirname(`dist${path}`), {recursive:true});
  await writeFile(`dist${path}`, content);
}
const FONTS = 'https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Grenze+Gotisch:wght@700;900&family=Syne:wght@600;700;800&display=swap';
// Page titles are set in wide Syne capitals. These advance widths (in em) size each title so that
// its longest word fits a phone screen (--w, used by src/styles.css under 1100px).
const GLYPH = { A:1.16, B:1.14, C:1.32, D:1.3, E:1.14, F:1.13, G:1.34, H:1.28, I:.42, J:1, K:1.22, L:.94, M:1.58, N:1.3, O:1.33, P:1.18, Q:1.33, R:1.23, S:1.06, T:1.1, U:1.29, V:1.16, W:1.88, X:1.14, Y:1.07, Z:1.2, 1:.53, '.':.35, ',':.3, "'":.3, '’':.3, '!':.39, '?':.86, ':':.35, '-':.59 };
function titleWidth(html) {
  const text = html.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, '’');
  const words = text.split(/\s+|(?<=-)/).filter(Boolean);
  return Math.max(...words.map(word => [...word.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()].reduce((sum, ch) => sum + (GLYPH[ch] ?? 1.15) - .05, .2)));
}
const fitTitles = html => html.replace(/<h1((?:(?!hero-title|style=)[^>])*)>([\s\S]*?)<\/h1>/g, (match, attrs, inner) => `<h1${attrs} style="--w:${titleWidth(inner).toFixed(2)}">${inner}</h1>`);
function layout(title, description, main, path = '/', opts = {}) {
  main = fitTitles(main);
  const canonical = abs(path);
  let navigationPath = path;
  if (path.startsWith('/produit/')) navigationPath = products.find(p=>pathFor(p)===path)?.type === 'Framed print' ? '/prints/' : '/collection/';
  if (path.startsWith('/categorie-produit/')) navigationPath = path.includes('/prints/') ? '/prints/' : '/collection/';
  const pageHeader = header.replace(/href="([^"]+)"/g, (match, href) => href === navigationPath ? `${match} aria-current="${href === path ? 'page' : 'location'}"` : match);
  const pageKind = path === '/' ? 'home' : 'page';
    const fullTitle = opts.fullTitle || `${title} | Art Fadist`;
  const image = opts.image || { src:'/assets/works/bad-creatures.jpg', alt:'Bad creatures, painting by Rémi Aldeguer' };
  const imageBox = imageSize(image.src);
  const page = { '@type':opts.pageType || 'WebPage', '@id':`${canonical}#webpage`, url:canonical, name:fullTitle, description, inLanguage:opts.lang || 'en', isPartOf:{'@id':WEBSITE_ID}, primaryImageOfPage:{ '@type':'ImageObject', url:abs(image.src), width:imageBox.width, height:imageBox.height }, ...(opts.breadcrumb ? { breadcrumb:breadcrumb(opts.breadcrumb) } : {}), ...(opts.mainEntity ? { mainEntity:opts.mainEntity } : {}) };
  const graph = { '@context':'https://schema.org', '@graph':[website, artist, ...(opts.noindex ? [] : [page]), ...(opts.schema || [])] };
  const meta = (key, value, attr = 'property') => `<meta ${attr}="${key}" content="${escape(value)}">`;
  const head = [
    meta('description', description, 'name'),
    meta('author', 'Rémi Aldeguer', 'name'),
    opts.noindex ? meta('robots', 'noindex', 'name') : meta('robots', 'index, follow, max-image-preview:large', 'name') + `<link rel="canonical" href="${canonical}">`,
    meta('og:site_name', 'Art Fadist'), meta('og:type', opts.ogType || 'website'), meta('og:locale', opts.lang === 'fr' ? 'fr_FR' : 'en_US'),
    meta('og:title', opts.ogTitle || title), meta('og:description', description), meta('og:url', canonical),
    meta('og:image', abs(image.src)), meta('og:image:width', imageBox.width), meta('og:image:height', imageBox.height), meta('og:image:alt', image.alt),
    meta('twitter:card', 'summary_large_image', 'name'), meta('twitter:title', opts.ogTitle || title, 'name'), meta('twitter:description', description, 'name'), meta('twitter:image', abs(image.src), 'name'),
    `<link rel="me" href="${INSTAGRAM}">`,
    `<script type="application/ld+json">${ld(graph)}</script>`
  ].join('');
  return `<!doctype html>\n<html lang="${opts.lang || 'en'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#08090d"><title>${escape(fullTitle)}</title>${head}<link rel="icon" href="/assets/favicon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONTS}"><link rel="stylesheet" href="/styles.css">${opts.extra || ''}</head><body data-page="${pageKind}"><a class="skip-link" href="#main">Skip to content</a><canvas class="psy-canvas" aria-hidden="true"></canvas><div class="grain" aria-hidden="true"></div><div class="cursor-aura" aria-hidden="true"></div><svg class="fx" aria-hidden="true" focusable="false"><filter id="boil" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="2" seed="1" result="n"><animate attributeName="seed" values="1;5;9;13;17;21" dur="0.9s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></svg>${pageHeader}<main id="main">${main}</main>${footer}<script src="/site.js" defer${GA_ID ? ` data-ga="${GA_ID}"` : ''}></script>${CF_BEACON ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${CF_BEACON}"}'></script>` : ''}</body></html>\n`;
}
function card(p, i = products.indexOf(p)) {
  const number = String(products.indexOf(p) + 1).padStart(2, '0');
  return `<article class="work-card" style="--i:${i % 6}"><a href="${pathFor(p)}"><div class="work-image">${workImage(p, `${escape(p.name)} by Rémi Aldeguer`)}<span class="sheen" aria-hidden="true"></span>${!p.inStock ? '<span class="stock-badge">Sold out</span>' : ''}</div><div class="work-info"><h3>${escape(p.name)}</h3><span class="work-number" aria-hidden="true">N°${number}</span></div><p class="work-type">${p.type}${p.dimensions ? ` · ${escape(p.dimensions)}` : ''}</p></a></article>`;
}
const bySlug = slug => products.find(p => p.slug === slug);
const featured = ['mind-maze', 'triality', 'the-evil-ones', 'waves', 'ruthless-nature', 'dolly'].map(bySlug);
const prints = products.filter(p => p.type === 'Framed print');
const marqueeRow = list => list.map(p => `<span>${escape(p.name)}</span><i aria-hidden="true">✦</i>`).join('');
const marquee = `<div class="marquee" aria-hidden="true"><div class="marquee-band band-a"><div class="marquee-track">${marqueeRow(products.slice(0, 12)).repeat(2)}</div></div><div class="marquee-band band-b"><div class="marquee-track reverse">${marqueeRow(products.slice(12)).repeat(2)}</div></div></div>`;
const kaleidoscope = `<section class="kaleido-section"><div class="kaleido" style="--k-img:url('/assets/works/mind-maze.jpg')" aria-hidden="true">${Array.from({length:12}, (_, i) => `<span class="slice" style="--n:${i}"></span>`).join('')}<span class="kaleido-core"></span></div><div class="kaleido-copy wrap"><p class="eyebrow">Mind maze · Acrylic on canvas</p><h2>Lose yourself<br><span class="trip trip--sun">in the maze.</span></h2><p>One painting, folded twelve times.</p><a class="button" href="/produit/mind-maze/">See the real painting <span aria-hidden="true">→</span></a></div></section>`;
const printFan = `<section class="print-promo wrap"><div class="print-fan">${prints.map((p, i) => `<a href="${pathFor(p)}" style="--f:${i - (prints.length - 1) / 2}">${workImage(p, `${escape(p.name)}, framed print by Rémi Aldeguer`)}</a>`).join('')}</div><div><p class="eyebrow">A creature to call your own</p><h2>Small frame.<br><span class="trip trip--sky">Whole new world.</span></h2><p class="bubble">${prints.length} creatures, framed at 30 × 40 cm and ready to meet you.</p><a class="button" href="/prints/">Explore framed prints <span aria-hidden="true">→</span></a></div></section>`;
let home = homeSource.match(/<main id="main">([\s\S]*?)<\/main>/)[1]
  .replace('<!-- featured -->', featured.map((p, i) => card(p, i)).join(''))
  .replace('<!-- marquee -->', marquee)
  .replace('<!-- kaleidoscope -->', kaleidoscope)
  .replace('<!-- prints -->', printFan)
  .replace(/View all \d+ works/, `View all ${products.length} works`);
await save('/index.html', layout('Art Fadist', 'Art Fadist is the gallery of Rémi Aldeguer, the painter known as Fadist: cubist creatures in acrylic on canvas and digital painting, framed prints and custom creature portraits.', home, '/', { image:{ src:'/assets/works/girafe-et-pique-boeufs-x-psylocibin.jpg', alt:'Girafe et Pique-boeufs X Psylocibin, digital painting by Rémi Aldeguer with Xolaplum' }, fullTitle:'Art Fadist | Paintings by Rémi Aldeguer, known as Fadist', ogTitle:'Art Fadist: find your inner creature', mainEntity:{'@id':ARTIST_ID}, schema:[{ '@type':'ItemList', '@id':abs('/#featured'), name:'Featured works', itemListElement:featured.map((p, i) => ({ '@type':'ListItem', position:i + 1, url:abs(pathFor(p)), name:p.name })) }] }));

const categories = [
  ['all','All works'], ['abstract','Paintings'], ['creatures','Creatures'], ['portrait','Portraits'], ['disease','Disease'], ['liminal-visions','Liminal visions'], ['prints','Framed prints']
];
const matchCategory = (p, cat) => cat === 'all' || (cat === 'abstract' ? p.type !== 'Framed print' : p.categories.includes(cat));
async function collection(path, category = 'all') {
  const list = products.filter(p => matchCategory(p,category));
  const title = category === 'all' ? 'The collection' : categories.find(c => c[0] === category)?.[1] || 'The collection';
  const description = collectionCopy(category, list.length);
  const seoTitle = category === 'all' ? 'The collection: paintings by Rémi Aldeguer' : `${title} by Rémi Aldeguer`;
  const filters = categories.map(([slug,label]) => `<a href="${slug === 'all' ? '/collection/' : slug === 'prints' ? '/prints/' : `/categorie-produit/${slug}/`}" ${category===slug?`aria-current="${category==='prints'&&path!=='/prints/'?'location':'page'}"`:''}>${label}<span>${products.filter(p=>matchCategory(p,slug)).length}</span></a>`).join('');
  await save(`${path}index.html`, layout(seoTitle, description.meta, `<section class="page-intro wrap"><p class="eyebrow">FADIST ART GALLERY</p><h1>${title}</h1><p>${description.intro}</p></section><section class="catalogue wrap"><nav class="category-filters" aria-label="Filter collection">${filters}</nav><div class="catalogue-count">${list.length} works</div><div class="works-grid">${list.map((p, i) => card(p, i)).join('')}</div></section>`, path, { pageType:'CollectionPage', image:{ src:list[0].image, alt:`${list[0].name} by Rémi Aldeguer` }, breadcrumb:[['Home','/'], ...(category === 'all' ? [] : [['The collection','/collection/']]), [title, path]], mainEntity:{ '@type':'ItemList', name:title, numberOfItems:list.length, itemListElement:list.map((p, i) => ({ '@type':'ListItem', position:i + 1, url:abs(pathFor(p)), name:p.name })) } }));
}
function collectionCopy(category, n) {
  const intro = 'Original paintings, cubist creatures and portraits. Find the one that speaks to you.';
  const copy = {
    all:{ intro, meta:`${n} works by Rémi Aldeguer: acrylic paintings on canvas, digital paintings and framed prints of cubist creatures and portraits. Ask the artist about any work.` },
    abstract:{ intro:`${n} paintings by Rémi Aldeguer, in acrylic on canvas and in digital painting.`, meta:`${n} paintings by Rémi Aldeguer, in acrylic on canvas and in digital painting: cubist creatures, faces and figures from the Art Fadist gallery.` },
    creatures:{ intro:`${n} cubist creatures: fragmented faces and figures, painted on canvas or digitally.`, meta:`${n} cubist creatures by Rémi Aldeguer: fragmented faces and figures painted in acrylic on canvas or digitally, from the Art Fadist gallery.` },
    portrait:{ intro:'Portraits where a face becomes a cubist creature. Custom creature portraits are available on request.', meta:'Portraits by Rémi Aldeguer, where a face becomes a cubist creature. Custom creature portraits are available on request from the artist.' },
    disease:{ intro:`The Disease series: ${n} paintings.`, meta:`The Disease series by Rémi Aldeguer: ${n} paintings from the Art Fadist gallery.` },
    'liminal-visions':{ intro:`The Liminal visions series: ${n} paintings.`, meta:`The Liminal visions series by Rémi Aldeguer: ${n} paintings from the Art Fadist gallery.` },
    prints:{ intro:'Four creatures, ready to find a home. Discover the framed prints collection and contact the artist.', meta:`${n} framed prints of Rémi Aldeguer's creatures, in 30 × 40 cm frames, from the Art Fadist gallery.` }
  };
  return copy[category] || copy.all;
}
await collection('/collection/');
await collection('/prints/','prints');
// /categorie-produit/prints/ would duplicate /prints/: it is a redirect instead (see _redirects).
for (const [slug] of categories.filter(c=>c[0]!=='all' && c[0]!=='prints')) await collection(`/categorie-produit/${slug}/`, slug);

const seriesOf = p => p.categories.filter(c => c !== 'abstract' && c !== 'prints').map(c => categories.find(x => x[0] === c)?.[1]).filter(Boolean);
const andList = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
function kindOf(p) {
  if (p.type === 'Framed print') return { long:'a framed print', short:'framed print', form:'Print' };
  if (p.type === 'Digital painting') return { long:'a digital painting', short:'digital painting', form:'Digital painting' };
  if (/acrylic/i.test(p.medium)) return { long:'an acrylic painting on canvas', short:'acrylic painting', form:'Painting' };
  return { long:'an original painting', short:'painting', form:'Painting' };
}
// Facts only, from the catalogue: this is the passage search engines and AI assistants can quote.
function workSummary(p) {
  const parts = [`${p.name} is ${kindOf(p).long} by Rémi Aldeguer, the painter behind Art Fadist.`];
  if (p.dimensions) parts.push(p.type === 'Framed print' ? `It is framed at ${p.dimensions.replace(/ frame$/, '')}.` : `It measures ${p.dimensions}.`);
  const series = seriesOf(p);
  if (series.length) parts.push(`It is part of the ${andList(series)} ${series.length > 1 ? 'collections' : 'collection'}.`);
  if (!p.inStock) parts.push('It is sold out.');
  return parts.join(' ');
}
for (const p of products) {
  const available = p.inStock;
  const related = products.filter(item=>item.slug!==p.slug && item.type===p.type).slice(0,3);
  const back = p.type === 'Framed print' ? '/prints/' : '/collection/';
  const kind = kindOf(p);
  const summary = workSummary(p);
  const box = imageSize(p.image);
  const artwork = { '@type':'VisualArtwork', '@id':`${abs(pathFor(p))}#artwork`, url:abs(pathFor(p)), name:p.name, image:{ '@type':'ImageObject', url:abs(p.image), width:box.width, height:box.height }, description:[p.description, summary].filter(Boolean).join(' '), creator:{'@id':ARTIST_ID}, artform:kind.form, ...(p.medium ? { artMedium:p.medium } : {}), ...(/canvas/i.test(p.medium) ? { artworkSurface:'Canvas' } : {}), ...(p.dimensions ? { size:p.dimensions } : {}), ...(seriesOf(p).length ? { keywords:seriesOf(p).join(', ') } : {}), ...(p.instagramUrl ? { sameAs:p.instagramUrl } : {}) };
  const main = `<div class="wrap breadcrumb"><a href="${back}">← Back to ${p.type==='Framed print'?'framed prints':'the collection'}</a></div><section class="product-detail wrap"><div class="product-image"><a class="portal" href="${p.image}" target="_blank" rel="noopener" aria-label="View ${escape(p.name)} full image"><img src="${p.image}" alt="${escape(p.name)}, ${kind.short} by Rémi Aldeguer" width="${box.width}" height="${box.height}" fetchpriority="high"></a><span class="image-hint">Open image to see the details</span></div><div class="product-copy"><p class="eyebrow">${p.type.toUpperCase()}</p><h1>${escape(p.name)}</h1>${available?'':'<p class="availability sold">Sold out</p>'}${p.description?`<p class="product-description">${escape(p.description)}</p>`:''}<p class="product-summary">${escape(summary)}</p><dl class="product-facts"><div><dt>Artist</dt><dd><a href="/about/">Rémi Aldeguer</a></dd></div>${p.medium?`<div><dt>Medium</dt><dd>${escape(p.medium)}</dd></div>`:''}${p.dimensions?`<div><dt>${p.type==='Framed print'?'Frame size':'Dimensions'}</dt><dd>${escape(p.dimensions)}</dd></div>`:''}<div><dt>Collection</dt><dd>${seriesOf(p).join(', ') || 'Paintings'}</dd></div></dl><a class="button enquiry-button" href="mailto:contact.thefadist@gmail.com?subject=${encodeURIComponent(`Question about ${p.name}`)}">Ask about this work <span aria-hidden="true">→</span></a><p class="purchase-note">For details, availability or a custom piece, get in touch with the artist. This opens your email app.</p>${p.instagramUrl?`<a class="text-link instagram-link" href="${p.instagramUrl}" target="_blank" rel="noopener noreferrer">See it on Instagram</a>`:''}</div></section><section class="collection-section wrap"><div class="section-heading"><h2>You may also like</h2></div><div class="works-grid">${related.map((p, i) => card(p, i)).join('')}</div></section>`;
  await save(`${pathFor(p)}index.html`, layout(`${p.name}, ${kind.short} by Rémi Aldeguer`, `${summary} Ask the artist about this work.`, main, pathFor(p), { pageType:'ItemPage', ogType:'article', ogTitle:p.name, image:{ src:p.image, alt:`${p.name}, ${kind.short} by Rémi Aldeguer` }, breadcrumb:[['Home','/'], [p.type === 'Framed print' ? 'Framed prints' : 'The collection', back], [p.name, pathFor(p)]], mainEntity:artwork }));
}

const musicCovers = () => `<div class="music-covers">${music.releases.map(r => `<a href="/music/#${r.slug}" aria-label="${escape(r.title)}, ${r.kind} from ${r.year}"><img src="${r.cover}" alt="" width="${imageSize(r.cover).width}" height="${imageSize(r.cover).height}" loading="lazy" decoding="async"></a>`).join('')}</div>`;
const about = `<section class="page-intro wrap"><p class="eyebrow">RÉMI ALDEGUER, THE ARTIST BEHIND ART FADIST</p><h1>Meet Fadist.</h1></section><section class="about-layout wrap"><img class="about-portrait" src="/assets/artist.jpg" width="1080" height="720" alt="Rémi Aldeguer painting" fetchpriority="high"><div class="prose"><h2>Greetings,<br>fellow creature lovers.</h2><p>I’m Rémi Aldeguer, the artist behind Art Fadist. I’m fascinated by human nature and its intricacies.</p><p>My work aims to capture the essence of a movement, the furtive impulse of an individual’s soul, and freeze it as a cubist creature: a condensed emotional snapshot.</p><p>This palette of emotions, usually fragmented in its manifestation, is revealed in its totality, offering a unique contemplative beauty.</p><a class="text-link" href="/collection/">Explore my creatures</a></div></section><section class="about-notes wrap"><div><p class="eyebrow">MADE FOR YOU</p><h2>Your own creature.</h2><p>I also make custom creature portraits and canvases based on your ideas.</p><a class="text-link" href="/custom-portrait/">Ask for a custom portrait</a></div><div class="music-note"><p class="eyebrow">FADIST, IN MUSIC</p><h2>Another way to feel.</h2><p>As The Fadist, I also make music: an EP and two singles, each with its own cover world.</p>${musicCovers()}<a class="text-link" href="/music/">Enter the music</a><a class="text-link music-link" href="${SPOTIFY}" target="_blank" rel="noopener noreferrer">Listen on Spotify</a></div></section>`;
// Press: articles about an exhibition (data/exhibitions.json, "press"). namesArtist tells an article that names Rémi Aldeguer from one about the event only.
const pressName = a => `${a.publication} ${a.issueLabel}`;
const pressArticle = a => ({ '@type':'Article', headline:a.title, inLanguage:'fr', url:a.url, datePublished:a.datePublished, pagination:a.page, publisher:{ '@type':'Organization', name:a.publisher, url:a.publisherUrl }, isPartOf:{ '@type':'PublicationIssue', issueNumber:a.issue, isPartOf:{ '@type':'Periodical', name:a.publication } }, ...(a.namesArtist ? { mentions:{'@id':ARTIST_ID} } : {}) });
const pressLine = a => `${a.namesArtist ? 'In the press' : 'About the event'}: <a href="${a.url}" target="_blank" rel="noopener noreferrer">${escape(pressName(a))}</a>, ${escape(a.about)}, page ${a.page}: <span lang="fr">« ${escape(a.title)} »</span>.`;
// "In the press": every article, shown as cards on the Exhibitions and About pages. Articles naming the artist come first.
function pressSection() {
  const items = exhibitions.flatMap(e => (e.press || []).map(a => ({ a, e }))).sort((x, y) => Number(y.a.namesArtist) - Number(x.a.namesArtist) || y.a.datePublished.localeCompare(x.a.datePublished));
  if (!items.length) return '';
  const cards = items.map(({ a, e }) => `<article><p class="press-source">${escape(a.publication)} <span>${escape(a.issueLabel)}, page ${a.page}</span></p><h3 lang="fr">« ${escape(a.title)} »</h3><p>${escape(a.note)}</p><div class="press-links"><a class="text-link" href="${a.url}" target="_blank" rel="noopener noreferrer">Read the magazine</a><a class="text-link" href="/exhibitions/#${e.slug}">See the exhibition</a></div></article>`).join('');
  return `<section class="press wrap" aria-labelledby="press-title"><div class="section-heading"><div><p class="eyebrow">Seen in print</p><h2 id="press-title">In the press</h2></div></div><div class="faq-grid press-grid">${cards}</div></section>`;
}
const firstShowPress = exhibitions.find(e => e.slug === 'le-12-sucy-2022').press.find(a => a.namesArtist);
// Who is Rémi Aldeguer: plain answers for search engines and AI assistants, shown on the About page and repeated in llms.txt.
const exhibitedSince = exhibitions.map(e => e.startDate.slice(0, 4)).sort()[0];
const musicSince = music.soundcloud.map(t => t.date.slice(0, 4)).sort()[0];
const faq = [
  ['Who is Rémi Aldeguer?', 'Rémi Aldeguer is a painter and musician based in France who works under the name Fadist. He paints cubist creatures, fragmented faces and figures in acrylic on canvas and in digital painting, shown in his online gallery Art Fadist. He also releases music as The Fadist.'],
  ['What is Art Fadist?', `Art Fadist is the name Rémi Aldeguer paints under, and the name of his online gallery at art-fadist.com. The gallery shows ${products.length} works, including ${prints.length} framed prints, and takes requests for custom creature portraits.`, '/collection/', 'See the collection'],
  ['What does Rémi Aldeguer paint?', 'He paints what he calls cubist creatures. Each one captures the essence of a movement, the furtive impulse of a person’s soul, and freezes it as a condensed emotional snapshot. His works are acrylic paintings on canvas and digital paintings.'],
  ['Where has Rémi Aldeguer exhibited?', `Since ${exhibitedSince}, Rémi Aldeguer has shown his paintings in Sucy-en-Brie, at Le 12 and La Boutique Éphémère, and in Paris: the exhibition Fadist in Wonderland at Galerie Azote in December 2023, the Cercle des Artistes de Paris at the Parc Floral in spring 2024, and a permanent display at La Gouttière since May 2026. His first exhibition, in December ${exhibitedSince}, was covered by ${firstShowPress.publication}, ${firstShowPress.about} (${firstShowPress.issueLabel}).`, '/exhibitions/', 'See all exhibitions'],
  ['Is Fadist also a musician?', `Yes. As The Fadist, Rémi Aldeguer has published music since ${musicSince}: the album Alice and the fading wonderland and the EP Inner Compass (2021), the singles Time with Fay (2022) and Modern Shift with Robocoste (2020), and ${music.soundcloud.length} tracks on SoundCloud.`, '/music/', 'Hear the music'],
  ['How can I buy a painting or order a portrait?', 'Works are not sold online. Write to Rémi Aldeguer at contact.thefadist@gmail.com, or use the contact form of art-fadist.com, to ask about a painting, a framed print or a custom creature portrait.', '/contact/', 'Write to the artist']
];
const faqSection = `<section class="about-faq wrap" aria-labelledby="faq-title"><div class="section-heading"><div><p class="eyebrow">In short</p><h2 id="faq-title">Rémi Aldeguer, known as Fadist.</h2></div></div><div class="faq-grid">${faq.map(([q, a, href, label]) => `<article><h3>${escape(q)}</h3><p>${escape(a)}</p>${href ? `<a class="text-link" href="${href}">${label}</a>` : ''}</article>`).join('')}</div></section>`;
const faqSchema = { '@type':'FAQPage', '@id':abs('/about/#faq'), about:{'@id':ARTIST_ID}, mainEntity:faq.map(([q, a]) => ({ '@type':'Question', name:q, acceptedAnswer:{ '@type':'Answer', text:a } })) };
await save('/about/index.html', layout('Rémi Aldeguer, painter and musician known as Fadist', 'Rémi Aldeguer, known as Fadist, is the painter behind the cubist creatures of Art Fadist and the musician The Fadist: his work, his exhibitions in Paris and Sucy-en-Brie, and his music.', about + exhibitionTeaser() + pressSection() + faqSection, '/about/', { pageType:'ProfilePage', ogType:'profile', ogTitle:'Rémi Aldeguer, known as Fadist', image:{ src:'/assets/artist.jpg', alt:'Rémi Aldeguer painting' }, breadcrumb:[['Home','/'], ['Rémi Aldeguer','/about/']], mainEntity:{'@id':ARTIST_ID}, schema:[faqSchema] }));

function contactForm(portrait = false) {
  return `<form class="contact-form" data-email-form="${portrait?'portrait':'contact'}" action="/api/contact" method="post"><div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div><div class="form-row"><div><label for="name">Your name <span aria-hidden="true">*</span></label><input id="name" name="name" autocomplete="name" required maxlength="120"></div><div><label for="email">Your email <span aria-hidden="true">*</span></label><input id="email" name="email" type="email" autocomplete="email" required maxlength="200"></div></div>${portrait?`<label for="portraitType">Type of portrait</label><select id="portraitType" name="portraitType"><option>Creature portrait</option><option>Abstract portrait</option><option>Realistic portrait</option></select><label class="checkbox-label"><input type="checkbox" name="gift" value="yes"> It’s a gift</label>`:''}<label for="message">${portrait?'Tell me about your ideas':'Your message'} <span aria-hidden="true">*</span></label><textarea id="message" name="message" rows="5" required maxlength="1600" placeholder="${portrait?'Your personality, what you love, an idea you have in mind…':'A question about a work, an exhibition, or a collaboration…'}"></textarea><p class="form-note">Your message goes straight to the artist by email. Nothing is stored on this site.</p><button class="button" type="submit">Send message</button><p id="form-status" class="form-status" role="status" aria-live="polite"></p><p class="direct-email">You can also write directly to <a href="mailto:contact.thefadist@gmail.com">contact.thefadist@gmail.com</a>.</p></form>`;
}
await save('/contact/index.html', layout('Contact', 'Contact Rémi Aldeguer about a painting, a custom piece, an exhibition or a collaboration.', `<section class="page-intro wrap"><p class="eyebrow">LET’S MAKE A CONNECTION</p><h1>Let’s talk.</h1><p>A custom piece, a question about a work,<br>or simply something you want to share.</p></section><section class="contact-layout wrap"><div><h2>Hello, creature.</h2><p>I’d love to hear from you.</p><a class="text-link" href="https://www.instagram.com/art_fadist/" target="_blank" rel="noopener noreferrer">Find me on Instagram</a></div>${contactForm()}</section>`, '/contact/', { pageType:'ContactPage', breadcrumb:[['Home','/'], ['Contact','/contact/']], mainEntity:{'@id':ARTIST_ID} }));
await save('/custom-portrait/index.html', layout('Custom creature portrait', 'Commission a personalized creature, abstract or realistic portrait inspired by your personality and what you love.', `<section class="page-intro wrap"><p class="eyebrow">A CREATURE, JUST FOR YOU</p><h1>Your own inner creature.</h1><p>A personalized portrait based on your personality<br>and what you love.</p></section><section class="custom-layout wrap"><div><img src="/assets/custom-portrait.jpg" width="1200" height="1200" alt="Example of a personalized Art Fadist portrait" fetchpriority="high"><p class="image-hint">Every portrait starts with your ideas.</p></div><div><h2>Tell me your story.</h2><p class="custom-description">Choose a creature, abstract or realistic portrait. Share your ideas and let’s talk about your custom work.</p>${contactForm(true)}</div></section>`, '/custom-portrait/', { image:{ src:'/assets/custom-portrait.jpg', alt:'Example of a personalized Art Fadist portrait' }, breadcrumb:[['Home','/'], ['Custom portrait','/custom-portrait/']], mainEntity:{ '@type':'Service', name:'Custom creature portrait', serviceType:'Custom portrait painting', description:'A personalized creature, abstract or realistic portrait painted by Rémi Aldeguer from your personality and what you love.', provider:{'@id':ARTIST_ID}, image:abs('/assets/custom-portrait.jpg') } }));

const articlePath = '/journal/exposition-sucy-en-brie/';
const articleTitle = 'Exposition à la galerie éphémère de Sucy-en-Brie';
const articleCopy = 'À Sucy-en-Brie, du 19 au 24 décembre, s’est déroulée la première exposition organisée par Le 12, accueillant les artistes Théotime Plumet, Hugo Besson et Rémi Aldeguer.';
await save('/journal/index.html', layout('Journal', 'Exhibitions and news from the world of Art Fadist, the gallery of the painter Rémi Aldeguer.', `<section class="page-intro wrap"><p class="eyebrow">FROM THE WORLD OF FADIST</p><h1>Journal.</h1><p>Exhibitions and moments beyond the frame.</p></section><section class="journal-list wrap"><article><a class="journal-image" href="${articlePath}"><img src="/assets/exhibition.jpg" width="1024" height="598" alt="Art Fadist exhibition at Sucy-en-Brie" loading="lazy"></a><div><p class="eyebrow">EXHIBITION · BY RÉMI ALDEGUER</p><h2><a href="${articlePath}">${articleTitle}</a></h2><p lang="fr">${articleCopy}</p><a class="text-link" href="${articlePath}">Read the story</a></div></article><p class="journal-more"><a class="text-link" href="/exhibitions/">See all exhibitions</a></p></section>`, '/journal/', { pageType:'CollectionPage', image:{ src:'/assets/exhibition.jpg', alt:'Art Fadist exhibition at Sucy-en-Brie' }, breadcrumb:[['Home','/'], ['Journal','/journal/']] }));
await save(`${articlePath}index.html`, layout(articleTitle, articleCopy, `<div class="wrap breadcrumb"><a href="/journal/">Back to the journal</a></div><article class="article wrap" lang="fr"><p class="eyebrow">EXPOSITION · RÉMI ALDEGUER</p><h1>${articleTitle}</h1><img src="/assets/exhibition.jpg" width="1024" height="598" alt="Exposition des œuvres à Sucy-en-Brie" fetchpriority="high"><div class="prose"><h2>Exposition à la maison éphémère de Sucy-en-Brie</h2><p>${articleCopy}</p><p>Le magazine de la ville a présenté l’exposition dans son numéro ${firstShowPress.issue} : <a href="${firstShowPress.url}" target="_blank" rel="noopener noreferrer">${escape(firstShowPress.publication)}, « ${escape(firstShowPress.title)} », page ${firstShowPress.page}</a>.</p><p><a class="text-link" href="/exhibitions/" lang="en">All the exhibitions of Art Fadist</a></p></div></article>`, articlePath, { lang:'fr', ogType:'article', image:{ src:'/assets/exhibition.jpg', alt:'Exposition des œuvres à Sucy-en-Brie' }, breadcrumb:[['Home','/'], ['Journal','/journal/'], [articleTitle, articlePath]], mainEntity:{ '@type':'Article', headline:articleTitle, description:articleCopy, inLanguage:'fr', image:abs('/assets/exhibition.jpg'), author:{'@id':ARTIST_ID}, publisher:{'@id':ARTIST_ID}, about:{ '@id':abs('/exhibitions/#le-12-sucy-2022') } } }));
await save('/404.html', layout('Page not found', 'This page could not be found. Return to the Art Fadist gallery of paintings and cubist creatures by Rémi Aldeguer.', `<section class="page-intro wrap not-found"><p class="eyebrow">404</p><h1>This creature<br>has wandered off.</h1><p>The page you are looking for could not be found.</p><a class="button" href="/">Back to the gallery</a></section>`, '/404.html', { noindex:true }));

// Exhibitions, taken from the artist's Instagram posts (data/exhibitions.json).
function exhibitionDates(e) {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const parse = iso => { const [y, m, day] = iso.split('-').map(Number); return { y, m:months[m - 1], day }; };
  const start = parse(e.startDate);
  if (e.permanent || !e.endDate) return `Since ${start.day} ${start.m} ${start.y}`;
  const end = parse(e.endDate);
  if (start.y === end.y && start.m === end.m) return `${start.day} ${end.day - start.day === 1 ? 'and' : 'to'} ${end.day} ${end.m} ${end.y}`;
  if (start.y === end.y) return `${start.day} ${start.m} to ${end.day} ${end.m} ${end.y}`;
  return `${start.day} ${start.m} ${start.y} to ${end.day} ${end.m} ${end.y}`;
}
function exhibitionPlace(e) {
  const a = e.address || {};
  return [e.venue, a.streetAddress, [a.postalCode, a.addressLocality].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}
function exhibitionPeople(e) {
  const handle = h => `<a href="https://www.instagram.com/${h}/" target="_blank" rel="noopener noreferrer">@${h}</a>`;
  const join = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
  return [
    e.with?.length ? `With ${join(e.with.map(handle))}.` : '',
    e.organizer ? `Organised by ${handle(e.organizer)}.` : '',
    e.thanks ? `Thanks to ${handle(e.thanks)}.` : ''
  ].filter(Boolean).join(' ');
}
function exhibitionEvent(e) {
  const url = abs(`/exhibitions/#${e.slug}`);
  return { '@type':'ExhibitionEvent', '@id':url, url, name:e.name, description:e.summary, startDate:e.startDate, ...(e.endDate ? { endDate:e.endDate } : {}), eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode', eventStatus:'https://schema.org/EventScheduled', location:{ '@type':'Place', name:e.venue, address:{ '@type':'PostalAddress', ...e.address } }, image:abs(e.image), performer:{'@id':ARTIST_ID}, ...(e.instagramUrl ? { sameAs:e.instagramUrl } : {}), ...(e.press?.length ? { subjectOf:e.press.map(pressArticle) } : {}) };
}
function exhibitionTeaser() {
  const items = exhibitions.slice(0, 4).map(e => `<li><a href="/exhibitions/#${e.slug}"><span class="year">${e.startDate.slice(0, 4)}</span><strong>${escape(e.name)}</strong><span>${escape(e.venue)}, ${escape(e.address?.addressLocality || '')}</span></a></li>`).join('');
  return `<section class="exhibition-teaser wrap"><div class="section-heading"><div><p class="eyebrow">On the walls</p><h2>Exhibitions</h2></div><a class="text-link" href="/exhibitions/">See all exhibitions</a></div><ul class="exhibition-mini">${items}</ul></section>`;
}
const exhibitionCards = exhibitions.map(e => {
  const box = imageSize(e.image);
  const links = [
    e.instagramUrl ? `<a class="text-link" href="${e.instagramUrl}" target="_blank" rel="noopener noreferrer">See the post on Instagram</a>` : '',
    e.storyUrl ? `<a class="text-link" href="${e.storyUrl}">Read the story</a>` : ''
  ].join('');
  const people = exhibitionPeople(e);
  return `<article class="exhibition" id="${e.slug}"><div class="exhibition-image"><img src="${e.image}" alt="${escape(e.imageAlt)}" width="${box.width}" height="${box.height}" loading="lazy" decoding="async"></div><div class="exhibition-copy"><p class="eyebrow">${e.startDate.slice(0, 4)} · ${escape(e.kind)}</p><h2>${escape(e.name)}</h2><p class="exhibition-when">${exhibitionDates(e)}${e.opening ? `. ${escape(e.opening)}.` : ''}</p><p class="exhibition-where">${escape(exhibitionPlace(e))}</p><p class="exhibition-summary">${escape(e.summary)}</p>${people ? `<p class="exhibition-people">${people}</p>` : ''}${(e.press || []).map(a => `<p class="exhibition-press">${pressLine(a)}</p>`).join('')}<div class="exhibition-links">${links}</div></div></article>`;
}).join('');
const firstYear = exhibitions.map(e => e.startDate.slice(0, 4)).sort()[0];
await save('/exhibitions/index.html', layout('Exhibitions of the painter Rémi Aldeguer', `Exhibitions of Rémi Aldeguer (Art Fadist) since ${firstYear}: Fadist in Wonderland at Galerie Azote, the Cercle des Artistes de Paris at the Parc Floral, La Gouttière in Paris and the pop-up galleries of Sucy-en-Brie.`, `<section class="page-intro wrap"><p class="eyebrow">ON THE WALLS</p><h1 class="h1-fit">Exhibitions.</h1><p>Where the creatures have met the public,<br>from Sucy-en-Brie to Paris.</p></section>${pressSection()}<section class="exhibitions-list wrap">${exhibitionCards}</section>`, '/exhibitions/', { pageType:'CollectionPage', ogTitle:'Exhibitions of Art Fadist', image:{ src:exhibitions[0].image, alt:exhibitions[0].imageAlt }, breadcrumb:[['Home','/'], ['Exhibitions','/exhibitions/']], mainEntity:{ '@type':'ItemList', name:'Exhibitions of Rémi Aldeguer', numberOfItems:exhibitions.length, itemListElement:exhibitions.map((e, i) => ({ '@type':'ListItem', position:i + 1, item:exhibitionEvent(e) })) } }));

// Music as The Fadist (data/music.json): releases checked on Spotify, earlier tracks on SoundCloud.
// The page borrows the art direction of the record covers: engraved hearts, ink veins, sage paper, typewriter labels.
const MUSIC_ID = `${SITE}/#the-fadist`;
const MUSIC_FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Courier+Prime:wght@400;700&display=swap';
const musicGroup = { '@type':'MusicGroup', '@id':MUSIC_ID, name:music.artistName, url:abs('/music/'), founder:{'@id':ARTIST_ID}, member:{'@id':ARTIST_ID}, sameAs:Object.values(music.links), track:music.soundcloud.map(t => ({ '@type':'MusicRecording', name:t.title, url:t.url, datePublished:t.date })) };
const releaseUrl = r => r.spotifyId ? `https://open.spotify.com/album/${r.spotifyId}` : r.bandcampUrl;
const releaseType = { Album:'AlbumRelease', EP:'EPRelease', Single:'SingleRelease' };
const isoDuration = d => { const [m, s] = d.split(':').map(Number); return `PT${m}M${s}S`; };
const vein = name => `<svg class="vein vein--${name}" viewBox="0 0 200 200" aria-hidden="true"><path d="M8 196C30 160 52 138 78 112c18-18 32-42 40-72"/><path d="M78 112c22 0 46-8 72-4 16 2 28-8 40-12M52 138c-8-20-22-30-38-38M110 70c-14-8-24-22-28-40"/><path d="M150 108c8 12 20 18 34 20M118 40c6-12 16-20 28-26M118 40c-6-10-8-20-6-32M124 105c4-14 14-22 26-28M30 108c-2-12-10-20-20-24M96 62c-12 2-22-2-30-10"/></svg>`;
function musicAlbum(r) {
  return { '@type':'MusicAlbum', '@id':abs(`/music/#${r.slug}`), name:r.title, url:releaseUrl(r), datePublished:String(r.year), albumReleaseType:`https://schema.org/${releaseType[r.kind]}`, albumProductionType:'https://schema.org/StudioAlbum', numTracks:r.tracks.length, image:abs(r.cover), byArtist:{'@id':MUSIC_ID}, creditText:r.credits,
    track:r.tracks.map((t, i) => ({ '@type':'MusicRecording', position:i + 1, name:t.title, duration:isoDuration(t.duration), byArtist:{'@id':MUSIC_ID} })) };
}
const releaseCards = music.releases.map((r, index) => {
  const box = imageSize(r.cover);
  const tracks = r.tracks.map(t => `<li><span class="track-title">${escape(t.title)}${t.with ? ` <small>with ${escape(t.with)}</small>` : ''}</span><span class="track-time">${t.duration}</span></li>`).join('');
  const service = r.spotifyId ? 'Spotify' : 'Bandcamp';
  const embed = r.spotifyId ? `data-spotify-embed="${r.spotifyId}"` : `data-bandcamp-embed="${r.bandcampId}"`;
  const links = [
    `<a class="button" href="${releaseUrl(r)}" target="_blank" rel="noopener noreferrer" ${embed} data-tracks="${r.tracks.length}" data-title="${escape(r.title)}" aria-controls="player-${r.slug}">Play here <span aria-hidden="true">▶</span></a>`,
    `<a class="text-link" href="${releaseUrl(r)}" target="_blank" rel="noopener noreferrer">Open in ${service}</a>`,
    r.soundcloudUrl ? `<a class="text-link" href="${r.soundcloudUrl}" target="_blank" rel="noopener noreferrer">SoundCloud</a>` : ''
  ].join('');
  return `<article class="release" id="${r.slug}" style="--accent:${r.accent}"><div class="sleeve"><span class="vinyl" aria-hidden="true"></span><img src="${r.cover}" alt="${escape(r.coverAlt)}" width="${box.width}" height="${box.height}" ${index ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"'}></div><div class="release-copy"><p class="mono-tag">${r.year} · ${r.kind}</p><h2>${escape(r.title)}</h2><p class="release-credits">${escape(r.credits)}</p><ol class="tracklist">${tracks}</ol><div class="release-actions">${links}</div><div class="release-player" id="player-${r.slug}" hidden></div></div></article>`;
}).join('');
const releaseCount = (() => {
  const word = (n, one, many) => `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] || n} ${n === 1 ? one : many}`;
  const parts = [['Album', 'album', 'albums'], ['EP', 'EP', 'EPs'], ['Single', 'single', 'singles']].map(([kind, one, many]) => [music.releases.filter(r => r.kind === kind).length, one, many]).filter(([n]) => n).map(([n, one, many]) => word(n, one, many));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
})();
const scMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const scYears = [...new Set(music.soundcloud.map(t => t.date.slice(0, 4)))];
const soundcloudTrack = t => {
  const id = `sc-${t.url.split('/').pop()}`;
  const [, month, day] = t.date.split('-').map(Number);
  return `<li><a href="${t.url}" target="_blank" rel="noopener noreferrer" data-soundcloud-embed data-title="${escape(t.title)}" aria-controls="${id}"><span class="vault-no" aria-hidden="true">▶</span><span class="vault-title">${escape(t.title)}${t.as ? ` <small>as ${escape(t.as)}</small>` : ''}</span><span class="vault-year">${day} ${scMonths[month - 1]}</span></a><div class="sc-player" id="${id}" hidden></div></li>`;
};
const soundcloudGroups = scYears.map(year => `<div class="sc-year"><h3 class="mono-tag">${year}</h3><ul class="vault-list">${music.soundcloud.filter(t => t.date.startsWith(year)).map(soundcloudTrack).join('')}</ul></div>`).join('');
const platforms = [['Spotify', music.links.spotify], ['SoundCloud', music.links.soundcloud], ['Bandcamp', music.links.bandcamp], ['YouTube', music.links.youtube]].map(([label, url]) => `<a class="platform" href="${url}" target="_blank" rel="noopener noreferrer me">${label}</a>`).join('');
const firstMusicYear = Math.min(...music.releases.map(r => r.year));
const musicPage = `<section class="page-intro wrap music-intro"><p class="eyebrow">FADIST, IN MUSIC</p><h1 class="h1-fit">The Fadist.</h1><p>Before the creatures had faces, they had a pulse. Rémi Aldeguer also makes music as The Fadist: ${releaseCount} since ${firstMusicYear}, each with its own cover world.</p></section>`
  + `<figure class="music-banner wrap"><img src="/assets/music/hearts.jpg" alt="Three anatomical hearts drawn in black ink on a green ground, the emblem of The Fadist's music" width="${imageSize('/assets/music/hearts.jpg').width}" height="${imageSize('/assets/music/hearts.jpg').height}" fetchpriority="high"><figcaption><span>It lives.</span></figcaption></figure>`
  + `<section class="music-band" aria-labelledby="releases-title">${vein('a')}${vein('b')}<div class="wrap"><div class="band-heading"><p class="mono-tag">Side A</p><h2 id="releases-title" class="band-title">Releases</h2></div><div class="releases">${releaseCards}</div><p class="player-note">“Play here” loads the Spotify or Bandcamp player on this page. Nothing is loaded from them until you press it.</p></div></section>`
  + `<section class="music-vault wrap" aria-labelledby="soundcloud-title"><div class="vault-copy"><p class="mono-tag">Side B</p><h2 id="soundcloud-title">On SoundCloud.</h2><p>All ${music.soundcloud.length} tracks published on SoundCloud, from the first pieces of ${scYears.at(-1)} to the latest single. Press a title to play it here.</p><a class="text-link" href="${music.links.soundcloud}" target="_blank" rel="noopener noreferrer">Open SoundCloud</a><p class="player-note">Nothing is loaded from SoundCloud until you press a title.</p></div><div class="sc-groups">${soundcloudGroups}</div></section>`
  + `<section class="music-platforms wrap"><p class="mono-tag">Listen everywhere</p><div class="platforms">${platforms}</div><a class="text-link" href="/collection/">Back to the paintings</a></section>`;
await save('/music/index.html', layout('Music by The Fadist, Rémi Aldeguer', `The music of Rémi Aldeguer as The Fadist: the album Alice and the fading wonderland and the Inner Compass EP (2021), the singles Time with Fay (2022) and Modern Shift with Robocoste (2020), plus ${music.soundcloud.length} tracks to play from SoundCloud.`, musicPage, '/music/', { pageType:'CollectionPage', ogTitle:'The Fadist, in music', image:{ src:'/assets/music/inner-compass.jpg', alt:music.releases.find(r => r.slug === 'inner-compass').coverAlt }, breadcrumb:[['Home','/'], ['Music','/music/']], mainEntity:{ '@type':'ItemList', name:'Releases by The Fadist', numberOfItems:music.releases.length, itemListElement:music.releases.map((r, i) => ({ '@type':'ListItem', position:i + 1, item:musicAlbum(r) })) }, schema:[musicGroup], extra:`<link rel="stylesheet" href="${MUSIC_FONTS}">` }));

// Former WordPress addresses: permanent redirects served by Cloudflare (dist/_redirects).
const redirects = { '/about-me/':'/about/', '/remi-aldeguer/':'/about/', '/get-your-custom-creature-portrait/':'/custom-portrait/', '/blog/':'/journal/', '/exposition-a-la-galerie-ephemere-de-sucy-en-brie/':articlePath, '/boutique/':'/collection/', '/shop/':'/collection/', '/categorie-produit/prints/':'/prints/',
  // Addresses found on the old site on 14 December 2026 that answered 404 here: the article's real permalink, its date archives, the old gallery and home pages.
  '/2023/01/03/expo/':articlePath, '/2023/01/':'/journal/', '/2023/':'/journal/', '/peintures/':'/collection/', '/home/':'/', '/categorie-produit/non-classe/':'/collection/' };
// Whole families of old addresses (first match wins): attachment pages under the article and the old home, blog categories, product tags.
const redirectFamilies = [['/2023/01/03/expo/*', articlePath], ['/2023/*', '/journal/'], ['/category/*', '/journal/'], ['/etiquette-produit/*', '/collection/'], ['/home/*', '/']];
await save('/_redirects', [...Object.entries(redirects).flatMap(([from, to]) => [`${from} ${to} 301`, `${from.slice(0, -1)} ${to} 301`]), ...redirectFamilies.map(([from, to]) => `${from} ${to} 301`)].join('\n') + '\n');
await save('/_headers', [
  '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin', '  X-Frame-Options: SAMEORIGIN', '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '/assets/*', '  Cache-Control: public, max-age=604800, stale-while-revalidate=86400',
  ''
].join('\n'));

// Sitemap with images and dates taken from the data, so a rebuild does not change it.
const SITE_UPDATED = catalogue.instagramImportedAt || catalogue.importedAt;
const pages = [
  ['/', SITE_UPDATED, featured.map(p => p.image)], ['/collection/', SITE_UPDATED], ['/prints/', catalogue.importedAt], ['/about/', SITE_UPDATED, ['/assets/artist.jpg']],
  ['/exhibitions/', SITE_UPDATED, exhibitions.map(e => e.image)], ['/music/', music.soundcloudCheckedAt, music.releases.map(r => r.cover)], ['/contact/', SITE_UPDATED], ['/custom-portrait/', SITE_UPDATED, ['/assets/custom-portrait.jpg']],
  ['/journal/', SITE_UPDATED], [articlePath, catalogue.importedAt, ['/assets/exhibition.jpg']],
  ...categories.filter(c => c[0] !== 'all' && c[0] !== 'prints').map(([slug]) => [`/categorie-produit/${slug}/`, SITE_UPDATED]),
  ...products.map(p => [pathFor(p), p.source === 'instagram' ? catalogue.instagramImportedAt : catalogue.importedAt, [p.image]])
];
const routes = pages.map(([path]) => path);
await save('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${pages.map(([path, date, images = []]) => `<url><loc>${abs(path)}</loc><lastmod>${date}</lastmod>${images.map(src => `<image:image><image:loc>${abs(src)}</image:loc></image:image>`).join('')}</url>`).join('\n')}\n</urlset>\n`);

// Search engines and AI assistants are welcome to read and cite the gallery; only the form endpoint is off limits.
const aiCrawlers = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'MistralAI-User'];
await save('/robots.txt', ['User-agent: *', 'Allow: /', 'Disallow: /api/', '', '# AI search and assistants: welcome.', ...aiCrawlers.map(bot => `User-agent: ${bot}`), 'Allow: /', 'Disallow: /api/', '', `Sitemap: ${abs('/sitemap.xml')}`, ''].join('\n'));

// llms.txt (llmstxt.org): a plain summary of the site for language models.
const llms = [
  '# Art Fadist', '',
  `> Art Fadist is the online gallery of Rémi Aldeguer, also known as Fadist, a painter of cubist creatures: fragmented faces and figures in acrylic on canvas and in digital painting. The gallery shows ${products.length} works, framed prints and custom creature portraits. Works are not sold online: visitors contact the artist by email.`, '',
  '- Artist: Rémi Aldeguer, painter and musician, known as Fadist (Art Fadist for his paintings, The Fadist for his music).',
  `- Contact: contact.thefadist@gmail.com, or the form at ${abs('/contact/')}.`,
  `- Instagram: ${INSTAGRAM}`,
  `- Music as The Fadist: ${abs('/music/')}, ${SPOTIFY} and ${SOUNDCLOUD}`,
  `- Exhibited since ${firstYear} in Paris and Sucy-en-Brie, including Fadist in Wonderland at Galerie Azote (Paris, 2023) and the Cercle des Artistes de Paris at the Parc Floral (2024).`, '',
  '## About Rémi Aldeguer',
  ...faq.map(([q, a]) => `- ${q} ${a}`), '',
  '## Gallery',
  `- [The collection](${abs('/collection/')}): all ${products.length} works.`,
  `- [Framed prints](${abs('/prints/')}): ${prints.length} framed prints, 30 × 40 cm frames.`,
  ...categories.filter(c => !['all', 'prints'].includes(c[0])).map(([slug, label]) => `- [${label}](${abs(`/categorie-produit/${slug}/`)}): ${products.filter(p => matchCategory(p, slug)).length} works.`), '',
  '## Works',
  ...products.map(p => `- [${p.name}](${abs(pathFor(p))}): ${workSummary(p)}`), '',
  '## The artist',
  `- [Rémi Aldeguer, known as Fadist](${abs('/about/')}): who he is, what he paints, where he has exhibited.`,
  `- [Exhibitions](${abs('/exhibitions/')}): every exhibition, with dates and places.`,
  ...exhibitions.flatMap(e => [`  - ${e.name}: ${exhibitionDates(e)}, ${exhibitionPlace(e)}.`, ...(e.press || []).map(a => `    - ${a.namesArtist ? 'Press, naming Rémi Aldeguer' : 'Press, about the event'}: [${pressName(a)}, page ${a.page}](${a.url}), ${a.about}.`)]),
  `- [Music](${abs('/music/')}): releases of Rémi Aldeguer as The Fadist.`,
  ...music.releases.map(r => `  - ${r.title} (${r.kind}, ${r.year}), ${r.credits}: ${r.tracks.map(t => t.title).join(', ')}.`),
  `  - On SoundCloud (${music.soundcloud.length} tracks, ${scYears.at(-1)} to ${scYears[0]}): ${music.soundcloud.map(t => t.title).join('; ')}.`, '',
  '## Commissions and contact',
  `- [Custom creature portrait](${abs('/custom-portrait/')}): a personalized creature, abstract or realistic portrait.`,
  `- [Contact](${abs('/contact/')}): questions about a work, exhibitions or collaborations.`, '',
  '## Optional',
  `- [Journal](${abs('/journal/')}): exhibitions and news.`,
  ''
].join('\n');
await save('/llms.txt', llms);
console.log(`Generated ${routes.length} routes and ${products.length} product pages.`);
