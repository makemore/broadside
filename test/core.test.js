import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.BROADSIDE_HOME = await mkdtemp(join(tmpdir(), 'broadside-'));
const core = await import('../src/core.js');
const credentials = await import('../src/credentials.js');
const setup = await import('../src/setup.js');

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
  assert.deepEqual(credentials.fromEnv('grove', 'bluesky', env), { handle: 'grove.bsky.social', password: 'app-pw' });
  assert.deepEqual(credentials.fromEnv('flisk', 'bluesky', env), {});
});

test('setup verifies before saving, and env vars override saved values', async () => {
  await assert.rejects(
    setup.connect({ brand: 'Flisk', platform: 'bluesky', values: { handle: 'f', password: 'x' }, fetch: fakeFetch([], { fail: true }) }),
    /401/,
  );
  assert.deepEqual(await credentials.get('flisk', 'bluesky', {}), {});
  const r = await setup.connect({ brand: 'Flisk', platform: 'bluesky', values: { handle: '@f', password: 'pw' }, fetch: fakeFetch([]) });
  assert.equal(r.account, '@grove.bsky.social');
  assert.equal((await credentials.get('flisk', 'bluesky', {})).password, 'pw');
  assert.equal((await credentials.get('flisk', 'bluesky', { BROADSIDE_FLISK_BLUESKY_PASSWORD: 'env' })).password, 'env');
  const rows = await setup.status({ brand: 'flisk', env: {} });
  assert.equal(rows.find((x) => x.platform === 'bluesky').configured, true);
  assert.deepEqual(rows.find((x) => x.platform === 'mastodon').missing, ['server', 'token']);
});

test('a draft with no --to goes to every connected platform', async () => {
  assert.deepEqual((await core.draft({ text: 'hey', brand: 'flisk', env: {} })).to, ['bluesky']);
  await assert.rejects(core.draft({ text: 'hey', brand: 'nobody', env: {} }), /broadside setup --brand nobody/);
});

test('every platform has a guide with steps and env var names', () => {
  for (const p of ['bluesky', 'mastodon', 'linkedin', 'meta', 'x', 'tiktok', 'youtube']) {
    const g = setup.guide(p, 'grove');
    assert.ok(g.steps.length && g.fields.length, p);
    assert.match(g.fields[0].env, /^BROADSIDE_GROVE_/);
  }
  assert.match(setup.guide('mastodon').steps[0].url, /mastodon\.social\/settings\/applications\/new/);
});

test('mastodon posts with a bearer token', async () => {
  const calls = [];
  const m = core.adapters.mastodon;
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ id: '1', url: 'https://mastodon.social/@g/1', acct: 'g' }) };
  };
  const creds = { server: 'https://mastodon.social/', token: 't' };
  assert.equal((await m.verify({ creds, fetch })).account, '@g@mastodon.social');
  assert.equal((await m.post({ text: 'hi', creds, fetch })).url, 'https://mastodon.social/@g/1');
  assert.equal(calls[1].url, 'https://mastodon.social/api/v1/statuses');
  assert.equal(calls[1].init.headers.authorization, 'Bearer t');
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
  assert.match(failed.results.bluesky.error, /401: wrong handle or app password/);
  assert.equal((await core.post(d.id, { env, fetch: fakeFetch([]) })).status, 'posted');
});

test('drafts are checked against platform limits up front', async () => {
  await assert.rejects(core.draft({ text: 'x'.repeat(301), brand: 'grove', to: ['bluesky'] }), /300 characters/);
  await assert.rejects(core.draft({ text: 'x', brand: 'grove', to: ['myspace'] }), /can't post to myspace/);
});
