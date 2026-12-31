import { Star } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';

export default function TestimonialsPage({ config }: { config: SiteConfig }) {
  const { testimonials } = config;
  return (
    <>
      <PageHeader
        eyebrow={testimonials.eyebrow}
        title={testimonials.title}
        description={testimonials.description}
        breadcrumb="Testimonials"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid md:grid-cols-3 gap-6">
        {testimonials.items.map((t) => (
          <blockquote key={t.id} className="brand-card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1 text-amber-500 mb-3">
                {Array.from({ length: t.rating }).map((_, idx) => (
                  <Star key={idx} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">“{t.comment}”</p>
            </div>
            <footer className="text-xs font-semibold text-slate-500 mt-5 pt-4 border-t border-slate-100">
              <div className="text-slate-950">{t.patientName}</div>
              <div>{t.departmentName} · {t.treatmentDate}</div>
            </footer>
          </blockquote>
        ))}
      </section>
    </>
  );
}
