import { Navigate, Route, Routes } from 'react-router-dom';
import PublicHospitalPage from './pages/PublicHospitalPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicHospitalPage defaultSlug="aurelia-care" />} />
      <Route path="/h/:slug" element={<PublicHospitalPage />} />
      <Route path="/h/:slug/book" element={<BookAppointmentPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<DashboardPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
