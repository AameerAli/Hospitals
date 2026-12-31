import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import { formatInr } from '../utils/format';

export default function DiagnosticsPage({ config }: { config: SiteConfig }) {
  const { diagnostics } = config;
  return (
    <>
      <PageHeader
        eyebrow={diagnostics.eyebrow}
        title={diagnostics.title}
        description={diagnostics.description}
        breadcrumb="Diagnostic Services"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-2 gap-6">
          {diagnostics.items.map((item) => (
            <article key={item.id} className="brand-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
                    {item.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" /> {item.turnaround}
                  </span>
                </div>
                <h2 className="font-bold text-xl text-slate-950 mb-2">{item.name}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
              <div className="pt-4 mt-5 border-t border-slate-100 flex items-center justify-between">
                <span className="text-lg font-extrabold text-slate-950">{formatInr(item.price)}</span>
                <Link to="/appointment" className="text-xs font-semibold hover:underline" style={{ color: 'var(--brand-primary)' }}>
                  Enquire →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
