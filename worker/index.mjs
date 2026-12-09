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
    text: lines.join('\n')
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
