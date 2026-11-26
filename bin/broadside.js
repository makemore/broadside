#!/usr/bin/env node
import { parseArgs } from 'node:util';
import * as core from '../src/core.js';
import * as store from '../src/store.js';

const HELP = `broadside: one post, every network. Draft, approve, then post.

  broadside draft "TEXT" --brand grove --to bluesky   save a draft
  broadside list                                      drafts and their status
  broadside show ID                                   one draft
  broadside approve ID                                mark it ready (a person does this)
  broadside post ID                                   send an approved draft

Add --json for machine-readable output. Credentials come from the environment:
BROADSIDE_<BRAND>_<PLATFORM>_HANDLE / _PASSWORD. Drafts and log.jsonl live in ~/.broadside.`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { brand: { type: 'string' }, to: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
});
const [cmd, arg] = positionals;

const show = (x) => {
  if (values.json) return console.log(JSON.stringify(x, null, 2));
  for (const d of [x].flat()) {
    console.log(`${d.id}  ${d.status.padEnd(8)}  ${d.brand} → ${d.to.join(', ')}  ${d.text.slice(0, 60)}`);
    for (const [p, r] of Object.entries(d.results)) console.log(`    ${p}: ${r.url || 'error: ' + r.error}`);
  }
};

const need = () => {
  if (!arg) throw new Error(`${cmd} needs a draft id or text`);
  return arg;
};

try {
  if (values.help || !cmd) console.log(HELP);
  else if (cmd === 'draft') show(await core.draft({ text: need(), brand: values.brand, to: (values.to || 'bluesky').split(',') }));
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
