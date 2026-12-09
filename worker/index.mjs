// Art Fadist Worker: serves the static gallery and sends the contact forms by email through Resend.
// Only /api/* reaches this code (see run_worker_first in wrangler.jsonc); every other URL is a static asset.

const LIMITS = { name: 120, email: 200, message: 1600 };
const PORTRAIT_TYPES = ['Creature portrait', 'Abstract portrait', 'Realistic portrait'];
const MAX_BODY_BYTES = 8000;
const MIN_FILL_TIME_MS = 3000;
const RESEND_URL = 'https://api.resend.com/emails';

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
});

const oneLine = value => String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();

export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'invalid_request' };
  const form = input.form === 'portrait' ? 'portrait' : 'contact';
  const name = oneLine(input.name);
  const email = oneLine(input.email);
  const message = String(input.message ?? '').replace(/\r\n?/g, '\n').trim();
  if (!name || name.length > LIMITS.name) return { error: 'invalid_name' };
  if (!email || email.length > LIMITS.email || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) return { error: 'invalid_email' };
  if (!message || message.length > LIMITS.message) return { error: 'invalid_message' };
  const portraitType = PORTRAIT_TYPES.includes(input.portraitType) ? input.portraitType : PORTRAIT_TYPES[0];
  return { value: { form, name, email, message, portraitType, gift: input.gift === true || input.gift === 'yes' } };
}

// The emails link to the public site, whatever address served the form.
const SITE = 'https://art-fadist.com';
const FONT = "'Syne','Helvetica Neue',Helvetica,Arial,sans-serif";
const TEXT_FONT = "'DM Sans','Helvetica Neue',Helvetica,Arial,sans-serif";
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// HTML version of the notification, in the colours of the site: night ground, cream card with a pink edge, lime accents.
// Tables and inline styles only, so that mail apps render it; every value typed by the visitor is escaped.
export function emailHtml(data) {
  const portrait = data.form === 'portrait';
  const name = escapeHtml(data.name), email = escapeHtml(data.email);
  const firstName = escapeHtml(data.name.split(' ')[0]);
  const replyHref = escapeHtml(`mailto:${encodeURIComponent(data.email).replace(/%40/g, '@')}?subject=${encodeURIComponent(portrait ? 'Your custom portrait request' : 'Your message to Art Fadist')}`);
  const message = escapeHtml(data.message).replace(/\n/g, '<br>');
  const preview = escapeHtml(data.message.replace(/\s+/g, ' ').slice(0, 110));
  const tag = (label, background) => `<span style="display:inline-block;padding:7px 14px;border:2px solid #050508;border-radius:999px;background:${background};color:#050508;font-family:${FONT};font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;line-height:1.2">${label}</span>`;
  const fact = (label, value) => `<td style="padding:0 10px 10px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:10px 14px;border:1px solid #2c3140;border-radius:14px;background:#10141f"><div style="font-family:${FONT};font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#bfdc74;line-height:1.3">${label}</div><div style="font-family:${TEXT_FONT};font-size:15px;color:#f3ecdc;line-height:1.4">${value}</div></td></tr></table></td>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${portrait ? 'Custom portrait request' : 'New message'}</title></head>`
    + `<body style="margin:0;padding:0;background:#08090d"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#08090d">${preview}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#08090d" style="background:#08090d"><tr><td align="center" style="padding:28px 14px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">`
    + `<tr><td style="padding:0 6px 26px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:14px"><a href="${SITE}/"><img src="${SITE}/assets/email-orb.png" width="48" height="48" alt="" style="display:block;width:48px;height:48px;border:3px solid #050508;border-radius:50%;background:#10141f"></a></td><td style="font-family:${FONT};font-size:19px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;line-height:1"><a href="${SITE}/" style="color:#f3ecdc;text-decoration:none">Art <span style="color:#bfdc74">Fadist</span></a></td></tr></table></td></tr>`
    + `<tr><td style="padding:0 6px">${tag(portrait ? 'Custom portrait request' : 'New message', portrait ? '#ff3f7f' : '#bfdc74')}</td></tr>`
    + `<tr><td style="padding:16px 6px 4px;font-family:${FONT};font-size:34px;font-weight:800;letter-spacing:-.03em;line-height:1.02;color:#f3ecdc">${name}</td></tr>`
    + `<tr><td style="padding:0 6px 20px;font-family:${TEXT_FONT};font-size:16px;line-height:1.5"><a href="${replyHref}" style="color:#bfdc74;text-decoration:underline">${email}</a></td></tr>`
    + (portrait ? `<tr><td style="padding:0 6px 8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${fact('Portrait', escapeHtml(data.portraitType))}${fact('Gift', data.gift ? 'Yes' : 'No')}</tr></table></td></tr>` : '')
    + `<tr><td style="padding:0 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:24px 24px 26px;background:#f3ecdc;border:3px solid #050508;border-right:9px solid #ff3f7f;border-bottom:9px solid #ff3f7f;border-radius:22px;font-family:${TEXT_FONT};font-size:17px;line-height:1.6;color:#050508;word-break:break-word">${message}</td></tr></table></td></tr>`
    + `<tr><td style="padding:26px 6px 0"><a href="${replyHref}" style="display:inline-block;padding:14px 26px;background:#bfdc74;border:3px solid #050508;border-radius:999px;font-family:${FONT};font-size:15px;font-weight:800;color:#050508;text-decoration:none">Reply to ${firstName}</a></td></tr>`
    + `<tr><td style="padding:30px 6px 0;font-family:${TEXT_FONT};font-size:13px;line-height:1.6;color:#c5c8bd">Sent from the ${portrait ? 'custom portrait' : 'contact'} form of <a href="${SITE}/" style="color:#c5c8bd">art-fadist.com</a>. Replying to this email answers ${firstName} directly.</td></tr>`
    + `</table></td></tr></table></body></html>`;
}

export function buildEmail(data, env) {
  const portrait = data.form === 'portrait';
  const lines = [
    portrait ? 'New custom portrait request from the Art Fadist website.' : 'New message from the Art Fadist website.',
    '',
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    ...(portrait ? [`Portrait: ${data.portraitType}`, `Gift: ${data.gift ? 'Yes' : 'No'}`] : []),
    '',
    data.message,
    '',
    'Reply to this email to answer the sender directly.'
  ];
  return {
    from: env.CONTACT_FROM,
    to: [env.CONTACT_TO],
    reply_to: data.email,
    subject: `${portrait ? 'Custom portrait request' : 'Art Fadist contact'}: ${data.name}`,
    text: lines.join('\n'),
    html: emailHtml(data)
  };
}

async function contact(request, env, url) {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
  // A browser always sends Origin on a same-site POST; anything else is not our form.
  if (request.headers.get('Origin') !== url.origin) return json(403, { ok: false, error: 'forbidden' });
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return json(415, { ok: false, error: 'unsupported_media_type' });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });
  let input;
  try { input = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'invalid_request' }); }

  // Bots fill the hidden field or post instantly: answer as if it worked, send nothing.
  if (input && (oneLine(input.website) || !(Number(input.elapsed) >= MIN_FILL_TIME_MS))) return json(200, { ok: true });

  const { value, error } = validate(input);
  if (error) return json(400, { ok: false, error });
  if (!env.RESEND_API_KEY || !env.CONTACT_FROM || !env.CONTACT_TO) return json(503, { ok: false, error: 'not_configured' });

  let response;
  try {
    response = await fetch(env.RESEND_API_URL || RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildEmail(value, env))
    });
  } catch {
    console.error('Resend request failed before a response');
    return json(502, { ok: false, error: 'send_failed' });
  }
  if (!response.ok) {
    // Status and Resend's own error text only: the message and the sender stay out of the logs.
    let reason = '';
    try { const body = JSON.parse(await response.text()); reason = oneLine(`${body.name ?? ''} ${body.message ?? ''}`).replace(/[^\s@<>]+@[^\s@<>]+/g, '[address]').slice(0, 300); } catch { /* no readable reason */ }
    console.error(`Resend refused the message with status ${response.status}${reason ? `: ${reason}` : ''}`);
    return json(502, { ok: false, error: 'send_failed' });
  }
  return json(200, { ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') return contact(request, env, url);
    if (url.pathname.startsWith('/api/')) return json(404, { ok: false, error: 'not_found' });
    return env.ASSETS.fetch(request);
  }
};
