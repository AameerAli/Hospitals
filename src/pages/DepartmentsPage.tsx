import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import DepartmentCard from '../components/cards/DepartmentCard';

export default function DepartmentsPage({ config }: { config: SiteConfig }) {
  const { departments } = config;
  return (
    <>
      <PageHeader
        eyebrow={departments.eyebrow}
        title={departments.title}
        description={departments.description}
        breadcrumb="Departments"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-6">
          {departments.items.map((dept) => (
            <div key={dept.id} className="space-y-3">
              <DepartmentCard dept={dept} />
              {dept.highlights && dept.highlights.length > 0 && (
                <div className="flex flex-wrap gap-2 px-1">
                  {dept.highlights.map((h) => (
                    <span
                      key={h}
                      className="text-[11px] font-medium text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-full"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
