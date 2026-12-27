import { useState } from 'react';
import { Lock, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { modexApi } from '@/services/modexApi';

interface Props {
  onAuthed: () => void;
}

export function StudioGate({ onAuthed }: Props) {
  const { t } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await modexApi.signIn(email.trim(), password);
      onAuthed();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto my-20 px-6">
      <div className="bg-ivory border border-hairline rounded-sm shadow-float p-10 text-center">
        <div className="mx-auto mb-6 w-14 h-14 rounded-full border border-hairline bg-stone flex items-center justify-center">
          <Lock className="w-5 h-5 text-champagne" strokeWidth={1.5} />
        </div>
        <h2 className="font-heading text-2xl font-semibold text-obsidian mb-2">{t('adminSignIn')}</h2>
        <p className="text-sm text-slate leading-relaxed mb-8">{t('adminPrompt')}</p>

        <div className="space-y-4 text-start">
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('email')}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              dir="ltr"
              autoComplete="email"
              className="w-full rounded-sm border border-hairline bg-stone/60 px-4 py-3 text-sm focus:outline-none focus:border-champagne transition-colors duration-300"
            />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('password')}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void submit()}
              dir="ltr"
              autoComplete="current-password"
              className="w-full rounded-sm border border-hairline bg-stone/60 px-4 py-3 text-sm focus:outline-none focus:border-champagne transition-colors duration-300"
            />
          </label>
        </div>

        {error && <p className="mt-4 text-xs text-amber bg-amber-soft rounded-sm px-4 py-3">{error}</p>}

        <button
          onClick={() => void submit()}
          disabled={busy || !email.trim() || !password}
          className={`mt-8 w-full flex items-center justify-center gap-2 px-6 py-3.5 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
            busy || !email.trim() || !password
              ? 'bg-stone text-slate border border-hairline cursor-not-allowed'
              : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
          }`}
        >
          <LogIn className="w-4 h-4" strokeWidth={1.5} />
          {busy ? '…' : t('signIn')}
        </button>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-[10px] text-slate/70 tracking-wide">
          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
          {lang_note()}
        </p>
      </div>
    </div>
  );
}

function lang_note(): string {
  return 'Supabase Auth · admin role via app_metadata / admin_users';
}

export function AuthStatusBadge({
  isAdmin,
  onSignOut,
  onOpenStudio,
}: {
  isAdmin: boolean;
  onSignOut: () => void;
  onOpenStudio?: () => void;
}) {
  const { t } = useApp();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    try {
      await modexApi.signOut();
      onSignOut();
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <button
        type="button"
        onClick={() => {
          if (onOpenStudio) onOpenStudio();
          else window.location.hash = '/studio';
        }}
        aria-label={t('adminSignIn')}
        className="inline-flex items-center gap-1.5 text-[11px] text-[#F7F5F0]/80 border border-white/15 rounded-full px-3 py-1.5 hover:text-[#F7F5F0] hover:border-[#D4AF37]/60 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-colors duration-300 whitespace-nowrap"
      >
        <Lock className="w-3 h-3 text-[#D4AF37]" strokeWidth={1.5} />
        <span className="hidden md:inline">{t('signIn')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={busy}
      className="inline-flex items-center gap-1.5 text-[11px] text-[#F3E2A2] border border-[#D4AF37]/40 rounded-full px-3 py-1.5 hover:bg-white/10 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-colors duration-300 whitespace-nowrap"
    >
      <LogOut className="w-3 h-3" strokeWidth={1.5} />
      {busy ? '…' : t('signOut')}
    </button>
  );
}
