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
    <div className="flex min-h-screen flex-col justify-between bg-[#F8F7F4] px-5 py-12 text-[#141312]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
        className="mx-auto w-full max-w-[420px]"
      >
        <p className="font-editorial text-2xl font-medium text-[#141312]">{vendorName}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C683D]">
          Admin Studio
        </p>

        <div className="mt-6 border border-[#141312]/14 bg-[#FFFFFF] p-6 sm:p-8 rounded-[2px]">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C683D]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Akses Internal</span>
          </div>

          <h1 className="mt-3 font-editorial text-3xl font-normal text-[#141312]">
            {needsInitialSetup ? `Aktivasi Admin` : `Masuk Panel`}
          </h1>

          <p className="mt-2 text-xs leading-relaxed text-[#5F5B54]">
            {supabaseMode
              ? 'Masuk menggunakan akun admin studio Anda.'
              : needsInitialSetup
                ? 'Buat kredensial admin lokal untuk mengelola pratinjau ini.'
                : 'Masuk untuk mengelola jadwal, keuangan, dan galeri.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 rounded-[2px]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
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
                className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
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
                className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
              />
            </div>

            {needsInitialSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password-input"
                  className="block text-[11px] text-[#5F5B54] mb-1.5"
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
                  className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[#5F5B54] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="h-4 w-4 accent-[#8C683D]"
              />
              <span>Tetap masuk di perangkat ini</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full bg-[#141312] px-5 py-3 text-xs font-medium text-[#FFFFFF] rounded-[2px] transition-colors hover:bg-[#8C683D] disabled:opacity-50 cursor-pointer"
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

      <p className="mx-auto mt-8 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
        {vendorName} · Internal
      </p>
    </div>
  );
}
