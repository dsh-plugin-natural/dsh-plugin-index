// Cross-platform full build pipeline: collect -> generate -> finalize.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

function runNode(args, { allowExitCode1 = false } = {}) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  const code = result.status ?? 1
  if (code === 0 || (allowExitCode1 && code === 1)) return code
  process.exit(code)
}

runNode(['scripts/collect.mjs'])
const genStatus = runNode(
  [
    '--experimental-transform-types',
    '--no-warnings',
    'vendor/plugin-market-generator/src/bin.ts',
    '--input',
    'build/sources.txt',
    '--output',
    'site/raw.json',
    '--cache',
    '.plugin-market-cache',
    '--concurrency',
    '8',
    '--title',
    'dsh-plugin-natural Plugins',
  ],
  { allowExitCode1: true },
)
if (genStatus === 1) {
  console.warn('Warning: some sources returned non-fatal warnings during generation (exit 1).')
}
if (!existsSync('site/raw.json')) {
  console.error('Generator did not produce site/raw.json')
  process.exit(1)
}
runNode(['scripts/finalize.mjs', 'site/raw.json', 'site/index.json'])
