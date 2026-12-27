import { useEffect, useState } from 'react';
import { Languages, Sparkles, Store } from 'lucide-react';
import { AppProvider, useApp } from '@/context/AppContext';
import { modexApi } from '@/services/modexApi';
import { Showroom } from '@/pages/Showroom';
import { Studio } from '@/pages/Studio';
import { VerifyView } from '@/pages/Verify';
import { BackendBanner } from '@/components/StateViews';
import { AuthStatusBadge } from '@/components/StudioGate';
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
    modexApi
      .isAdminUser()
      .then((v) => {
        if (mounted) setIsAdmin(v);
      })
      .catch(() => {});
    const unsub = modexApi.onAuthStateChange(() => {
      modexApi
        .isAdminUser()
        .then((v) => {
          if (mounted) setIsAdmin(v);
        })
        .catch(() => {});
    });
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
  const wsBtn = (id: Workspace, label: string, icon: React.ReactNode, gated: boolean) => (
    <button
      onClick={() => nav({ name: 'workspace', workspace: id })}
      className={`inline-flex items-center gap-2 px-4 py-1.5 text-[11px] tracking-[0.08em] rounded-full transition-colors duration-300 ${
        workspace === id ? 'bg-obsidian text-alabaster' : 'text-slate hover:text-obsidian'
      }`}
    >
      {icon}
      {label}
      {gated && workspace !== id && <span className="w-1.5 h-1.5 rounded-full bg-champagne" aria-hidden />}
    </button>
  );

  return (
    <div className="min-h-screen bg-alabaster text-obsidian">
      <header className="sticky top-0 z-40 h-16 border-b border-hairline backdrop-blur-md bg-[#F9F8F6]/85">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4">
          <button
            onClick={() => nav({ name: 'workspace', workspace: 'showroom' })}
            className="flex flex-col items-start leading-none"
          >
            <span className="font-serif text-xl font-bold tracking-[0.25em] flex items-center gap-1">
              MODEX
              <span className="w-1.5 h-1.5 rounded-full bg-champagne inline-block" aria-hidden />
            </span>
            <span className="text-[8px] tracking-[0.28em] uppercase text-slate mt-1">{t('brandSubtitle')}</span>
          </button>

          <nav className="hidden md:flex items-center gap-1 border border-hairline rounded-full bg-ivory p-1">
            {wsBtn('showroom', tr('workspaceShowroom', lang), <Store className="w-3.5 h-3.5" strokeWidth={1.5} />, false)}
            {wsBtn('studio', tr('workspaceStudio', lang), <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />, true)}
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="inline-flex items-center gap-1.5 border border-hairline rounded-full px-3 py-1.5 text-[11px] tracking-wide hover:border-slate transition-colors duration-300"
            >
              <Languages className="w-3.5 h-3.5 text-champagne" strokeWidth={1.5} />
              {t('langToggle')}
            </button>
            <AuthStatusBadge isAdmin={isAdmin} onSignOut={() => setIsAdmin(false)} />
          </div>
        </div>

        <nav className="md:hidden absolute top-16 inset-x-0 border-b border-hairline backdrop-blur-md bg-[#F9F8F6]/90 flex items-center justify-center gap-1 p-1">
          {wsBtn('showroom', tr('workspaceShowroom', lang), <Store className="w-3.5 h-3.5" strokeWidth={1.5} />, false)}
          {wsBtn('studio', tr('workspaceStudio', lang), <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />, true)}
        </nav>
      </header>

      <div className="md:pt-0 pt-16">
        {!configOk ? (
          <BackendBanner />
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
