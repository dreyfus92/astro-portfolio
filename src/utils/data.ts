import { GITHUB_TOKEN } from 'astro:env/server'

type Project = {
  name: string
  description: string
  link: string
  meta: string
  cmd: string
  langColor: string
}

/* commands worth showing for repos we know; anything else gets gh repo clone */
const cmdOverrides: Record<string, string> = {
  clack: 'npm i @clack/prompts',
  cli: 'npx @e18e/cli analyze',
  'module-replacements': 'npm i module-replacements',
  starlight: 'npx astro add starlight',
  studiocms: 'npm create studiocms@latest',
}

/* snapshot of the pinned repos, served when github can't be reached */
const fallbackProjects: Project[] = [
  {
    name: 'clack',
    description: 'Effortlessly build beautiful command-line apps',
    link: 'https://github.com/bombshell-dev/clack',
    meta: 'TypeScript · bombshell-dev',
    cmd: 'npm i @clack/prompts',
    langColor: '#3178c6',
  },
  {
    name: 'module-replacements',
    description:
      'A manifest of JS modules and their more modern/active replacements',
    link: 'https://github.com/e18e/module-replacements',
    meta: 'TypeScript · e18e',
    cmd: 'npm i module-replacements',
    langColor: '#3178c6',
  },
  {
    name: 'studiocms',
    description:
      'Dedicated SSR (Server-side-rendered) Astro native Headless CMS, built from the ground up for the Astro community and by Astro community members',
    link: 'https://github.com/withstudiocms/studiocms',
    meta: 'TypeScript · withstudiocms',
    cmd: 'npm create studiocms@latest',
    langColor: '#3178c6',
  },
  {
    name: 'docs',
    description: 'Astro documentation',
    link: 'https://github.com/withastro/docs',
    meta: 'MDX · withastro',
    cmd: 'gh repo clone withastro/docs',
    langColor: '#fcb32c',
  },
  {
    name: 'starlight',
    description:
      '🌟 Build beautiful, accessible, high-performance documentation websites with Astro',
    link: 'https://github.com/withastro/starlight',
    meta: 'TypeScript · withastro',
    cmd: 'npx astro add starlight',
    langColor: '#3178c6',
  },
  {
    name: 'tauri-docs',
    description: 'The source for all Tauri project documentation.',
    link: 'https://github.com/tauri-apps/tauri-docs',
    meta: 'MDX · tauri-apps',
    cmd: 'gh repo clone tauri-apps/tauri-docs',
    langColor: '#fcb32c',
  },
]

/* pinned repos are only exposed by the graphql api, which needs a token;
   without one the snapshot above is served */
const pinnedQuery = `{
  user(login: "dreyfus92") {
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          description
          url
          owner { login }
          primaryLanguage { name color }
        }
      }
    }
  }
}`

type PinnedResponse = {
  data?: {
    user?: {
      pinnedItems: {
        nodes: {
          name: string
          description: string | null
          url: string
          owner: { login: string }
          primaryLanguage: { name: string; color: string | null } | null
        }[]
      }
    }
  }
}

async function fetchPinned(): Promise<Project[]> {
  if (!GITHUB_TOKEN) throw new Error('pinned repos: GITHUB_TOKEN is not set')
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      'User-Agent': 'paulvall.dev',
    },
    body: JSON.stringify({ query: pinnedQuery }),
    signal: AbortSignal.timeout(3000),
  })
  if (!res.ok) throw new Error(`pinned repos: ${res.status}`)
  const { data }: PinnedResponse = await res.json()
  const repos = data?.user?.pinnedItems.nodes
  if (!repos?.length) throw new Error('pinned repos: none found')
  return repos.map((r) => ({
    name: r.name,
    description: r.description ?? '',
    link: r.url,
    meta: [r.primaryLanguage?.name, r.owner.login].filter(Boolean).join(' · '),
    cmd: cmdOverrides[r.name] ?? `gh repo clone ${r.owner.login}/${r.name}`,
    langColor: r.primaryLanguage?.color ?? 'currentColor',
  }))
}

/* module-scope cache: only the first request after a cold start waits on the
   scraper; after the TTL we serve stale and refresh in the background */
const TTL_MS = 10 * 60 * 1000
let cache: { projects: Project[]; at: number } | null = null
let refreshing: Promise<void> | null = null

export async function getProjects(): Promise<Project[]> {
  if (cache) {
    if (Date.now() - cache.at >= TTL_MS) {
      refreshing ??= fetchPinned()
        .then((projects) => {
          cache = { projects, at: Date.now() }
        })
        .catch(() => {}) // keep serving stale if the scraper is down
        .finally(() => {
          refreshing = null
        })
    }
    return cache.projects
  }

  try {
    const projects = await fetchPinned()
    cache = { projects, at: Date.now() }
    return projects
  } catch {
    return fallbackProjects
  }
}

const stack = [
  { name: 'typescript', color: '#3178c6' },
  { name: 'javascript', color: '#f7df1e' },
  { name: 'node.js', color: '#5fa04e' },
  { name: 'astro', color: '#bc52ee' },
  { name: 'react', color: '#61dafb' },
  { name: 'tailwindcss', color: '#38bdf8' },
  { name: 'vite', color: '#646cff' },
  { name: 'go', color: '#00add8' },
  { name: 'python', color: '#3776ab' },
  { name: 'docker', color: '#2496ed' },
]

const socials = [
  {
    name: 'GitHub',
    url: 'https://github.com/dreyfus92',
    ariaLabel: 'Paul Valladares GitHub Profile',
  },
  {
    name: 'Bluesky',
    url: 'https://bsky.app/profile/paulvall.dev',
    ariaLabel: 'Paul Valladares Bluesky Profile',
  },
  {
    name: 'X / Twitter',
    url: 'https://twitter.com/soysarcasme',
    ariaLabel: 'Paul Valladares Twitter Profile',
  },
  {
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/paul-valladares',
    ariaLabel: 'Paul Valladares LinkedIn Profile',
  },
  {
    name: 'Discord',
    url: 'https://discord.com/users/603517171175391242',
    ariaLabel: 'Paul Valladares Discord Profile',
  },
]

export { socials, stack }
export type { Project }
