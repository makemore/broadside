import * as store from './store.js';
import * as credentials from './credentials.js';
import { adapters, platforms } from './platforms.js';

export { adapters };

// With no --to, a draft goes to every platform the brand has connected that Broadside can post to.
export async function draft({ text, to, brand, env = process.env }) {
  if (!text?.trim()) throw new Error('nothing to post');
  if (!brand) throw new Error('--brand is required');
  brand = brand.toLowerCase();
  if (!to?.length) {
    to = [];
    for (const p of Object.keys(adapters)) {
      const c = await credentials.get(brand, p, env);
      if (platforms[p].fields.every((f) => c[f.key])) to.push(p);
    }
    if (!to.length) throw new Error(`${brand} isn't connected anywhere yet; run: broadside setup --brand ${brand}`);
  }
  const unknown = to.filter((p) => !adapters[p]);
  if (unknown.length) throw new Error(`can't post to ${unknown.join(', ')} yet (can: ${Object.keys(adapters).join(', ')})`);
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
      d.results[p] = await adapters[p].post({ text: d.text, creds: await credentials.get(d.brand, p, env), fetch });
    } catch (e) {
      d.results[p] = { error: e.message };
    }
    await store.log({ draft: id, brand: d.brand, platform: p, ...d.results[p] });
  }
  d.status = d.to.every((p) => d.results[p]?.url) ? 'posted' : 'partial';
  return store.save(d);
}
