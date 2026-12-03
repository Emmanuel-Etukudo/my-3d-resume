// Work detail content spec: one markdown file per work, at src/content/works/<slug>.md
//
// frontmatter (between the --- lines) fields, all optional:
//   title   title (falls back to the work's name in the list)
//   banner  top banner image path (e.g. /works/my-app/banner.jpg; gradient placeholder if missing)
//   year    year
//   role    role / responsibilities
//   tags    array of tags: [Case study, React Native]
//   link    external link (the “Visit” button)
// The body (after the frontmatter) is markdown: text / images ![](...) / video <video src=...>.
//
// Put assets (images / videos) under public/works/ and reference them with absolute /works/... paths.
// List items (works.ts) link to an md here via `slug`; items without a slug use the placeholder detail.

export interface WorkDoc {
  slug: string
  title?: string
  banner?: string
  year?: string
  role?: string
  tags?: string[]
  link?: string
  body: string
}

// Inline every md as a raw string at build time
const files = import.meta.glob('../content/works/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// Minimal frontmatter parser (key: value, arrays as [a, b]) — avoids libraries that depend on Buffer
function parseFrontmatter(raw: string): {
  data: Record<string, string | string[]>
  body: string
} {
  const m = /^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/.exec(raw)
  if (!m) return { data: {}, body: raw }
  const data: Record<string, string | string[]> = {}
  for (const line of m[1].split('\n')) {
    const mm = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim())
    if (!mm) continue
    const rawVal = mm[2].trim()
    let val: string | string[]
    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      val = rawVal
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean)
    } else {
      val = rawVal.replace(/^['"]|['"]$/g, '')
    }
    data[mm[1]] = val
  }
  return { data, body: m[2].trim() }
}

const docs: Record<string, WorkDoc> = {}
for (const path in files) {
  const slug = path.split('/').pop()!.replace(/\.md$/, '')
  const { data, body } = parseFrontmatter(files[path])
  docs[slug] = { slug, ...data, body } as WorkDoc
}

export function getWorkDoc(slug?: string): WorkDoc | null {
  return slug ? docs[slug] || null : null
}

// Work media is referenced as /works/... in markdown and frontmatter; prefix the base URL so it also works
// when the site is served from a subfolder (e.g. GitHub Pages at /my-3d-resume/).
export const withBase = (url: string) =>
  url.startsWith('/works/') ? `${import.meta.env.BASE_URL}${url.slice(1)}` : url
