// Drafts live as one JSON file each, so agents and people can read and diff them.
import { mkdir, readFile, writeFile, readdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomBytes } from 'node:crypto';

export const home = () => process.env.BROADSIDE_HOME || join(homedir(), '.broadside');
const dir = () => join(home(), 'drafts');

export async function save(draft) {
  await mkdir(dir(), { recursive: true });
  await writeFile(join(dir(), `${draft.id}.json`), JSON.stringify(draft, null, 2) + '\n', { mode: 0o600 });
  return draft;
}

export async function load(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`bad draft id: ${id}`);
  try {
    return JSON.parse(await readFile(join(dir(), `${id}.json`), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error(`no draft ${id}`);
    throw e;
  }
}

export async function list() {
  await mkdir(dir(), { recursive: true });
  const files = (await readdir(dir())).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(files.map((f) => load(f.slice(0, -5))));
}

export const newId = () => `${new Date().toISOString().slice(0, 10)}-${randomBytes(3).toString('hex')}`;

export async function log(entry) {
  await mkdir(home(), { recursive: true });
  await appendFile(join(home(), 'log.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}
