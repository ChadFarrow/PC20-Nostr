// Breaks reference/queue.mjs in one way at a time and runs the queue vectors
// against each broken copy. Prints the table of queue.md.
//
//   node conformance/queue.mutations.mjs            every row
//   node conformance/queue.mutations.mjs "taken"    the rows whose name holds a text
//
// Exit 1 when a break is caught by no vector, when its text is not in the
// reference exactly once, or, for a full run, when a vector catches no break.

import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUTATIONS } from './queue.mutations.data.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = await readFile(path.join(here, 'reference/queue.mjs'), 'utf8');
const only = process.argv[2];
const rows = MUTATIONS.filter(([name]) => !only || name.toLowerCase().includes(only.toLowerCase()));
let bad = 0;

function broken(name, edits) {
  let s = source;
  for (const [from, to] of edits) {
    if (s.split(from).length !== 2) throw new Error(`"${name}": not in the reference exactly once: ${from}`);
    s = s.replace(from, () => to);
  }
  return s;
}

// Every text is checked before the first run.
const copies = [];
for (const [name, ...edits] of rows) {
  try { copies.push(broken(name, edits)); } catch (e) { bad++; console.error(e.message); }
}
if (bad) process.exit(1);
const dir = await mkdtemp(path.join(tmpdir(), 'queue-mutations-'));

/** The numbers of the vectors that fail against one adapter. Throws when the suite did not run. */
function failing(adapter) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, ['--test', '--test-reporter=tap', path.join(here, 'queue.test.mjs')],
      { env: { ...process.env, PC20_QUEUE_ADAPTER: adapter }, maxBuffer: 1 << 26 }, (error, stdout) => {
        const all = [...stdout.matchAll(/^\s*(not )?ok \d+ - (\d+)\. /gm)];
        if (!all.length) return reject(new Error(`the suite did not run against ${adapter}\n${stdout}`));
        resolve({ failed: all.filter((m) => m[1]).map((m) => Number(m[2])), all: all.map((m) => Number(m[2])) });
      });
  });
}

try {
  const base = await failing(path.join(here, 'reference/queue.mjs'));
  if (base.failed.length) throw new Error(`the reference itself fails ${base.failed.join(', ')}`);
  const caught = new Array(rows.length);
  let next = 0;
  const worker = async () => {
    while (next < rows.length) {
      const i = next++;
      const file = path.join(dir, `${i}.mjs`);
      await writeFile(file, copies[i]);
      caught[i] = (await failing(file)).failed.sort((a, b) => a - b);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  rows.forEach(([name], i) => {
    if (!caught[i].length) bad++;
    console.log(`| ${name} | ${caught[i].join(', ') || '**none**'} |`);
  });
  if (!only) {
    const killed = new Set(caught.flat());
    const idle = base.all.filter((v) => !killed.has(v));
    if (idle.length) { bad++; console.error(`no break is caught by: ${idle.join(', ')}`); }
    console.error(`${rows.length} breaks, ${base.all.length} vectors`);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
process.exit(bad ? 1 : 0);
