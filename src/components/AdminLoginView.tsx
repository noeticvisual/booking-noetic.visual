import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import {
  hasLocalAdminSetup,
  isSupabaseConfigured,
  setupLocalAdmin,
  signInAdmin,
} from '../services/studioRepository';

interface AdminLoginViewProps {
  vendorName: string;
  onSuccess: () => void;
}

export function AdminLoginView({ vendorName, onSuccess }: AdminLoginViewProps) {
  const supabaseMode = isSupabaseConfigured();
  const [needsInitialSetup, setNeedsInitialSetup] = useState(
    !supabaseMode && !hasLocalAdminSetup()
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
        await setupLocalAdmin(email, password);
      } else {
        await signInAdmin(email, password);
      }
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk.';
      if (msg === 'ADMIN_NOT_CLAIMED') {
        setNeedsInitialSetup(true);
        setError('Belum ada akun admin lokal. Silakan buat akun admin untuk pratinjau ini.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F7F5F0] px-5 py-12">
      <div className="mx-auto w-full max-w-[440px]">
        <p className="font-editorial text-2xl font-medium text-[#141413]">{vendorName}</p>

        <div className="mt-6 border border-[#141413]/15 bg-[#FAF9F6] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-[#8C5E3C]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tautan Admin Studio</span>
          </div>

          <h1 className="mt-3 font-editorial text-3xl font-normal text-[#141413]">
            {needsInitialSetup ? `Aktivasi Admin ${vendorName}` : `Masuk Panel ${vendorName}`}
          </h1>

          <p className="mt-2 text-xs leading-relaxed text-[#5C5A55]">
            {supabaseMode
              ? 'Portal internal khusus admin studio. Masuk dengan akun Supabase yang memiliki role admin pada app_metadata.'
              : needsInitialSetup
              ? 'Mode pratinjau aktif. Buat kredensial admin untuk mengelola booking, jadwal, dan pengaturan situs.'
              : 'Portal internal khusus admin studio. Masuk menggunakan kredensial admin yang telah didaftarkan.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email-input" className="block text-xs font-medium text-[#141413]">
                Email Admin
              </label>
              <input
                id="admin-email-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="noeticvisual@gmail.com"
                className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="block text-xs font-medium text-[#141413]"
              >
                Kata Sandi
              </label>
              <input
                id="admin-password-input"
                type="password"
                autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
              />
            </div>

            {needsInitialSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password-input"
                  className="block text-xs font-medium text-[#141413]"
                >
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="admin-confirm-password-input"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full bg-[#141413] px-5 py-3 text-sm font-medium text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#8C5E3C] disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Memverifikasi...'
                : needsInitialSetup
                ? 'Simpan & Masuk ke Panel'
                : 'Masuk ke Panel Studio'}
            </button>
          </form>
        </div>
      </div>

      <p className="mx-auto mt-8 text-center text-[11px] text-[#5C5A55]">
        Tautan Admin terpisah dan terisolasi sepenuhnya dari halaman Client {vendorName}.
      </p>
    </div>
  );
}
