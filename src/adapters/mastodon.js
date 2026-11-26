// Mastodon (and compatible servers) via the standard REST API and a personal access token.
export const name = 'mastodon';

export function check(text) {
  if (text.length > 500) return `Mastodon servers usually allow 500 characters, this is ${text.length}`;
}

const base = (creds) => `https://${String(creds.server || '').replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

export async function verify({ creds, fetch = globalThis.fetch }) {
  const me = await call(fetch, `${base(creds)}/api/v1/accounts/verify_credentials`, creds.token);
  return { account: `@${me.acct}@${base(creds).slice(8)}` };
}

export async function post({ text, creds, fetch = globalThis.fetch }) {
  const s = await call(fetch, `${base(creds)}/api/v1/statuses`, creds.token, { status: text });
  return { id: s.id, url: s.url };
}

async function call(fetch, url, token, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Mastodon ${res.status}: ${data.error || 'request failed'}`);
  return data;
}
