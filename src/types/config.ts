export type MotionPreset = 'minimal' | 'balanced' | 'expressive';

export interface MotionSettings {
  preset: MotionPreset;
  heroAnimation: boolean;
  scrollReveal: boolean;
  pointerParallax: boolean;
  pageTransitions: boolean;
  buttonMicroInteractions: boolean;
  durationScale: number;
}

export interface HospitalAddress {
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
}

export interface HospitalConfig {
  name: string;
  shortName: string;
  legalName: string;
  tagline: string;
  description: string;
  hospitalType: string;
  registrationNumber: string;
  foundedYear: number;
  bedCount: number;
  logo: string;
  favicon: string;
  phone: string;
  emergencyPhone: string;
  whatsapp: string;
  email: string;
  workingHours: string;
  address: HospitalAddress;
  geo?: { latitude: number; longitude: number };
  googleMapsUrl?: string;
  socialLinks: SocialLinks;
}

export interface BrandingConfig {
  brandName: string;
  brandSubtext: string;
  logo: string;
  logoAlt: string;
  favicon: string;
  fallbackImage: string;
  copyrightText: string;
  builtByText?: string;
  accreditationBadge: string;
}

export interface NavLinkItem {
  label: string;
  path: string;
}

export interface NavigationConfig {
  header: NavLinkItem[];
  primaryCta: NavLinkItem;
  footerColumns: Array<{
    title: string;
    links: NavLinkItem[];
  }>;
}

export interface HeroImageItem {
  src: string;
  alt: string;
}

export interface HomepageConfig {
  hero: {
    badge: string;
    headlineLines: string[];
    subtitle: string;
    primaryCta: NavLinkItem;
    secondaryCta: NavLinkItem;
    images: HeroImageItem[];
    slideIntervalMs?: number;
    stats: Array<{ value: string; label: string }>;
  };
  sections: Array<{ id: string; enabled: boolean; order: number }>;
  highlights: {
    eyebrow: string;
    title: string;
    items: Array<{ number: string; title: string; description: string }>;
  };
  ctaBanner: {
    eyebrow: string;
    title: string;
    description: string;
    primaryLabel: string;
    secondaryLabel: string;
  };
}

export interface Accreditation {
  id: string;
  name: string;
  category: string;
  issuingAuthority: string;
  certificateNumber: string;
  issueDate: string;
  expiryDate: string;
  verificationUrl?: string;
  description: string;
  status: 'valid' | 'expiring_soon' | 'expired';
}

export interface AboutConfig {
  eyebrow: string;
  title: string;
  lead: string;
  heroImage: HeroImageItem;
  vision: string;
  mission: string;
  story: string[];
  metrics: Array<{ value: string; label: string }>;
  values: Array<{ title: string; description: string }>;
  accreditations: Accreditation[];
}

export interface DepartmentItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  headDoctorName?: string;
  image?: string;
  highlights?: string[];
}

export interface DepartmentsConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: DepartmentItem[];
}

export interface DoctorItem {
  id: string;
  departmentId: string;
  departmentName: string;
  fullName: string;
  designation: string;
  qualifications: string;
  registrationNumber: string;
  speciality: string;
  subSpeciality?: string;
  experienceYears: number;
  languages: string[];
  biography: string;
  expertise: string[];
  awards?: string[];
  consultationFee: number;
  followUpFee?: number;
  onlineConsultationFee?: number;
  timings: string;
  image?: string;
  featured?: boolean;
}

export interface DoctorsConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: DoctorItem[];
}

export interface ServiceItem {
  id: string;
  departmentId: string;
  title: string;
  category: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  discountedPrice?: number;
  isPackage?: boolean;
  featured?: boolean;
  image?: string;
}

export interface ServicesConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: ServiceItem[];
}

export interface FacilityItem {
  id: string;
  title: string;
  category: string;
  description: string;
  image?: string;
}

export interface FacilitiesConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: FacilityItem[];
}

export interface DiagnosticItem {
  id: string;
  name: string;
  category: string;
  turnaround: string;
  description: string;
  price?: number;
}

export interface DiagnosticsConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: DiagnosticItem[];
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  src: string;
  alt: string;
}

export interface GalleryConfig {
  eyebrow: string;
  title: string;
  description: string;
  categories: string[];
  items: GalleryItem[];
}

export interface TestimonialItem {
  id: string;
  patientName: string;
  departmentName: string;
  rating: number;
  comment: string;
  treatmentDate: string;
}

export interface TestimonialsConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: TestimonialItem[];
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface FaqConfig {
  eyebrow: string;
  title: string;
  description: string;
  items: FaqItem[];
}

export interface ContactConfig {
  eyebrow: string;
  title: string;
  description: string;
  appointmentNote: string;
  whatsappDefaultMessage: string;
  externalFormUrl?: string;
  visitingHours: string;
  opdHours: string;
  emergencyNote: string;
}

export interface PatientInfoConfig {
  eyebrow: string;
  title: string;
  description: string;
  sections: Array<{
    title: string;
    items: string[];
  }>;
}

export interface LegalDocument {
  title: string;
  lastUpdated: string;
  sections: Array<{ heading: string; body: string }>;
}

export interface LegalConfig {
  privacy: LegalDocument;
  terms: LegalDocument;
}

export interface SeoConfig {
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  ogImage: string;
  twitterHandle?: string;
  locale: string;
  pages: Record<string, { title: string; description: string }>;
}

export interface ThemeConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
  borderRadius: string;
  fontHeading: string;
  fontBody: string;
  motionSettings: MotionSettings;
}

export interface SiteConfig {
  hospital: HospitalConfig;
  branding: BrandingConfig;
  navigation: NavigationConfig;
  homepage: HomepageConfig;
  about: AboutConfig;
  departments: DepartmentsConfig;
  doctors: DoctorsConfig;
  services: ServicesConfig;
  facilities: FacilitiesConfig;
  diagnostics: DiagnosticsConfig;
  gallery: GalleryConfig;
  testimonials: TestimonialsConfig;
  faq: FaqConfig;
  contact: ContactConfig;
  patientInfo: PatientInfoConfig;
  legal: LegalConfig;
  seo: SeoConfig;
  theme: ThemeConfig;
}
