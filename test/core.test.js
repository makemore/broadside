import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.BROADSIDE_HOME = await mkdtemp(join(tmpdir(), 'broadside-'));
const core = await import('../src/core.js');

const env = { BROADSIDE_GROVE_BLUESKY_HANDLE: 'grove.bsky.social', BROADSIDE_GROVE_BLUESKY_PASSWORD: 'app-pw' };

function fakeFetch(calls, { fail = false } = {}) {
  return async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    if (fail) return { ok: false, status: 401, json: async () => ({ message: 'bad password' }) };
    if (url.endsWith('createSession')) return { ok: true, json: async () => ({ did: 'did:plc:x', handle: 'grove.bsky.social', accessJwt: 't' }) };
    return { ok: true, json: async () => ({ uri: 'at://did:plc:x/app.bsky.feed.post/abc' }) };
  };
}

test('creds come from brand-scoped env vars', () => {
  assert.deepEqual(core.creds('grove', 'bluesky', env), { handle: 'grove.bsky.social', password: 'app-pw' });
  assert.deepEqual(core.creds('flisk', 'bluesky', env), {});
});

test('draft → approve → post, and a retry does not double-post', async () => {
  const d = await core.draft({ text: 'hello', brand: 'grove', to: ['bluesky'] });
  await assert.rejects(core.post(d.id, { env, fetch: fakeFetch([]) }), /approve it first/);
  await core.approve(d.id);
  const calls = [];
  const posted = await core.post(d.id, { env, fetch: fakeFetch(calls) });
  assert.equal(posted.status, 'posted');
  assert.equal(posted.results.bluesky.url, 'https://bsky.app/profile/grove.bsky.social/post/abc');
  assert.equal(calls[1].body.record.text, 'hello');
  await assert.rejects(core.post(d.id, { env, fetch: fakeFetch(calls) }), /is posted/);
  assert.equal(calls.length, 2);
});

test('a failed platform leaves the draft partial and retryable', async () => {
  const d = await core.draft({ text: 'hi', brand: 'grove', to: ['bluesky'] });
  await core.approve(d.id);
  const failed = await core.post(d.id, { env, fetch: fakeFetch([], { fail: true }) });
  assert.equal(failed.status, 'partial');
  assert.match(failed.results.bluesky.error, /401: bad password/);
  assert.equal((await core.post(d.id, { env, fetch: fakeFetch([]) })).status, 'posted');
});

test('drafts are checked against platform limits up front', async () => {
  await assert.rejects(core.draft({ text: 'x'.repeat(301), brand: 'grove', to: ['bluesky'] }), /300 characters/);
  await assert.rejects(core.draft({ text: 'x', brand: 'grove', to: ['myspace'] }), /unknown platform/);
});
