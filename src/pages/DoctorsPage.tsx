import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import DoctorCard from '../components/cards/DoctorCard';

export default function DoctorsPage({ config }: { config: SiteConfig }) {
  const { doctors, departments, branding } = config;
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState(searchParams.get('department') || 'all');

  const filtered = doctors.items.filter((d) => {
    const matchesDept = deptFilter === 'all' || d.departmentId === deptFilter;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      d.fullName.toLowerCase().includes(q) ||
      d.speciality.toLowerCase().includes(q) ||
      d.qualifications.toLowerCase().includes(q);
    return matchesDept && matchesQ;
  });

  return (
    <>
      <PageHeader
        eyebrow={doctors.eyebrow}
        title={doctors.title}
        description={doctors.description}
        breadcrumb="Doctors"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap gap-3 mb-8">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or speciality..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none"
          >
            <option value="all">All Departments</option>
            {departments.items.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="brand-card p-10 text-center text-sm text-slate-500">
            No specialists match your current filter.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((doc) => (
              <DoctorCard key={doc.id} doc={doc} fallbackImage={branding.fallbackImage} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
