import { Baby, Bone, Brain, HeartPulse, Stethoscope, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DepartmentItem } from '../../types/config';

const iconMap: Record<string, typeof HeartPulse> = {
  HeartPulse,
  Brain,
  Bone,
  Baby,
  Stethoscope,
};

export default function DepartmentCard({ dept }: { dept: DepartmentItem }) {
  const Icon = iconMap[dept.icon] ?? Stethoscope;
  return (
    <article className="brand-card p-6 flex flex-col justify-between hover:border-slate-300 transition-colors">
      <div>
        <div
          className="h-11 w-11 rounded-xl flex items-center justify-center text-white mb-5"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <h3 className="font-bold text-lg text-slate-950 mb-2">{dept.name}</h3>
        <p className="text-sm text-slate-600 leading-relaxed mb-4">{dept.description}</p>
        {dept.headDoctorName && (
          <p className="text-xs font-semibold text-slate-500">HOD: {dept.headDoctorName}</p>
        )}
      </div>
      <div className="pt-4 mt-4 border-t border-slate-100">
        <Link
          to={`/doctors?department=${dept.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--brand-primary)' }}
        >
          View Specialists <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
