// Exercises worker/index.mjs in plain Node with a stubbed Resend: no network, no real email.
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';

const origin = 'https://art-fadist.example';
const env = { RESEND_API_KEY: 'test-key', CONTACT_TO: 'artist@example.test', CONTACT_FROM: 'Site <site@example.test>', ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } };
const valid = { form: 'contact', name: 'Ada Lovelace', email: 'ada@example.test', message: 'Hello\nI love Triality.', website: '', elapsed: 9000 };
const post = (body, { headers = {}, method = 'POST', path = '/api/contact' } = {}) => new Request(origin + path, {
  method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {})
});

let sent = [];
let resendStatus = 200;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => { sent.push({ url: String(url), init }); return new Response('{"id":"x"}', { status: resendStatus }); };
const call = async (request, e = env) => { sent = []; const response = await worker.fetch(request, e); return { status: response.status, body: await response.json().catch(() => null), response }; };

try {
  let r = await call(post(valid));
  assert.equal(r.status, 200); assert.deepEqual(r.body, { ok: true }); assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://api.resend.com/emails');
  assert.equal(sent[0].init.headers.Authorization, 'Bearer test-key');
  let mail = JSON.parse(sent[0].init.body);
  assert.deepEqual(mail.to, ['artist@example.test']); assert.equal(mail.from, 'Site <site@example.test>');
  assert.equal(mail.reply_to, 'ada@example.test'); assert.equal(mail.subject, 'Art Fadist contact: Ada Lovelace');
  assert(mail.text.includes('Hello\nI love Triality.'));
  assert(mail.html.includes('Ada Lovelace') && mail.html.includes('Hello<br>I love Triality.') && mail.html.includes('mailto:ada@example.test?subject='));
  assert.equal(r.response.headers.get('Cache-Control'), 'no-store');

  r = await call(post({ ...valid, form: 'portrait', portraitType: 'Abstract portrait', gift: true }));
  mail = JSON.parse(sent[0].init.body);
  assert.equal(mail.subject, 'Custom portrait request: Ada Lovelace');
  assert(mail.text.includes('Portrait: Abstract portrait') && mail.text.includes('Gift: Yes'));

  // Nothing typed by the visitor reaches the HTML email as markup.
  r = await call(post({ ...valid, name: '<b>Eve</b>', message: '<script>alert(1)</script> & "quotes"', form: 'portrait' }));
  mail = JSON.parse(sent[0].init.body);
  assert(!/<script|<b>Eve/.test(mail.html) && mail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quotes&quot;') && mail.html.includes('&lt;b&gt;Eve&lt;/b&gt;'));
  assert(!/font-style:\s*italic|<em|<i>|\u2014/.test(mail.html));

  // A name cannot smuggle extra lines into the subject.
  r = await call(post({ ...valid, name: 'Eve\r\nBcc: x@example.test' }));
  assert(!/[\r\n]/.test(JSON.parse(sent[0].init.body).subject));

  // Spam traps answer OK but send nothing.
  for (const trap of [{ website: 'http://spam.test' }, { elapsed: 200 }, { elapsed: undefined }]) {
    r = await call(post({ ...valid, ...trap })); assert.equal(r.status, 200); assert.equal(sent.length, 0);
  }
  for (const [patch, error] of [[{ name: ' ' }, 'invalid_name'], [{ name: 'x'.repeat(121) }, 'invalid_name'], [{ email: 'nope' }, 'invalid_email'], [{ email: 'a@b.c, d@e.f' }, 'invalid_email'], [{ message: '' }, 'invalid_message'], [{ message: 'x'.repeat(1601) }, 'invalid_message']]) {
    r = await call(post({ ...valid, ...patch })); assert.equal(r.status, 400); assert.equal(r.body.error, error); assert.equal(sent.length, 0);
  }
  r = await call(post('{not json')); assert.equal(r.status, 400);
  r = await call(post({ ...valid, message: 'x'.repeat(9000) })); assert.equal(r.status, 413);
  r = await call(post(valid, { headers: { Origin: 'https://evil.example' } })); assert.equal(r.status, 403); assert.equal(sent.length, 0);
  r = await call(post(valid, { headers: { 'Content-Type': 'text/plain' } })); assert.equal(r.status, 415);
  r = await call(post(null, { method: 'GET' })); assert.equal(r.status, 405); assert.equal(r.response.headers.get('Allow'), 'POST');
  r = await call(post(valid), { ...env, RESEND_API_KEY: undefined }); assert.equal(r.status, 503); assert.equal(sent.length, 0);
  resendStatus = 403; r = await call(post(valid)); assert.equal(r.status, 502); assert.equal(r.body.error, 'send_failed'); resendStatus = 200;
  r = await call(post(valid, { path: '/api/other' })); assert.equal(r.status, 404);
  const asset = await worker.fetch(new Request(origin + '/collection/'), env); assert.equal(await asset.text(), 'asset');
  console.log('Contact Worker: all checks passed.');
} finally {
  globalThis.fetch = realFetch;
}
