import { useEffect, useRef, useState, type Ref } from 'react'
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import { WORKS, SECTION_COVERS, type WorkListItem, type WorkSection, type WorksData } from '../data/works'
import { getWorkDoc } from '../data/workDocs'

const EASE = [0.22, 1, 0.36, 1]

// Work media is referenced as /works/... in markdown; prefix the base URL so it also works from a subfolder
// (e.g. GitHub Pages at /my-3d-resume/).
const withBase = (url: string) => (url.startsWith('/works/') ? `${import.meta.env.BASE_URL}${url.slice(1)}` : url)

// One row of the minimal list: work name on the left, data (meta / tags) on the right, hairline divider.
// The row opens the detail page (slug), opens an external link (link without slug), or is inert ("soon").
function WorkLine({ item, data, onOpen }: { item: WorkListItem; data: WorksData; onOpen: (item: WorkListItem) => void }) {
  const hasMeta = item.meta || (item.tags && item.tags.length) || item.soon
  const content = (
    <>
      <span className="wk-line-name">{item.name}</span>
      {hasMeta && (
        <span className="wk-line-meta">
          {item.soon && <span className="wk-line-tag">{data.soonLabel}</span>}
          {item.meta && <span className="wk-line-num">{item.meta}</span>}
          {item.tags &&
            item.tags.map((t, i) => (
              <span key={i} className="wk-line-tag">
                {t}
              </span>
            ))}
          {item.link && !item.slug && <span aria-hidden="true">↗</span>}
        </span>
      )}
    </>
  )
  return (
    <li className={item.soon ? 'wk-line is-soon' : 'wk-line'}>
      {item.soon ? (
        <div className="wk-line-btn">{content}</div>
      ) : item.link && !item.slug ? (
        <a className="wk-line-btn" href={item.link} target="_blank" rel="noopener noreferrer">
          {content}
        </a>
      ) : (
        <button className="wk-line-btn" onClick={() => onOpen(item)}>
          {content}
        </button>
      )}
    </li>
  )
}

// A full-height section card: full-height image on the left, text on the right (number + title + list)
function SectionCard({
  section,
  data,
  onOpen,
}: {
  section: WorkSection
  data: WorksData
  onOpen: (item: WorkListItem) => void
}) {
  const [coverError, setCoverError] = useState(false)
  const cover = SECTION_COVERS[section.id]
  return (
    <div className="wk-card">
      <div className="wk-card-head">
        <span className="wk-card-no">{section.no}</span>
        <h3 className="wk-card-title">{section.title}</h3>
        <span className="wk-card-tagline">{section.tagline}</span>
      </div>
      <div className="wk-card-cover">
        {cover && !coverError ? (
          <img src={cover} alt="" loading="lazy" decoding="async" onError={() => setCoverError(true)} />
        ) : (
          <div className="wk-card-cover-ph" aria-hidden="true">
            <span className="wk-card-cover-no">{section.no}</span>
          </div>
        )}
      </div>
      <SectionWorks section={section} data={data} onOpen={onOpen} />
    </div>
  )
}

// A section's list of works (flat items / grouped groups / awards · footer small print)
function SectionWorks({
  section,
  data,
  onOpen,
}: {
  section: WorkSection
  data: WorksData
  onOpen: (item: WorkListItem) => void
}) {
  return (
    <div className="wk-card-body">
      {section.items && (
        <ul className="wk-list">
          {section.items.map((it, i) => (
            <WorkLine key={i} item={it} data={data} onOpen={onOpen} />
          ))}
        </ul>
      )}

      {section.groups &&
        section.groups.map((g, gi) => (
          <div key={gi} className="wk-sub">
            <div className="wk-sub-head">{g.heading}</div>
            <ul className="wk-chips">
              {g.items.map((it, i) => (
                <li key={i} className="wk-chip">
                  {it}
                </li>
              ))}
            </ul>
          </div>
        ))}

      {section.footer && (
        <div className="wk-foot">
          <p className="wk-foot-line">{section.footer}</p>
        </div>
      )}
    </div>
  )
}

// Full-screen immersive detail: renders the work's md (banner + title + markdown body + external link);
// without an md, falls back to a placeholder banner + meta/tags summary
function WorkDetail({
  item,
  data,
  onClose,
}: {
  item: WorkListItem
  data: WorksData
  onClose: () => void
}) {
  const [bannerError, setBannerError] = useState(false)
  const doc = getWorkDoc(item.slug)
  const title = (doc && doc.title) || item.name
  const banner = doc && doc.banner ? withBase(doc.banner) : null
  // With an md, show the full details; without one, the detail page keeps only the title + shared placeholder copy
  const link = doc ? doc.link || item.link : null
  const tags = doc ? doc.tags || item.tags : null
  // The subtitle excludes the year; tags are shown separately as badges
  const sub = doc ? [item.meta, doc.role].filter(Boolean).join('  ·  ') : ''

  return (
    <>
      <motion.div
        className="wk-detail-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        onClick={onClose}
      />
      <motion.div
        className="wk-detail"
        initial={{ opacity: 0, scale: 0.985, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.99, y: 6 }}
        transition={{ duration: 0.42, ease: EASE }}
      >
        <button className="wk-detail-close" onClick={onClose} aria-label={data.closeLabel}>
          ✕
        </button>

        {banner && !bannerError ? (
          <div className="wk-detail-banner">
            <img src={banner} alt={title} onError={() => setBannerError(true)} />
          </div>
        ) : (
          <div className="wk-detail-banner is-ph" aria-hidden="true">
            <span className="wk-detail-ph-text">{title}</span>
          </div>
        )}

        <article className="wk-detail-article">
          <header className="wk-detail-head">
            <h3 className="wk-detail-title">{title}</h3>
            {sub && <div className="wk-detail-sub">{sub}</div>}
            {tags && tags.length > 0 && (
              <div className="wk-detail-tags">
                {tags.map((t, i) => (
                  <span key={i} className="wk-badge">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </header>

          {doc && doc.body ? (
            <div className="wk-md">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
                urlTransform={(url) => withBase(defaultUrlTransform(url))}
                components={{
                  // links inside a write-up open in a new tab so the portfolio stays open
                  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
                }}
              >
                {doc.body}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="wk-detail-desc">{data.detailPlaceholder}</p>
          )}

          {link && (
            <a
              className="wk-detail-link"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {data.visitLabel} <span aria-hidden="true">↗</span>
            </a>
          )}
        </article>
      </motion.div>
    </>
  )
}

export default function Works({ innerRef }: { innerRef: Ref<HTMLElement> }) {
  const data = WORKS
  const sections = data.sections
  const count = sections.length

  const [active, setActive] = useState<WorkListItem | null>(null) // the work item whose detail is open

  // Pin vertical scroll and turn it into a horizontal pan: measure how far (px) the row of cards can move; scroll progress → pan
  const galleryRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: galleryRef,
    offset: ['start start', 'end end'],
  })

  // track width − viewport width = distance to pan; re-measured on resize
  const [scrollRange, setScrollRange] = useState(0)
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const measure = () => setScrollRange(Math.max(0, el.scrollWidth - window.innerWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [count])

  // Interpolate px numbers (smoother than vw strings); vertical scroll distance maps 1:1 to the pan
  const x = useTransform(scrollYProgress, [0, 1], [0, -scrollRange])
  // Fade out the "keep scrolling" hint when the pan reaches the end
  const hintOpacity = useTransform(scrollYProgress, [0.85, 1], [1, 0])

  // Lock scrolling while a detail is open + close on ESC
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setActive(null)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [active])

  return (
    <section className="works" lang="en" ref={innerRef}>
      <div
        className="wk-gallery"
        ref={galleryRef}
        style={{ height: `calc(100vh + ${scrollRange}px)` }}
      >
        <div className="wk-gallery-sticky">
          <span className="wk-gallery-title">{data.title}</span>

          <motion.div className="wk-track" ref={trackRef} style={{ x }}>
            {sections.map((s) => (
              <SectionCard key={s.id} section={s} data={data} onOpen={setActive} />
            ))}
          </motion.div>

          <div className="wk-progress" aria-hidden="true">
            <motion.div className="wk-progress-fill" style={{ scaleX: scrollYProgress }} />
          </div>
          <motion.span className="wk-hint" style={{ opacity: hintOpacity }} aria-hidden="true">
            {data.hint}
          </motion.span>
        </div>
      </div>

      <AnimatePresence>
        {active && (
          <WorkDetail
            key={active.slug || active.name}
            item={active}
            data={data}
            onClose={() => setActive(null)}
          />
        )}
      </AnimatePresence>
    </section>
  )
}
