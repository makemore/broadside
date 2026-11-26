// Onboarding: a guided, verified setup per brand and platform, plus a status check.
import { createInterface } from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { Writable } from 'node:stream';
import * as credentials from './credentials.js';
import { platforms, ready, stepsFor } from './platforms.js';

const bold = (s) => (process.stdout.isTTY ? `\x1b[1m${s}\x1b[0m` : s);
const dim = (s) => (process.stdout.isTTY ? `\x1b[2m${s}\x1b[0m` : s);
const brandName = (b) => String(b || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export function open(url) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  try {
    spawn(cmd, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {} // no browser is fine: the link is printed anyway
}

function prompter() {
  let muted = false;
  // Output goes through this stream so secrets can be hidden as they're typed.
  const out = new Writable({
    write(chunk, enc, done) {
      if (!muted) process.stdout.write(chunk);
      else if (String(chunk).includes('\n')) process.stdout.write('\n');
      done();
    },
  });
  out.columns = process.stdout.columns;
  const rl = createInterface({ input: process.stdin, output: out, terminal: true });
  return {
    async ask(q, { fallback = '' } = {}) {
      return (await rl.question(q)).trim() || fallback;
    },
    async secret(q) {
      process.stdout.write(q);
      muted = true;
      try {
        return (await rl.question('')).trim();
      } finally {
        muted = false;
        process.stdout.write('\n');
      }
    },
    close: () => rl.close(),
  };
}

// Where every brand stands on every platform. With live=true, ready platforms are verified for real.
export async function status({ brand, live = false, env = process.env, fetch } = {}) {
  const names = brand ? [brandName(brand)] : await credentials.brands(env);
  const rows = [];
  for (const b of names) {
    for (const [p, info] of Object.entries(platforms)) {
      const c = await credentials.get(b, p, env);
      const missing = info.fields.filter((f) => !c[f.key]).map((f) => f.key);
      const row = { brand: b, platform: p, ready: ready(p), configured: missing.length === 0, missing };
      if (live && row.configured && info.adapter?.verify) {
        try {
          row.account = (await info.adapter.verify({ creds: c, fetch })).account;
          row.ok = true;
        } catch (e) {
          row.ok = false;
          row.error = e.message;
        }
      }
      rows.push(row);
    }
  }
  return rows;
}

// What an agent (or a person without a terminal prompt) needs to set a platform up by hand.
export function guide(platform, brand) {
  const info = platforms[platform];
  if (!info) throw new Error(`unknown platform: ${platform} (have: ${Object.keys(platforms).join(', ')})`);
  const b = brandName(brand) || 'BRAND';
  return {
    platform,
    label: info.label,
    canPost: ready(platform),
    effort: info.effort,
    account: info.account,
    steps: stepsFor(platform),
    fields: info.fields.map((f) => ({ ...f, env: `BROADSIDE_${b}_${platform}_${f.key}`.toUpperCase() })),
    finish: `broadside setup ${platform} --brand ${b} --stdin   (pipe the fields as JSON), or set the env vars above`,
  };
}

// Check and save values without prompting (from --stdin JSON or the wizard).
export async function connect({ brand, platform, values, fetch }) {
  const info = platforms[platform];
  if (!info) throw new Error(`unknown platform: ${platform}`);
  const b = brandName(brand);
  if (!b) throw new Error('--brand is required (e.g. --brand grove)');
  const missing = info.fields.filter((f) => !values[f.key]).map((f) => f.key);
  if (missing.length) throw new Error(`missing: ${missing.join(', ')}`);
  const clean = Object.fromEntries(info.fields.map((f) => [f.key, String(values[f.key]).trim()]));
  const result = info.adapter?.verify ? await info.adapter.verify({ creds: clean, fetch }) : {};
  await credentials.save(b, platform, { ...clean, ...(result.account && { account: result.account }) });
  return { brand: b, platform, account: result.account, verified: Boolean(info.adapter?.verify), canPost: ready(platform) };
}

export async function wizard({ brand, platform }) {
  const io = prompter();
  try {
    const known = await credentials.brands();
    let b = brandName(brand);
    if (!b) {
      const hint = known.length ? ` ${dim(`(have: ${known.join(', ')})`)}` : dim(' (e.g. grove)');
      b = brandName(await io.ask(`${bold('Which brand is this for?')}${hint} `));
      if (!b) throw new Error('a brand name is needed');
    }

    if (!platform) {
      const rows = await status({ brand: b });
      console.log(`\n${bold(`Platforms for ${b}`)}`);
      const list = Object.entries(platforms);
      list.forEach(([p, info], i) => {
        const row = rows.find((r) => r.platform === p);
        const mark = row.configured ? '✓ connected' : ready(p) ? 'ready to connect' : 'keys only, posting coming soon';
        console.log(`  ${i + 1}. ${info.label.padEnd(36)} ${dim(mark)}`);
      });
      const next = list.findIndex(([p]) => ready(p) && !rows.find((r) => r.platform === p).configured);
      const pick = await io.ask(`\nPick a number${next >= 0 ? ` ${dim(`(Enter for ${list[next][1].label})`)}` : ''}: `, { fallback: String(next + 1) });
      platform = list[Number(pick) - 1]?.[0];
      if (!platform) throw new Error(`no platform ${pick}`);
    }

    const info = platforms[platform];
    if (!info) throw new Error(`unknown platform: ${platform}`);
    console.log(`\n${bold(`Connect ${b} to ${info.label}`)}  ${dim(info.effort || '')}`);
    if (!ready(platform)) console.log(dim("Broadside can't post here yet. Setting up now saves your keys for when it can."));

    const values = {};
    if (info.account) {
      const has = await io.ask(`\nDoes ${b} have an account there already? [Y/n] `);
      if (/^n/i.test(has)) {
        console.log(`  ${info.account.text}: ${info.account.url}`);
        open(info.account.url);
        await io.ask(dim('  Press Enter once the account exists. '));
      }
    }
    for (const f of info.fields.filter((f) => f.default)) {
      values[f.key] = await io.ask(`${f.label} ${dim(`(${f.hint})`)}: `, { fallback: f.default });
    }

    const steps = stepsFor(platform, values);
    for (const [i, s] of steps.entries()) {
      console.log(`\n${bold(`Step ${i + 1} of ${steps.length}.`)} ${s.text}`);
      if (s.url) {
        console.log(`  ${s.url}`);
        const go = await io.ask(dim('  Enter to open it, s to skip: '));
        if (!/^s/i.test(go)) open(s.url);
      }
    }

    for (let attempt = 1; ; attempt++) {
      console.log('');
      for (const f of info.fields.filter((f) => !f.default)) {
        const q = `${f.label}${f.hint ? ` ${dim(`(${f.hint})`)}` : ''}: `;
        values[f.key] = f.secret ? await io.secret(q) : await io.ask(q);
      }
      try {
        const r = await connect({ brand: b, platform, values });
        console.log(`\n✓ ${r.account ? `Connected ${b} as ${r.account}` : `Saved ${b}'s ${info.label} keys`}.`);
        if (r.canPost) console.log(dim(`  Try it: broadside draft "Hello from ${b}" --brand ${b} --to ${platform}`));
        console.log(dim('  Next: broadside setup (connect another platform), or broadside status'));
        return r;
      } catch (e) {
        console.log(`\n✗ That didn't work: ${e.message}`);
        if (attempt >= 3 || /^n/i.test(await io.ask('Try again? [Y/n] '))) throw new Error('setup not finished; nothing was saved');
      }
    }
  } finally {
    io.close();
  }
}
