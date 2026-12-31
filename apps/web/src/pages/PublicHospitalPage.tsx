import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Award,
  Baby,
  Bone,
  Brain,
  CalendarCheck,
  CheckCircle2,
  Clock,
  HeartPulse,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  AlertTriangle,
  ArrowRight,
  Building2,
  Search,
} from 'lucide-react';
import type {
  BlogArticle,
  Certificate,
  Department,
  Doctor,
  FaqItem,
  MedicalService,
  Tenant,
  Testimonial,
  ThemeConfig,
} from '@hospitalos/domain';
import { apiFetch, formatInr } from '../lib/api';
import ReactiveHero from '../design-system/components/ReactiveHero';

interface PublicSiteBundle {
  tenant: Tenant;
  theme: ThemeConfig | null;
  departments: Department[];
  doctors: Doctor[];
  services: MedicalService[];
  certificates: Certificate[];
  testimonials: Testimonial[];
  faqs: FaqItem[];
  blogs: BlogArticle[];
}

const iconMap: Record<string, typeof HeartPulse> = {
  HeartPulse,
  Brain,
  Bone,
  Baby,
  Stethoscope,
};

export default function PublicHospitalPage({ defaultSlug }: { defaultSlug?: string }) {
  const params = useParams();
  const navigate = useNavigate();
  const slug = params.slug ?? defaultSlug ?? 'aurelia-care';
  const [doctorSearch, setDoctorSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');

  const { data: hospitalsData } = useQuery({
    queryKey: ['public-hospitals'],
    queryFn: () => apiFetch<{ hospitals: Array<{ slug: string; name: string; city: string }> }>('/api/v1/public/hospitals'),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-site', slug],
    queryFn: () => apiFetch<PublicSiteBundle>(`/api/v1/public/${slug}/site`),
  });

  useEffect(() => {
    if (!data?.theme) return;
    const t = data.theme;
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', t.primaryColor);
    root.style.setProperty('--brand-secondary', t.secondaryColor);
    root.style.setProperty('--brand-accent', t.accentColor);
    root.style.setProperty('--brand-bg', t.backgroundColor);
    root.style.setProperty('--brand-surface', t.surfaceColor);
    root.style.setProperty('--brand-text', t.textColor);
    root.style.setProperty('--brand-radius', t.borderRadius);
    document.title = data.tenant.seoDefaults?.metaTitle || `${data.tenant.name} | HospitalOS`;
  }, [data]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 border-teal-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading hospital portal...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center">
          <Building2 className="h-12 w-12 mx-auto text-slate-400 mb-3" />
          <h1 className="text-xl font-bold mb-2">Hospital Not Found</h1>
          <p className="text-sm text-slate-600 mb-6">The requested hospital tenant could not be resolved.</p>
          <Link to="/" className="brand-btn inline-flex items-center px-5 py-2.5 text-sm font-semibold">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const { tenant, theme, departments, doctors, services, certificates, testimonials, faqs, blogs } = data;
  const mapsUrl =
    tenant.googleMapsUrl?.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      [tenant.name, tenant.address, tenant.city, tenant.state, tenant.pincode].filter(Boolean).join(', ')
    )}`;
  const filteredDoctors = doctors.filter((d) => {
    const matchesDept = selectedDept === 'all' || d.departmentId === selectedDept;
    const q = doctorSearch.trim().toLowerCase();
    const matchesSearch = !q || d.fullName.toLowerCase().includes(q) || d.speciality.toLowerCase().includes(q) || d.qualifications.toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--brand-bg)', color: 'var(--brand-text)' }}>
      {/* Multi-Tenant SaaS Preview Bar */}
      <div className="bg-slate-900 text-slate-100 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-teal-400" />
            <span className="font-semibold">HospitalOS · Powered by BWT</span>
            <span className="text-slate-400 hidden sm:inline">| Tenant:</span>
            <select
              value={slug}
              onChange={(e) => navigate(`/h/${e.target.value}`)}
              className="bg-slate-800 border border-slate-700 rounded-md px-2 py-0.5 text-xs text-white focus:outline-none"
            >
              {(hospitalsData?.hospitals ?? [{ slug: tenant.slug, name: tenant.name, city: tenant.city }]).map((h) => (
                <option key={h.slug} value={h.slug}>
                  {h.name} ({h.city})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/admin" className="text-teal-300 hover:text-white font-semibold transition">
              Admin & Supervisor Portal →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 backdrop-blur-lg bg-white/90 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to={`/h/${tenant.slug}`} className="flex items-center gap-3">
            {tenant.logoUrl ? (
              <img src={tenant.logoUrl} alt={`${tenant.name} logo`} className="h-10 w-10 rounded-xl object-cover border border-slate-200 shadow-sm bg-white" />
            ) : (
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-bold shadow-sm"
                style={{ background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))' }}
              >
                <HeartPulse className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="font-bold text-base leading-tight">{tenant.name}</div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {tenant.city}, {tenant.state}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#departments" className="hover:text-slate-900 transition">Departments</a>
            <a href="#doctors" className="hover:text-slate-900 transition">Doctors</a>
            <a href="#services" className="hover:text-slate-900 transition">Services & Pricing</a>
            <a href="#certificates" className="hover:text-slate-900 transition">Accreditations</a>
            <a href="#faqs" className="hover:text-slate-900 transition">FAQs</a>
            <a href="#contact" className="hover:text-slate-900 transition">Contact</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {tenant.emergencyPhone && (
              <a
                href={`tel:${tenant.emergencyPhone}`}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition"
              >
                <Phone className="h-3.5 w-3.5" /> 24×7: {tenant.emergencyPhone}
              </a>
            )}
            <Link to={`/h/${tenant.slug}/book`} className="brand-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold">
              <CalendarCheck className="h-4 w-4" /> Book Appointment
            </Link>
          </div>
        </div>
      </header>

      {/* Reactive Multi-Layer Editorial Hero */}
      <ReactiveHero
        tenant={tenant}
        doctorCount={doctors.length}
        departmentCount={departments.length}
        primaryCert={certificates.find((c) => c.status === 'valid')}
        motionSettings={theme?.motionSettings}
      />

      {/* Departments */}
      <section id="departments" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Centers of Excellence</p>
          <h2 className="text-3xl font-extrabold">Specialized Departments</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {departments.map((dept, i) => {
            const Icon = iconMap[dept.icon] ?? Stethoscope;
            return (
              <motion.div
                key={dept.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="brand-card p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition"
              >
                <div
                  className="h-11 w-11 rounded-xl flex items-center justify-center text-white mb-4"
                  style={{ background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-lg mb-1.5">{dept.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-3">{dept.description}</p>
                {dept.headDoctorName && <p className="text-xs font-semibold text-slate-500">HOD: {dept.headDoctorName}</p>}
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Doctors */}
      <section id="doctors" className="bg-white/70 border-y border-slate-200/70 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Medical Faculty</p>
              <h2 className="text-3xl font-extrabold">Our Specialists</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                  placeholder="Search doctor or speciality..."
                  className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredDoctors.map((doc) => (
              <div key={doc.id} className="brand-card border border-slate-200/80 shadow-sm hover:shadow-lg transition flex flex-col overflow-hidden">
                <div className="p-5 flex-1">
                  <div className="flex items-center justify-between mb-3">
                    {doc.profileImageUrl ? (
                      <img src={doc.profileImageUrl} alt={doc.fullName} className="h-14 w-14 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div
                        className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-lg"
                        style={{ background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))' }}
                      >
                        {doc.fullName.split(' ').slice(1, 3).map((w) => w[0]).join('') || 'DR'}
                      </div>
                    )}
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {doc.experienceYears} yrs exp
                    </span>
                  </div>
                  <h3 className="font-bold text-base">{doc.fullName}</h3>
                  <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--brand-primary)' }}>{doc.speciality}</p>
                  <p className="text-xs text-slate-500 mt-1">{doc.qualifications}</p>
                  <p className="text-xs text-slate-600 mt-3 line-clamp-3">{doc.biography}</p>
                </div>
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Consult Fee</div>
                    <div className="text-sm font-bold">{formatInr(doc.consultationFee)}</div>
                  </div>
                  <Link
                    to={`/h/${tenant.slug}/book?doctor=${doc.id}`}
                    className="brand-btn px-3.5 py-1.5 text-xs font-semibold"
                  >
                    Book
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services & Transparent Pricing */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Transparent Care</p>
          <h2 className="text-3xl font-extrabold">Medical Services & Health Packages</h2>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((srv) => (
            <div key={srv.id} className="brand-card border border-slate-200/80 shadow-sm flex flex-col justify-between overflow-hidden">
              {srv.imageUrl && (
                <img src={srv.imageUrl} alt={srv.title} className="w-full h-40 object-cover border-b border-slate-100" />
              )}
              <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {srv.isPackage ? 'Health Package' : srv.category}
                  </span>
                  <span className="text-xs text-slate-400">{srv.durationMinutes} mins</span>
                </div>
                <h3 className="font-bold text-lg mb-2">{srv.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{srv.description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-extrabold" style={{ color: 'var(--brand-primary)' }}>
                    {formatInr(srv.discountedPrice ?? srv.basePrice)}
                  </span>
                  {srv.discountedPrice && srv.basePrice && (
                    <span className="text-xs text-slate-400 line-through">{formatInr(srv.basePrice)}</span>
                  )}
                </div>
                <Link to={`/h/${tenant.slug}/book`} className="text-xs font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
                  Enquire →
                </Link>
              </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Certificates & Accreditations */}
      <section id="certificates" className="bg-white/70 border-y border-slate-200/70 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Verified Quality</p>
            <h2 className="text-3xl font-extrabold">Accreditations & Certificates</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {certificates.map((cert) => (
              <div key={cert.id} className="brand-card p-6 border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Award className="h-5 w-5" style={{ color: 'var(--brand-primary)' }} />
                    {cert.category}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      cert.status === 'valid'
                        ? 'bg-emerald-50 text-emerald-700'
                        : cert.status === 'expiring_soon'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {cert.status === 'valid' ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                    {cert.status === 'valid' ? 'Valid' : cert.status === 'expiring_soon' ? 'Expiring Soon' : 'Expired'}
                  </span>
                </div>
                <h3 className="font-bold text-base">{cert.name}</h3>
                <p className="text-xs text-slate-500">{cert.issuingAuthority}</p>
                <p className="text-xs text-slate-600">{cert.description}</p>
                <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 flex justify-between">
                  <span>No: {cert.certificateNumber}</span>
                  <span>Expires: {cert.expiryDate ?? 'N/A'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials, FAQs, Health Articles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-2 gap-12">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Patient Stories</p>
          <h2 className="text-2xl font-extrabold mb-6">Verified Testimonials</h2>
          <div className="space-y-4">
            {testimonials.map((t) => (
              <div key={t.id} className="brand-card p-5 border border-slate-200/80 shadow-sm">
                <div className="flex items-center gap-1 text-amber-400 mb-2">
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 italic">“{t.comment}”</p>
                <div className="text-xs font-semibold text-slate-500 mt-3">
                  — {t.patientName} · {t.departmentName}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div id="faqs">
          <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>Quick Help</p>
          <h2 className="text-2xl font-extrabold mb-6">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details key={faq.id} className="brand-card p-4 border border-slate-200/80 shadow-sm group" open>
                <summary className="font-semibold text-sm cursor-pointer list-none flex items-center justify-between">
                  {faq.question}
                </summary>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
          {blogs.length > 0 && (
            <div className="mt-8 brand-card p-5 border border-slate-200/80 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--brand-primary)' }}>Health Article</div>
              <h3 className="font-bold text-base">{blogs[0].title}</h3>
              <p className="text-xs text-slate-600 mt-1.5">{blogs[0].excerpt}</p>
            </div>
          )}
        </div>
      </section>

      {/* Footer / Contact */}
      <footer id="contact" className="bg-slate-900 text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid md:grid-cols-3 gap-8 text-sm">
          <div>
            <h3 className="text-white font-bold text-lg mb-2">{tenant.name}</h3>
            <p className="text-slate-400 text-xs leading-relaxed">{tenant.mission || tenant.description}</p>
            <p className="text-[11px] text-slate-500 mt-3">Reg. No: {tenant.registrationNumber}</p>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="text-white font-semibold text-sm mb-2">Contact & Address</h4>
            <p className="flex items-start gap-2"><MapPin className="h-4 w-4 text-teal-400 shrink-0" /> {tenant.address}, {tenant.city}, {tenant.state} - {tenant.pincode}</p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-teal-600 text-teal-300 hover:text-white font-semibold transition mt-1"
            >
              <MapPin className="h-3.5 w-3.5" /> Open in Maps
            </a>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-teal-400" /> {tenant.phone}</p>
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-teal-400" /> {tenant.email}</p>
          </div>
          <div className="space-y-2 text-xs">
            <h4 className="text-white font-semibold text-sm mb-2">Powered by BWT</h4>
            <p className="text-slate-400">Built on HospitalOS by BWT — multi-tenant white-label SaaS platform with complete audit history, strict 2-supervisor governance, and database portability.</p>
            <div className="pt-2 flex gap-3">
              <Link to={`/h/${tenant.slug}/book`} className="text-teal-400 hover:underline font-semibold">Book Appointment</Link>
              <Link to="/admin" className="text-slate-300 hover:underline">Admin Login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
