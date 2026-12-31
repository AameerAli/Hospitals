import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import type { DoctorItem } from '../../types/config';
import { formatInr } from '../../utils/format';
import SmartImage from '../common/SmartImage';

export default function DoctorCard({ doc, fallbackImage }: { doc: DoctorItem; fallbackImage?: string }) {
  return (
    <article className="brand-card overflow-hidden flex flex-col hover:border-slate-300 transition-colors">
      <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
        <SmartImage
          src={doc.image}
          alt={doc.fullName}
          fallback={fallbackImage}
          className="w-full h-full object-cover object-top"
        />
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--brand-primary)' }}>
            {doc.departmentName}
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {doc.experienceYears} yrs exp
          </span>
        </div>
        <h3 className="font-bold text-lg text-slate-950 leading-snug">{doc.fullName}</h3>
        <p className="text-xs text-slate-500 mt-1">{doc.qualifications}</p>
        <p className="text-xs text-slate-600 mt-3 line-clamp-3 leading-relaxed flex-1">
          {doc.biography}
        </p>
        <p className="text-[11px] text-slate-500 mt-3 flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 shrink-0" /> {doc.timings}
        </p>
      </div>
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase text-slate-500 font-semibold">Consult Fee</div>
          <div className="text-sm font-bold text-slate-950">{formatInr(doc.consultationFee)}</div>
        </div>
        <Link
          to={`/appointment?doctor=${doc.id}`}
          className="brand-btn px-4 py-2 text-xs font-semibold"
        >
          Enquire
        </Link>
      </div>
    </article>
  );
}
