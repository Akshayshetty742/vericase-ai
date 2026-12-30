import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth, DEMO_CREDENTIALS } from '../auth';

export default function AuthPage() {
  const { login, register, loginAsDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/workbench';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('PV Reviewer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleDemoLogin = async () => {
    setBusy(true);
    setError('');
    try {
      await loginAsDemo();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, role });
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(249,115,22,0.14),_transparent_55%)]"
      />

      <div className="w-full max-w-md relative z-10 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-[#A1A1AA] hover:text-[#FAFAFA] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to overview
          </Link>

          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-glow-orange">
              <ShieldCheck className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
            </div>
            <span className="text-[13px] font-semibold">
              VeriCase <span className="text-[#F97316]">AI</span>
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl bg-[#111114]/95 backdrop-blur-md border border-white/10 shadow-2xl overflow-hidden"
        >
          {/* Toggle tabs */}
          <div className="grid grid-cols-2 border-b border-white/10 bg-[#09090B]/50 p-1.5 gap-1">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Create Account' },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setError('');
                  }}
                  className={`relative h-9 rounded-lg text-[12.5px] font-semibold transition ${
                    active ? 'text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="authModeTab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#18181B] border border-white/10 pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div>
              <h1 className="text-[19px] font-semibold tracking-tight text-[#FAFAFA]">
                {mode === 'login' ? 'Sign in to Workbench' : 'Create reviewer account'}
              </h1>
              <p className="mt-1 text-[12.5px] text-[#71717A]">
                {mode === 'login'
                  ? 'Authenticated reviewer identity is stamped into every audit log decision.'
                  : 'Register a local reviewer account to record decisions and test uploads.'}
              </p>
            </div>

            {/* One-click Demo Reviewer CTA */}
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={busy}
              className="w-full min-h-[44px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-[13px] font-semibold shadow-glow-orange inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {busy ? 'Signing in…' : 'Continue as Demo Reviewer'}
            </button>

            <div className="rounded-lg bg-[#09090B]/70 border border-white/[0.08] px-3 py-2 text-[11px] font-mono text-[#A1A1AA] flex flex-wrap items-center justify-between gap-2">
              <span>{DEMO_CREDENTIALS.email}</span>
              <span className="text-[#71717A]">{DEMO_CREDENTIALS.password}</span>
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-white/10" />
              <span className="shrink-0 mx-3 text-[10.5px] uppercase tracking-wider text-[#71717A]">
                or use credentials
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <>
                  <label className="block">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Full Name
                    </span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Ananya Rao"
                      className="mt-1 w-full h-10 rounded-lg bg-[#09090B] border border-white/10 px-3 text-[13px] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
                    />
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Role
                    </span>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="mt-1 w-full h-10 rounded-lg bg-[#09090B] border border-white/10 px-3 text-[13px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
                    >
                      <option>PV Reviewer</option>
                      <option>Safety Physician</option>
                      <option>QPPV / Lead Reviewer</option>
                      <option>Case Processor</option>
                    </select>
                  </label>
                </>
              )}

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Email
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reviewer@vericase.ai"
                  className="mt-1 w-full h-10 rounded-lg bg-[#09090B] border border-white/10 px-3 text-[13px] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Password
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full h-10 rounded-lg bg-[#09090B] border border-white/10 px-3 text-[13px] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
                />
              </label>

              {error && (
                <div className="flex items-center gap-2 text-[12px] text-[#F43F5E] bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[13px] font-semibold transition disabled:opacity-50"
              >
                {busy
                  ? 'Please wait…'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>
            </form>
          </div>
        </motion.div>

        <p className="text-center text-[11px] text-[#52525B]">
          Synthetic demonstration environment · PBKDF2-SHA256 + HMAC signed tokens
        </p>
      </div>
    </div>
  );
}
