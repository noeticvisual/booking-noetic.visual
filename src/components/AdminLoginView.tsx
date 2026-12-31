import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Lock } from 'lucide-react';
import {
  getRememberedAdminEmail,
  hasLocalAdminSetup,
  isSupabaseConfigured,
  setupLocalAdmin,
  signInAdmin,
} from '../services/studioRepository';
import { EDITORIAL_EASE } from './MotionPrimitives';

interface AdminLoginViewProps {
  vendorName: string;
  onSuccess: () => void;
}

export function AdminLoginView({ vendorName, onSuccess }: AdminLoginViewProps) {
  const supabaseMode = isSupabaseConfigured();
  const [needsInitialSetup, setNeedsInitialSetup] = useState(
    !supabaseMode && !hasLocalAdminSetup()
  );

  const [email, setEmail] = useState(() => getRememberedAdminEmail());
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberSession, setRememberSession] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi.');
      return;
    }

    if (needsInitialSetup) {
      if (password.length < 6) {
        setError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsInitialSetup) {
        await setupLocalAdmin(email, password, rememberSession);
      } else {
        await signInAdmin(email, password, rememberSession);
      }
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk.';
      if (msg === 'ADMIN_NOT_CLAIMED') {
        setNeedsInitialSetup(true);
        setError('Belum ada akun admin lokal. Silakan buat akun admin.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#0D0D0D] px-5 py-12 text-[#F5F5F5]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
        className="mx-auto w-full max-w-[420px]"
      >
        <p className="font-editorial text-2xl font-medium text-[#F5F5F5]">{vendorName}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A982]">
          Admin Studio
        </p>

        <div className="mt-6 border border-[#F5F5F5]/14 bg-[#141414] p-6 sm:p-8 rounded-[2px]">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C9A982]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Akses Internal</span>
          </div>

          <h1 className="mt-3 font-editorial text-3xl font-normal text-[#F5F5F5]">
            {needsInitialSetup ? `Aktivasi Admin` : `Masuk Panel`}
          </h1>

          <p className="mt-2 text-xs leading-relaxed text-[#9A9893]">
            {supabaseMode
              ? 'Masuk menggunakan akun admin studio Anda.'
              : needsInitialSetup
                ? 'Buat kredensial admin lokal untuk mengelola pratinjau ini.'
                : 'Masuk untuk mengelola jadwal, keuangan, dan galeri.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 rounded-[2px]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email-input" className="block text-[11px] text-[#9A9893] mb-1.5">
                Email Admin
              </label>
              <input
                id="admin-email-input"
                name="username"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="noeticvisual@gmail.com"
                className="w-full border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#9A9893]/50 rounded-[2px] focus:border-[#C9A982] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password-input" className="block text-[11px] text-[#9A9893] mb-1.5">
                Kata Sandi
              </label>
              <input
                id="admin-password-input"
                name="password"
                type="password"
                autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#9A9893]/50 rounded-[2px] focus:border-[#C9A982] focus:outline-none"
              />
            </div>

            {needsInitialSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password-input"
                  className="block text-[11px] text-[#9A9893] mb-1.5"
                >
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="admin-confirm-password-input"
                  name="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#9A9893]/50 rounded-[2px] focus:border-[#C9A982] focus:outline-none"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[#9A9893] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="h-4 w-4 accent-[#C9A982]"
              />
              <span>Tetap masuk di perangkat ini</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full bg-[#F5F5F5] px-5 py-3 text-xs font-medium text-[#0D0D0D] rounded-[2px] transition-colors hover:bg-[#C9A982] disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Memverifikasi...'
                : needsInitialSetup
                  ? 'Simpan & Masuk'
                  : 'Masuk Panel'}
            </button>
          </form>
        </div>
      </motion.div>

      <p className="mx-auto mt-8 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
        {vendorName} · Internal
      </p>
    </div>
  );
}
