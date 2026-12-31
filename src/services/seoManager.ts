import type { SiteConfig } from '../types/config';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (!content) return;
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  if (!url) return;
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setStructuredData(id: string, data: Record<string, unknown>): void {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applySeoForRoute(config: SiteConfig, pathname: string): void {
  const pageSeo = config.seo.pages[pathname];
  const title = pageSeo?.title || config.seo.defaultTitle || config.hospital.name;
  const description = pageSeo?.description || config.seo.defaultDescription || config.hospital.description;
  const baseUrl = config.seo.siteUrl?.replace(/\/$/, '') || '';
  const canonicalUrl = baseUrl ? `${baseUrl}${pathname}` : '';

  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:type', 'website');
  setMetaTag('property', 'og:locale', config.seo.locale || 'en_IN');
  if (config.seo.ogImage) setMetaTag('property', 'og:image', config.seo.ogImage);
  if (canonicalUrl) {
    setMetaTag('property', 'og:url', canonicalUrl);
    setCanonical(canonicalUrl);
  }
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  if (config.seo.twitterHandle) {
    setMetaTag('name', 'twitter:site', config.seo.twitterHandle);
  }

  // Hospital / MedicalOrganization schema
  setStructuredData('ld-hospital', {
    '@context': 'https://schema.org',
    '@type': 'Hospital',
    name: config.hospital.name,
    description: config.hospital.description,
    url: baseUrl || undefined,
    telephone: config.hospital.phone,
    email: config.hospital.email,
    image: config.seo.ogImage || undefined,
    medicalSpecialty: config.departments.items.map((d) => d.name),
    address: {
      '@type': 'PostalAddress',
      streetAddress: config.hospital.address.street,
      addressLocality: config.hospital.address.city,
      addressRegion: config.hospital.address.state,
      postalCode: config.hospital.address.postalCode,
      addressCountry: config.hospital.address.country,
    },
    ...(config.hospital.geo
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: config.hospital.geo.latitude,
            longitude: config.hospital.geo.longitude,
          },
        }
      : {}),
  });

  // Physician schema on Doctors page
  if (pathname === '/doctors' && config.doctors.items.length > 0) {
    setStructuredData('ld-physicians', {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: config.doctors.items.map((doc, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Physician',
          name: doc.fullName,
          medicalSpecialty: doc.speciality,
          description: doc.biography,
          image: doc.image,
        },
      })),
    });
  }

  // Breadcrumb schema
  const segments = pathname.split('/').filter(Boolean);
  setStructuredData('ld-breadcrumb', {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: baseUrl ? `${baseUrl}/` : '/',
      },
      ...segments.map((seg, i) => ({
        '@type': 'ListItem',
        position: i + 2,
        name: seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        item: baseUrl ? `${baseUrl}/${segments.slice(0, i + 1).join('/')}` : `/${segments.slice(0, i + 1).join('/')}`,
      })),
    ],
  });
}

export function applyThemeTokens(config: SiteConfig): void {
  const t = config.theme;
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', t.primaryColor);
  root.style.setProperty('--brand-secondary', t.secondaryColor);
  root.style.setProperty('--brand-accent', t.accentColor);
  root.style.setProperty('--brand-bg', t.backgroundColor);
  root.style.setProperty('--brand-surface', t.surfaceColor);
  root.style.setProperty('--brand-text', t.textColor);
  root.style.setProperty('--brand-muted', t.mutedTextColor);
  root.style.setProperty('--brand-border', t.borderColor);
  root.style.setProperty('--brand-radius', t.borderRadius);
  root.style.setProperty('--font-heading', t.fontHeading);
  root.style.setProperty('--font-body', t.fontBody);
}
