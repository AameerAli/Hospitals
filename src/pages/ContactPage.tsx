import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import { buildMapsUrl, buildWhatsAppUrl, formatFullAddress } from '../utils/format';

export default function ContactPage({ config }: { config: SiteConfig }) {
  const { hospital, contact } = config;
  const fullAddress = formatFullAddress(hospital);
  const mapsUrl = buildMapsUrl(hospital);
  const whatsappUrl = buildWhatsAppUrl(hospital.whatsapp || hospital.phone, contact.whatsappDefaultMessage);

  return (
    <>
      <PageHeader
        eyebrow={contact.eyebrow}
        title={contact.title}
        description={contact.description}
        breadcrumb="Contact"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="brand-card p-6 sm:p-8 space-y-5">
            <h2 className="font-bold text-xl text-slate-950">Direct Hospital Helplines</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <a
                href={`tel:${hospital.phone}`}
                className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 hover:border-teal-500 transition"
              >
                <Phone className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-500">General Desk</div>
                  <div className="text-sm font-bold text-slate-950">{hospital.phone}</div>
                </div>
              </a>
              <a
                href={`tel:${hospital.emergencyPhone}`}
                className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50/50 hover:border-rose-400 transition"
              >
                <Phone className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-rose-700">{contact.emergencyNote}</div>
                  <div className="text-sm font-bold text-rose-900">{hospital.emergencyPhone}</div>
                </div>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 hover:border-teal-500 transition"
              >
                <MessageCircle className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-500">WhatsApp Enquiry</div>
                  <div className="text-sm font-bold text-slate-950 flex items-center gap-1">
                    Open WhatsApp <ExternalLink className="h-3.5 w-3.5" />
                  </div>
                </div>
              </a>
              <a
                href={`mailto:${hospital.email}`}
                className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 hover:border-teal-500 transition"
              >
                <Mail className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-500">Email</div>
                  <div className="text-sm font-bold text-slate-950 break-all">{hospital.email}</div>
                </div>
              </a>
            </div>
          </div>

          <div className="brand-card p-6 sm:p-8 space-y-3">
            <h2 className="font-bold text-xl text-slate-950 flex items-center gap-2">
              <Clock className="h-5 w-5 text-teal-600" /> Hours & Visiting
            </h2>
            <p className="text-sm text-slate-700"><strong>OPD:</strong> {contact.opdHours}</p>
            <p className="text-sm text-slate-700"><strong>Visiting Hours:</strong> {contact.visitingHours}</p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="brand-card p-6 sm:p-8 h-full flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <h2 className="font-bold text-xl text-slate-950 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-teal-600" /> Hospital Address
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">{fullAddress}</p>
              <p className="text-xs text-slate-500">{hospital.name}</p>
            </div>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="brand-btn inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold"
            >
              <MapPin className="h-4 w-4" /> Open in Google Maps
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
