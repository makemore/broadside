// Saved credentials: ~/.broadside/credentials.json, readable only by you (0600), like gh or aws.
// Environment variables BROADSIDE_<BRAND>_<PLATFORM>_<KEY> override anything saved.
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { home } from './store.js';

const file = () => join(home(), 'credentials.json');

export async function all() {
  try {
    return JSON.parse(await readFile(file(), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw new Error(`can't read ${file()}: ${e.message}`);
  }
}

export async function save(brand, platform, values) {
  const data = await all();
  data[brand] = { ...data[brand], [platform]: { ...values, saved: new Date().toISOString() } };
  await mkdir(home(), { recursive: true });
  await writeFile(file(), JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  await chmod(file(), 0o600); // writeFile's mode only applies when the file is new
}

export function fromEnv(brand, platform, env = process.env) {
  const prefix = `BROADSIDE_${brand}_${platform}_`.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const out = {};
  for (const [k, v] of Object.entries(env)) if (k.startsWith(prefix)) out[k.slice(prefix.length).toLowerCase()] = v;
  return out;
}

export async function get(brand, platform, env = process.env) {
  const { saved, ...stored } = (await all())[brand]?.[platform] || {};
  return { ...stored, ...fromEnv(brand, platform, env) };
}

// Brands are just names: any brand with saved credentials or env vars exists.
export async function brands(env = process.env) {
  const names = new Set(Object.keys(await all()));
  for (const k of Object.keys(env)) {
    const m = k.match(/^BROADSIDE_([A-Z0-9]+)_[A-Z]+_[A-Z_]+$/);
    if (m) names.add(m[1].toLowerCase());
  }
  return [...names].sort();
}
