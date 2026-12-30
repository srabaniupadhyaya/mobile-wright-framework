// Download a CI run's HTML report and serve it locally.
//
//   npm run ci-report                  # latest run of the nightly workflow
//   npm run ci-report -- 52365765275   # a specific run id
//   npm run ci-report -- 52365765275 --download-only
//   npm run ci-report -- --no-prune    # keep old downloads this time
//   npm run ci-report -- --prune 90    # one-off cleanup, then exit
//
// Every normal run first deletes downloaded runs older than 30 days.
//
// Each run is kept in ci-reports/<run-id>/ (gitignored), so past runs can be
// reopened without downloading again. Needs the GitHub CLI (`gh`), logged in.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';

const args = process.argv.slice(2);

// Downloaded runs older than this are deleted at the start of every run.
const DEFAULT_PRUNE_DAYS = 30;

// Deletes downloaded runs older than `days`, never the one named in `keep`.
function prune(days, keep) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const name of existsSync('ci-reports') ? readdirSync('ci-reports') : []) {
    const dir = join('ci-reports', name);
    if (name !== keep && statSync(dir).mtimeMs < cutoff) {
      rmSync(dir, { recursive: true, force: true });
      console.log(`Removed ${dir} (older than ${days} days)`);
      removed++;
    }
  }
  return removed;
}

// npm run ci-report -- --prune 90   one-off cleanup with a different age, then exit.
const pruneAt = args.indexOf('--prune');
if (pruneAt !== -1) {
  const days = Number(args[pruneAt + 1]);
  if (!Number.isFinite(days) || days < 0) {
    console.error('Usage: npm run ci-report -- --prune <days>');
    process.exit(1);
  }
  console.log(`Pruned ${prune(days)} run(s) older than ${days} day(s).`);
  process.exit(0);
}

const downloadOnly = args.includes('--download-only');
let runId = args.find((a) => /^\d+$/.test(a));

const run = (cmd, opts = {}) => spawnSync(cmd, { shell: true, encoding: 'utf8', ...opts });

if (!runId) {
  const latest = run('gh run list --workflow nightly.yml --limit 1 --json databaseId --jq ".[0].databaseId"');
  runId = latest.stdout.trim();
  if (!runId) {
    console.error('Could not find a run. Is `gh` installed and logged in?\n' + latest.stderr);
    process.exit(1);
  }
  console.log(`Using the latest run: ${runId}`);
}

if (!args.includes('--no-prune')) prune(DEFAULT_PRUNE_DAYS, runId);

const dir = join('ci-reports', runId);
if (existsSync(join(dir, 'mobilewright-report', 'index.html'))) {
  console.log(`Already downloaded: ${dir}`);
} else {
  console.log(`Downloading the report for run ${runId}...`);
  // `gh run download` refuses to overwrite files, so leftovers from an earlier
  // half-finished download make every retry fail with "The file exists". This
  // folder is only this script's own cache for the run, so start it clean.
  rmSync(dir, { recursive: true, force: true });
  const dl = run(`gh run download ${runId} -n mobilewright-report -D "${dir}"`, { stdio: 'inherit' });
  if (dl.status !== 0) process.exit(dl.status ?? 1);
  if (!existsSync(join(dir, 'mobilewright-report', 'index.html'))) {
    console.error(
      `Run ${runId} has no merged HTML report in its mobilewright-report artifact ` +
        `(only diagnostics). Each shard uploaded its own report: ` +
        `gh run download ${runId} -n shard-1 -D <folder>, then ` +
        `npx mobilewright show-report <folder>/mobilewright-report`,
    );
    process.exit(1);
  }
}

if (downloadOnly) {
  console.log(`Report is in ${join(dir, 'mobilewright-report')}`);
  process.exit(0);
}

// The default port (9323) is often taken by another report server, so use the
// first free port from there.
async function freePort(start) {
  for (let port = start; port < start + 50; port++) {
    const free = await new Promise((resolve) => {
      const probe = createServer().once('error', () => resolve(false));
      probe.listen(port, 'localhost', () => probe.close(() => resolve(true)));
    });
    if (free) return port;
  }
  throw new Error(`No free port found from ${start}`);
}

const port = await freePort(9323);
console.log(`Serving run ${runId} at http://localhost:${port}  (Ctrl+C to stop)`);
const serve = run(`npx mobilewright show-report --port ${port} "${join(dir, 'mobilewright-report')}"`, {
  stdio: 'inherit',
});
process.exit(serve.status ?? 0);
