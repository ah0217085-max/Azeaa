import type { ReactNode } from 'react';
import { Loader2, AlertCircle, PackageOpen } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-sm ${className}`} />;
}

export function CardSkeleton() {
  return (
    <div className="rounded-sm border border-hairline bg-ivory overflow-hidden">
      <SkeletonBlock className="aspect-[3/4] rounded-none" />
      <div className="p-5 space-y-3">
        <SkeletonBlock className="h-4 w-3/4" />
        <SkeletonBlock className="h-3 w-1/2" />
        <SkeletonBlock className="h-3 w-2/3" />
      </div>
    </div>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <Loader2 className="w-6 h-6 text-champagne animate-spin" strokeWidth={1.5} />
      <p className="text-sm text-slate tracking-wide">{label ?? t('loading')}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4 text-center px-6">
      <div className="w-12 h-12 rounded-full border border-hairline flex items-center justify-center bg-ivory">
        <AlertCircle className="w-5 h-5 text-amber" strokeWidth={1.5} />
      </div>
      <p className="text-sm text-slate max-w-md leading-relaxed">{message}</p>
      <button
        onClick={onRetry}
        className="mt-2 px-6 py-2.5 bg-obsidian text-alabaster text-xs tracking-[0.15em] uppercase rounded-sm hover:bg-obsidian/90 transition-colors duration-300"
      >
        {t('retry')}
      </button>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-5 text-center px-6">
      <div className="w-14 h-14 rounded-full border border-hairline flex items-center justify-center bg-ivory">
        <PackageOpen className="w-6 h-6 text-champagne" strokeWidth={1.25} />
      </div>
      <div className="space-y-2 max-w-md">
        <h3 className="font-heading text-lg font-semibold text-obsidian">{title}</h3>
        <p className="text-sm text-slate leading-relaxed">{body}</p>
      </div>
      {action}
    </div>
  );
}

export function BackendBanner() {
  const { t } = useApp();
  return (
    <div className="max-w-3xl mx-auto my-16 px-6">
      <div className="rounded-sm border border-hairline bg-ivory p-10 text-center shadow-float">
        <div className="mx-auto mb-6 w-12 h-12 rounded-full border border-hairline flex items-center justify-center">
          <AlertCircle className="w-5 h-5 text-amber" strokeWidth={1.5} />
        </div>
        <h2 className="font-heading text-2xl font-semibold text-obsidian tracking-tight mb-4">
          {t('backendTitle')}
        </h2>
        <p className="text-sm text-slate leading-relaxed mb-6">{t('backendBody')}</p>
        <div className="inline-flex flex-col gap-2 bg-stone rounded-sm px-6 py-4 text-start" dir="ltr">
          <code className="font-mono text-xs text-obsidian">VITE_SUPABASE_URL</code>
          <code className="font-mono text-xs text-obsidian">VITE_SUPABASE_ANON_KEY</code>
        </div>
        <p className="mt-6 text-xs text-slate/70 tracking-wide">
          MODEX never simulates sales, ownership or admin state without a live backend.
        </p>
      </div>
    </div>
  );
}

export function StatusPill({ status, long = false }: { status: 'available' | 'pending' | 'sold'; long?: boolean }) {
  const { t } = useApp();
  if (status === 'available') return null;
  if (status === 'pending') {
    return (
      <span className="rounded-full bg-amber-soft text-amber px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase">
        {long ? t('pending_long') : t('pending')}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-obsidian text-champagne px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase">
      {long ? t('sold_long') : t('sold')}
    </span>
  );
}
