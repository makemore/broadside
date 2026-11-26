import * as store from './store.js';
import * as bluesky from './adapters/bluesky.js';

export const adapters = { bluesky };

// Credentials come from the environment only (never argv, never the draft file):
// BROADSIDE_<BRAND>_<PLATFORM>_<KEY>, e.g. BROADSIDE_GROVE_BLUESKY_HANDLE.
export function creds(brand, platform, env = process.env) {
  const prefix = `BROADSIDE_${brand}_${platform}_`.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const out = {};
  for (const [k, v] of Object.entries(env)) if (k.startsWith(prefix)) out[k.slice(prefix.length).toLowerCase()] = v;
  return out;
}

export async function draft({ text, to, brand }) {
  if (!text?.trim()) throw new Error('nothing to post');
  if (!brand) throw new Error('--brand is required');
  const unknown = to.filter((p) => !adapters[p]);
  if (unknown.length) throw new Error(`unknown platform: ${unknown.join(', ')} (have: ${Object.keys(adapters).join(', ')})`);
  const problems = to.map((p) => adapters[p].check?.(text)).filter(Boolean);
  if (problems.length) throw new Error(problems.join('; '));
  return store.save({ id: store.newId(), brand, text, to, status: 'draft', created: new Date().toISOString(), results: {} });
}

export async function approve(id) {
  const d = await store.load(id);
  if (d.status !== 'draft') throw new Error(`${id} is ${d.status}, not a draft`);
  d.status = 'approved';
  d.approved = new Date().toISOString();
  return store.save(d);
}

// Only approved drafts post. Platforms already posted are skipped, so a retry never double-posts.
export async function post(id, { env = process.env, fetch } = {}) {
  const d = await store.load(id);
  if (d.status !== 'approved' && d.status !== 'partial') throw new Error(`${id} is ${d.status}; approve it first`);
  for (const p of d.to) {
    if (d.results[p]?.url) continue;
    try {
      d.results[p] = await adapters[p].post({ text: d.text, creds: creds(d.brand, p, env), fetch });
    } catch (e) {
      d.results[p] = { error: e.message };
    }
    await store.log({ draft: id, brand: d.brand, platform: p, ...d.results[p] });
  }
  d.status = d.to.every((p) => d.results[p]?.url) ? 'posted' : 'partial';
  return store.save(d);
}
