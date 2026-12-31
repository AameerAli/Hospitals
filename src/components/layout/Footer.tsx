import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import type { SiteConfig } from '../../types/config';
import { buildMapsUrl, formatFullAddress } from '../../utils/format';

export default function Footer({ config }: { config: SiteConfig }) {
  const { hospital, branding, navigation } = config;
  const fullAddress = formatFullAddress(hospital);
  const mapsUrl = buildMapsUrl(hospital);

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid gap-10 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="text-white font-extrabold text-xl">{hospital.name}</div>
          <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
            {hospital.description}
          </p>
          <div className="space-y-2 text-xs text-slate-400 pt-1">
            {fullAddress && (
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
                <span>{fullAddress}</span>
              </p>
            )}
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-teal-400 shrink-0" />
              <a href={`tel:${hospital.phone}`} className="hover:text-white transition">
                {hospital.phone}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-teal-400 shrink-0" />
              <a href={`mailto:${hospital.email}`} className="hover:text-white transition">
                {hospital.email}
              </a>
            </p>
            {hospital.workingHours && (
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-teal-400 shrink-0" />
                <span>{hospital.workingHours}</span>
              </p>
            )}
          </div>
          <div className="pt-2">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-teal-300 hover:border-teal-500 hover:text-white transition"
            >
              <MapPin className="h-3.5 w-3.5" /> Get Directions
            </a>
          </div>
        </div>

        {navigation.footerColumns.map((col) => (
          <div key={col.title}>
            <h3 className="text-white font-semibold text-sm mb-4">{col.title}</h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              {col.links.map((link) => (
                <li key={link.path}>
                  <Link to={link.path} className="hover:text-white transition">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{branding.copyrightText}</span>
          <div className="flex flex-wrap items-center gap-3">
            {hospital.registrationNumber && <span>Reg. No: {hospital.registrationNumber}</span>}
            {branding.builtByText && (
              <span className="font-semibold text-slate-400">{branding.builtByText}</span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
