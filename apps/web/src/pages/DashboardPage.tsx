import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  ExternalLink,
  History,
  LogOut,
  Palette,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
  BriefcaseMedical,
  LayoutDashboard,
  Download,
  Upload,
  Bell,
} from 'lucide-react';
import type {
  Appointment,
  ApprovalRequest,
  AuditEvent,
  Certificate,
  Doctor,
  MedicalService,
  SubscriptionPlan,
  Tenant,
  ThemeConfig,
  User,
} from '@hospitalos/domain';
import { apiFetch, formatInr, formatLocalTime } from '../lib/api';
import { useAuth } from '../lib/auth';
import ImageUploadField from '../components/ImageUploadField';

type TabKey =
  | 'overview'
  | 'profile'
  | 'audit'
  | 'supervisors'
  | 'doctors'
  | 'services'
  | 'certificates'
  | 'appointments'
  | 'media'
  | 'theme'
  | 'platform';

const THEME_PRESETS = [
  { name: 'Clinical Calm Teal', primaryColor: '#0F766E', secondaryColor: '#0E7490', accentColor: '#0EA5E9', backgroundColor: '#F8FAFC', surfaceColor: '#FFFFFF', textColor: '#0F172A', borderRadius: '14px' },
  { name: 'Royal Indigo Trust', primaryColor: '#4338CA', secondaryColor: '#6D28D9', accentColor: '#EC4899', backgroundColor: '#F8FAFF', surfaceColor: '#FFFFFF', textColor: '#0F172A', borderRadius: '18px' },
  { name: 'Emerald Vitality', primaryColor: '#047857', secondaryColor: '#0F766E', accentColor: '#10B981', backgroundColor: '#F2FBF7', surfaceColor: '#FFFFFF', textColor: '#064E3B', borderRadius: '12px' },
  { name: 'Slate Precision', primaryColor: '#1E293B', secondaryColor: '#334155', accentColor: '#0284C7', backgroundColor: '#F1F5F9', surfaceColor: '#FFFFFF', textColor: '#0F172A', borderRadius: '10px' },
];

export default function DashboardPage() {
  const { user, tenant, loading, logout } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>('overview');
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [diffEventId, setDiffEventId] = useState<string | null>(null);
  const [auditRoleFilter, setAuditRoleFilter] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('');

  // Form states
  const [newDocName, setNewDocName] = useState('');
  const [newDocSpec, setNewDocSpec] = useState('Cardiology');
  const [newDocQual, setNewDocQual] = useState('MBBS, MD');
  const [newDocFee, setNewDocFee] = useState('900');

  const [supSlot, setSupSlot] = useState<1 | 2>(1);
  const [supName, setSupName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supReason, setSupReason] = useState('Reassigned supervisor role');

  const [themeDraft, setThemeDraft] = useState(THEME_PRESETS[0]);
  const [newHospitalName, setNewHospitalName] = useState('');
  const [newHospitalSlug, setNewHospitalSlug] = useState('');
  const [newHospitalCity, setNewHospitalCity] = useState('');
  const [migrationResult, setMigrationResult] = useState<string | null>(null);
  const [newSrvTitle, setNewSrvTitle] = useState('');
  const [newSrvPrice, setNewSrvPrice] = useState('2500');
  const [newSrvImageUrl, setNewSrvImageUrl] = useState('');
  const [editingService, setEditingService] = useState<MedicalService | null>(null);
  const [srvEditForm, setSrvEditForm] = useState({ title: '', category: '', description: '', basePrice: 0, discountedPrice: '', imageUrl: '' });
  const [newCertName, setNewCertName] = useState('');
  const [newCertNum, setNewCertNum] = useState('');
  const [newCertExpiry, setNewCertExpiry] = useState('2028-12-31');

  // Hospital Profile Editor (editable by Admin AND both Supervisors)
  const [profileForm, setProfileForm] = useState<Record<string, string | boolean | number>>({});
  const [profileDirty, setProfileDirty] = useState(false);

  // Admin-only Disable Supervisor modal
  const [disableTarget, setDisableTarget] = useState<User | null>(null);
  const [disableReason, setDisableReason] = useState('');

  // Full Doctor Details Editor modal (strictly tenant-scoped)
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [doctorForm, setDoctorForm] = useState({
    fullName: '',
    designation: '',
    qualifications: '',
    registrationNumber: '',
    speciality: '',
    subSpeciality: '',
    experienceYears: 0,
    languages: '',
    biography: '',
    profileImageUrl: '',
    consultationFee: 0,
    followUpFee: 0,
    onlineConsultationFee: 0,
    consultationDurationMinutes: 20,
    isFeatured: false,
    isActive: true,
    changeReason: '',
  });

  // Motion Settings
  const [motionDraft, setMotionDraft] = useState({
    preset: 'balanced' as 'minimal' | 'balanced' | 'expressive',
    heroAnimation: true,
    scrollReveal: true,
    pointerParallax: true,
    pageTransitions: true,
    buttonMicroInteractions: true,
    durationScale: 1,
  });

  const notify = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const isSuperAdmin = user?.role === 'platform_super_admin';

  const { data: platformData } = useQuery({
    queryKey: ['platform-overview'],
    enabled: Boolean(isSuperAdmin),
    queryFn: () =>
      apiFetch<{
        totalTenants: number;
        activeTenants: number;
        totalUsers: number;
        totalDoctors: number;
        totalAppointments: number;
        totalAuditEvents: number;
        activeSupervisors: number;
        plans: SubscriptionPlan[];
        tenants: Tenant[];
      }>('/api/v1/platform/overview'),
  });

  useEffect(() => {
    if (!selectedTenantId) {
      if (tenant?.id) setSelectedTenantId(tenant.id);
      else if (platformData?.tenants?.[0]?.id) setSelectedTenantId(platformData.tenants[0].id);
    }
  }, [tenant, platformData, selectedTenantId]);

  const activeTenantId = selectedTenantId || tenant?.id || '';
  const activeTenant = isSuperAdmin
    ? platformData?.tenants.find((t) => t.id === activeTenantId) ?? null
    : tenant;

  useEffect(() => {
    if (!activeTenant) return;
    setProfileForm({
      name: activeTenant.name ?? '',
      displayName: activeTenant.displayName ?? activeTenant.name ?? '',
      tagline: activeTenant.tagline ?? '',
      description: activeTenant.description ?? '',
      hospitalType: activeTenant.hospitalType ?? 'Multispeciality Hospital',
      phone: activeTenant.phone ?? '',
      emergencyPhone: activeTenant.emergencyPhone ?? '',
      email: activeTenant.email ?? '',
      address: activeTenant.address ?? '',
      city: activeTenant.city ?? '',
      state: activeTenant.state ?? '',
      pincode: activeTenant.pincode ?? '',
      workingHours: activeTenant.workingHours ?? '',
      logoUrl: activeTenant.logoUrl ?? '',
      faviconUrl: activeTenant.faviconUrl ?? '',
      heroBannerUrl: activeTenant.heroBannerUrl ?? '',
      googleMapsUrl: activeTenant.googleMapsUrl ?? '',
      emergencyServicesInfo: activeTenant.emergencyServicesInfo ?? '',
      vision: activeTenant.vision ?? '',
      mission: activeTenant.mission ?? '',
      expectedVersion: activeTenant.versionNumber ?? 1,
    });
    setProfileDirty(false);
  }, [activeTenant?.id, activeTenant?.versionNumber]);

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ doctors: Doctor[] }>(`/api/v1/tenants/${activeTenantId}/doctors`),
  });

  const { data: servicesData } = useQuery({
    queryKey: ['services', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ services: MedicalService[] }>(`/api/v1/tenants/${activeTenantId}/services`),
  });

  const { data: certsData } = useQuery({
    queryKey: ['certs', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ certificates: Certificate[] }>(`/api/v1/tenants/${activeTenantId}/certificates`),
  });

  const { data: appointmentsData } = useQuery({
    queryKey: ['appointments', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ appointments: Appointment[] }>(`/api/v1/tenants/${activeTenantId}/appointments`),
  });

  const { data: supervisorsData } = useQuery({
    queryKey: ['supervisors', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ slot1: User | null; slot2: User | null; history: User[] }>(`/api/v1/tenants/${activeTenantId}/supervisors`),
  });

  const { data: approvalsData } = useQuery({
    queryKey: ['approvals', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ approvals: ApprovalRequest[] }>(`/api/v1/tenants/${activeTenantId}/approvals`),
  });

  const { data: auditData } = useQuery({
    queryKey: ['audit', activeTenantId, auditRoleFilter, auditEntityFilter],
    enabled: Boolean(activeTenantId),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (auditRoleFilter) qs.set('actorRole', auditRoleFilter);
      if (auditEntityFilter) qs.set('entityType', auditEntityFilter);
      qs.set('limit', '60');
      return apiFetch<{ events: AuditEvent[]; total: number }>(`/api/v1/tenants/${activeTenantId}/audit?${qs.toString()}`);
    },
  });

  const { data: platformUsage } = useQuery({
    queryKey: ['platform-usage'],
    enabled: Boolean(isSuperAdmin),
    queryFn: () =>
      apiFetch<{
        date: string;
        month: string;
        cacheHitRatio: number;
        estimatedMonthlyOverageUsd: number;
        thresholds: number[];
        metrics: Array<{
          key: string;
          label: string;
          unit: string;
          period: string;
          used: number;
          freeAllowance: number;
          remaining: number;
          percentUsed: number;
          projectedMonthly: number;
          thresholdLevel: string;
          estimatedOverageUsd: number;
        }>;
        activeAlerts: Array<{ metric: string; level: string; percentUsed: number; message: string }>;
        perTenant: Array<{ tenant_id: string; worker_requests: number; db_reads: number; db_writes: number; cache_hits: number; cache_misses: number }>;
      }>('/api/v1/platform/usage'),
  });

  const { data: themeData } = useQuery({
    queryKey: ['theme', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ theme: ThemeConfig | null }>(`/api/v1/tenants/${activeTenantId}/theme`),
  });

  const { data: mediaData } = useQuery({
    queryKey: ['media', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ media: Array<{ id: string; originalName: string; url: string; mimeType: string; sizeBytes: number; visibility: string }> }>(`/api/v1/tenants/${activeTenantId}/media`),
  });

  const { data: notificationsData } = useQuery({
    queryKey: ['notifications', activeTenantId],
    enabled: Boolean(activeTenantId),
    queryFn: () => apiFetch<{ notifications: Array<{ id: string; type: string; title: string; detail: string }>; unreadCount: number }>(`/api/v1/tenants/${activeTenantId}/notifications`),
  });

  const { data: diffData } = useQuery({
    queryKey: ['audit-diff', activeTenantId, diffEventId],
    enabled: Boolean(activeTenantId && diffEventId),
    queryFn: () =>
      apiFetch<{
        event: AuditEvent;
        diff: { changedFields: string[]; entries: Array<{ field: string; previousValue: unknown; newValue: unknown; changeType: string }> };
      }>(`/api/v1/tenants/${activeTenantId}/audit/${diffEventId}/diff`),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['doctors', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['services', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['audit', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['supervisors', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['approvals', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['theme', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['appointments', activeTenantId] });
    void qc.invalidateQueries({ queryKey: ['public-site'] });
  };

  const addDoctorMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/doctors`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: newDocName,
          designation: 'Consultant Specialist',
          qualifications: newDocQual,
          speciality: newDocSpec,
          consultationFee: Number(newDocFee),
          experienceYears: 8,
          changeReason: 'Added via dashboard',
        }),
      }),
    onSuccess: () => {
      setNewDocName('');
      invalidateAll();
      notify('Doctor added & recorded in audit history!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const openEditDoctor = (d: Doctor) => {
    setEditingDoctor(d);
    setDoctorForm({
      fullName: d.fullName,
      designation: d.designation,
      qualifications: d.qualifications,
      registrationNumber: d.registrationNumber ?? '',
      speciality: d.speciality,
      subSpeciality: d.subSpeciality ?? '',
      experienceYears: d.experienceYears ?? 0,
      languages: (d.languages ?? []).join(', '),
      biography: d.biography ?? '',
      profileImageUrl: d.profileImageUrl ?? '',
      consultationFee: d.consultationFee ?? 0,
      followUpFee: d.followUpFee ?? 0,
      onlineConsultationFee: d.onlineConsultationFee ?? 0,
      consultationDurationMinutes: d.consultationDurationMinutes ?? 20,
      isFeatured: d.isFeatured,
      isActive: d.isActive,
      changeReason: '',
    });
  };

  const saveDoctorDetailsMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ doctor: Doctor; pendingApproval?: ApprovalRequest }>(
        `/api/v1/tenants/${activeTenantId}/doctors/${editingDoctor!.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: doctorForm.fullName,
            designation: doctorForm.designation,
            qualifications: doctorForm.qualifications,
            registrationNumber: doctorForm.registrationNumber,
            speciality: doctorForm.speciality,
            subSpeciality: doctorForm.subSpeciality,
            experienceYears: Number(doctorForm.experienceYears),
            languages: doctorForm.languages.split(',').map((s) => s.trim()).filter(Boolean),
            biography: doctorForm.biography,
            profileImageUrl: doctorForm.profileImageUrl.trim() || null,
            consultationFee: Number(doctorForm.consultationFee),
            followUpFee: Number(doctorForm.followUpFee),
            onlineConsultationFee: Number(doctorForm.onlineConsultationFee),
            consultationDurationMinutes: Number(doctorForm.consultationDurationMinutes),
            isFeatured: doctorForm.isFeatured,
            isActive: doctorForm.isActive,
            changeReason: doctorForm.changeReason.trim() || `Updated details for ${doctorForm.fullName}`,
          }),
        }
      ),
    onSuccess: (res) => {
      setEditingDoctor(null);
      invalidateAll();
      notify(res.pendingApproval ? 'Changes submitted for Hospital Admin approval.' : 'Doctor details updated & live on your hospital website!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const updateFeeMutation = useMutation({
    mutationFn: ({ id, fee }: { id: string; fee: number }) =>
      apiFetch<{ doctor: Doctor; pendingApproval?: ApprovalRequest }>(`/api/v1/tenants/${activeTenantId}/doctors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ consultationFee: fee, changeReason: 'Consultation fee revision' }),
      }),
    onSuccess: (res) => {
      invalidateAll();
      notify(res.pendingApproval ? 'Fee change submitted for Hospital Admin approval!' : 'Fee updated & recorded in audit history!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const assignSupervisorMutation = useMutation({
    mutationFn: (payload: { slot: number; fullName: string; email: string; reason: string }) =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/supervisors`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setSupName('');
      setSupEmail('');
      invalidateAll();
      notify('Supervisor position updated (previous audit history preserved).');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const restoreMutation = useMutation({
    mutationFn: (eventId: string) =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/audit/${eventId}/restore`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Restored via Activity & Change History UI' }),
      }),
    onSuccess: () => {
      setDiffEventId(null);
      invalidateAll();
      notify('Previous version restored & recorded as a NEW audit event!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const reviewApprovalMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/approvals/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason: `${decision} from dashboard` }),
      }),
    onSuccess: () => {
      invalidateAll();
      notify('Approval decision recorded.');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const saveThemeMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/theme`, {
        method: 'PUT',
        body: JSON.stringify({
          ...themeDraft,
          presetName: themeDraft.name,
          motionSettings: motionDraft,
          publish: true,
          changeReason: 'Published white-label theme & motion settings',
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      notify('Theme & motion settings published live!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ tenant: Tenant }>(`/api/v1/tenants/${activeTenantId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...profileForm,
          expectedVersion: Number(profileForm.expectedVersion ?? activeTenant?.versionNumber ?? 1),
          changeReason: `Updated hospital details by ${user?.fullName}`,
        }),
      }),
    onSuccess: (res) => {
      setProfileDirty(false);
      setProfileForm((prev) => ({ ...prev, expectedVersion: res.tenant.versionNumber ?? 1 }));
      invalidateAll();
      void qc.invalidateQueries({ queryKey: ['platform-overview'] });
      notify(`Hospital profile saved (v${res.tenant.versionNumber ?? 1}) & recorded in audit history!`);
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const disableSupervisorMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/admin/supervisors/${id}/disable`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setDisableTarget(null);
      setDisableReason('');
      invalidateAll();
      notify('Supervisor disabled & all active sessions revoked.');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const reactivateSupervisorMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/admin/supervisors/${id}/reactivate`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Reactivated by Hospital Admin' }),
      }),
    onSuccess: () => {
      invalidateAll();
      notify('Supervisor reactivated & audited.');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const createTenantMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/platform/tenants', {
        method: 'POST',
        body: JSON.stringify({
          name: newHospitalName,
          slug: newHospitalSlug,
          subdomain: newHospitalSlug,
          city: newHospitalCity,
          state: 'India',
          planId: platformData?.plans[0]?.id ?? 'plan-basic',
          status: 'active',
        }),
      }),
    onSuccess: () => {
      setNewHospitalName('');
      setNewHospitalSlug('');
      setNewHospitalCity('');
      void qc.invalidateQueries({ queryKey: ['platform-overview'] });
      void qc.invalidateQueries({ queryKey: ['public-hospitals'] });
      notify('New hospital tenant registered successfully!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const verifyMigration = async () => {
    try {
      const res = await apiFetch<{ report: { integrityVerified: boolean; checksumMatched: boolean; tablesProcessed: number } }>(
        '/api/v1/platform/migration/verify',
        { method: 'POST' }
      );
      setMigrationResult(
        `Verified: ${res.report.integrityVerified ? 'PASS' : 'FAIL'} · Checksum Match: ${res.report.checksumMatched ? 'YES' : 'NO'} · Tables Migrated: ${res.report.tablesProcessed}`
      );
      notify('Portable database migration verification completed!');
    } catch (e) {
      notify((e as Error).message, 'err');
    }
  };

  const addServiceMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/services`, {
        method: 'POST',
        body: JSON.stringify({
          title: newSrvTitle,
          category: 'Diagnostics',
          basePrice: Number(newSrvPrice),
          imageUrl: newSrvImageUrl.trim() || null,
          showPricePublicly: true,
        }),
      }),
    onSuccess: () => {
      setNewSrvTitle('');
      setNewSrvImageUrl('');
      invalidateAll();
      notify('Service added & recorded in audit history!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const saveServiceMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/services/${editingService!.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: srvEditForm.title,
          category: srvEditForm.category,
          description: srvEditForm.description,
          basePrice: Number(srvEditForm.basePrice),
          discountedPrice: srvEditForm.discountedPrice === '' ? null : Number(srvEditForm.discountedPrice),
          imageUrl: srvEditForm.imageUrl.trim() || null,
          changeReason: `Updated service ${srvEditForm.title}`,
        }),
      }),
    onSuccess: () => {
      setEditingService(null);
      invalidateAll();
      notify('Service details & image updated!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const addCertMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/tenants/${activeTenantId}/certificates`, {
        method: 'POST',
        body: JSON.stringify({
          name: newCertName,
          category: 'ISO',
          issuingAuthority: 'National Accreditation Body',
          certificateNumber: newCertNum,
          issueDate: new Date().toISOString().slice(0, 10),
          expiryDate: newCertExpiry,
        }),
      }),
    onSuccess: () => {
      setNewCertName('');
      setNewCertNum('');
      void qc.invalidateQueries({ queryKey: ['certs', activeTenantId] });
      invalidateAll();
      notify('Certificate added & audited!');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const toggleSupervisorPricing = useMutation({
    mutationFn: (sup: User) => {
      const hasPricing = sup.permissions.includes('pricing.edit');
      const next = hasPricing
        ? sup.permissions.filter((p) => p !== 'pricing.edit')
        : [...sup.permissions, 'pricing.edit'];
      return apiFetch(`/api/v1/tenants/${activeTenantId}/users/${sup.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: next, reason: `Toggled pricing.edit for ${sup.fullName}` }),
      });
    },
    onSuccess: () => {
      invalidateAll();
      notify('Supervisor permissions updated & audited.');
    },
    onError: (e: Error) => notify(e.message, 'err'),
  });

  const handleExportTenant = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>(`/api/v1/tenants/${activeTenantId}/export`);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeTenant?.slug ?? 'hospital'}-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Tenant JSON export downloaded with SHA-256 manifest!');
    } catch (e) {
      notify((e as Error).message, 'err');
    }
  };

  const handleUploadMedia = async (file: File) => {
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('visibility', 'public');
      form.append('category', 'gallery');
      await apiFetch(`/api/v1/tenants/${activeTenantId}/media`, { method: 'POST', body: form });
      void qc.invalidateQueries({ queryKey: ['media', activeTenantId] });
      invalidateAll();
      notify(`Uploaded ${file.name} via StorageProvider!`);
    } catch (e) {
      notify((e as Error).message, 'err');
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading console...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;

  const navItems: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'profile', label: 'Hospital Profile', icon: Building2 },
    { key: 'audit', label: 'Activity & Change History', icon: History },
    { key: 'supervisors', label: 'Supervisors (2 Max)', icon: ShieldCheck },
    { key: 'doctors', label: 'Doctors & Fees', icon: Stethoscope },
    { key: 'services', label: 'Services & Pricing', icon: BriefcaseMedical },
    { key: 'certificates', label: 'Certificates', icon: Award },
    { key: 'appointments', label: 'Appointments', icon: Calendar },
    { key: 'media', label: 'Media Manager', icon: Upload },
    { key: 'theme', label: 'Theme Engine', icon: Palette },
    ...(isSuperAdmin ? [{ key: 'platform' as TabKey, label: 'Platform SaaS Admin', icon: Building2 }] : []),
  ];

  const expiringCerts = (certsData?.certificates ?? []).filter((c) => c.status !== 'valid');
  const pendingApprovals = (approvalsData?.approvals ?? []).filter((a) => a.status === 'submitted');

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-200 hidden md:flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800">
          <div className="font-extrabold text-white text-lg">HospitalOS</div>
          <div className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">Powered by BWT</div>
          <div className="text-[11px] text-teal-400 font-semibold uppercase tracking-wide mt-0.5">
            {user.role.replace(/_/g, ' ')}
          </div>
          {isSuperAdmin && platformData && (
            <select
              value={activeTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="mt-3 w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
            >
              {platformData.tenants.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          )}
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition ${
                  tab === item.key ? 'bg-teal-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" /> {item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800 space-y-2 text-xs">
          <div className="text-slate-400 truncate">{user.fullName}</div>
          <div className="flex gap-2">
            {activeTenant && (
              <Link to={`/h/${activeTenant.slug}`} className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300">
                <ExternalLink className="h-3.5 w-3.5" /> Site
              </Link>
            )}
            <button onClick={logout} className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-200">
              <LogOut className="h-3.5 w-3.5" /> Exit
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">{activeTenant?.name ?? 'Platform Administration'}</h1>
            <p className="text-xs text-slate-500">
              {activeTenant ? `${activeTenant.city}, ${activeTenant.state} · Approval Mode: ${activeTenant.approvalMode}` : 'Multi-tenant SaaS Overview'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {toast && (
              <div className={`text-xs font-semibold px-4 py-2 rounded-lg shadow-sm ${toast.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {toast.msg}
              </div>
            )}
            {activeTenantId && (
              <button onClick={() => void handleExportTenant()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
                <Download className="h-3.5 w-3.5" /> Export Data
              </button>
            )}
            {(notificationsData?.unreadCount ?? 0) > 0 && (
              <button onClick={() => setTab('overview')} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <Bell className="h-3.5 w-3.5" /> {notificationsData?.unreadCount} Alerts
              </button>
            )}
          </div>
        </header>

        <div className="p-6 max-w-7xl mx-auto space-y-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Stethoscope className="h-4 w-4 text-teal-600" /> Active Doctors</div>
                  <div className="text-3xl font-extrabold mt-2">{doctorsData?.doctors.filter((d) => d.isActive).length ?? 0}</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Calendar className="h-4 w-4 text-sky-600" /> Appointments</div>
                  <div className="text-3xl font-extrabold mt-2">{appointmentsData?.appointments.length ?? 0}</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Activity className="h-4 w-4 text-indigo-600" /> Audit Events</div>
                  <div className="text-3xl font-extrabold mt-2">{auditData?.total ?? 0}</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-amber-600" /> Alerts / Approvals</div>
                  <div className="text-3xl font-extrabold mt-2">{expiringCerts.length + pendingApprovals.length}</div>
                </div>
              </div>

              {pendingApprovals.length > 0 && (
                <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
                  <h2 className="font-bold text-sm text-amber-900">Pending Supervisor Approvals ({pendingApprovals.length})</h2>
                  {pendingApprovals.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-xs">
                      <div>
                        <strong>{a.entityDisplayName}</strong> ({a.entityType}) · Submitted by {a.submittedByName}
                      </div>
                      {(user.role === 'hospital_admin' || isSuperAdmin) && (
                        <div className="flex gap-2">
                          <button onClick={() => reviewApprovalMutation.mutate({ id: a.id, decision: 'approved' })} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                          <button onClick={() => reviewApprovalMutation.mutate({ id: a.id, decision: 'rejected' })} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">Reject</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-base">Recent Audited Activity</h2>
                  <button onClick={() => setTab('audit')} className="text-xs font-semibold text-teal-700 hover:underline">View Full History →</button>
                </div>
                <div className="space-y-2">
                  {(auditData?.events ?? []).slice(0, 6).map((ev) => (
                    <div key={ev.eventId} className="flex flex-wrap items-center justify-between gap-2 text-xs p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <span className="font-bold text-slate-900">{ev.actorNameSnapshot}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="uppercase font-semibold text-teal-700">{ev.actionType}</span>
                        <span className="mx-1.5 text-slate-400">on</span>
                        <span className="font-semibold">{ev.entityDisplayName}</span>
                      </div>
                      <button onClick={() => setDiffEventId(ev.eventId)} className="text-teal-700 font-semibold hover:underline">
                        Compare Diff
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* HOSPITAL PROFILE (EDITABLE BY ADMIN AND BOTH SUPERVISORS) */}
          {tab === 'profile' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-extrabold text-lg">Hospital Profile — Edit Details</h2>
                  <p className="text-xs text-slate-500">
                    Editable by Hospital Admin and both assigned Supervisors · Optimistic Lock Version: <strong>v{String(profileForm.expectedVersion ?? 1)}</strong>
                    {profileDirty && <span className="ml-2 text-amber-600 font-semibold">• Unsaved changes</span>}
                  </p>
                </div>
                <button
                  onClick={() => saveProfileMutation.mutate()}
                  disabled={saveProfileMutation.isPending}
                  className="brand-btn px-5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {saveProfileMutation.isPending ? 'Saving...' : 'Save & Publish Changes'}
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <ImageUploadField
                  tenantId={activeTenantId}
                  label="Hospital Logo"
                  value={String(profileForm.logoUrl ?? '')}
                  category="logo"
                  onChange={(url) => { setProfileForm((p) => ({ ...p, logoUrl: url })); setProfileDirty(true); }}
                />
                <ImageUploadField
                  tenantId={activeTenantId}
                  label="Hospital Hero Banner Image"
                  value={String(profileForm.heroBannerUrl ?? '')}
                  category="hospital"
                  onChange={(url) => { setProfileForm((p) => ({ ...p, heroBannerUrl: url })); setProfileDirty(true); }}
                />
                <ImageUploadField
                  tenantId={activeTenantId}
                  label="Favicon"
                  value={String(profileForm.faviconUrl ?? '')}
                  category="favicon"
                  onChange={(url) => { setProfileForm((p) => ({ ...p, faviconUrl: url })); setProfileDirty(true); }}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                {[
                  { key: 'name', label: 'Hospital Name' },
                  { key: 'displayName', label: 'Display Name' },
                  { key: 'tagline', label: 'Tagline' },
                  { key: 'hospitalType', label: 'Hospital Type' },
                  { key: 'phone', label: 'Contact Number' },
                  { key: 'emergencyPhone', label: 'Emergency Contact Number' },
                  { key: 'email', label: 'Email Address' },
                  { key: 'workingHours', label: 'Operating Hours' },
                  { key: 'address', label: 'Address' },
                  { key: 'city', label: 'City' },
                  { key: 'state', label: 'State' },
                  { key: 'pincode', label: 'Postal Code' },
                  { key: 'googleMapsUrl', label: 'Google Maps Link / Map Details URL' },
                  { key: 'heroBannerUrl', label: 'Hero Banner Image URL' },
                  { key: 'emergencyServicesInfo', label: 'Emergency Services Info' },
                ].map((f) => (
                  <label key={f.key} className="block font-semibold text-slate-700">
                    {f.label}
                    <input
                      value={String(profileForm[f.key] ?? '')}
                      onChange={(e) => {
                        setProfileForm((prev) => ({ ...prev, [f.key]: e.target.value }));
                        setProfileDirty(true);
                      }}
                      className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </label>
                ))}
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Hospital Description / About
                <textarea
                  rows={3}
                  value={String(profileForm.description ?? '')}
                  onChange={(e) => {
                    setProfileForm((prev) => ({ ...prev, description: e.target.value }));
                    setProfileDirty(true);
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <label className="block font-semibold text-slate-700">
                  Vision
                  <textarea
                    rows={2}
                    value={String(profileForm.vision ?? '')}
                    onChange={(e) => {
                      setProfileForm((prev) => ({ ...prev, vision: e.target.value }));
                      setProfileDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block font-semibold text-slate-700">
                  Mission
                  <textarea
                    rows={2}
                    value={String(profileForm.mission ?? '')}
                    onChange={(e) => {
                      setProfileForm((prev) => ({ ...prev, mission: e.target.value }));
                      setProfileDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
            </div>
          )}

          {/* AUDIT & CHANGE HISTORY */}
          {tab === 'audit' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold text-lg">Activity & Change History (Append-Only)</h2>
                  <p className="text-xs text-slate-500">Every change is hash-chained, timestamped in UTC (displayed in Asia/Kolkata), and non-destructively restorable.</p>
                </div>
                <div className="flex gap-2">
                  <select value={auditRoleFilter} onChange={(e) => setAuditRoleFilter(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg">
                    <option value="">All Roles</option>
                    <option value="hospital_admin">Hospital Admin</option>
                    <option value="supervisor_1">Supervisor 1</option>
                    <option value="supervisor_2">Supervisor 2</option>
                  </select>
                  <select value={auditEntityFilter} onChange={(e) => setAuditEntityFilter(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg">
                    <option value="">All Modules</option>
                    <option value="doctor">Doctors</option>
                    <option value="service">Services</option>
                    <option value="theme">Theme</option>
                    <option value="supervisor_slot">Supervisors</option>
                    <option value="hospital_profile">Hospital Profile</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Modified By</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Module</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Record</th>
                      <th className="p-3">Date / Time</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(auditData?.events ?? []).map((ev) => (
                      <tr key={ev.eventId} className="hover:bg-slate-50">
                        <td className="p-3 font-semibold">{ev.actorNameSnapshot}</td>
                        <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{ev.actorRole.replace(/_/g, ' ')}</span></td>
                        <td className="p-3 capitalize">{ev.entityType.replace(/_/g, ' ')}</td>
                        <td className="p-3 font-bold uppercase text-teal-700">{ev.actionType}</td>
                        <td className="p-3">{ev.entityDisplayName}</td>
                        <td className="p-3 text-slate-500">{formatLocalTime(ev.timestampUtc)}</td>
                        <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{ev.approvalStatus}</span></td>
                        <td className="p-3 text-right">
                          <button onClick={() => setDiffEventId(ev.eventId)} className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 font-semibold hover:bg-teal-100">
                            View Diff / Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TWO-SUPERVISOR MANAGEMENT */}
          {tab === 'supervisors' && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-5">
                {[1, 2].map((slot) => {
                  const sup = slot === 1 ? supervisorsData?.slot1 : supervisorsData?.slot2;
                  return (
                    <div key={slot} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1.5">
                          <Users className="h-4 w-4" /> Designated Supervisor Slot {slot}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          {sup ? 'Active' : 'Vacant'}
                        </span>
                      </div>
                      {sup ? (
                        <div>
                          <div className="font-bold text-lg">{sup.fullName}</div>
                          <div className="text-xs text-slate-500">{sup.email}</div>
                          <div className="text-[11px] text-slate-400 mt-2">Permissions: {sup.permissions.length} granted · Cannot manage staff, supervisors or billing.</div>
                          {user.role === 'hospital_admin' && (
                            <div className="flex flex-wrap gap-2 mt-3">
                              <button
                                onClick={() => toggleSupervisorPricing.mutate(sup)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                  sup.permissions.includes('pricing.edit')
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {sup.permissions.includes('pricing.edit') ? '✓ Direct Pricing Edit' : 'Enable Pricing Edit'}
                              </button>
                              {sup.status === 'active' ? (
                                <button
                                  onClick={() => setDisableTarget(sup)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                                >
                                  Disable Supervisor
                                </button>
                              ) : (
                                <button
                                  onClick={() => reactivateSupervisorMutation.mutate(sup.id)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                >
                                  Reactivate Supervisor
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">No active supervisor assigned to slot {slot}.</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-base">Assign or Replace Supervisor</h2>
                    <p className="text-xs text-slate-500">Replacing a supervisor suspends the old account and preserves 100% of their audit history under their original identity.</p>
                  </div>
                  <button
                    onClick={() => assignSupervisorMutation.mutate({ slot: 3, fullName: 'Unauthorized 3rd Sup', email: 'third@hospital.test', reason: 'Attempt 3rd slot' })}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                  >
                    Test 3rd Supervisor Rejection
                  </button>
                </div>
                <div className="grid sm:grid-cols-4 gap-3">
                  <select value={supSlot} onChange={(e) => setSupSlot(Number(e.target.value) as 1 | 2)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                    <option value={1}>Slot 1 (supervisor_1)</option>
                    <option value={2}>Slot 2 (supervisor_2)</option>
                  </select>
                  <input placeholder="Full Name" value={supName} onChange={(e) => setSupName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="Email Address" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="Reason" value={supReason} onChange={(e) => setSupReason(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <button
                  onClick={() => assignSupervisorMutation.mutate({ slot: supSlot, fullName: supName, email: supEmail, reason: supReason })}
                  disabled={!supName || !supEmail}
                  className="brand-btn px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  Save Supervisor Slot {supSlot}
                </button>
              </div>
            </div>
          )}

          {/* DOCTORS & FEES */}
          {tab === 'doctors' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-base">Add Doctor Profile</h2>
                <div className="grid sm:grid-cols-4 gap-3">
                  <input placeholder="Dr. Full Name" value={newDocName} onChange={(e) => setNewDocName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="Speciality" value={newDocSpec} onChange={(e) => setNewDocSpec(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="Qualifications" value={newDocQual} onChange={(e) => setNewDocQual(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input type="number" placeholder="Fee (INR)" value={newDocFee} onChange={(e) => setNewDocFee(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <button onClick={() => addDoctorMutation.mutate()} disabled={!newDocName} className="brand-btn px-5 py-2 text-xs font-semibold disabled:opacity-50">
                  + Add Doctor (Audited)
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Doctor</th>
                      <th className="p-3">Speciality</th>
                      <th className="p-3">Qualifications</th>
                      <th className="p-3">Consult Fee</th>
                      <th className="p-3 text-right">Quick Fee Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(doctorsData?.doctors ?? []).map((d) => (
                      <tr key={d.id}>
                        <td className="p-3 font-bold">{d.fullName}</td>
                        <td className="p-3">{d.speciality}</td>
                        <td className="p-3 text-slate-500">{d.qualifications}</td>
                        <td className="p-3 font-extrabold text-teal-700">{formatInr(d.consultationFee)}</td>
                        <td className="p-3 text-right space-x-2">
                          <button onClick={() => openEditDoctor(d)} className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white font-semibold">Edit Details</button>
                          <button onClick={() => updateFeeMutation.mutate({ id: d.id, fee: d.consultationFee + 100 })} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-semibold">+₹100</button>
                          <button onClick={() => updateFeeMutation.mutate({ id: d.id, fee: Math.max(200, d.consultationFee - 100) })} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-semibold">-₹100</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SERVICES */}
          {tab === 'services' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap gap-3 items-center">
                  <input placeholder="New service title" value={newSrvTitle} onChange={(e) => setNewSrvTitle(e.target.value)} className="flex-1 min-w-48 px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input type="number" placeholder="Price (INR)" value={newSrvPrice} onChange={(e) => setNewSrvPrice(e.target.value)} className="w-36 px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <button onClick={() => addServiceMutation.mutate()} disabled={!newSrvTitle} className="brand-btn px-4 py-2 text-xs font-semibold disabled:opacity-50">+ Add Service</button>
                </div>
                <ImageUploadField
                  tenantId={activeTenantId}
                  label="Service Image (Optional)"
                  value={newSrvImageUrl}
                  category="service"
                  onChange={setNewSrvImageUrl}
                />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-100"><h2 className="font-bold text-base">Services & Health Packages</h2></div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr><th className="p-3">Service</th><th className="p-3">Category</th><th className="p-3">Base Price</th><th className="p-3">Discounted</th><th className="p-3">Public</th><th className="p-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(servicesData?.services ?? []).map((s) => (
                      <tr key={s.id}>
                        <td className="p-3 font-bold flex items-center gap-2.5">
                          {s.imageUrl && <img src={s.imageUrl} alt={s.title} className="h-8 w-8 rounded object-cover border border-slate-200" />}
                          {s.title}
                        </td>
                        <td className="p-3">{s.category}</td>
                        <td className="p-3">{formatInr(s.basePrice)}</td>
                        <td className="p-3 font-bold text-teal-700">{formatInr(s.discountedPrice)}</td>
                        <td className="p-3">{s.showPricePublicly ? 'Visible' : 'Hidden'}</td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => {
                              setEditingService(s);
                              setSrvEditForm({
                                title: s.title,
                                category: s.category,
                                description: s.description,
                                basePrice: s.basePrice ?? 0,
                                discountedPrice: s.discountedPrice !== null && s.discountedPrice !== undefined ? String(s.discountedPrice) : '',
                                imageUrl: s.imageUrl ?? '',
                              });
                            }}
                            className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                          >
                            Edit / Image
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CERTIFICATES */}
          {tab === 'certificates' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 grid sm:grid-cols-4 gap-3">
                <input placeholder="Certificate Name" value={newCertName} onChange={(e) => setNewCertName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                <input placeholder="Certificate No." value={newCertNum} onChange={(e) => setNewCertNum(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                <input type="date" value={newCertExpiry} onChange={(e) => setNewCertExpiry(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                <button onClick={() => addCertMutation.mutate()} disabled={!newCertName || !newCertNum} className="brand-btn px-4 py-2 text-xs font-semibold disabled:opacity-50">+ Add Certificate</button>
              </div>
              <div className="grid md:grid-cols-3 gap-5">
                {(certsData?.certificates ?? []).map((c) => (
                  <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-xs text-teal-700">{c.category}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${c.status === 'valid' ? 'bg-emerald-50 text-emerald-700' : c.status === 'expiring_soon' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{c.status.replace('_', ' ')}</span>
                    </div>
                    <h3 className="font-bold text-sm">{c.name}</h3>
                    <p className="text-xs text-slate-500">{c.issuingAuthority}</p>
                    <p className="text-[11px] text-slate-400">No: {c.certificateNumber} · Exp: {c.expiryDate ?? 'N/A'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MEDIA MANAGER */}
          {tab === 'media' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold text-lg">Media & Document Manager</h2>
                  <p className="text-xs text-slate-500">Uploads are routed through the abstract StorageProvider (Local filesystem locally, R2 on Cloudflare).</p>
                </div>
                <label className="brand-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer">
                  <Upload className="h-4 w-4" /> Upload Image / PDF
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadMedia(f);
                    }}
                  />
                </label>
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
                {(mediaData?.media ?? []).length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-full py-6 text-center">No uploaded assets yet. Upload a hospital photo, logo, or certificate PDF.</p>
                ) : (
                  (mediaData?.media ?? []).map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                      {m.mimeType.startsWith('image/') ? (
                        <img src={m.url} alt={m.originalName} className="w-full h-32 object-cover" />
                      ) : (
                        <div className="w-full h-32 flex items-center justify-center text-xs font-bold text-slate-500">PDF Document</div>
                      )}
                      <div className="p-2.5 text-[11px]">
                        <div className="font-semibold truncate">{m.originalName}</div>
                        <div className="text-slate-400">{Math.round(m.sizeBytes / 1024)} KB · {m.visibility}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* APPOINTMENTS */}
          {tab === 'appointments' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100"><h2 className="font-bold text-base">Booked Appointments</h2></div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr><th className="p-3">Ref</th><th className="p-3">Patient</th><th className="p-3">Date & Slot</th><th className="p-3">Type</th><th className="p-3">Fee</th><th className="p-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(appointmentsData?.appointments ?? []).length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-center text-slate-400">No appointments booked yet. Try booking one from the public website!</td></tr>
                  ) : (
                    (appointmentsData?.appointments ?? []).map((a) => (
                      <tr key={a.id}>
                        <td className="p-3 font-mono font-bold text-teal-700">{a.bookingRef}</td>
                        <td className="p-3"><div className="font-semibold">{a.patientName}</div><div className="text-slate-400">{a.patientPhone}</div></td>
                        <td className="p-3">{a.appointmentDate} · {a.slotTime}</td>
                        <td className="p-3 capitalize">{a.consultationType.replace('_', ' ')}</td>
                        <td className="p-3 font-semibold">{formatInr(a.feeAmount)}</td>
                        <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{a.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* THEME ENGINE */}
          {tab === 'theme' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div>
                <h2 className="font-extrabold text-lg">White-Label Theme Engine</h2>
                <p className="text-xs text-slate-500">Current published version: <strong>{themeData?.theme?.presetName} (v{themeData?.theme?.versionNumber ?? 1})</strong>. Updating one hospital never affects other tenants.</p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {THEME_PRESETS.map((p) => (
                  <button key={p.name} onClick={() => setThemeDraft(p)} className={`p-3 rounded-xl border text-left transition ${themeDraft.name === p.name ? 'border-teal-600 ring-2 ring-teal-500/20' : 'border-slate-200'}`}>
                    <div className="flex gap-1.5 mb-2">
                      <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.primaryColor }} />
                      <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.secondaryColor }} />
                      <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.accentColor }} />
                    </div>
                    <div className="text-xs font-bold">{p.name}</div>
                  </button>
                ))}
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <label className="text-xs font-semibold">Primary Color <input type="color" value={themeDraft.primaryColor} onChange={(e) => setThemeDraft({ ...themeDraft, primaryColor: e.target.value })} className="block w-full h-10 mt-1 rounded cursor-pointer" /></label>
                <label className="text-xs font-semibold">Secondary Color <input type="color" value={themeDraft.secondaryColor} onChange={(e) => setThemeDraft({ ...themeDraft, secondaryColor: e.target.value })} className="block w-full h-10 mt-1 rounded cursor-pointer" /></label>
                <label className="text-xs font-semibold">Accent Color <input type="color" value={themeDraft.accentColor} onChange={(e) => setThemeDraft({ ...themeDraft, accentColor: e.target.value })} className="block w-full h-10 mt-1 rounded cursor-pointer" /></label>
              </div>
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="font-bold text-sm">Motion Settings (Per-Hospital)</h3>
                <div className="flex flex-wrap gap-2">
                  {(['minimal', 'balanced', 'expressive'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMotionDraft({ ...motionDraft, preset })}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize border ${
                        motionDraft.preset === preset ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-xs pt-1">
                  {([
                    ['heroAnimation', 'Hero Animation'],
                    ['pointerParallax', 'Desktop Pointer Parallax'],
                    ['scrollReveal', 'Scroll Reveal'],
                    ['buttonMicroInteractions', 'Button Micro-Interactions'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={motionDraft[key]}
                        onChange={(e) => setMotionDraft({ ...motionDraft, [key]: e.target.checked })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <button onClick={() => saveThemeMutation.mutate()} className="brand-btn px-6 py-2.5 text-sm font-semibold">Publish Theme & Motion Live</button>
            </div>
          )}

          {/* PLATFORM SUPER ADMIN */}
          {tab === 'platform' && isSuperAdmin && platformData && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200"><div className="text-xs text-slate-500">Total Hospitals</div><div className="text-2xl font-extrabold">{platformData.totalTenants}</div></div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200"><div className="text-xs text-slate-500">Active Supervisors</div><div className="text-2xl font-extrabold">{platformData.activeSupervisors}</div></div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200"><div className="text-xs text-slate-500">Total Doctors</div><div className="text-2xl font-extrabold">{platformData.totalDoctors}</div></div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200"><div className="text-xs text-slate-500">Platform Audit Events</div><div className="text-2xl font-extrabold">{platformData.totalAuditEvents}</div></div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-base">Register New Hospital Tenant</h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input placeholder="Hospital Name" value={newHospitalName} onChange={(e) => setNewHospitalName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="URL Slug (e.g. apex-care)" value={newHospitalSlug} onChange={(e) => setNewHospitalSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input placeholder="City" value={newHospitalCity} onChange={(e) => setNewHospitalCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <button onClick={() => createTenantMutation.mutate()} disabled={!newHospitalName || !newHospitalSlug} className="brand-btn px-5 py-2 text-xs font-semibold disabled:opacity-50">
                  + Register Hospital Tenant
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-base flex items-center gap-2"><Database className="h-4 w-4 text-teal-600" /> Database Portability & Migration Verification</h2>
                    <p className="text-xs text-slate-500">Runs a real portable export, SHA-256 checksum check, and full import into an isolated target database.</p>
                  </div>
                  <button onClick={() => void verifyMigration()} className="brand-btn px-4 py-2 text-xs font-semibold">Run Live Migration Test</button>
                </div>
                {migrationResult && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" /> {migrationResult}
                  </div>
                )}
              </div>

              {platformUsage && (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-extrabold text-lg">Infrastructure Usage & Cloudflare Free-Tier Quotas</h2>
                      <p className="text-xs text-slate-500">
                        Internal alert thresholds: {platformUsage.thresholds.join('% · ')}% · Public Cache Hit Ratio: <strong>{platformUsage.cacheHitRatio}%</strong> · Est. Paid Overage: <strong>${platformUsage.estimatedMonthlyOverageUsd.toFixed(4)}</strong>
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700">
                      Shared Worker + D1 + R2
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {platformUsage.metrics.map((m) => (
                      <div key={m.key} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-700">{m.label}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            m.thresholdLevel === 'ok' ? 'bg-emerald-100 text-emerald-700' :
                            m.thresholdLevel === 'info' ? 'bg-sky-100 text-sky-700' :
                            m.thresholdLevel === 'warning' ? 'bg-amber-100 text-amber-700' :
                            'bg-rose-100 text-rose-700'
                          }`}>{m.thresholdLevel}</span>
                        </div>
                        <div className="text-sm font-extrabold">
                          {m.used.toLocaleString()} <span className="text-xs font-normal text-slate-500">/ {m.freeAllowance.toLocaleString()} {m.unit}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${m.percentUsed >= 85 ? 'bg-rose-500' : m.percentUsed >= 70 ? 'bg-amber-500' : 'bg-teal-600'}`}
                            style={{ width: `${Math.max(1, Math.min(100, m.percentUsed))}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>{m.percentUsed}% used</span>
                          <span>Remaining: {m.remaining.toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {platformUsage.perTenant.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                          <tr><th className="p-2.5">Tenant ID</th><th className="p-2.5">Requests</th><th className="p-2.5">DB Reads</th><th className="p-2.5">DB Writes</th><th className="p-2.5">Cache Hits</th><th className="p-2.5">Cache Misses</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {platformUsage.perTenant.map((row) => (
                            <tr key={row.tenant_id}>
                              <td className="p-2.5 font-mono font-semibold">{row.tenant_id}</td>
                              <td className="p-2.5">{row.worker_requests}</td>
                              <td className="p-2.5">{row.db_reads}</td>
                              <td className="p-2.5">{row.db_writes}</td>
                              <td className="p-2.5 text-emerald-700 font-semibold">{row.cache_hits}</td>
                              <td className="p-2.5 text-slate-500">{row.cache_misses}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Edit Service Details & Image Modal */}
      {editingService && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base">Edit Service & Image</h3>
              <button onClick={() => setEditingService(null)} className="p-1 rounded hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <label className="block font-semibold text-slate-700">Service Title
              <input value={srvEditForm.title} onChange={(e) => setSrvEditForm({ ...srvEditForm, title: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block font-semibold text-slate-700">Base Price (INR)
                <input type="number" value={srvEditForm.basePrice} onChange={(e) => setSrvEditForm({ ...srvEditForm, basePrice: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
              </label>
              <label className="block font-semibold text-slate-700">Discounted Price
                <input type="number" value={srvEditForm.discountedPrice} onChange={(e) => setSrvEditForm({ ...srvEditForm, discountedPrice: e.target.value })} placeholder="Optional" className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
              </label>
            </div>
            <label className="block font-semibold text-slate-700">Description
              <textarea rows={3} value={srvEditForm.description} onChange={(e) => setSrvEditForm({ ...srvEditForm, description: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
            </label>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <ImageUploadField
                tenantId={activeTenantId}
                label="Service Image"
                value={srvEditForm.imageUrl}
                category="service"
                onChange={(url) => setSrvEditForm({ ...srvEditForm, imageUrl: url })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditingService(null)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold">Cancel</button>
              <button onClick={() => saveServiceMutation.mutate()} className="brand-btn px-5 py-2 font-semibold">Save Service</button>
            </div>
          </div>
        </div>
      )}

      {/* Full Doctor Details Editor Modal (Tenant-Isolated) */}
      {editingDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Edit Doctor Details — {editingDoctor.fullName}</h3>
                <p className="text-xs text-slate-500">Scoped strictly to {activeTenant?.name}. Changes never affect other hospitals.</p>
              </div>
              <button onClick={() => setEditingDoctor(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-5 overflow-auto flex-1 space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">Full Name
                  <input value={doctorForm.fullName} onChange={(e) => setDoctorForm({ ...doctorForm, fullName: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Designation
                  <input value={doctorForm.designation} onChange={(e) => setDoctorForm({ ...doctorForm, designation: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Qualifications
                  <input value={doctorForm.qualifications} onChange={(e) => setDoctorForm({ ...doctorForm, qualifications: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Medical Registration No.
                  <input value={doctorForm.registrationNumber} onChange={(e) => setDoctorForm({ ...doctorForm, registrationNumber: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Speciality
                  <input value={doctorForm.speciality} onChange={(e) => setDoctorForm({ ...doctorForm, speciality: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Sub-Speciality
                  <input value={doctorForm.subSpeciality} onChange={(e) => setDoctorForm({ ...doctorForm, subSpeciality: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Experience (Years)
                  <input type="number" value={doctorForm.experienceYears} onChange={(e) => setDoctorForm({ ...doctorForm, experienceYears: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Languages (comma-separated)
                  <input value={doctorForm.languages} onChange={(e) => setDoctorForm({ ...doctorForm, languages: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Consultation Fee (INR)
                  <input type="number" value={doctorForm.consultationFee} onChange={(e) => setDoctorForm({ ...doctorForm, consultationFee: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Follow-Up Fee (INR)
                  <input type="number" value={doctorForm.followUpFee} onChange={(e) => setDoctorForm({ ...doctorForm, followUpFee: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <label className="font-semibold text-slate-700">Online Consultation Fee (INR)
                  <input type="number" value={doctorForm.onlineConsultationFee} onChange={(e) => setDoctorForm({ ...doctorForm, onlineConsultationFee: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
                </label>
                <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <ImageUploadField
                    tenantId={activeTenantId}
                    label="Doctor Profile Photo"
                    value={doctorForm.profileImageUrl}
                    category="doctor"
                    onChange={(url) => setDoctorForm({ ...doctorForm, profileImageUrl: url })}
                  />
                </div>
              </div>
              <label className="block font-semibold text-slate-700">Biography
                <textarea rows={3} value={doctorForm.biography} onChange={(e) => setDoctorForm({ ...doctorForm, biography: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
              </label>
              <label className="block font-semibold text-slate-700">Reason for Update (Audit Log)
                <input value={doctorForm.changeReason} onChange={(e) => setDoctorForm({ ...doctorForm, changeReason: e.target.value })} placeholder="e.g., Updated qualifications & consultation fee" className="mt-1 w-full px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg" />
              </label>
              <div className="flex gap-6 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={doctorForm.isFeatured} onChange={(e) => setDoctorForm({ ...doctorForm, isFeatured: e.target.checked })} />
                  Featured on Website
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={doctorForm.isActive} onChange={(e) => setDoctorForm({ ...doctorForm, isActive: e.target.checked })} />
                  Active / Visible Publicly
                </label>
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button onClick={() => setEditingDoctor(null)} className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700">Cancel</button>
              <button
                onClick={() => saveDoctorDetailsMutation.mutate()}
                disabled={saveDoctorDetailsMutation.isPending || !doctorForm.fullName.trim()}
                className="brand-btn px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {saveDoctorDetailsMutation.isPending ? 'Saving...' : 'Save Doctor Details'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin-Only Disable Supervisor Confirmation Modal */}
      {disableTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-rose-700">Disable Supervisor Account</h3>
            <p className="text-xs text-slate-600">
              You are disabling <strong>{disableTarget.fullName}</strong> (Slot {disableTarget.supervisorSlot}).
              All active sessions will be immediately revoked, new logins blocked, and historical audit records preserved under their original identity.
            </p>
            <label className="block text-xs font-semibold text-slate-700">
              Reason for deactivation (required)
              <textarea
                rows={3}
                value={disableReason}
                onChange={(e) => setDisableReason(e.target.value)}
                placeholder="e.g., Role transition / end of contract"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { setDisableTarget(null); setDisableReason(''); }} className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
                Cancel
              </button>
              <button
                disabled={disableReason.trim().length < 3 || disableSupervisorMutation.isPending}
                onClick={() => disableSupervisorMutation.mutate({ id: disableTarget.id, reason: disableReason })}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
              >
                Confirm Disable
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Before/After Visual Diff Modal */}
      {diffEventId && diffData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Before vs After Comparison (v{diffData.event.versionNumber})</h3>
                <p className="text-xs text-slate-500">
                  {diffData.event.entityDisplayName} · By {diffData.event.actorNameSnapshot} ({diffData.event.actorRole}) · {formatLocalTime(diffData.event.timestampUtc)}
                </p>
              </div>
              <button onClick={() => setDiffEventId(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-5 overflow-auto flex-1 space-y-2">
              {diffData.diff.entries
                .filter((e) => e.changeType !== 'unchanged')
                .map((entry) => (
                  <div key={entry.field} className="grid grid-cols-3 gap-3 text-xs p-3 rounded-xl border border-slate-200">
                    <div className="font-bold text-slate-700">{entry.field}</div>
                    <div className="p-2 rounded bg-rose-50 text-rose-800 break-all">
                      <div className="text-[9px] uppercase font-bold opacity-60">Previous</div>
                      {JSON.stringify(entry.previousValue)}
                    </div>
                    <div className="p-2 rounded bg-emerald-50 text-emerald-800 break-all">
                      <div className="text-[9px] uppercase font-bold opacity-60">New</div>
                      {JSON.stringify(entry.newValue)}
                    </div>
                  </div>
                ))}
              {diffData.diff.changedFields.length === 0 && (
                <p className="text-xs text-slate-500">No field-level diffs recorded (metadata or login event).</p>
              )}
              <div className="text-[10px] font-mono text-slate-400 pt-3 break-all">
                SHA-256 Chain Hash: {diffData.event.eventHash}
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-500">Reason: {diffData.event.changeReason || '—'}</span>
              {(user.role === 'hospital_admin' || isSuperAdmin) && diffData.event.previousValues && (
                <button
                  onClick={() => restoreMutation.mutate(diffData.event.eventId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore Previous Version
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
