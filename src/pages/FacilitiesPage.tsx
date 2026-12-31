import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import SmartImage from '../components/common/SmartImage';

export default function FacilitiesPage({ config }: { config: SiteConfig }) {
  const { facilities, branding } = config;
  return (
    <>
      <PageHeader
        eyebrow={facilities.eyebrow}
        title={facilities.title}
        description={facilities.description}
        breadcrumb="Facilities"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-2 gap-8">
          {facilities.items.map((item) => (
            <article key={item.id} className="brand-card overflow-hidden flex flex-col">
              {item.image && (
                <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                  <SmartImage
                    src={item.image}
                    alt={item.title}
                    fallback={branding.fallbackImage}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6">
                <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--brand-primary)' }}>
                  {item.category}
                </p>
                <h2 className="font-bold text-xl text-slate-950 mb-2">{item.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
