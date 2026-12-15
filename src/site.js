document.getElementById('year')?.replaceChildren(String(new Date().getFullYear()));

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

/* Mobile menu */
const menuButton = document.querySelector('.menu-toggle');
const menu = document.getElementById('mobile-menu');
if (menuButton && menu) {
  const closeMenu = () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    menu.hidden = true;
  };
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menu.hidden = !open;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); }
  });
  const mobileMedia = window.matchMedia('(max-width: 1100px)');
  mobileMedia.addEventListener('change', event => { if (!event.matches) closeMenu(); });
}

/* Collection filters scroll sideways on phones: bring the current one into view */
const filters = document.querySelector('.category-filters');
const currentFilter = filters?.querySelector('[aria-current]');
if (currentFilter && filters.scrollWidth > filters.clientWidth) filters.scrollLeft = currentFilter.getBoundingClientRect().left - filters.getBoundingClientRect().left - (filters.clientWidth - currentFilter.offsetWidth) / 2;

/* Contact forms: sent by the site (Resend); an email draft is the fallback when sending is unavailable */
const form = document.querySelector('[data-email-form]');
if (form) {
  const status = document.getElementById('form-status');
  const button = form.querySelector('button[type="submit"]');
  const shownAt = Date.now();
  const say = (text, fallback = false) => { status.textContent = text; status.classList.toggle('is-fallback', fallback); };
  const openDraft = data => {
    const subject = form.dataset.emailForm === 'portrait' ? 'Custom portrait request for Art Fadist' : 'Hello Art Fadist';
    const lines = [
      `Name: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      ...(data.has('portraitType') ? [`Portrait: ${data.get('portraitType')}`, `Gift: ${data.get('gift') === 'yes' ? 'Yes' : 'No'}`] : []),
      '', String(data.get('message') || '')
    ];
    window.location.href = `mailto:contact.thefadist@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    say('Your message could not be sent from this page, so an email draft was opened instead. Send it from your email app, or write to contact.thefadist@gmail.com.', true);
  };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity() || button.disabled) return;
    const data = new FormData(form);
    button.disabled = true;
    say('Sending your message…');
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form: form.dataset.emailForm,
          name: data.get('name'), email: data.get('email'), message: data.get('message'),
          ...(data.has('portraitType') ? { portraitType: data.get('portraitType'), gift: data.get('gift') === 'yes' } : {}),
          website: data.get('website'), elapsed: Date.now() - shownAt
        })
      });
      const result = await response.json().catch(() => null);
      if (response.status === 400) say('Please check your name, email and message, then try again.', true);
      else if (response.ok && result?.ok) { form.reset(); say('Thank you, your message is on its way. I will answer by email.'); }
      else openDraft(data);
    } catch {
      openDraft(data);
    } finally {
      button.disabled = false;
    }
  });
}

/* Pointer: aura, tilting cards, the watching eyes */
const aura = document.querySelector('.cursor-aura');
const eyes = [...document.querySelectorAll('.eye')].map(eye => ({ eye, pupil: eye.querySelector('.eye-pupil') }));
window.addEventListener('pointermove', event => {
  pointer.tx = event.clientX / window.innerWidth;
  pointer.ty = 1 - event.clientY / window.innerHeight;
  if (aura && finePointer && !reduceMotion) {
    aura.classList.add('is-on');
    aura.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
  }
  for (const { eye, pupil } of eyes) {
    const box = eye.getBoundingClientRect();
    if (box.bottom < -200 || box.top > window.innerHeight + 200) continue;
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    const angle = Math.atan2(dy, dx);
    const reach = Math.min(1, Math.hypot(dx, dy) / 300);
    pupil.style.transform = `translate(${Math.cos(angle) * 18 * reach}px, ${Math.sin(angle) * 9 * reach}px)`;
  }
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => aura?.classList.remove('is-on'));

if (finePointer && !reduceMotion) {
  for (const card of document.querySelectorAll('.work-card')) {
    card.addEventListener('pointermove', event => {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      card.classList.add('is-tilting');
      card.style.setProperty('--ry', `${(x - 0.5) * 14}deg`);
      card.style.setProperty('--rx', `${(0.5 - y) * 14}deg`);
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
}

/* Living background: stained-glass shards in the colours of the paintings, on their black
   ground, held by thick ink lines that boil like hand-drawn animation. Stars fill the dark. */
const canvas = document.querySelector('.psy-canvas');
const gl = canvas?.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
if (canvas && gl) {
  const vertex = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fragment = `precision highp float;
uniform vec2 u_res;uniform float u_time;uniform vec2 u_mouse;uniform float u_dim;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
const vec3 INK=vec3(.02,.022,.032);
vec2 hash2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
// x: distance to the nearest cell edge, y and z: two random numbers for the cell
vec3 shards(vec2 x,float t){
  vec2 n=floor(x),f=fract(x);vec2 mg,mr;float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 g=vec2(float(i),float(j));
    vec2 o=.5+.42*sin(t+6.2831*hash2(n+g));
    vec2 r=g+o-f;float d=dot(r,r);
    if(d<md){md=d;mr=r;mg=g;}
  }
  md=8.;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 g=mg+vec2(float(i),float(j));
    vec2 o=.5+.42*sin(t+6.2831*hash2(n+g));
    vec2 r=g+o-f;
    if(dot(mr-r,mr-r)>.00001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));
  }
  return vec3(md,hash(n+mg),hash(n+mg+17.3));
}
vec3 palette(float id){
  if(id<.36)return INK;
  if(id<.52)return vec3(.16,.44,.68);
  if(id<.62)return vec3(.35,.65,.85);
  if(id<.72)return vec3(.2,.62,.56);
  if(id<.82)return vec3(.55,.62,.26);
  if(id<.89)return vec3(.75,.86,.45);
  if(id<.94)return vec3(1.,.25,.5);
  if(id<.975)return vec3(.92,.74,.38);
  return vec3(.5,.3,.75);}
void main(){
  vec2 uv=gl_FragCoord.xy/u_res;
  vec2 p=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);
  p+=(u_mouse-.5)*.4;
  float t=u_time*.05;
  // hand-drawn boil: the lines are redrawn 8 times a second
  float tb=floor(u_time*8.);
  p+=(vec2(noise(p*11.+tb*13.1),noise(p*11.+7.3+tb*17.7))-.5)*.01;
  // bend the glass so the shards flow like hair and ribbons
  vec2 w=p*3.3+1.9*vec2(fbm(p*1.1+t),fbm(p*1.1+vec2(5.2,1.3)-t));
  w+=.5*vec2(sin(p.y*3.+t*4.),cos(p.x*3.-t*3.));
  vec3 c=shards(w,u_time*.22);
  vec3 col=palette(c.y);
  float dark=step(c.y,.36);
  // brush texture and a flat shadow on one side of each shard
  col*=.9+.3*fbm(w*3.5+c.z*9.);
  col*=mix(1.,.72,step(.55,fract(c.z*7.+w.x*.35+w.y*.2))*(1.-dark));
  // inner strokes, like the hair lines in the portraits
  float inner=smoothstep(.022,.0,abs(c.x-.17))*step(.5,c.z)*(1.-dark);
  col=mix(col,INK,inner*.9);
  // rows of dots on a few shards
  vec2 g=fract(w*5.)-.5;
  col=mix(col,INK,(1.-smoothstep(.17,.22,length(g)))*step(.86,c.z)*(1.-dark));
  // stars in the dark shards
  vec2 sc=p*24.;float sh=hash(floor(sc));
  float tw=.5+.5*sin(u_time*2.5+sh*40.);
  float star=(1.-smoothstep(.03,.09+.08*tw,length(fract(sc)-.5)))*step(.9,sh);
  col=mix(col,vec3(.95,.93,.86),star*dark);
  // thick ink lead between shards
  col=mix(INK,col,smoothstep(.05,.075,c.x));
  float vig=smoothstep(1.3,.25,length(uv-.5)*1.4);
  col=mix(INK,col,mix(.4,1.,vig));
  col=mix(col,INK*1.3,u_dim);
  gl_FragColor=vec4(col,1.);
}`;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vs = compile(gl.VERTEX_SHADER, vertex);
  const fs = compile(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (vs && fs) {
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
  }
  if (vs && fs && gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = name => gl.getUniformLocation(program, name);
    const uRes = u('u_res'), uTime = u('u_time'), uMouse = u('u_mouse'), uDim = u('u_dim');
    const isHome = document.body.dataset.page === 'home';
    const scale = Math.min(window.devicePixelRatio || 1, 2) * (window.innerWidth < 700 ? 0.35 : 0.5);
    const resize = () => {
      canvas.width = Math.round(window.innerWidth * scale);
      canvas.height = Math.round(window.innerHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);
    const start = performance.now() - 40000 * Math.random();
    let frame = 0;
    const draw = now => {
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      const scrolled = Math.min(1, window.scrollY / (window.innerHeight * 0.85));
      const dim = isHome ? 0.12 + scrolled * 0.6 : 0.72;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uMouse, pointer.x, pointer.y);
      gl.uniform1f(uDim, dim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('is-ready');
      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(draw);
    });
    if (reduceMotion) {
      window.addEventListener('scroll', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); }, { passive: true });
      window.addEventListener('resize', () => { frame = requestAnimationFrame(draw); });
    }
  }
}

/* Music: the Spotify or Bandcamp player is loaded only when a visitor asks for it */
for (const button of document.querySelectorAll('[data-spotify-embed], [data-bandcamp-embed]')) {
  const holder = document.getElementById(button.getAttribute('aria-controls'));
  if (!holder) continue;
  button.setAttribute('role', 'button');
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const opening = holder.hidden;
    if (opening) {
      const frame = document.createElement('iframe');
      const bandcamp = button.dataset.bandcampEmbed;
      frame.src = bandcamp ? `https://bandcamp.com/EmbeddedPlayer/album=${bandcamp}/size=large/bgcol=173524/linkcol=7fb58c/artwork=none/transparent=true/` : `https://open.spotify.com/embed/album/${button.dataset.spotifyEmbed}`;
      frame.title = `${bandcamp ? 'Bandcamp' : 'Spotify'} player: ${button.dataset.title}`;
      frame.height = bandcamp ? 162 + 33 * Number(button.dataset.tracks) : Number(button.dataset.tracks) > 1 ? 352 : 152;
      frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      holder.replaceChildren(frame);
    } else {
      holder.replaceChildren();
    }
    holder.hidden = !opening;
    button.setAttribute('aria-expanded', String(opening));
    button.firstChild.textContent = opening ? 'Close player ' : 'Play here ';
    button.querySelector('span')?.replaceChildren(opening ? '×' : '▶');
  });
}

/* Music: one SoundCloud player at a time, loaded only when a title is pressed */
const soundcloudLinks = [...document.querySelectorAll('[data-soundcloud-embed]')];
for (const link of soundcloudLinks) {
  link.setAttribute('role', 'button');
  link.setAttribute('aria-expanded', 'false');
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const opening = link.getAttribute('aria-expanded') !== 'true';
    for (const other of soundcloudLinks) {
      const holder = document.getElementById(other.getAttribute('aria-controls'));
      holder.replaceChildren();
      holder.hidden = true;
      other.setAttribute('aria-expanded', 'false');
      other.querySelector('.vault-no').textContent = '▶';
    }
    if (!opening) return;
    const holder = document.getElementById(link.getAttribute('aria-controls'));
    const frame = document.createElement('iframe');
    frame.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(link.href)}&color=%237fb58c&auto_play=true&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false`;
    frame.title = `SoundCloud player: ${link.dataset.title}`;
    frame.allow = 'autoplay';
    holder.replaceChildren(frame);
    holder.hidden = false;
    link.setAttribute('aria-expanded', 'true');
    link.querySelector('.vault-no').textContent = '×';
  });
}

/* Audience measurement: Google Analytics is loaded only after the visitor accepts.
   The choice is kept for six months and can be changed from the footer. */
const gaId = document.querySelector('script[data-ga]')?.dataset.ga;
if (gaId) {
  const KEY = 'af-consent';
  const SIX_MONTHS = 183 * 24 * 60 * 60 * 1000;
  const stored = () => {
    try {
      const choice = JSON.parse(localStorage.getItem(KEY));
      return choice && Date.now() - choice.at < SIX_MONTHS ? choice.analytics : null;
    } catch { return null; }
  };
  const store = analytics => { try { localStorage.setItem(KEY, JSON.stringify({ analytics, at: Date.now() })); } catch { /* private mode: ask again next time */ } };
  let loaded = false;
  const startAnalytics = () => {
    window[`ga-disable-${gaId}`] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', gaId);
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.append(tag);
  };
  const stopAnalytics = () => {
    window[`ga-disable-${gaId}`] = true;
    const host = location.hostname.replace(/^www\./, '');
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (name === '_ga' || name.startsWith('_ga_')) for (const domain of ['', `; domain=.${host}`]) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  };

  const banner = document.createElement('section');
  banner.className = 'consent';
  banner.setAttribute('aria-label', 'Audience measurement');
  banner.hidden = true;
  banner.innerHTML = '<p class="consent-title">Count your visit?</p><p>With your agreement, Google Analytics counts the visits to this gallery, using cookies. Nothing is loaded if you decline.</p><div class="consent-actions"><button type="button" data-consent="no">Decline</button><button type="button" data-consent="yes">Accept</button></div>';
  document.body.append(banner);
  banner.addEventListener('click', event => {
    const answer = event.target.closest('[data-consent]')?.dataset.consent;
    if (!answer) return;
    store(answer === 'yes');
    if (answer === 'yes') startAnalytics(); else stopAnalytics();
    banner.hidden = true;
  });

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'consent-settings';
  settings.textContent = 'Cookie settings';
  settings.addEventListener('click', () => { banner.hidden = false; banner.querySelector('button').focus(); });
  document.querySelector('.footer-bottom')?.append(settings);

  const choice = stored();
  if (choice === true) startAnalytics();
  else if (choice === null && !navigator.globalPrivacyControl) banner.hidden = false;
}
