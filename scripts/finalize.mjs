// Enrich the official generator output with bilingual index metadata & sort keys,
// validate strictly with @deepseek-ai/dsh-plugin-market-index, and copy the landing page.
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'

const [inputPath = 'site/raw.json', outputPath = 'site/index.json'] = process.argv.slice(2)
const INDEX_URL =
  process.env.INDEX_URL ?? 'https://dsh-plugin-natural.github.io/dsh-plugin-index/index.json'

const raw = JSON.parse(readFileSync(inputPath, 'utf8'))
const reposMeta = existsSync('build/repos.json')
  ? JSON.parse(readFileSync('build/repos.json', 'utf8'))
  : { generatedAt: new Date().toISOString(), repositories: [] }

const starsByRepo = new Map(
  reposMeta.repositories.map((r) => [r.url.replace(/\/+$/, '').toLowerCase(), r.stars]),
)

function normalizeGitHubUrl(url) {
  if (typeof url !== 'string') return undefined
  const m = url.match(/github\.com[/:]([^/]+)\/([^/#?]+?)(?:\.git)?(?:[/#?].*)?$/i)
  return m ? `https://github.com/${m[1]}/${m[2]}`.toLowerCase() : undefined
}

const plugins = raw.plugins.map((plugin) => {
  const existingSortKeys = { ...(plugin.metadata?.sortKeys ?? {}) }
  const newest = Math.max(...plugin.versions.map((v) => v.publishTimestamp))

  // Fall back to GitHub API star count collected in collect.mjs when generator ran without GITHUB_TOKEN.
  if (existingSortKeys.github_stars === undefined) {
    const gitSourceUrl = plugin.versions.find((v) => v.source?.type === 'git')?.source?.url
    const key = normalizeGitHubUrl(gitSourceUrl) ?? normalizeGitHubUrl(plugin.repository?.url)
    const fallbackStars = key ? starsByRepo.get(key) : undefined
    if (typeof fallbackStars === 'number') {
      existingSortKeys.github_stars = fallbackStars
    }
  }

  existingSortKeys.updated = newest

  return {
    ...plugin,
    metadata: {
      ...(plugin.metadata ?? {}),
      sortKeys: existingSortKeys,
    },
  }
})

// Default display order: highest GitHub stars first, then most recently updated, then name.
plugins.sort(
  (a, b) =>
    (b.metadata.sortKeys.github_stars ?? -1) - (a.metadata.sortKeys.github_stars ?? -1) ||
    (b.metadata.sortKeys.updated ?? -1) - (a.metadata.sortKeys.updated ?? -1) ||
    a.name.localeCompare(b.name),
)

const hasStars = plugins.some((p) => typeof p.metadata.sortKeys.github_stars === 'number')
const hasNpmDownloads = plugins.some(
  (p) => typeof p.metadata.sortKeys.npm_weekly_downloads === 'number',
)

const sortKeys = {
  ...(hasStars
    ? {
        github_stars: {
          title: { en: 'GitHub Stars', zh: 'GitHub 星标' },
          order: 'desc',
        },
      }
    : {}),
  ...(hasNpmDownloads
    ? {
        npm_weekly_downloads: {
          title: { en: 'Weekly npm Downloads', zh: 'npm 周下载量' },
          order: 'desc',
        },
      }
    : {}),
  updated: {
    title: { en: 'Recently Updated', zh: '最近更新' },
    order: 'desc',
  },
}

const date = (reposMeta.generatedAt ?? new Date().toISOString()).slice(0, 10)
const count = plugins.length

const index = {
  format: 1,
  title: {
    en: 'dsh-plugin-natural Plugins',
    zh: 'dsh-plugin-natural 插件源',
  },
  description: {
    en: `DSH plugin index maintained by the dsh-plugin-natural GitHub organization. ${count} plugins, updated ${date}.`,
    zh: `dsh-plugin-natural 组织维护的 DeepSeek Harness 插件索引源。共 ${count} 个插件，更新于 ${date}。`,
  },
  metadata: {
    ...(raw.metadata ?? {}),
    sortKeys,
  },
  plugins,
}

// Strict Format-1 validation using the exact same validator package DSH Discover uses.
const validated = parseMarketIndex(index, INDEX_URL)
console.log(`Validated Format 1 index against ${INDEX_URL}: ${validated.plugins.length} plugins`)
for (const p of validated.plugins) {
  const latest = p.versions[0]
  console.log(`  - ${p.name} (${p.versions.length} version(s), latest ${latest.version})`)
}

writeFileSync(outputPath, `${JSON.stringify(index, null, 2)}\n`, 'utf8')
if (inputPath !== outputPath && existsSync(inputPath)) {
  rmSync(inputPath)
}

const outDir = dirname(outputPath)
if (existsSync('web/index.html')) {
  copyFileSync('web/index.html', join(outDir, 'index.html'))
}
if (existsSync('build/sources.txt')) {
  copyFileSync('build/sources.txt', join(outDir, 'sources.txt'))
}
