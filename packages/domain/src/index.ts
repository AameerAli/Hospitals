// HospitalOS Domain Layer - Pure types, enums, RBAC permissions, and domain errors

export type Role =
  | 'platform_super_admin'
  | 'hospital_admin'
  | 'supervisor_1'
  | 'supervisor_2'
  | 'doctor'
  | 'receptionist'
  | 'content_manager';

export type SupervisorSlot = 1 | 2;

export type TenantStatus =
  | 'pending'
  | 'active'
  | 'trial'
  | 'suspended'
  | 'expired'
  | 'cancelled';

export type ApprovalMode = 'direct' | 'approval_required' | 'hybrid';

export type ApprovalStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'published';

export type AuditActionType =
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'publish'
  | 'unpublish'
  | 'approve'
  | 'reject'
  | 'submit'
  | 'suspend'
  | 'activate'
  | 'assign_supervisor'
  | 'replace_supervisor'
  | 'login'
  | 'login_failed'
  | 'logout'
  | 'permission_change'
  | 'export'
  | 'migrate';

export type PermissionKey =
  | 'hospital.view'
  | 'hospital.edit'
  | 'content.view'
  | 'content.edit'
  | 'content.publish'
  | 'doctors.view'
  | 'doctors.edit'
  | 'departments.view'
  | 'departments.edit'
  | 'services.view'
  | 'services.edit'
  | 'pricing.view'
  | 'pricing.edit'
  | 'availability.edit'
  | 'appointments.view'
  | 'appointments.manage'
  | 'certificates.view'
  | 'certificates.edit'
  | 'gallery.view'
  | 'gallery.edit'
  | 'testimonials.edit'
  | 'blog.edit'
  | 'faqs.edit'
  | 'seo.edit'
  | 'theme.view'
  | 'theme.edit'
  | 'theme.publish'
  | 'media.upload'
  | 'media.delete'
  | 'staff.manage'
  | 'supervisors.manage'
  | 'approvals.review'
  | 'audit.view'
  | 'audit.restore'
  | 'subscription.manage'
  | 'platform.manage';

export const SENSITIVE_MODULES = new Set([
  'hospital_profile',
  'doctor_registration',
  'pricing',
  'certificates',
  'legal',
  'contact',
  'theme',
]);

export const DEFAULT_SUPERVISOR_PERMISSIONS: PermissionKey[] = [
  'hospital.view',
  'hospital.edit',
  'content.view',
  'content.edit',
  'doctors.view',
  'doctors.edit',
  'departments.view',
  'departments.edit',
  'services.view',
  'services.edit',
  'pricing.view',
  'availability.edit',
  'appointments.view',
  'certificates.view',
  'certificates.edit',
  'gallery.view',
  'gallery.edit',
  'testimonials.edit',
  'blog.edit',
  'faqs.edit',
  'seo.edit',
  'theme.view',
  'media.upload',
  'audit.view',
];

export const FORBIDDEN_SUPERVISOR_PERMISSIONS: PermissionKey[] = [
  'staff.manage',
  'supervisors.manage',
  'approvals.review',
  'audit.restore',
  'subscription.manage',
  'platform.manage',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, PermissionKey[]> = {
  platform_super_admin: [
    'hospital.view', 'hospital.edit', 'content.view', 'content.edit', 'content.publish',
    'doctors.view', 'doctors.edit', 'departments.view', 'departments.edit',
    'services.view', 'services.edit', 'pricing.view', 'pricing.edit',
    'availability.edit', 'appointments.view', 'appointments.manage',
    'certificates.view', 'certificates.edit', 'gallery.view', 'gallery.edit',
    'testimonials.edit', 'blog.edit', 'faqs.edit', 'seo.edit',
    'theme.view', 'theme.edit', 'theme.publish',
    'media.upload', 'media.delete',
    'staff.manage', 'supervisors.manage', 'approvals.review',
    'audit.view', 'audit.restore', 'subscription.manage', 'platform.manage',
  ],
  hospital_admin: [
    'hospital.view', 'hospital.edit', 'content.view', 'content.edit', 'content.publish',
    'doctors.view', 'doctors.edit', 'departments.view', 'departments.edit',
    'services.view', 'services.edit', 'pricing.view', 'pricing.edit',
    'availability.edit', 'appointments.view', 'appointments.manage',
    'certificates.view', 'certificates.edit', 'gallery.view', 'gallery.edit',
    'testimonials.edit', 'blog.edit', 'faqs.edit', 'seo.edit',
    'theme.view', 'theme.edit', 'theme.publish',
    'media.upload', 'media.delete',
    'staff.manage', 'supervisors.manage', 'approvals.review',
    'audit.view', 'audit.restore',
  ],
  supervisor_1: DEFAULT_SUPERVISOR_PERMISSIONS,
  supervisor_2: DEFAULT_SUPERVISOR_PERMISSIONS,
  doctor: [
    'hospital.view', 'doctors.view', 'departments.view', 'services.view',
    'availability.edit', 'appointments.view', 'appointments.manage',
    'certificates.view', 'gallery.view',
  ],
  receptionist: [
    'hospital.view', 'doctors.view', 'departments.view', 'services.view',
    'pricing.view', 'appointments.view', 'appointments.manage',
  ],
  content_manager: [
    'hospital.view', 'content.view', 'content.edit', 'gallery.view',
    'gallery.edit', 'testimonials.edit', 'blog.edit', 'faqs.edit',
    'seo.edit', 'media.upload',
  ],
};

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  priceMonthlyInr: number;
  priceYearlyInr: number;
  storageQuotaMb: number;
  maxDoctors: number;
  maxServices: number;
  maxStaff: number;
  customDomainEnabled: boolean;
  appointmentsEnabled: boolean;
  analyticsEnabled: boolean;
  approvalWorkflowEnabled: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  legalName: string;
  tagline: string;
  description: string;
  registrationNumber: string;
  primaryDomain: string | null;
  subdomain: string;
  status: TenantStatus;
  planId: string;
  timezone: string;
  currency: string;
  approvalMode: ApprovalMode;
  storageQuotaMb: number;
  showPricesPublicly: boolean;
  phone: string;
  emergencyPhone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  workingHours: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  socialLinks: Record<string, string>;
  seoDefaults: {
    metaTitle: string;
    metaDescription: string;
    keywords: string[];
    ogImageUrl?: string | null;
  };
  vision: string;
  mission: string;
  foundedYear: number | null;
  bedCount: number | null;
  displayName?: string;
  hospitalType?: string;
  websiteUrl?: string | null;
  googleMapsUrl?: string | null;
  heroBannerUrl?: string | null;
  emergencyServicesInfo?: string;
  facilities?: string[];
  infrastructure?: string[];
  insuranceInfo?: string;
  versionNumber?: number;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  tenantId: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  supervisorSlot: SupervisorSlot | null;
  permissions: PermissionKey[];
  status: 'active' | 'invited' | 'suspended' | 'disabled';
  disabledReason?: string | null;
  disabledAt?: string | null;
  disabledBy?: string | null;
  tokenVersion?: number;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  headDoctorName: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Doctor {
  id: string;
  tenantId: string;
  departmentId: string | null;
  fullName: string;
  slug: string;
  designation: string;
  qualifications: string;
  registrationNumber: string;
  speciality: string;
  subSpeciality: string;
  experienceYears: number;
  languages: string[];
  biography: string;
  expertise: string[];
  awards: string[];
  publications: string[];
  profileImageUrl: string | null;
  consultationFee: number;
  followUpFee: number;
  onlineConsultationFee: number;
  consultationDurationMinutes: number;
  isFeatured: boolean;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorSchedule {
  id: string;
  tenantId: string;
  doctorId: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  breakStart: string | null;
  breakEnd: string | null;
  slotDurationMinutes: number;
  consultationType: 'in_person' | 'online' | 'both';
  isActive: boolean;
}

export interface MedicalService {
  id: string;
  tenantId: string;
  departmentId: string | null;
  title: string;
  slug: string;
  category: string;
  description: string;
  procedureDetails: string;
  preparationInstructions: string;
  durationMinutes: number;
  basePrice: number | null;
  discountedPrice: number | null;
  priceRangeText: string | null;
  priceOnRequest: boolean;
  showPricePublicly: boolean;
  imageUrl: string | null;
  isPackage: boolean;
  isFeatured: boolean;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Certificate {
  id: string;
  tenantId: string;
  name: string;
  category: 'NABH' | 'NABL' | 'ISO' | 'Government' | 'License' | 'Award' | 'Other';
  issuingAuthority: string;
  certificateNumber: string;
  issueDate: string;
  expiryDate: string | null;
  documentUrl: string | null;
  imageUrl: string | null;
  verificationUrl: string | null;
  description: string;
  status: 'valid' | 'expiring_soon' | 'expired' | 'pending';
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Appointment {
  id: string;
  tenantId: string;
  bookingRef: string;
  departmentId: string | null;
  doctorId: string;
  consultationType: 'in_person' | 'online';
  appointmentDate: string; // YYYY-MM-DD
  slotTime: string;        // HH:mm
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  patientAge: number | null;
  patientGender: string | null;
  reason: string;
  feeAmount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled' | 'no_show';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPage {
  id: string;
  tenantId: string;
  slug: string;
  title: string;
  subtitle: string;
  pageType: string;
  body: string;
  sections: Array<{
    id: string;
    type: string;
    title: string;
    subtitle?: string;
    content?: string;
    imageUrl?: string;
    items?: Array<Record<string, unknown>>;
    visible: boolean;
    order: number;
  }>;
  seoTitle: string;
  seoDescription: string;
  isPublished: boolean;
  displayOrder: number;
  approvalStatus: ApprovalStatus;
  updatedAt: string;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  tenantId: string;
  patientName: string;
  departmentName: string;
  rating: number;
  comment: string;
  treatmentDate: string | null;
  isVerified: boolean;
  isPublished: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  tenantId: string;
  category: string;
  question: string;
  answer: string;
  displayOrder: number;
  isPublished: boolean;
  createdAt: string;
}

export interface BlogArticle {
  id: string;
  tenantId: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  authorName: string;
  coverImageUrl: string | null;
  readTimeMinutes: number;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  tenantId: string;
  storageProvider: string;
  objectKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  visibility: 'public' | 'private';
  category: string;
  altText: string;
  url: string;
  uploadedBy: string;
  createdAt: string;
}

export interface ThemeConfig {
  id: string;
  tenantId: string;
  presetName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  fontHeading: string;
  fontBody: string;
  borderRadius: string;
  colorMode: 'light' | 'dark' | 'system';
  animationIntensity: 'subtle' | 'balanced' | 'dynamic' | 'reduced';
  heroLayout: 'split' | 'centered' | 'immersive';
  headerStyle: 'clean' | 'floating' | 'bordered';
  sectionOrder: string[];
  customCss: string;
  motionSettings?: {
    preset: 'minimal' | 'balanced' | 'expressive';
    heroAnimation: boolean;
    scrollReveal: boolean;
    pointerParallax: boolean;
    pageTransitions: boolean;
    buttonMicroInteractions: boolean;
    durationScale: number;
  };
  isDraft: boolean;
  versionNumber: number;
  publishedAt: string | null;
  updatedAt: string;
}

export interface AuditEvent {
  eventId: string;
  tenantId: string;
  actorUserId: string;
  actorRole: Role;
  actorNameSnapshot: string;
  actionType: AuditActionType;
  entityType: string;
  entityId: string;
  entityDisplayName: string;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  changedFields: string[];
  changeReason: string;
  timestampUtc: string;
  requestId: string;
  sessionId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  approvalStatus: ApprovalStatus;
  versionNumber: number;
  prevHash: string | null;
  eventHash: string;
}

export interface ApprovalRequest {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  entityDisplayName: string;
  actionType: 'create' | 'update' | 'delete' | 'publish';
  proposedChanges: Record<string, unknown>;
  previousSnapshot: Record<string, unknown> | null;
  submittedByUserId: string;
  submittedByName: string;
  submittedByRole: Role;
  status: ApprovalStatus;
  reviewedByUserId: string | null;
  reviewedByName: string | null;
  reviewReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface RequestContext {
  requestId: string;
  tenantId: string;
  userId: string;
  userRole: Role;
  userName: string;
  permissions: PermissionKey[];
  sessionId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super(409, 'CONFLICT', message, details);
  }
}

export function isSupervisorRole(role: Role): boolean {
  return role === 'supervisor_1' || role === 'supervisor_2';
}

export function computeCertificateStatus(expiryDate: string | null, now = new Date()): Certificate['status'] {
  if (!expiryDate) return 'valid';
  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return 'pending';
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 60) return 'expiring_soon';
  return 'valid';
}

export function generateId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function utcNow(): string {
  return new Date().toISOString();
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}
