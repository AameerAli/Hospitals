import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Info, Mail, MessageCircle, Phone } from 'lucide-react';
import type { SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import { buildWhatsAppUrl, formatInr } from '../utils/format';

export default function AppointmentPage({ config }: { config: SiteConfig }) {
  const { hospital, departments, doctors, contact } = config;
  const [searchParams] = useSearchParams();
  const preselectedDoctor = doctors.items.find((d) => d.id === searchParams.get('doctor'));

  const [deptId, setDeptId] = useState(preselectedDoctor?.departmentId ?? '');
  const [doctorId, setDoctorId] = useState(preselectedDoctor?.id ?? '');
  const [preferredDate, setPreferredDate] = useState('');
  const [consultationType, setConsultationType] = useState<'In-Person Visit' | 'Online Consultation'>('In-Person Visit');

  const selectedDept = departments.items.find((d) => d.id === deptId);
  const selectedDoctor = doctors.items.find((d) => d.id === doctorId);

  const messageLines = [
    `Hello ${hospital.name},`,
    'I would like to enquire about an appointment:',
    selectedDept ? `• Department: ${selectedDept.name}` : null,
    selectedDoctor ? `• Preferred Doctor: ${selectedDoctor.fullName}` : null,
    `• Type: ${consultationType}`,
    preferredDate ? `• Preferred Date: ${preferredDate}` : null,
    'Please share available slot timings.',
  ].filter(Boolean);

  const whatsappUrl = buildWhatsAppUrl(
    hospital.whatsapp || hospital.phone,
    messageLines.join('\n')
  );
  const mailtoUrl = `mailto:${hospital.email}?subject=${encodeURIComponent(
    `Appointment Enquiry - ${selectedDoctor?.fullName ?? hospital.shortName}`
  )}&body=${encodeURIComponent(messageLines.join('\n'))}`;

  const availableDoctors = deptId
    ? doctors.items.filter((d) => d.departmentId === deptId)
    : doctors.items;

  return (
    <>
      <PageHeader
        eyebrow="Direct Enquiry"
        title="Appointment Enquiry"
        description="Choose your preferred department or specialist below to open a pre-filled enquiry in WhatsApp, email, or phone."
        breadcrumb="Appointment Enquiry"
      />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-900">
          <Info className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
          <p>{contact.appointmentNote}</p>
        </div>

        <div className="brand-card p-6 sm:p-8 space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="dept-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Department (Optional)
              </label>
              <select
                id="dept-select"
                value={deptId}
                onChange={(e) => {
                  setDeptId(e.target.value);
                  setDoctorId('');
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                <option value="">Any Department</option>
                {departments.items.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Specialist (Optional)
              </label>
              <select
                id="doc-select"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                <option value="">Any Available Specialist</option>
                {availableDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} — {formatInr(d.consultationFee)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="date-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Date (Optional)
              </label>
              <input
                id="date-input"
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Consultation Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['In-Person Visit', 'Online Consultation'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setConsultationType(type)}
                    className={`py-2.5 px-2 text-xs font-semibold rounded-xl border transition ${
                      consultationType === type
                        ? 'bg-slate-950 text-white border-slate-950'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100 flex flex-col sm:flex-row flex-wrap gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="brand-btn inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold flex-1"
            >
              <MessageCircle className="h-4 w-4" />
              Continue to WhatsApp
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
            <a
              href={`tel:${hospital.phone}`}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl border border-slate-300 bg-white text-slate-900 hover:border-slate-900 transition"
            >
              <Phone className="h-4 w-4" /> Call {hospital.phone}
            </a>
            <a
              href={mailtoUrl}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl border border-slate-300 bg-white text-slate-900 hover:border-slate-900 transition"
            >
              <Mail className="h-4 w-4" /> Email Desk
            </a>
          </div>

          {contact.externalFormUrl && (
            <div className="pt-2">
              <a
                href={contact.externalFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                style={{ color: 'var(--brand-primary)' }}
              >
                Or open external appointment form <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
