import { Link } from 'react-router-dom';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import SmartImage from '../components/common/SmartImage';
import { formatInr } from '../utils/format';

export default function ServicesPage({ config }: { config: SiteConfig }) {
  const { services, branding } = config;
  return (
    <>
      <PageHeader
        eyebrow={services.eyebrow}
        title={services.title}
        description={services.description}
        breadcrumb="Medical Services"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.items.map((srv) => (
            <article key={srv.id} className="brand-card overflow-hidden flex flex-col">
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
                <h2 className="font-bold text-lg text-slate-950 mb-2">{srv.title}</h2>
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
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
