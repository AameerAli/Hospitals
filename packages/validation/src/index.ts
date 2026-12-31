import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(6).max(200),
  tenantSlug: z.string().max(100).optional(),
});

export const createTenantSchema = z.object({
  name: z.string().min(2).max(160),
  legalName: z.string().max(200).optional().default(''),
  slug: z.string().min(2).max(60).regex(/^[a-z0-9-]+$/),
  subdomain: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  primaryDomain: z.string().max(200).nullable().optional(),
  tagline: z.string().max(240).optional().default(''),
  description: z.string().max(2000).optional().default(''),
  registrationNumber: z.string().max(100).optional().default(''),
  planId: z.string().min(1),
  status: z.enum(['pending', 'active', 'trial', 'suspended', 'expired', 'cancelled']).optional().default('active'),
  timezone: z.string().max(64).optional().default('Asia/Kolkata'),
  currency: z.string().max(8).optional().default('INR'),
  phone: z.string().max(40).optional().default(''),
  emergencyPhone: z.string().max(40).optional().default(''),
  email: z.string().email().optional().or(z.literal('')).default(''),
  address: z.string().max(500).optional().default(''),
  city: z.string().max(100).optional().default(''),
  state: z.string().max(100).optional().default(''),
  pincode: z.string().max(20).optional().default(''),
  adminEmail: z.string().email().optional(),
  adminName: z.string().min(2).max(120).optional(),
  adminPassword: z.string().min(8).max(200).optional(),
});

export const updateTenantSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  legalName: z.string().max(200).optional(),
  tagline: z.string().max(240).optional(),
  description: z.string().max(3000).optional(),
  registrationNumber: z.string().max(100).optional(),
  primaryDomain: z.string().max(200).nullable().optional(),
  status: z.enum(['pending', 'active', 'trial', 'suspended', 'expired', 'cancelled']).optional(),
  planId: z.string().optional(),
  timezone: z.string().max(64).optional(),
  currency: z.string().max(8).optional(),
  approvalMode: z.enum(['direct', 'approval_required', 'hybrid']).optional(),
  storageQuotaMb: z.number().int().min(50).max(1000000).optional(),
  showPricesPublicly: z.boolean().optional(),
  phone: z.string().max(40).optional(),
  emergencyPhone: z.string().max(40).optional(),
  email: z.string().max(200).optional(),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  pincode: z.string().max(20).optional(),
  workingHours: z.string().max(200).optional(),
  logoUrl: z.string().max(500).nullable().optional(),
  faviconUrl: z.string().max(500).nullable().optional(),
  vision: z.string().max(2000).optional(),
  mission: z.string().max(2000).optional(),
  foundedYear: z.number().int().min(1800).max(2100).nullable().optional(),
  bedCount: z.number().int().min(1).max(20000).nullable().optional(),
  displayName: z.string().max(160).optional(),
  hospitalType: z.string().max(100).optional(),
  websiteUrl: z.string().max(500).nullable().optional(),
  googleMapsUrl: z.string().max(500).nullable().optional(),
  heroBannerUrl: z.string().max(500).nullable().optional(),
  emergencyServicesInfo: z.string().max(2000).optional(),
  facilities: z.array(z.string().max(120)).max(50).optional(),
  infrastructure: z.array(z.string().max(120)).max(50).optional(),
  insuranceInfo: z.string().max(2000).optional(),
  expectedVersion: z.number().int().min(1).optional(),
  socialLinks: z.record(z.string()).optional(),
  seoDefaults: z.object({
    metaTitle: z.string().max(160),
    metaDescription: z.string().max(320),
    keywords: z.array(z.string().max(60)).max(30),
    ogImageUrl: z.string().max(500).nullable().optional(),
  }).optional(),
  changeReason: z.string().max(500).optional(),
});

export const supervisorDisableSchema = z.object({
  reason: z.string().min(3, 'A clear reason is required to disable a supervisor').max(500),
});

export const supervisorReactivateSchema = z.object({
  reason: z.string().min(2).max(500).optional().default('Reactivated by Hospital Admin'),
});

export const supervisorReplaceSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(200),
  phone: z.string().max(40).nullable().optional(),
  password: z.string().min(8).max(200).optional(),
  reason: z.string().min(3).max(500).default('Replaced supervisor position'),
});

export const assignSupervisorSchema = z.object({
  slot: z.union([z.literal(1), z.literal(2)]),
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(200),
  phone: z.string().max(40).nullable().optional(),
  password: z.string().min(8).max(200).optional(),
  permissions: z.array(z.string()).optional(),
  reason: z.string().max(500).optional().default('Supervisor assignment'),
});

export const updateUserPermissionsSchema = z.object({
  permissions: z.array(z.string()),
  status: z.enum(['active', 'invited', 'suspended']).optional(),
  reason: z.string().max(500).optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().max(120).optional(),
  description: z.string().max(2000).optional().default(''),
  icon: z.string().max(60).optional().default('Stethoscope'),
  headDoctorName: z.string().max(120).nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0),
  isActive: z.boolean().optional().default(true),
  changeReason: z.string().max(500).optional(),
});

export const createDoctorSchema = z.object({
  departmentId: z.string().nullable().optional(),
  fullName: z.string().min(2).max(160),
  designation: z.string().min(2).max(160),
  qualifications: z.string().min(2).max(300),
  registrationNumber: z.string().max(100).optional().default(''),
  speciality: z.string().min(2).max(120),
  subSpeciality: z.string().max(120).optional().default(''),
  experienceYears: z.number().int().min(0).max(80).default(0),
  languages: z.array(z.string().max(40)).optional().default(['English', 'Hindi']),
  biography: z.string().max(5000).optional().default(''),
  expertise: z.array(z.string().max(120)).optional().default([]),
  awards: z.array(z.string().max(200)).optional().default([]),
  publications: z.array(z.string().max(300)).optional().default([]),
  profileImageUrl: z.string().max(500).nullable().optional(),
  consultationFee: z.number().min(0).max(1000000),
  followUpFee: z.number().min(0).max(1000000).optional().default(0),
  onlineConsultationFee: z.number().min(0).max(1000000).optional().default(0),
  consultationDurationMinutes: z.number().int().min(5).max(180).optional().default(20),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  changeReason: z.string().max(500).optional(),
});

export const updateDoctorSchema = createDoctorSchema.partial();

export const doctorScheduleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  breakStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  breakEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  slotDurationMinutes: z.number().int().min(10).max(120).default(20),
  consultationType: z.enum(['in_person', 'online', 'both']).default('both'),
  isActive: z.boolean().default(true),
});

export const createServiceSchema = z.object({
  departmentId: z.string().nullable().optional(),
  title: z.string().min(2).max(160),
  category: z.string().min(2).max(100),
  description: z.string().max(3000).optional().default(''),
  procedureDetails: z.string().max(3000).optional().default(''),
  preparationInstructions: z.string().max(2000).optional().default(''),
  durationMinutes: z.number().int().min(5).max(1440).optional().default(30),
  basePrice: z.number().min(0).max(10000000).nullable().optional(),
  discountedPrice: z.number().min(0).max(10000000).nullable().optional(),
  priceRangeText: z.string().max(120).nullable().optional(),
  priceOnRequest: z.boolean().optional().default(false),
  showPricePublicly: z.boolean().optional().default(true),
  imageUrl: z.string().max(500).nullable().optional(),
  isPackage: z.boolean().optional().default(false),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  changeReason: z.string().max(500).optional(),
});

export const updateServiceSchema = createServiceSchema.partial();

export const createCertificateSchema = z.object({
  name: z.string().min(2).max(200),
  category: z.enum(['NABH', 'NABL', 'ISO', 'Government', 'License', 'Award', 'Other']),
  issuingAuthority: z.string().min(2).max(200),
  certificateNumber: z.string().min(1).max(120),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  documentUrl: z.string().max(500).nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  verificationUrl: z.string().max(500).nullable().optional(),
  description: z.string().max(2000).optional().default(''),
  changeReason: z.string().max(500).optional(),
});

export const updateCertificateSchema = createCertificateSchema.partial();

export const createAppointmentSchema = z.object({
  departmentId: z.string().nullable().optional(),
  doctorId: z.string().min(1),
  consultationType: z.enum(['in_person', 'online']).default('in_person'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotTime: z.string().regex(/^\d{2}:\d{2}$/),
  patientName: z.string().min(2).max(160),
  patientEmail: z.string().email().max(200),
  patientPhone: z.string().min(7).max(24),
  patientAge: z.number().int().min(0).max(130).nullable().optional(),
  patientGender: z.string().max(30).nullable().optional(),
  reason: z.string().max(1000).optional().default(''),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'rescheduled', 'no_show']),
  notes: z.string().max(1000).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  slotTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export const themeConfigSchema = z.object({
  presetName: z.string().min(1).max(80).default('Clinical Calm'),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  surfaceColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fontHeading: z.string().max(100).default('Plus Jakarta Sans'),
  fontBody: z.string().max(100).default('Inter'),
  borderRadius: z.string().max(20).default('12px'),
  colorMode: z.enum(['light', 'dark', 'system']).default('light'),
  animationIntensity: z.enum(['subtle', 'balanced', 'dynamic', 'reduced']).default('balanced'),
  heroLayout: z.enum(['split', 'centered', 'immersive']).default('split'),
  headerStyle: z.enum(['clean', 'floating', 'bordered']).default('clean'),
  sectionOrder: z.array(z.string()).default(['hero', 'stats', 'departments', 'doctors', 'services', 'certificates', 'testimonials', 'faqs', 'cta']),
  customCss: z.string().max(5000).optional().default(''),
  motionSettings: z.object({
    preset: z.enum(['minimal', 'balanced', 'expressive']).default('balanced'),
    heroAnimation: z.boolean().default(true),
    scrollReveal: z.boolean().default(true),
    pointerParallax: z.boolean().default(true),
    pageTransitions: z.boolean().default(true),
    buttonMicroInteractions: z.boolean().default(true),
    durationScale: z.number().min(0.4).max(1.8).default(1),
  }).optional(),
  publish: z.boolean().optional().default(true),
  changeReason: z.string().max(500).optional(),
});

export const contentPageSchema = z.object({
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-/]+$/),
  title: z.string().min(1).max(200),
  subtitle: z.string().max(400).optional().default(''),
  pageType: z.string().max(60).optional().default('standard'),
  body: z.string().max(50000).optional().default(''),
  sections: z.array(z.record(z.unknown())).optional().default([]),
  seoTitle: z.string().max(160).optional().default(''),
  seoDescription: z.string().max(320).optional().default(''),
  isPublished: z.boolean().optional().default(true),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0),
  changeReason: z.string().max(500).optional(),
});

export const testimonialSchema = z.object({
  patientName: z.string().min(2).max(120),
  departmentName: z.string().max(120).optional().default('General Care'),
  rating: z.number().int().min(1).max(5).default(5),
  comment: z.string().min(5).max(2000),
  treatmentDate: z.string().nullable().optional(),
  isVerified: z.boolean().optional().default(true),
  isPublished: z.boolean().optional().default(true),
});

export const faqSchema = z.object({
  category: z.string().min(1).max(80).default('General'),
  question: z.string().min(4).max(300),
  answer: z.string().min(4).max(3000),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0),
  isPublished: z.boolean().optional().default(true),
});

export const blogArticleSchema = z.object({
  title: z.string().min(3).max(240),
  slug: z.string().max(240).optional(),
  excerpt: z.string().max(600).optional().default(''),
  body: z.string().min(10).max(50000),
  category: z.string().max(80).optional().default('Health Tips'),
  authorName: z.string().max(120).optional().default('Medical Editorial Team'),
  coverImageUrl: z.string().max(500).nullable().optional(),
  readTimeMinutes: z.number().int().min(1).max(120).optional().default(4),
  isPublished: z.boolean().optional().default(true),
});

export const reviewApprovalSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().max(1000).optional().default(''),
});

export const restoreAuditSchema = z.object({
  reason: z.string().min(2).max(500).default('Restored previous version'),
  fields: z.array(z.string()).optional(),
});

export const subscriptionPlanSchema = z.object({
  code: z.string().min(2).max(40).regex(/^[a-z0-9_-]+$/),
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional().default(''),
  priceMonthlyInr: z.number().min(0).max(10000000),
  priceYearlyInr: z.number().min(0).max(100000000),
  storageQuotaMb: z.number().int().min(50).max(1000000),
  maxDoctors: z.number().int().min(1).max(10000),
  maxServices: z.number().int().min(1).max(10000),
  maxStaff: z.number().int().min(1).max(10000),
  customDomainEnabled: z.boolean().default(false),
  appointmentsEnabled: z.boolean().default(true),
  analyticsEnabled: z.boolean().default(false),
  approvalWorkflowEnabled: z.boolean().default(true),
  isActive: z.boolean().default(true),
});
