import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadSiteConfig } from '../services/configLoader';
import { applyThemeTokens } from '../services/seoManager';
import type { SiteConfig } from '../types/config';

interface SiteConfigContextValue {
  config: SiteConfig | null;
  loading: boolean;
}

const SiteConfigContext = createContext<SiteConfigContextValue>({
  config: null,
  loading: true,
});

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadSiteConfig()
      .then((loaded) => {
        if (!active) return;
        applyThemeTokens(loaded);
        setConfig(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SiteConfigContext.Provider value={{ config, loading }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfigContextValue {
  return useContext(SiteConfigContext);
}
