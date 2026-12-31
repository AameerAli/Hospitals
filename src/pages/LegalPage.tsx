import type { LegalDocument } from '../types/config';
import PageHeader from '../components/common/PageHeader';

export default function LegalPage({ doc }: { doc: LegalDocument }) {
  return (
    <>
      <PageHeader
        eyebrow="Legal Information"
        title={doc.title}
        description={`Last updated: ${doc.lastUpdated}`}
        breadcrumb={doc.title}
      />
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        {doc.sections.map((sec) => (
          <article key={sec.heading} className="brand-card p-6 sm:p-8">
            <h2 className="font-bold text-lg text-slate-950 mb-2">{sec.heading}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec.body}</p>
          </article>
        ))}
      </section>
    </>
  );
}
