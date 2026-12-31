import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Award, CheckCircle2, MessageCircle, Phone, Star } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import ReactiveHero from '../components/hero/ReactiveHero';
import DepartmentCard from '../components/cards/DepartmentCard';
import DoctorCard from '../components/cards/DoctorCard';
import SmartImage from '../components/common/SmartImage';
import { getScrollRevealProps } from '../components/animations/motion';
import { buildWhatsAppUrl, formatInr } from '../utils/format';

export default function HomePage({ config }: { config: SiteConfig }) {
  const { homepage, departments, doctors, services, about, testimonials, faq, hospital, branding, contact, theme } = config;
  const scrollEnabled = theme.motionSettings.scrollReveal;
  const durationScale = theme.motionSettings.durationScale;
  const whatsappUrl = buildWhatsAppUrl(hospital.whatsapp || hospital.phone, contact.whatsappDefaultMessage);

  const sectionRenderers: Record<string, () => React.ReactNode> = {
    highlights: () => (
      <section key="highlights" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
            {homepage.highlights.eyebrow}
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            {homepage.highlights.title}
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {homepage.highlights.items.map((item, i) => (
            <motion.div
              key={item.number}
              {...getScrollRevealProps(scrollEnabled, i * 0.06, durationScale)}
              className="border-t-2 border-slate-200 pt-5"
            >
              <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--brand-primary)' }}>
                {item.number}
              </span>
              <h3 className="text-xl font-bold text-slate-950 mt-2 mb-2">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            </motion.div>
          ))}
        </div>
      </section>
    ),
    departments: () => (
      <section key="departments" className="bg-white border-y border-slate-200/80 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
                {departments.eyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
                {departments.title}
              </h2>
            </div>
            <Link to="/departments" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
              All Departments <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {departments.items.map((dept, i) => (
              <motion.div key={dept.id} {...getScrollRevealProps(scrollEnabled, i * 0.05, durationScale)}>
                <DepartmentCard dept={dept} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    ),
    doctors: () => (
      <section key="doctors" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
              {doctors.eyebrow}
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              {doctors.title}
            </h2>
          </div>
          <Link to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
            Meet All Doctors <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {doctors.items.slice(0, 4).map((doc, i) => (
            <motion.div key={doc.id} {...getScrollRevealProps(scrollEnabled, i * 0.05, durationScale)}>
              <DoctorCard doc={doc} fallbackImage={branding.fallbackImage} />
            </motion.div>
          ))}
        </div>
      </section>
    ),
    services: () => (
      <section key="services" className="bg-white border-y border-slate-200/80 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
                {services.eyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
                {services.title}
              </h2>
            </div>
            <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
              View All Services <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {services.items.slice(0, 3).map((srv, i) => (
              <motion.article
                key={srv.id}
                {...getScrollRevealProps(scrollEnabled, i * 0.05, durationScale)}
                className="brand-card overflow-hidden flex flex-col"
              >
                {srv.image && (
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <SmartImage
                      src={srv.image}
                      alt={srv.title}
                      fallback={branding.fallbackImage}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold uppercase tracking-wide" style={{ color: 'var(--brand-primary)' }}>
                      {srv.isPackage ? 'Health Package' : srv.category}
                    </span>
                    <span className="text-slate-500">{srv.durationMinutes} mins</span>
                  </div>
                  <h3 className="font-bold text-lg text-slate-950 mb-2">{srv.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed flex-1">{srv.description}</p>
                  <div className="pt-4 mt-5 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-extrabold text-slate-950">
                        {formatInr(srv.discountedPrice ?? srv.basePrice)}
                      </span>
                      {srv.discountedPrice && (
                        <span className="text-xs text-slate-400 line-through">{formatInr(srv.basePrice)}</span>
                      )}
                    </div>
                    <Link to="/appointment" className="text-xs font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
                      Enquire →
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>
    ),
    accreditations: () => (
      <section key="accreditations" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="mb-10">
          <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
            Verified Quality
          </p>
          <h2 className="text-3xl font-extrabold text-slate-950 tracking-tight">
            Accreditations & Standards
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {about.accreditations.map((cert, i) => (
            <motion.div
              key={cert.id}
              {...getScrollRevealProps(scrollEnabled, i * 0.05, durationScale)}
              className="brand-card p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Award className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
                  {cert.category}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="h-3 w-3" /> Valid
                </span>
              </div>
              <h3 className="font-bold text-base text-slate-950">{cert.name}</h3>
              <p className="text-xs text-slate-500">{cert.issuingAuthority}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{cert.description}</p>
              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 flex justify-between">
                <span>No: {cert.certificateNumber}</span>
                <span>Valid till {cert.expiryDate}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </section>
    ),
    testimonials: () => (
      <section key="testimonials" className="bg-white border-y border-slate-200/80 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
              {testimonials.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mb-6">{testimonials.title}</h2>
            <div className="space-y-4">
              {testimonials.items.slice(0, 2).map((t) => (
                <blockquote key={t.id} className="brand-card p-6">
                  <div className="flex items-center gap-1 text-amber-500 mb-3">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">“{t.comment}”</p>
                  <footer className="text-xs font-semibold text-slate-500 mt-4">
                    {t.patientName} · {t.departmentName} · {t.treatmentDate}
                  </footer>
                </blockquote>
              ))}
            </div>
            <Link to="/testimonials" className="inline-flex items-center gap-1.5 text-xs font-semibold mt-5 hover:underline" style={{ color: 'var(--brand-primary)' }}>
              Read More Stories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
              {faq.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mb-6">{faq.title}</h2>
            <div className="space-y-3">
              {faq.items.slice(0, 3).map((item) => (
                <details key={item.id} className="brand-card p-5" open>
                  <summary className="font-semibold text-sm text-slate-950 cursor-pointer list-none">
                    {item.question}
                  </summary>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.answer}</p>
                </details>
              ))}
            </div>
            <Link to="/faqs" className="inline-flex items-center gap-1.5 text-xs font-semibold mt-5 hover:underline" style={{ color: 'var(--brand-primary)' }}>
              View All FAQs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    ),
    cta: () => (
      <section key="cta" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="bg-slate-950 text-white rounded-2xl p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-400 mb-2">
              {homepage.ctaBanner.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {homepage.ctaBanner.title}
            </h2>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              {homepage.ctaBanner.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="brand-btn inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
            >
              <MessageCircle className="h-4 w-4" />
              {homepage.ctaBanner.primaryLabel}
            </a>
            <a
              href={`tel:${hospital.phone}`}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl border border-slate-700 text-white hover:bg-slate-800 transition"
            >
              <Phone className="h-4 w-4" /> {hospital.phone}
            </a>
          </div>
        </div>
      </section>
    ),
  };

  const orderedSections =
    homepage.sections.length > 0
      ? [...homepage.sections].filter((s) => s.enabled).sort((a, b) => a.order - b.order)
      : Object.keys(sectionRenderers).map((id, order) => ({ id, enabled: true, order }));

  return (
    <>
      <ReactiveHero config={config} />
      {orderedSections.map((s) => sectionRenderers[s.id]?.())}
    </>
  );
}
