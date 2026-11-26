// Bluesky via the open AT Protocol API. Uses an app password, never your main one.
const LIMIT = 300; // shortcut: counts UTF-16 units, Bluesky counts graphemes; fine unless posts are emoji-heavy.

export const name = 'bluesky';

export function check(text) {
  if (text.length > LIMIT) return `Bluesky allows ${LIMIT} characters, this is ${text.length}`;
}

const login = (fetch, creds) =>
  call(fetch, `${creds.service || 'https://bsky.social'}/xrpc/com.atproto.server.createSession`, {
    identifier: String(creds.handle || '').replace(/^@/, ''),
    password: creds.password,
  });

export async function verify({ creds, fetch = globalThis.fetch }) {
  const s = await login(fetch, creds);
  return { account: `@${s.handle}` };
}

export async function post({ text, creds, fetch = globalThis.fetch }) {
  const service = creds.service || 'https://bsky.social';
  const session = await login(fetch, creds);
  const record = await call(
    fetch,
    `${service}/xrpc/com.atproto.repo.createRecord`,
    {
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record: { $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString() },
    },
    session.accessJwt,
  );
  const rkey = record.uri.split('/').pop();
  return { id: record.uri, url: `https://bsky.app/profile/${session.handle}/post/${rkey}` };
}

async function call(fetch, url, body, token) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !token) throw new Error('Bluesky 401: wrong handle or app password (use an app password, not your login one)');
  if (!res.ok) throw new Error(`Bluesky ${res.status}: ${data.message || data.error || 'request failed'}`);
  return data;
}
