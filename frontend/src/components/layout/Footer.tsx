import { Link } from 'react-router-dom'
import { PhoneIcon, EnvelopeIcon, MapPinIcon } from '@heroicons/react/24/outline'

const cols = [
  {
    heading: 'Loan Products',
    links: [
      { label: 'Personal Loans',   to: '/loan-products#personal' },
      { label: 'Business Loans',   to: '/loan-products#business' },
      { label: 'Mortgage Loans',   to: '/loan-products#mortgage' },
      { label: 'Auto Financing',   to: '/loan-products#auto' },
      { label: 'Bridge Loans',     to: '/loan-products#bridge' },
      { label: 'Hard Money Loans', to: '/loan-products#hard-money' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Loan Calculator',  to: '/#calculator' },
      { label: 'Check Eligibility',to: '/eligibility' },
      { label: 'How It Works',     to: '/how-it-works' },
      { label: 'FAQ',              to: '/faq' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About Us',   to: '/about' },
      { label: 'Contact',    to: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy',  to: '/privacy' },
      { label: 'Terms of Service',to: '/terms' },
      { label: 'Licensing',       to: '/licensing' },
    ],
  },
]

export default function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="bg-navy-950 text-white" aria-label="Site footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Top */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-10 py-16 border-b border-white/8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-3 lg:col-span-2">
            <Link to="/" className="flex items-center gap-3 mb-5 group">
              <div className="w-10 h-10 rounded-xl bg-brand-700 flex items-center justify-center font-bold text-white text-base font-display shadow-premium">
                C
              </div>
              <div>
                <p className="font-bold text-sm text-white leading-tight">Capital Premium</p>
                <p className="text-xs text-gold-400 leading-tight">Financing Inc.</p>
              </div>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed mb-6 max-w-xs">
              A premier private lending company providing fast, flexible, and personalised
              financial solutions since 2008.
            </p>
            {/* Security badge */}
            <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 mb-5">
              <svg className="h-4 w-4 text-green-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd"/>
              </svg>
              <span className="text-xs text-gray-300 font-medium">256-bit SSL Secured</span>
            </div>
            {/* Social */}
            <div className="flex gap-2.5">
              {['L','T','F'].map(s => (
                <a key={s} href="#" aria-label={s === 'L' ? 'LinkedIn' : s === 'T' ? 'Twitter' : 'Facebook'}
                  className="w-9 h-9 rounded-xl bg-white/8 hover:bg-gold-500/20 hover:text-gold-300 flex items-center justify-center text-gray-400 transition-all duration-200 text-xs font-bold border border-white/8">
                  {s}
                </a>
              ))}
            </div>
          </div>

          {/* Columns */}
          {cols.map(col => (
            <div key={col.heading}>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">
                {col.heading}
              </h3>
              <ul className="space-y-2.5">
                {col.links.map(l => (
                  <li key={l.to}>
                    <Link to={l.to}
                      className="text-sm text-gray-400 hover:text-gold-300 transition-colors duration-200 flex items-center gap-1 group">
                      <span className="group-hover:translate-x-0.5 transition-transform duration-200">{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Contact strip */}
        <div className="py-8 border-b border-white/8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { icon: PhoneIcon,    text: '+1 (800) 555-0100',               href: 'tel:+18005550100' },
              { icon: EnvelopeIcon, text: 'info@capitalpremium.com',          href: 'mailto:info@capitalpremium.com' },
              { icon: MapPinIcon,   text: '1234 Financial District Blvd, NY', href: null },
            ].map(({ icon: Icon, text, href }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/8 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-4 w-4 text-gold-400"/>
                </div>
                {href
                  ? <a href={href} className="text-sm text-gray-400 hover:text-white transition-colors">{text}</a>
                  : <span className="text-sm text-gray-400">{text}</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom */}
        <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500">
            © {year} Capital Premium Financing Inc. All rights reserved.
          </p>
          <p className="text-xs text-gray-600 text-center">
            Licensed Private Lender · NMLS #123456 · Equal Housing Lender
          </p>
          <div className="flex gap-4">
            {[{l:'Privacy',t:'/privacy'},{l:'Terms',t:'/terms'}].map(({l,t}) => (
              <Link key={t} to={t} className="text-xs text-gray-500 hover:text-gold-300 transition-colors">{l}</Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
