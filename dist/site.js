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

/* Email draft forms */
const form = document.querySelector('[data-email-form]');
if (form) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const subject = form.dataset.emailForm === 'portrait' ? 'Custom portrait request — Art Fadist' : 'Hello Art Fadist';
    const lines = [
      `Name: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      ...(data.has('portraitType') ? [`Portrait: ${data.get('portraitType')}`, `Gift: ${data.get('gift') === 'yes' ? 'Yes' : 'No'}`] : []),
      '', String(data.get('message') || '')
    ];
    const href = `mailto:contact.thefadist@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    window.location.href = href;
    document.getElementById('form-status').textContent = 'Your email draft is ready. Send it from your email app to complete your request. If it did not open, email contact.thefadist@gmail.com directly.';
  });
}

/* Pointer: aura, tilting cards, the watching eye */
const aura = document.querySelector('.cursor-aura');
const pupil = document.querySelector('.eye-pupil');
const eye = document.querySelector('.eye');
window.addEventListener('pointermove', event => {
  pointer.tx = event.clientX / window.innerWidth;
  pointer.ty = 1 - event.clientY / window.innerHeight;
  if (aura && finePointer && !reduceMotion) {
    aura.classList.add('is-on');
    aura.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
  }
  if (pupil && eye) {
    const box = eye.getBoundingClientRect();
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

/* Living background: colour fields held by black contour lines, like the paintings */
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
vec3 palette(float x){
  vec3 c0=vec3(.07,.11,.42);vec3 c1=vec3(.08,.74,.58);vec3 c2=vec3(.36,.82,.95);
  vec3 c3=vec3(.04,.36,.62);vec3 c4=vec3(.86,.13,.33);vec3 c5=vec3(.36,.32,.92);
  x=fract(x)*6.;
  if(x<1.)return c0;if(x<2.)return c1;if(x<3.)return c3;if(x<4.)return c2;if(x<5.)return c5;return x<5.5?c4:c1;}
void main(){
  vec2 uv=gl_FragCoord.xy/u_res;
  vec2 p=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);
  p+=(u_mouse-.5)*.35;
  float t=u_time*.045;
  vec2 q=vec2(fbm(p*1.4+t),fbm(p*1.4+vec2(5.2,1.3)-t));
  vec2 r=vec2(fbm(p*1.4+3.5*q+vec2(1.7,9.2)+t*1.3),fbm(p*1.4+3.5*q+vec2(8.3,2.8)-t));
  float f=fbm(p*1.4+3.*r);
  float v=f*7.+r.x*1.5+t*2.;
  float band=floor(v);
  vec3 col=palette(band*.381+floor(r.y*3.)*.17);
  col*=.72+.55*smoothstep(.2,.8,q.y);
  float d=abs(fract(v)-.5);
  float outline=smoothstep(.36,.43,d);
  vec2 g=fract(p*16.+vec2(0.,t*3.))-.5;
  float dots=(1.-smoothstep(.14,.18,length(g)))*step(.72,fract(band*.618));
  col=mix(col,vec3(.96,.93,.86),dots*.9);
  col=mix(col,vec3(.015,.02,.03),outline);
  float vig=smoothstep(1.25,.2,length(uv-.5)*1.4);
  col*=mix(.35,1.,vig);
  col*=mix(1.,.2,u_dim);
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
      const dim = isHome ? 0.15 + scrolled * 0.65 : 0.74;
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
