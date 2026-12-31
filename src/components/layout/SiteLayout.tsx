import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { applySeoForRoute } from '../../services/seoManager';
import type { SiteConfig } from '../../types/config';
import Header from '../navigation/Header';
import Footer from './Footer';
import { MOTION_EASE } from '../animations/motion';

interface SiteLayoutProps {
  config: SiteConfig;
  children: ReactNode;
}

export default function SiteLayout({ config, children }: SiteLayoutProps) {
  const { pathname } = useLocation();
  const enableTransitions = config.theme.motionSettings.pageTransitions;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    applySeoForRoute(config, pathname);
  }, [config, pathname]);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--brand-bg)', color: 'var(--brand-text)' }}>
      <Header config={config} />
      <motion.main
        key={pathname}
        initial={enableTransitions ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: MOTION_EASE.editorial }}
        className="flex-1"
      >
        {children}
      </motion.main>
      <Footer config={config} />
    </div>
  );
}
