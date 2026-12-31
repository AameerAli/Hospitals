import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';

export default function FaqPage({ config }: { config: SiteConfig }) {
  const { faq } = config;
  return (
    <>
      <PageHeader
        eyebrow={faq.eyebrow}
        title={faq.title}
        description={faq.description}
        breadcrumb="FAQs"
      />
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-4">
        {faq.items.map((item, idx) => (
          <details key={item.id} className="brand-card p-6" open={idx === 0}>
            <summary className="font-bold text-base text-slate-950 cursor-pointer list-none flex items-center justify-between gap-4">
              <span>{item.question}</span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 shrink-0">
                {item.category}
              </span>
            </summary>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">{item.answer}</p>
          </details>
        ))}
      </section>
    </>
  );
}
