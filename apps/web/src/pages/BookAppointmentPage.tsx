import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, User } from 'lucide-react';
import type { Appointment, Department, Doctor, Tenant } from '@hospitalos/domain';
import { apiFetch, formatInr } from '../lib/api';

export default function BookAppointmentPage() {
  const { slug = 'aurelia-care' } = useParams();
  const [searchParams] = useSearchParams();
  const preselectedDoctor = searchParams.get('doctor') ?? '';

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [doctorId, setDoctorId] = useState(preselectedDoctor);
  const [consultationType, setConsultationType] = useState<'in_person' | 'online'>('in_person');
  const [date, setDate] = useState(tomorrow);
  const [slotTime, setSlotTime] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const { data: site } = useQuery({
    queryKey: ['public-site', slug],
    queryFn: () => apiFetch<{ tenant: Tenant; departments: Department[]; doctors: Doctor[] }>(`/api/v1/public/${slug}/site`),
  });

  const activeDoctorId = doctorId || site?.doctors[0]?.id || '';
  const selectedDoctor = site?.doctors.find((d) => d.id === activeDoctorId);

  const { data: slotsData, isFetching: loadingSlots } = useQuery({
    queryKey: ['slots', slug, activeDoctorId, date],
    enabled: Boolean(activeDoctorId && date),
    queryFn: () =>
      apiFetch<{ slots: Array<{ time: string; available: boolean }> }>(
        `/api/v1/public/${slug}/doctors/${activeDoctorId}/slots?date=${date}`
      ),
  });

  const bookMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ appointment: Appointment }>(`/api/v1/public/${slug}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          doctorId: activeDoctorId,
          departmentId: selectedDoctor?.departmentId ?? null,
          consultationType,
          appointmentDate: date,
          slotTime,
          patientName,
          patientEmail,
          patientPhone,
          reason,
        }),
      }),
    onSuccess: (res) => setConfirmed(res.appointment),
  });

  if (confirmed) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center space-y-4">
          <div className="h-14 w-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold">Appointment Confirmed!</h1>
          <p className="text-sm text-slate-600">
            Your consultation with <strong>{selectedDoctor?.fullName}</strong> is booked.
          </p>
          <div className="bg-slate-50 rounded-xl p-4 text-left text-sm space-y-1.5 border border-slate-200">
            <div className="flex justify-between"><span className="text-slate-500">Booking Reference:</span><strong className="font-mono text-teal-700">{confirmed.bookingRef}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Date & Slot:</span><strong>{confirmed.appointmentDate} at {confirmed.slotTime}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Type:</span><strong className="capitalize">{confirmed.consultationType.replace('_', ' ')}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Consultation Fee:</span><strong>{formatInr(confirmed.feeAmount)}</strong></div>
          </div>
          <Link to={`/h/${slug}`} className="brand-btn inline-flex items-center justify-center w-full py-3 text-sm font-semibold">
            Back to Hospital Website
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <Link to={`/h/${slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6">
          <ArrowLeft className="h-4 w-4" /> Back to {site?.tenant.name ?? 'Hospital'}
        </Link>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="h-10 w-10 rounded-xl bg-teal-600 text-white flex items-center justify-center">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">Book an Appointment</h1>
              <p className="text-xs text-slate-500">{site?.tenant.name} · Concurrency-safe real-time slot booking</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookMutation.mutate();
            }}
            className="space-y-5"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select Specialist</label>
                <select
                  value={activeDoctorId}
                  onChange={(e) => { setDoctorId(e.target.value); setSlotTime(''); }}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                  required
                >
                  {(site?.doctors ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} — {d.speciality} ({formatInr(d.consultationFee)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Consultation Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['in_person', 'online'] as const).map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setConsultationType(t)}
                      className={`py-2.5 text-xs font-semibold rounded-lg border transition ${
                        consultationType === t ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {t === 'in_person' ? 'In-Person Visit' : 'Online Video'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select Date</label>
              <input
                type="date"
                value={date}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => { setDate(e.target.value); setSlotTime(''); }}
                className="w-full sm:w-64 px-3 py-2.5 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Available Time Slots
              </label>
              {loadingSlots ? (
                <p className="text-xs text-slate-500">Checking live availability...</p>
              ) : (slotsData?.slots ?? []).length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  No clinic schedule on this day (try Monday–Saturday).
                </p>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {slotsData?.slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setSlotTime(s.time)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition ${
                        !s.available
                          ? 'bg-slate-100 text-slate-400 border-slate-100 cursor-not-allowed line-through'
                          : slotTime === s.time
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500'
                      }`}
                    >
                      {s.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" /> Patient Details
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <input required placeholder="Full Name" value={patientName} onChange={(e) => setPatientName(e.target.value)} className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg" />
                <input required type="email" placeholder="Email Address" value={patientEmail} onChange={(e) => setPatientEmail(e.target.value)} className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg" />
                <input required placeholder="Phone (+91...)" value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg" />
              </div>
              <textarea placeholder="Brief reason for visit (optional)" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg" />
            </div>

            {bookMutation.error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                {(bookMutation.error as Error).message}
              </div>
            )}

            <button
              type="submit"
              disabled={!slotTime || bookMutation.isPending}
              className="brand-btn w-full py-3.5 text-sm font-semibold disabled:opacity-50"
            >
              {bookMutation.isPending ? 'Reserving Slot...' : `Confirm Booking (${formatInr(consultationType === 'online' ? selectedDoctor?.onlineConsultationFee || selectedDoctor?.consultationFee : selectedDoctor?.consultationFee)})`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
