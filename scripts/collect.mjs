// Collect all non-archived public repositories under the GitHub organization
// and write build/sources.txt for the official DSH plugin market generator.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ORG = process.env.GITHUB_ORG ?? 'dsh-plugin-natural'
const INDEX_REPO = process.env.INDEX_REPO ?? 'dsh-plugin-index'
const TOKEN = (process.env.GITHUB_TOKEN ?? '').trim()

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': `${ORG}-${INDEX_REPO}`,
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
}

async function fetchJsonPage(url) {
  try {
    const res = await fetch(url, { headers })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`GitHub API error (${res.status}) for ${url}: ${body}`)
    }
    return { data: await res.json(), link: res.headers.get('link') ?? '' }
  } catch (err) {
    if (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) {
      const args = ['-fsSL', '-D', '-', url]
      for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
      const raw = execFileSync('curl', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
      const sep = raw.indexOf('\r\n\r\n') !== -1 ? '\r\n\r\n' : '\n\n'
      const splitAt = raw.lastIndexOf(sep, raw.indexOf('['))
      const head = splitAt !== -1 ? raw.slice(0, splitAt) : ''
      const body = splitAt !== -1 ? raw.slice(splitAt + sep.length) : raw
      const linkLine = head.split(/\r?\n/).find((l) => l.toLowerCase().startsWith('link:')) ?? ''
      return { data: JSON.parse(body), link: linkLine }
    }
    throw err
  }
}

async function fetchOrgRepos(org) {
  const repos = []
  let url = `https://api.github.com/orgs/${encodeURIComponent(org)}/repos?per_page=100&type=public&sort=full_name`

  while (url) {
    const { data: page, link } = await fetchJsonPage(url)
    if (!Array.isArray(page)) throw new Error('Unexpected GitHub API response shape')
    repos.push(...page)

    const nextMatch = link.match(/<([^>]+)>;\s*rel="next"/)
    url = nextMatch ? nextMatch[1] : null
  }
  return repos
}

function readExtraSources(filePath) {
  if (!existsSync(filePath)) return []
  return readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
}

const repos = await fetchOrgRepos(ORG)
const excludeSet = new Set(
  [INDEX_REPO, ...(process.env.EXCLUDE_REPOS ?? '').split(',')]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
)

const candidateRepos = repos
  .filter((r) => !r.archived && !r.disabled && !r.private && !excludeSet.has(r.name.toLowerCase()))
  .sort((a, b) => a.name.localeCompare(b.name))

const extraSources = readExtraSources('extra-sources.txt')
const lines = [
  `# Auto-collected from GitHub organization: ${ORG}`,
  ...candidateRepos.map((r) => r.html_url),
  ...(extraSources.length > 0 ? ['', '# Extra sources from extra-sources.txt', ...extraSources] : []),
]

mkdirSync('build', { recursive: true })
writeFileSync(join('build', 'sources.txt'), `${lines.join('\n')}\n`, 'utf8')

const meta = {
  org: ORG,
  indexRepo: INDEX_REPO,
  generatedAt: new Date().toISOString(),
  repositories: candidateRepos.map((r) => ({
    name: r.name,
    url: r.html_url,
    stars: r.stargazers_count ?? 0,
    pushedAt: r.pushed_at ?? null,
  })),
}
writeFileSync(join('build', 'repos.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8')

console.log(`Collected ${candidateRepos.length} org repositories (+ ${extraSources.length} extra sources):`)
for (const r of candidateRepos) {
  console.log(`  - ${r.html_url} (★ ${r.stargazers_count ?? 0})`)
}
