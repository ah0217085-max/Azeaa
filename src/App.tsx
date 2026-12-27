import { useEffect, useState } from 'react';
import { Languages, Sparkles, Store } from 'lucide-react';
import { AppProvider, useApp } from '@/context/AppContext';
import { modexApi } from '@/services/modexApi';
import { Showroom } from '@/pages/Showroom';
import { Studio } from '@/pages/Studio';
import { VerifyView } from '@/pages/Verify';
import { BackendBanner } from '@/components/StateViews';
import { AuthStatusBadge } from '@/components/StudioGate';
import { MonogramMark } from '@/components/MonogramEmblem';
import { Hero } from '@/components/Hero';
import { t as tr } from '@/lib/i18n';

type Workspace = 'showroom' | 'studio';
type Route = { name: 'workspace'; workspace: Workspace } | { name: 'verify'; sku: string };

function parseHash(): Route {
  const h = window.location.hash.replace(/^#/, '');
  const m = h.match(/^\/verify\/(.+)$/);
  if (m) return { name: 'verify', sku: decodeURIComponent(m[1]) };
  if (h.startsWith('/studio')) return { name: 'workspace', workspace: 'studio' };
  return { name: 'workspace', workspace: 'showroom' };
}

function Shell() {
  const { lang, setLang, t } = useApp();
  const [configOk, setConfigOk] = useState<boolean | null>(null);
  const [route, setRoute] = useState<Route>(parseHash);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    void modexApi.isConfigured().then((ok) => setConfigOk(ok));
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!configOk) return;
    let mounted = true;
    const refresh = () => {
      modexApi
        .isAdminUser()
        .then((v) => {
          if (mounted) setIsAdmin(v);
        })
        .catch(() => {
          if (mounted) setIsAdmin(false);
        });
    };
    refresh();
    const unsub = modexApi.onAuthStateChange(refresh);
    return () => {
      mounted = false;
      unsub();
    };
  }, [configOk]);

  if (configOk === null) return null;

  const nav = (r: Route) => {
    window.location.hash = r.name === 'verify' ? `/verify/${encodeURIComponent(r.sku)}` : `/${r.workspace}`;
    setRoute(r);
  };

  const workspace = route.name === 'verify' ? 'showroom' : route.workspace;
  const wsBtn = (id: Workspace, label: string, icon: React.ReactNode) => (
    <button
      onClick={() => nav({ name: 'workspace', workspace: id })}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] tracking-[0.06em] rounded-full whitespace-nowrap transition-colors duration-300 ${
        workspace === id ? 'bg-[#D4AF37] text-[#0B0B0C] font-semibold' : 'text-[#F7F5F0]/70 hover:text-[#F7F5F0]'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-alabaster text-charcoal">
      <header className="sticky top-0 z-40 h-14 md:h-16 border-b border-[#26261f] backdrop-blur-md bg-[#0B0B0C]/90">
        <div className="max-w-7xl mx-auto h-full px-3 md:px-8 flex items-center justify-between gap-2 md:gap-4">
          <button
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              nav({ name: 'workspace', workspace: 'showroom' });
            }}
            className="flex items-center gap-2.5 shrink-0"
            aria-label="MODEX — back to top"
          >
            <MonogramMark size={26} />
            <span className="hidden sm:block font-serif text-base font-semibold tracking-[0.3em] text-[#F7F5F0]" dir="ltr">
              MODEX
            </span>
          </button>

          <nav className="flex items-center gap-0.5 md:gap-1 rounded-full bg-white/5 border border-white/10 p-1 overflow-hidden">
            {wsBtn('showroom', tr('workspaceShowroom', lang), <Store className="w-3.5 h-3.5" strokeWidth={1.5} />)}
            {wsBtn('studio', tr('workspaceStudio', lang), <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />)}
          </nav>

          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="inline-flex items-center gap-1 border border-white/15 rounded-full px-2.5 md:px-3 py-1.5 text-[11px] tracking-wide text-[#F7F5F0]/85 hover:text-[#F7F5F0] hover:border-[#D4AF37]/60 transition-colors duration-300 whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-[#D4AF37]" strokeWidth={1.5} />
              {t('langToggle')}
            </button>
            <AuthStatusBadge
              isAdmin={isAdmin}
              onSignOut={() => setIsAdmin(false)}
              onOpenStudio={() => nav({ name: 'workspace', workspace: 'studio' })}
            />
          </div>
        </div>
      </header>

      <div>
        {!configOk ? (
          <>
            <Hero />
            <BackendBanner />
          </>
        ) : route.name === 'verify' ? (
          <VerifyView sku={route.sku} onBack={() => nav({ name: 'workspace', workspace: 'showroom' })} />
        ) : workspace === 'studio' ? (
          <Studio />
        ) : (
          <Showroom />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
