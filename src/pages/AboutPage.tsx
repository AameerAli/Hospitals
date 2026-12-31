import { Award, CheckCircle2 } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import SmartImage from '../components/common/SmartImage';

export default function AboutPage({ config }: { config: SiteConfig }) {
  const { about, branding } = config;
  return (
    <>
      <PageHeader
        eyebrow={about.eyebrow}
        title={about.title}
        description={about.lead}
        breadcrumb="About Hospital"
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          {about.story.map((p, i) => (
            <p key={i} className="text-base text-slate-600 leading-relaxed">{p}</p>
          ))}
          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
                Vision
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">{about.vision}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--brand-primary)' }}>
                Mission
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">{about.mission}</p>
            </div>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <SmartImage
              src={about.heroImage.src}
              alt={about.heroImage.alt}
              fallback={branding.fallbackImage}
              eager
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="bg-white border-y border-slate-200/80 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {about.metrics.map((m) => (
            <div key={m.label}>
              <div className="text-3xl font-extrabold text-slate-950">{m.value}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mb-8">Core Clinical Values</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {about.values.map((v) => (
            <div key={v.title} className="brand-card p-6">
              <h3 className="font-bold text-lg text-slate-950 mb-2">{v.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{v.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border-t border-slate-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 mb-8">Accreditations</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {about.accreditations.map((cert) => (
              <div key={cert.id} className="brand-card p-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Award className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
                    {cert.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="h-3 w-3" /> Valid
                  </span>
                </div>
                <h3 className="font-bold text-base text-slate-950">{cert.name}</h3>
                <p className="text-xs text-slate-500">{cert.issuingAuthority}</p>
                <p className="text-xs text-slate-600">{cert.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
