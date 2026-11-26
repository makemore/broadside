#!/usr/bin/env node
import { parseArgs } from 'node:util';
import * as core from '../src/core.js';
import * as store from '../src/store.js';
import * as setup from '../src/setup.js';

const HELP = `broadside: one post, every network. Draft, approve, then post.

  broadside setup                                     connect a brand to a platform, step by step
  broadside status [--brand grove] [--check]          what's connected (--check logs in for real)
  broadside draft "TEXT" --brand grove [--to bluesky] save a draft (default: every connected platform)
  broadside list                                      drafts and their status
  broadside show ID                                   one draft
  broadside approve ID                                mark it ready (a person does this)
  broadside post ID                                   send an approved draft

Add --json for machine-readable output. In a script or agent, "setup PLATFORM --json" prints the
guide, and "setup PLATFORM --brand B --stdin" takes the fields as JSON. Everything lives in
~/.broadside; BROADSIDE_<BRAND>_<PLATFORM>_<FIELD> env vars override saved credentials.`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    brand: { type: 'string' },
    to: { type: 'string' },
    json: { type: 'boolean' },
    check: { type: 'boolean' },
    stdin: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [cmd, arg] = positionals;

const show = (x) => {
  if (values.json) return console.log(JSON.stringify(x, null, 2));
  if (!x.status && !Array.isArray(x)) return console.log(`✓ ${x.brand} ${x.platform}: ${x.account || 'keys saved'}`);
  for (const d of [x].flat()) {
    console.log(`${d.id}  ${d.status.padEnd(8)}  ${d.brand} → ${d.to.join(', ')}  ${d.text.slice(0, 60)}`);
    for (const [p, r] of Object.entries(d.results)) console.log(`    ${p}: ${r.url || 'error: ' + r.error}`);
  }
};

async function readStdin() {
  let s = '';
  for await (const chunk of process.stdin) s += chunk;
  try {
    return JSON.parse(s);
  } catch {
    throw new Error('--stdin expects JSON, e.g. {"handle":"...","password":"..."}');
  }
}

function showStatus(rows) {
  if (values.json) return console.log(JSON.stringify(rows, null, 2));
  if (!rows.length) return console.log('No brands yet. Run: broadside setup');
  for (const r of rows) {
    if (!r.configured && !values.brand) continue;
    const state = r.ok === false ? `✗ ${r.error}` : r.configured ? `✓ ${r.account || 'keys saved'}${r.ready ? '' : ' (posting coming soon)'}` : '· not connected';
    console.log(`${r.brand.padEnd(12)} ${r.platform.padEnd(10)} ${state}`);
  }
}

const need = () => {
  if (!arg) throw new Error(`${cmd} needs a draft id or text`);
  return arg;
};

try {
  if (values.help || !cmd) console.log(HELP);
  else if (cmd === 'setup') {
    if (values.stdin) show(await setup.connect({ brand: values.brand, platform: need(), values: await readStdin() }));
    else if (values.json || !process.stdin.isTTY) {
      if (!arg) throw new Error('setup needs a platform when not interactive, e.g. setup bluesky');
      console.log(JSON.stringify(setup.guide(arg, values.brand), null, 2));
    } else await setup.wizard({ brand: values.brand, platform: arg });
  } else if (cmd === 'status') showStatus(await setup.status({ brand: values.brand, live: values.check }));
  else if (cmd === 'draft') show(await core.draft({ text: need(), brand: values.brand, to: values.to?.split(',') }));
  else if (cmd === 'list') show(await store.list());
  else if (cmd === 'show') show(await store.load(need()));
  else if (cmd === 'approve') show(await core.approve(need()));
  else if (cmd === 'post') {
    const d = await core.post(need());
    show(d);
    if (d.status !== 'posted') process.exitCode = 2;
  } else throw new Error(`unknown command: ${cmd}`);
} catch (e) {
  if (values.json) console.log(JSON.stringify({ error: e.message }));
  else console.error(`broadside: ${e.message}`);
  process.exitCode = 1;
}
