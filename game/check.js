// The gate before merging to main or pushing: the engine tests, then browser
// QA, each run even if the other fails. Exits 1 if either fails, 0 if both
// pass. Judge it by its exit code, never by filtering its output.
//   node check.js            (from this folder)

import { spawnSync } from 'node:child_process';

const steps = [
  ['engine tests', ['--test', 'test/*.test.js']],
  ['browser QA', ['qa/browser-qa.js']],
];

const failed = [];
for (const [name, args] of steps) {
  console.log(`\n=== ${name}`);
  const { status, error } = spawnSync(process.execPath, args, { cwd: import.meta.dirname, stdio: 'inherit' });
  if (error || status !== 0) failed.push(name);
}

console.log(failed.length ? `\ncheck FAILED: ${failed.join(', ')}` : '\ncheck passed: engine tests and browser QA');
process.exit(failed.length ? 1 : 0);
