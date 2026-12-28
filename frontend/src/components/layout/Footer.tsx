import { Link } from 'react-router-dom'
import DbdaLogo from '@/components/ui/DbdaLogo'

const cols = [
  ['Company', [
    ['About DBDA Enterprises LLC', '/about'],
    ['Our services', '/services'],
    ['Contact support', '/contact'],
  ]],
  ['Personal banking', [
    ['Account access', '/auth/login'],
    ['Account overview', '/auth/login'],
    ['Account activity', '/auth/login'],
    ['Account management', '/auth/login'],
  ]],
  ['Customer services', [
    ['Customer support', '/contact'],
    ['Frequently asked questions', '/contact#faq'],
    ['Help centre', '/contact'],
  ]],
  ['Information', [
    ['Privacy policy', '/privacy'],
    ['Terms and conditions', '/terms'],
    ['Security information', '/privacy#security'],
  ]],
]

export default function Footer() {
  return (
    <footer className="bg-[#071426] px-6 pb-7 pt-16 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 border-b border-white/10 pb-12 md:grid-cols-[1.5fr_repeat(4,1fr)]">

          {/* Brand column */}
          <div>
            <Link to="/" aria-label="DBDA Enterprises LLC — home">
              <DbdaLogo className="h-14 w-auto" alt="DBDA Enterprises LLC" />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-6 text-slate-300">
              A focused digital account experience with private customer access,
              account activity, and support tools.
            </p>
          </div>

          {/* Nav columns */}
          {cols.map(([title, links]) => (
            <div key={title as string}>
              <h2 className="text-sm font-bold text-white">{title as string}</h2>
              <ul className="mt-4 space-y-3">
                {(links as string[][]).map(([label, to]) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="text-sm text-slate-300 transition hover:text-gold-300 focus:outline-none focus:ring-2 focus:ring-gold-400"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4 pt-7 text-xs text-slate-400 sm:flex-row sm:items-end sm:justify-between">
          <p>© {new Date().getFullYear()} DBDA Enterprises LLC. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
