// Works data. Sections → items; clicking an item opens its detail page.
// Purely data-driven: add/remove sections or works here only; Works.tsx just renders them.
//
// Section fields:
//   id        unique id; also picks the cover (SECTION_COVERS)
//   no        number '01', '02', …
//   title     section title
//   tagline   one-liner under the title
//   items[]   list of works: { name, meta?, tags?, link?, slug?, soon? }
//             - slug → opens the detail page from src/content/works/<slug>.md
//             - link without slug → opens the link in a new tab
//             - soon → shown with the "coming soon" label, not clickable
//   groups[]  plain-text groups (instead of items, not clickable): { heading, items: string[] }
//   footer    one line of small print at the bottom (optional)

export interface WorkListItem {
  name: string
  meta?: string
  tags?: string[]
  link?: string
  slug?: string
  soon?: boolean
}

export interface WorkGroup {
  heading: string
  items: string[]
}

export interface WorkSection {
  id: string
  no: string
  title: string
  tagline: string
  items?: WorkListItem[]
  groups?: WorkGroup[]
  footer?: string
}

export interface WorksData {
  title: string
  closeLabel: string
  hint: string
  visitLabel: string
  soonLabel: string
  detailPlaceholder: string
  sections: WorkSection[]
}

export const WORKS: WorksData = {
  title: 'Works',
  closeLabel: 'Back',
  hint: 'Keep scrolling',
  visitLabel: 'Visit',
  soonLabel: 'Write-up coming soon',
  detailPlaceholder: 'Details coming soon.',
  sections: [
    {
      id: 'case-studies',
      no: '01',
      title: 'Case studies',
      tagline: 'How I ship',
      items: [
        { name: 'Getting a real-money gaming app through App Store review', slug: 'app-store-review' },
        { name: 'Bridging AppsFlyer attribution into an Android WebView', soon: true },
        { name: 'One codebase, five African markets: build setups that don’t break', soon: true },
        { name: 'Shipping to Transsion phones outside Google Play', soon: true },
      ],
    },
    {
      id: 'shipped-apps',
      no: '02',
      title: 'Shipped apps',
      tagline: 'Live on the stores',
      items: [
        { name: 'Chopwin', meta: 'Betting & casino · 5 markets', slug: 'chopwin' },
        { name: 'Whallex P2P', meta: 'White-label crypto exchange', slug: 'whallex' },
        { name: 'Alma', meta: 'Alumni community', slug: 'alma' },
        { name: 'EasyShare', meta: 'P2P crypto marketplace', slug: 'easyshare' },
        { name: 'Siyonna', meta: 'E-commerce', slug: 'siyonna' },
        {
          name: 'Topupbox',
          meta: 'Fintech',
          link: 'https://play.google.com/store/apps/details?id=com.topupbox&hl=en_ZA&gl=US',
        },
      ],
    },
    {
      id: 'toolbox',
      no: '03',
      title: 'Toolbox',
      tagline: 'What I build with',
      groups: [
        { heading: 'Languages', items: ['TypeScript', 'JavaScript', 'Dart', 'Kotlin', 'Java'] },
        { heading: 'Mobile', items: ['React Native', 'Expo', 'Flutter', 'Riverpod', 'Recoil'] },
        {
          heading: 'Native & integrations',
          items: [
            'Android WebView bridges',
            'AppsFlyer',
            'Customer.io',
            'Firebase',
            'Sumsub KYC',
            'Paystack',
          ],
        },
        {
          heading: 'Release & delivery',
          items: [
            'EAS Build & Update (OTA)',
            'App Store & Play submissions',
            'APK distribution',
            'Multi-market configs',
          ],
        },
        { heading: 'Real-time', items: ['WebSockets (Soketi)', 'REST APIs'] },
      ],
    },
  ],
}

// Section covers (the image in each gallery card), rendered by scripts/covers/render.sh into public/works/covers/.
// Transparent backgrounds, so they suit both themes. Without an image the card shows a gradient placeholder.
export const SECTION_COVERS: Record<string, string> = {
  'case-studies': `${import.meta.env.BASE_URL}works/covers/case-studies.webp`,
  'shipped-apps': `${import.meta.env.BASE_URL}works/covers/shipped-apps.webp`,
  toolbox: `${import.meta.env.BASE_URL}works/covers/toolbox.webp`,
}

// Count a section's works (sum of items or groups)
export function sectionCount(section: WorkSection): number {
  if (section.items) return section.items.length
  if (section.groups) return section.groups.reduce((n, g) => n + g.items.length, 0)
  return 0
}
