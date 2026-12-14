// Sync the official DSH plugin market generator source files (MIT licensed)
// from deepseek-ai/deepseek-harness into vendor/plugin-market-generator/.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const REPO = 'deepseek-ai/deepseek-harness'
const REF = process.env.DSH_REF ?? 'bb6cdc38265d7e445b9ae6e18ff025cc918a9b87'
const SRC_FILES = [
  'bin.ts',
  'cli.ts',
  'fetchers.ts',
  'files.ts',
  'generate.ts',
  'metadata.ts',
  'metrics.ts',
  'packages.ts',
  'sources.ts',
]

const outRoot = join('vendor', 'plugin-market-generator')
const outSrc = join(outRoot, 'src')
mkdirSync(outSrc, { recursive: true })

async function fetchText(path) {
  const url = `https://raw.githubusercontent.com/${REPO}/${REF}/${path}`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
    return res.text()
  } catch (err) {
    // Fallback to curl when running locally behind an HTTP/HTTPS proxy (Node <22.21 fetch ignores env proxy).
    if (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) {
      return execFileSync('curl', ['-fsSL', url], { encoding: 'utf8' })
    }
    throw err
  }
}

for (const file of SRC_FILES) {
  const content = await fetchText(`apps/plugin-market-generator/src/${file}`)
  writeFileSync(join(outSrc, file), content, 'utf8')
  console.log(`synced vendor/plugin-market-generator/src/${file}`)
}

const license = await fetchText('LICENSE')
writeFileSync(join(outRoot, 'LICENSE'), license, 'utf8')
writeFileSync(
  join(outRoot, 'UPSTREAM.json'),
  JSON.stringify(
    {
      repository: `https://github.com/${REPO}`,
      directory: 'apps/plugin-market-generator/src',
      commit: REF,
      license: 'MIT',
    },
    null,
    2,
  ) + '\n',
  'utf8',
)
console.log(`done: synced from ${REPO}@${REF}`)
