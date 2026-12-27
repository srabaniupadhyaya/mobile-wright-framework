// PostToolUse hook (Write|Edit): type-check after a TypeScript change.
//
// CLAUDE.md says `npx tsc --noEmit` is the only static check and must pass
// before every commit, so run it after each edit to a .ts file (or tsconfig).
// On failure it prints the compiler errors to stderr and exits 2, which hands
// them back to Claude to fix; on success or for other files it is silent.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0); // no usable payload: never block an edit on a hook problem
}

const file = String(input.tool_input?.file_path ?? input.tool_response?.filePath ?? '');
if (!/\.ts$/.test(file) && !/tsconfig[^\\/]*\.json$/.test(file)) process.exit(0);

// shell: true so `npx` resolves to npx.cmd on Windows.
const result = spawnSync('npx tsc --noEmit', { shell: true, encoding: 'utf8' });
if (result.status === 0) process.exit(0);

process.stderr.write(`npx tsc --noEmit failed after editing ${file}:\n${result.stdout}${result.stderr}`);
process.exit(2);
