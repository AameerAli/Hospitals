import { CheckCircle2 } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';

export default function PatientInfoPage({ config }: { config: SiteConfig }) {
  const { patientInfo } = config;
  return (
    <>
      <PageHeader
        eyebrow={patientInfo.eyebrow}
        title={patientInfo.title}
        description={patientInfo.description}
        breadcrumb="Patient Information"
      />
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        {patientInfo.sections.map((section) => (
          <div key={section.title} className="brand-card p-6 sm:p-8">
            <h2 className="font-bold text-xl text-slate-950 mb-4">{section.title}</h2>
            <ul className="space-y-3">
              {section.items.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}
