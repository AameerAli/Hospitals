import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeartPulse, Lock, Shield } from 'lucide-react';
import { useAuth } from '../lib/auth';

const DEMO_ACCOUNTS = [
  { label: 'Platform Super Admin', email: 'superadmin@hospitalos.com', pass: 'SuperAdmin@2026!', badge: 'SaaS Owner' },
  { label: 'Aurelia Hospital Admin', email: 'admin@aurelia.hospital', pass: 'Admin@2026!', badge: 'Tenant 1 Admin' },
  { label: 'Aurelia Supervisor 1', email: 'sup1@aurelia.hospital', pass: 'Supervisor@2026!', badge: 'Slot 1' },
  { label: 'Aurelia Supervisor 2', email: 'sup2@aurelia.hospital', pass: 'Supervisor@2026!', badge: 'Slot 2' },
  { label: 'Veridian Hospital Admin', email: 'admin@veridian.hospital', pass: 'Admin@2026!', badge: 'Tenant 2 Admin' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@aurelia.hospital');
  const [password, setPassword] = useState('Admin@2026!');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-2 bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="p-8 sm:p-10 bg-slate-900 text-white flex flex-col justify-between">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 mb-8">
              <div className="h-10 w-10 rounded-xl bg-teal-500 flex items-center justify-center">
                <HeartPulse className="h-5 w-5 text-white" />
              </div>
              <span className="font-extrabold text-xl">HospitalOS</span>
            </Link>
            <h1 className="text-2xl font-bold mb-2">Enterprise Multi-Tenant Console</h1>
            <p className="text-sm text-slate-400 leading-relaxed mb-6">
              Sign in as a Platform Super Admin, Hospital Administrator, or one of the two designated Hospital Supervisors.
            </p>
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-teal-400" /> Quick-fill Seeded Accounts
              </div>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => { setEmail(acc.email); setPassword(acc.pass); }}
                  className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-between text-xs transition"
                >
                  <div>
                    <div className="font-semibold text-slate-100">{acc.label}</div>
                    <div className="text-slate-400">{acc.email}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-semibold text-[10px]">{acc.badge}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between text-xs">
            <Link to="/" className="text-teal-400 hover:underline">← Back to Public Hospital Website</Link>
            <span className="text-slate-500 font-semibold">Powered by BWT</span>
          </div>
        </div>

        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm mb-2">
            <Lock className="h-4 w-4" /> Secure Sign In
          </div>
          <h2 className="text-2xl font-extrabold mb-6">Welcome back</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{error}</div>}

            <button type="submit" disabled={loading} className="brand-btn w-full py-3 text-sm font-semibold">
              {loading ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
