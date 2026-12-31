import type { HospitalConfig } from '../types/config';

export function formatInr(amount?: number | null): string {
  if (amount == null || Number.isNaN(amount)) return 'On request';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildMapsUrl(hospital: HospitalConfig): string {
  if (hospital.googleMapsUrl?.trim()) return hospital.googleMapsUrl.trim();
  const query = [
    hospital.name,
    hospital.address.street,
    hospital.address.city,
    hospital.address.state,
    hospital.address.postalCode,
  ]
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatFullAddress(hospital: HospitalConfig): string {
  return [
    hospital.address.street,
    hospital.address.city,
    hospital.address.state,
    hospital.address.postalCode,
  ]
    .filter(Boolean)
    .join(', ');
}
