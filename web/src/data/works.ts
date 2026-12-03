// Works data (bilingual). Sections → click to open a work's detail.
// Purely data-driven: add/remove sections or works here only; Works.tsx just renders them.
//
// Section fields:
//   id        unique id (used for framer layoutId shared-element animation)
//   no        number '01'…'05'
//   title     section title
//   tagline   one-liner on the right of the index row
//   items[]   flat list of works: { name, meta?, tags?, link? }
//             clicking an item opens a full-screen detail; optional media/copy fields:
//             { image?, video?, year?, desc? } (placeholder media when missing; summary falls back to meta/tags)
//   groups[]  grouped works (instead of items): { heading, items: string[] }
//   awards[]  award chips (optional)
//   footer    one line of tech / notes at the bottom (optional)

export interface WorkListItem {
  name: string
  meta?: string
  tags?: string[]
  link?: string
  slug?: string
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
  awards?: string[]
  footer?: string
}

export interface WorksLang {
  title: string
  closeLabel: string
  openLabel: string
  hint: string
  awardsLabel: string
  visitLabel: string
  detailPlaceholder: string
  phImageLabel: string
  phButtonLabel: string
  countLabel: (n: number) => string
  sections: WorkSection[]
}

export const WORKS: Record<'zh' | 'en', WorksLang> = {
  zh: {
    title: 'Works',
    closeLabel: '返回',
    openLabel: '展开作品',
    hint: '继续下滑',
    awardsLabel: '获奖',
    visitLabel: '访问作品',
    detailPlaceholder: '你的作品介绍',
    phImageLabel: '图片 / 视频',
    phButtonLabel: '跳转按钮',
    countLabel: (n) => `${n} 件作品`,
    sections: [
      {
        id: 'ad',
        no: '01',
        title: '广告项目',
        tagline: '坏打印机工作室',
        items: [
          { name: '谁在弹古琴', meta: '互动项目', slug: 'guqin' },
          { name: '新加坡联合早报 · 校园时光机', meta: '互动项目', slug: 'time-machine' },
          { name: '动画合集', meta: '动画', slug: 'animation-collection' },
          { name: '其他作品', slug: 'other-works' },
        ],
        awards: ['虎啸奖', 'FWA', 'Awwwards'],
      },
      {
        id: 'maker',
        no: '02',
        title: '自媒体',
        tagline: '23 万关注 ｜ 年更博主',
        items: [
          {
            name: '我把工作室的玻璃墙改造成了游戏机',
            meta: '1700 万 播放',
            tags: ['B站每周必看', 'B站热搜'],
            slug: 'glass-wall-arcade',
          },
          {
            name: '我把代码写入狗狗的衣服里',
            meta: '900 万 播放',
            tags: ['微博 / 抖音 / B站 三平台热搜榜'],
            slug: 'dog-code-clothes',
          },
          {
            name: '我把 Switch 放大十倍，做成了智能猫窝',
            meta: '500 万 播放',
            tags: ['B站每周必看'],
            slug: 'switch-cat-house',
          },
          { name: '我们在80年代的红白机游戏里结婚啦！！', slug: 'retro-game-wedding' },
        ],
        footer: '3D 建模 · 3D 打印 · PCB 设计 · 嵌入式开发 · 软件开发 · 动画包装',
      },
      {
        id: 'product',
        no: '03',
        title: '产品',
        tagline: 'ZOOOP',
        items: [
          { name: 'ZOOOP', meta: 'AI 原生创作平台', link: 'https://zooop.ai/', slug: 'zooop' },
        ],
      },
      {
        id: 'graphics',
        no: '04',
        title: '个人业余作品',
        tagline: 'Raymarching · WebGL · Blender',
        items: [
          { name: 'Raymarching', slug: 'raymarching' },
          { name: 'WebGL', slug: 'webgl' },
          { name: 'Blender', slug: 'blender' },
          { name: '其他业余作品', slug: 'other-side-works' },
        ],
      },
    ],
  },
  en: {
    title: 'Works',
    closeLabel: 'Back',
    openLabel: 'Explore',
    hint: 'Keep scrolling',
    awardsLabel: 'Awards',
    visitLabel: 'Visit site',
    detailPlaceholder: 'Your work description',
    phImageLabel: 'Image / Video',
    phButtonLabel: 'Link button',
    countLabel: (n) => `${n} works`,
    sections: [
      {
        id: 'ad',
        no: '01',
        title: 'Advertising',
        tagline: 'HOTSAR · Bad Printer',
        items: [
          { name: 'Who’s Talking About Guqin', meta: 'Interactive', slug: 'guqin' },
          { name: 'Lianhe Zaobao · Campus Time Machine', meta: 'Interactive', slug: 'time-machine' },
          { name: 'Animation Reel', meta: 'Animation', slug: 'animation-collection' },
          { name: 'Other works', slug: 'other-works' },
        ],
        awards: ['Tiger Roar', 'FWA', 'Awwwards'],
      },
      {
        id: 'maker',
        no: '02',
        title: 'Content Creator',
        tagline: '230K followers',
        items: [
          {
            name: '“I Turned the Studio’s Glass Wall into a Game Console”',
            meta: '17M views',
            tags: ['Bilibili Weekly Picks', 'Bilibili Trending'],
            slug: 'glass-wall-arcade',
          },
          {
            name: '“I Wrote Code into My Dog’s Clothes”',
            meta: '9M views',
            tags: ['Trending on Weibo / Douyin / Bilibili'],
            slug: 'dog-code-clothes',
          },
          {
            name: '“I Made a 10× Switch into a Smart Cat House”',
            meta: '5M views',
            tags: ['Bilibili Weekly Picks'],
            slug: 'switch-cat-house',
          },
          { name: '“We Got Married in an 80s Famicom Game!!”', slug: 'retro-game-wedding' },
        ],
        footer: 'Tech: 3D modeling · 3D printing · PCB design · embedded · software · motion graphics',
      },
      {
        id: 'product',
        no: '03',
        title: 'Products',
        tagline: 'ZOOOP',
        items: [
          { name: 'ZOOOP', meta: 'AI-native creation platform', link: 'https://zooop.ai/', slug: 'zooop' },
        ],
      },
      {
        id: 'graphics',
        no: '04',
        title: 'Side Projects',
        tagline: 'Raymarching · WebGL · Blender',
        items: [
          { name: 'Raymarching', slug: 'raymarching' },
          { name: 'WebGL', slug: 'webgl' },
          { name: 'Blender', slug: 'blender' },
          { name: 'Other side projects', slug: 'other-side-works' },
        ],
      },
    ],
  },
}

// Section covers (the full-height image on the left of each gallery card). Put them in public/works/covers/.
// Without an image the left column shows a large-number gradient placeholder; adding the image switches it on.
export const SECTION_COVERS: Record<string, string> = {
  ad: `${import.meta.env.BASE_URL}works/covers/ad.jpg`,
  maker: `${import.meta.env.BASE_URL}works/covers/maker.jpg`,
  product: `${import.meta.env.BASE_URL}works/covers/product.jpg`,
  graphics: `${import.meta.env.BASE_URL}works/covers/graphics.jpg`,
}

// Count a section's works (sum of items or groups), shown on hover in the index row
export function sectionCount(section: WorkSection): number {
  if (section.items) return section.items.length
  if (section.groups) return section.groups.reduce((n, g) => n + g.items.length, 0)
  return 0
}
