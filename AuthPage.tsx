import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { LumoraLogo } from '@/components/LumoraLogo';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { setUser } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res =
        mode === 'register'
          ? await api.register({ name, email, password })
          : await api.login({ email, password });
      setUser(res.user);
      navigate('/workspace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setMode('login');
    setEmail('demo@lumora.dev');
    setPassword('lumora-demo-2026');
    setError(null);
  };

  return (
    <div className="min-h-[100svh] bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="border-b border-[#27272A]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" aria-label="LUMORA home">
            <LumoraLogo />
          </Link>
          <Link to="/" className="text-[14px] text-[#A1A1AA] hover:text-[#FAFAFA]">
            Back to overview
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[420px] rounded border border-[#27272A] bg-[#111114] p-6 sm:p-8 space-y-6"
        >
          <div>
            <h1 className="text-[24px] font-bold text-[#FAFAFA]">
              {mode === 'login' ? 'Sign in to LUMORA' : 'Create your LUMORA account'}
            </h1>
            <p className="mt-1 text-[14px] text-[#A1A1AA]">
              Every accessibility scan, contrast audit, and export is ready immediately.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded border border-[#27272A] bg-[#09090B] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`relative rounded py-1.5 text-[13px] font-medium transition-colors ${
                mode === 'login' ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {mode === 'login' && (
                <motion.span
                  layoutId="auth-mode-tab"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded bg-[#18181B]"
                />
              )}
              <span className="relative z-10">Sign in</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`relative rounded py-1.5 text-[13px] font-medium transition-colors ${
                mode === 'register' ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {mode === 'register' && (
                <motion.span
                  layoutId="auth-mode-tab"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded bg-[#18181B]"
                />
              )}
              <span className="relative z-10">Create account</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-[13px] font-medium text-[#E4E4E7]">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full h-11 rounded border border-[#27272A] bg-[#09090B] px-3 text-[15px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-[13px] font-medium text-[#E4E4E7]">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full h-11 rounded border border-[#27272A] bg-[#09090B] px-3 text-[15px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-[13px] font-medium text-[#E4E4E7]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                className="w-full h-11 rounded border border-[#27272A] bg-[#09090B] px-3 text-[15px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-[13px] text-[#FCA5A5]"
              >
                {error}
              </div>
            )}

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              disabled={submitting}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded bg-[#FACC15] text-[15px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </motion.button>
          </form>

          <div className="pt-4 border-t border-[#27272A] flex items-center justify-between gap-2 text-[13px] text-[#A1A1AA]">
            <span>Inspect demo account</span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={fillDemo}
              className="font-medium text-[#FAFAFA] underline underline-offset-4 hover:text-[#FACC15]"
            >
              Fill demo credentials
            </motion.button>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
