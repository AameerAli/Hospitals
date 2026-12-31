import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Menu, Phone, X } from 'lucide-react';
import type { SiteConfig } from '../../types/config';
import { handleImageError, resolveImageSrc } from '../../services/imageLoader';
import { MOTION_EASE } from '../animations/motion';

export default function Header({ config }: { config: SiteConfig }) {
  const { hospital, branding, navigation } = config;
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 shrink-0" onClick={() => setOpen(false)}>
          <img
            src={resolveImageSrc(branding.logo, hospital.logo)}
            alt={branding.logoAlt || hospital.name}
            onError={(e) => handleImageError(e, '/resources/logo/logo.svg')}
            className="h-10 w-10 rounded-xl object-contain"
          />
          <div>
            <div className="font-extrabold text-base leading-tight text-slate-950">
              {branding.brandName}
            </div>
            <div className="text-[11px] font-medium text-slate-500 leading-tight">
              {branding.brandSubtext}
            </div>
          </div>
        </Link>

        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600" aria-label="Main navigation">
          {navigation.header.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `transition hover:text-slate-950 ${
                  isActive ? 'text-slate-950 font-semibold' : ''
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-2.5 shrink-0">
          {hospital.emergencyPhone && (
            <a
              href={`tel:${hospital.emergencyPhone}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition"
            >
              <Phone className="h-3.5 w-3.5" /> 24×7: {hospital.emergencyPhone}
            </a>
          )}
          <Link
            to={navigation.primaryCta.path}
            className="brand-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
          >
            <CalendarCheck className="h-4 w-4" />
            {navigation.primaryCta.label}
          </Link>
        </div>

        <button
          type="button"
          className="xl:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: MOTION_EASE.editorial }}
            className="xl:hidden overflow-hidden border-t border-slate-200 bg-white"
          >
            <div className="px-4 py-4 space-y-1">
              {navigation.header.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      isActive ? 'bg-teal-50 text-teal-800 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="pt-3 mt-2 border-t border-slate-100 flex flex-col gap-2">
                {hospital.emergencyPhone && (
                  <a
                    href={`tel:${hospital.emergencyPhone}`}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                  >
                    <Phone className="h-3.5 w-3.5" /> Emergency: {hospital.emergencyPhone}
                  </a>
                )}
                <Link
                  to={navigation.primaryCta.path}
                  onClick={() => setOpen(false)}
                  className="brand-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {navigation.primaryCta.label}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
