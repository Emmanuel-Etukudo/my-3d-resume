import { motion } from 'framer-motion'
import { FOCUS_POINTS } from '../data/focusPoints'

// Résumé entries, oldest → newest. Each entry is one camera stop: entries[k] ↔ FOCUS_POINTS[k]
// ↔ ENTRY_SCREENS[k] (data/screens.ts). Add or remove entries in all three together.
interface ResumeEntry {
  period: string
  place: string
  role?: string
  points?: string[]
}

const RESUME: { title: string; entries: ResumeEntry[] } = {
  title: 'Résumé',
  entries: [
    {
      period: 'Feb 2016 – Feb 2020',
      place: 'University of Ibadan',
      role: 'B.Sc. Computer Science · Second Class Upper',
      points: [
        'Thesis: Tournamenteer, an Android app that digitised the university’s soccer tournaments',
        'Fixture generation, live results and league tables',
        'Firebase sync with offline SQLite; used for the HoD’s Cup',
      ],
    },
    {
      period: 'Sep 2022 – Aug 2023',
      place: 'Summa Logix',
      role: 'Mobile App Developer · Flutter',
      points: [
        'Migrated a production app from Riverpod 0.14 to 2.3, refactoring 50+ providers',
        'Moved navigation from Navigator 1.0 to GoRouter',
        'Shipped Siyonna, an e-commerce app: catalogue, cart, orders and payments',
      ],
    },
    {
      period: 'Feb 2024 – Aug 2025',
      place: 'EasyShare',
      role: 'Mobile App Developer · React Native',
      points: [
        'Cut sign-up time by 80%',
        'P2P crypto marketplace with live prices, escrow and disputes',
        'Firebase push for trade alerts and confirmations',
      ],
    },
    {
      period: 'Jul 2024 – Oct 2024',
      place: 'Msameson',
      role: 'Mobile App Developer · Flutter',
      points: [
        'Built Alma, an alumni community app for iOS and Android, with clean architecture',
        'Paystack subscriptions with tiered plans',
        'Team of four: PM, backend, design and mobile',
      ],
    },
    {
      period: 'Oct 2024 – Now',
      place: 'ChopLife Gaming · Remote',
      role: 'Mobile App Developer · React Native & Android',
      points: [
        'Real-money betting and casino apps for 5 African markets: The Gambia, Sierra Leone, Uganda, Namibia, Tanzania',
        'Native Android WebView apps with JavaScript bridges and per-market deep links and config',
        'AppsFlyer attribution, plus Customer.io push and in-app messaging',
      ],
    },
    {
      period: 'Jan 2026 – Now',
      place: 'Whallex',
      role: 'Mobile Engineer · React Native (Expo)',
      points: [
        'Sole mobile engineer on a white-label P2P crypto exchange',
        'Escrow trades, real-time chat over WebSockets, and Sumsub identity verification',
        'Disputes flow and wallet: deposits, withdrawals and transfers',
      ],
    },
  ],
}

if (import.meta.env.DEV && RESUME.entries.length !== FOCUS_POINTS.length) {
  console.warn(`[resume] ${RESUME.entries.length} entries but FOCUS_POINTS has ${FOCUS_POINTS.length}`)
}

const EASE = [0.22, 1, 0.36, 1]
const containerV = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } },
}
const itemV = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } },
}

function Entry({ entry, index }: { entry: ResumeEntry; index: number }) {
  return (
    <motion.div
      className="tl-entry"
      data-point={FOCUS_POINTS[index]}
      variants={containerV}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
    >
      <motion.span className="tl-dot" variants={itemV} aria-hidden="true" />
      {/* tl-body wraps the text (the dot stays outside as the timeline marker) and hugs the
          content height. A plain div, so framer variants still stagger its children. */}
      <div className="tl-body">
        <motion.div className="tl-period" variants={itemV}>
          {entry.period}
        </motion.div>
        <motion.div className="tl-head" variants={itemV}>
          <h3 className="tl-place">{entry.place}</h3>
        </motion.div>
        {entry.role && (
          <motion.div className="tl-role" variants={itemV}>
            {entry.role}
          </motion.div>
        )}
        {entry.points && (
          <motion.ul className="tl-points" variants={itemV}>
            {entry.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </motion.ul>
        )}
      </div>
    </motion.div>
  )
}

export default function Resume() {
  return (
    <section className="resume" lang="en">
      <motion.h2
        className="resume-title"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        {RESUME.title}
      </motion.h2>
      <div className="timeline">
        {RESUME.entries.map((e, i) => (
          <Entry key={i} entry={e} index={i} />
        ))}
      </div>
    </section>
  )
}
