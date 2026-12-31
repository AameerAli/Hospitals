import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useSiteConfig } from './hooks/useSiteConfig';
import SiteLayout from './components/layout/SiteLayout';

const HomePage = lazy(() => import('./pages/HomePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const DepartmentsPage = lazy(() => import('./pages/DepartmentsPage'));
const DoctorsPage = lazy(() => import('./pages/DoctorsPage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const FacilitiesPage = lazy(() => import('./pages/FacilitiesPage'));
const DiagnosticsPage = lazy(() => import('./pages/DiagnosticsPage'));
const PatientInfoPage = lazy(() => import('./pages/PatientInfoPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const TestimonialsPage = lazy(() => import('./pages/TestimonialsPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const AppointmentPage = lazy(() => import('./pages/AppointmentPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="h-9 w-9 rounded-full border-3 border-teal-600 border-t-transparent animate-spin" aria-label="Loading" />
    </div>
  );
}

export default function App() {
  const { config, loading } = useSiteConfig();

  if (loading || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 border-teal-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <SiteLayout config={config}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage config={config} />} />
          <Route path="/about" element={<AboutPage config={config} />} />
          <Route path="/departments" element={<DepartmentsPage config={config} />} />
          <Route path="/doctors" element={<DoctorsPage config={config} />} />
          <Route path="/services" element={<ServicesPage config={config} />} />
          <Route path="/facilities" element={<FacilitiesPage config={config} />} />
          <Route path="/diagnostics" element={<DiagnosticsPage config={config} />} />
          <Route path="/patient-info" element={<PatientInfoPage config={config} />} />
          <Route path="/gallery" element={<GalleryPage config={config} />} />
          <Route path="/testimonials" element={<TestimonialsPage config={config} />} />
          <Route path="/faqs" element={<FaqPage config={config} />} />
          <Route path="/contact" element={<ContactPage config={config} />} />
          <Route path="/appointment" element={<AppointmentPage config={config} />} />
          <Route path="/privacy-policy" element={<LegalPage doc={config.legal.privacy} />} />
          <Route path="/terms" element={<LegalPage doc={config.legal.terms} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </SiteLayout>
  );
}
