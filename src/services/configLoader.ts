import type {
  AboutConfig,
  BrandingConfig,
  ContactConfig,
  DepartmentsConfig,
  DiagnosticsConfig,
  DoctorsConfig,
  FacilitiesConfig,
  FaqConfig,
  GalleryConfig,
  HomepageConfig,
  HospitalConfig,
  LegalConfig,
  NavigationConfig,
  PatientInfoConfig,
  SeoConfig,
  ServicesConfig,
  SiteConfig,
  TestimonialsConfig,
  ThemeConfig,
} from '../types/config';

const DEFAULT_FALLBACK_IMAGE = '/resources/icons/placeholder.svg';

const FALLBACK_CONFIG: SiteConfig = {
  hospital: {
    name: 'Hospital Name',
    shortName: 'Hospital',
    legalName: 'Hospital Healthcare Pvt. Ltd.',
    tagline: 'Advanced Healthcare with Compassion',
    description: 'Providing trusted, evidence-based healthcare services.',
    hospitalType: 'Multispeciality Care',
    registrationNumber: '',
    foundedYear: 2011,
    bedCount: 200,
    logo: '/resources/logo/logo.svg',
    favicon: '/resources/logo/favicon.svg',
    phone: '+91 80 4123 9000',
    emergencyPhone: '+91 80 4123 9108',
    whatsapp: '+918041239000',
    email: 'info@example.com',
    workingHours: 'Open 24×7',
    address: {
      street: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '',
    },
    socialLinks: {},
  },
  branding: {
    brandName: 'Hospital',
    brandSubtext: 'Healthcare',
    logo: '/resources/logo/logo.svg',
    logoAlt: 'Hospital logo',
    favicon: '/resources/logo/favicon.svg',
    fallbackImage: DEFAULT_FALLBACK_IMAGE,
    copyrightText: '© 2026 Hospital. All rights reserved.',
    builtByText: 'Built By BWT',
    accreditationBadge: 'Accredited Healthcare',
  },
  navigation: {
    header: [{ label: 'Home', path: '/' }, { label: 'Contact', path: '/contact' }],
    primaryCta: { label: 'Appointment Enquiry', path: '/appointment' },
    footerColumns: [],
  },
  homepage: {
    hero: {
      badge: 'Accredited Healthcare',
      headlineLines: ['Compassionate Care,', 'Every Single Day.'],
      subtitle: 'Trusted multispeciality healthcare.',
      primaryCta: { label: 'Appointment Enquiry', path: '/appointment' },
      secondaryCta: { label: 'Explore Departments', path: '/departments' },
      images: [{ src: DEFAULT_FALLBACK_IMAGE, alt: 'Hospital campus' }],
      stats: [],
    },
    sections: [],
    highlights: { eyebrow: 'Overview', title: 'Why Choose Us', items: [] },
    ctaBanner: {
      eyebrow: 'Contact',
      title: 'Need assistance?',
      description: 'Reach our front desk directly.',
      primaryLabel: 'Enquire on WhatsApp',
      secondaryLabel: 'Contact Details',
    },
  },
  about: {
    eyebrow: 'About',
    title: 'About Our Hospital',
    lead: '',
    heroImage: { src: DEFAULT_FALLBACK_IMAGE, alt: 'Hospital' },
    vision: '',
    mission: '',
    story: [],
    metrics: [],
    values: [],
    accreditations: [],
  },
  departments: { eyebrow: 'Departments', title: 'Departments', description: '', items: [] },
  doctors: { eyebrow: 'Doctors', title: 'Our Specialists', description: '', items: [] },
  services: { eyebrow: 'Services', title: 'Medical Services', description: '', items: [] },
  facilities: { eyebrow: 'Facilities', title: 'Hospital Facilities', description: '', items: [] },
  diagnostics: { eyebrow: 'Diagnostics', title: 'Diagnostic Services', description: '', items: [] },
  gallery: { eyebrow: 'Gallery', title: 'Gallery', description: '', categories: ['All'], items: [] },
  testimonials: { eyebrow: 'Testimonials', title: 'Patient Stories', description: '', items: [] },
  faq: { eyebrow: 'FAQs', title: 'Frequently Asked Questions', description: '', items: [] },
  contact: {
    eyebrow: 'Contact',
    title: 'Contact Us',
    description: '',
    appointmentNote: 'Enquiries are redirected to WhatsApp, phone, or email.',
    whatsappDefaultMessage: 'Hello, I would like to enquire about an appointment.',
    visitingHours: '',
    opdHours: '',
    emergencyNote: '24×7 Emergency',
  },
  patientInfo: { eyebrow: 'Patient Guide', title: 'Patient Information', description: '', sections: [] },
  legal: {
    privacy: { title: 'Privacy Policy', lastUpdated: '2026', sections: [] },
    terms: { title: 'Terms & Conditions', lastUpdated: '2026', sections: [] },
  },
  seo: {
    siteUrl: '',
    defaultTitle: 'Hospital Website',
    defaultDescription: 'Trusted multispeciality healthcare.',
    ogImage: DEFAULT_FALLBACK_IMAGE,
    locale: 'en_IN',
    pages: {},
  },
  theme: {
    primaryColor: '#0F766E',
    secondaryColor: '#0E7490',
    accentColor: '#0EA5E9',
    backgroundColor: '#F8FAFC',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    mutedTextColor: '#475569',
    borderColor: '#E2E8F0',
    borderRadius: '14px',
    fontHeading: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontBody: "'Inter', system-ui, sans-serif",
    motionSettings: {
      preset: 'balanced',
      heroAnimation: true,
      scrollReveal: true,
      pointerParallax: true,
      pageTransitions: true,
      buttonMicroInteractions: true,
      durationScale: 1,
    },
  },
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function fetchJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(path, {
      headers: { Accept: 'application/json' },
      cache: 'no-cache',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json: unknown = await res.json();
    if (!isObject(json)) {
      return fallback;
    }
    if (isObject(fallback)) {
      return { ...fallback, ...json } as T;
    }
    return json as T;
  } catch (err) {
    console.warn(`[configLoader] Falling back for ${path}:`, err);
    return fallback;
  }
}

export async function loadSiteConfig(): Promise<SiteConfig> {
  const [
    hospital,
    branding,
    navigation,
    homepage,
    about,
    departments,
    doctors,
    services,
    facilities,
    diagnostics,
    gallery,
    testimonials,
    faq,
    contact,
    patientInfo,
    legal,
    seo,
    theme,
  ] = await Promise.all([
    fetchJson<HospitalConfig>('/config/hospital.json', FALLBACK_CONFIG.hospital),
    fetchJson<BrandingConfig>('/config/branding.json', FALLBACK_CONFIG.branding),
    fetchJson<NavigationConfig>('/config/navigation.json', FALLBACK_CONFIG.navigation),
    fetchJson<HomepageConfig>('/config/homepage.json', FALLBACK_CONFIG.homepage),
    fetchJson<AboutConfig>('/config/about.json', FALLBACK_CONFIG.about),
    fetchJson<DepartmentsConfig>('/config/departments.json', FALLBACK_CONFIG.departments),
    fetchJson<DoctorsConfig>('/config/doctors.json', FALLBACK_CONFIG.doctors),
    fetchJson<ServicesConfig>('/config/services.json', FALLBACK_CONFIG.services),
    fetchJson<FacilitiesConfig>('/config/facilities.json', FALLBACK_CONFIG.facilities),
    fetchJson<DiagnosticsConfig>('/config/diagnostics.json', FALLBACK_CONFIG.diagnostics),
    fetchJson<GalleryConfig>('/config/gallery.json', FALLBACK_CONFIG.gallery),
    fetchJson<TestimonialsConfig>('/config/testimonials.json', FALLBACK_CONFIG.testimonials),
    fetchJson<FaqConfig>('/config/faq.json', FALLBACK_CONFIG.faq),
    fetchJson<ContactConfig>('/config/contact.json', FALLBACK_CONFIG.contact),
    fetchJson<PatientInfoConfig>('/config/patient-info.json', FALLBACK_CONFIG.patientInfo),
    fetchJson<LegalConfig>('/config/legal.json', FALLBACK_CONFIG.legal),
    fetchJson<SeoConfig>('/config/seo.json', FALLBACK_CONFIG.seo),
    fetchJson<ThemeConfig>('/config/theme.json', FALLBACK_CONFIG.theme),
  ]);

  return {
    hospital,
    branding,
    navigation,
    homepage,
    about,
    departments,
    doctors,
    services,
    facilities,
    diagnostics,
    gallery,
    testimonials,
    faq,
    contact,
    patientInfo,
    legal,
    seo: {
      ...FALLBACK_CONFIG.seo,
      ...seo,
      pages: isObject(seo.pages) ? seo.pages : {},
    },
    theme: {
      ...FALLBACK_CONFIG.theme,
      ...theme,
      motionSettings: {
        ...FALLBACK_CONFIG.theme.motionSettings,
        ...(isObject(theme.motionSettings) ? theme.motionSettings : {}),
      },
    },
  };
}
