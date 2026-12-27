import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { modexApi, type Category, type DesignStatus, type DesignWithPack, type Season } from '@/services/modexApi';
import { CATEGORIES, SEASONS, STATUS_ORDER, categoryLabel, seasonLabel, statusLabel } from '@/lib/i18n';
import { DesignCard } from '@/components/DesignCard';
import { DesignModal } from '@/components/DesignModal';
import { CheckoutModal } from '@/components/CheckoutModal';
import { Hero } from '@/components/Hero';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/StateViews';
import { PrintTechPackView } from '@/pages/Verify';

type CatFilter = Category | 'all';
type SeasonFilter = Season | 'all';
type StatusFilter = DesignStatus | 'all';

export function Showroom() {
  const { lang, t } = useApp();
  const [designs, setDesigns] = useState<DesignWithPack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cat, setCat] = useState<CatFilter>('all');
  const [season, setSeason] = useState<SeasonFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selected, setSelected] = useState<DesignWithPack | null>(null);
  const [checkout, setCheckout] = useState<DesignWithPack | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [verifiedPrintSku, setVerifiedPrintSku] = useState<string | null>(null);
  const [printDesign, setPrintDesign] = useState<DesignWithPack | null>(null);
  const reqIdRef = useRef(0);

  const hasActiveFilter = cat !== 'all' || season !== 'all' || status !== 'all' || debouncedQuery.trim().length > 0;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let mounted = true;
    const refreshAdmin = () => {
      modexApi
        .isAdminUser()
        .then((v) => {
          if (mounted) setIsAdmin(v);
        })
        .catch(() => {
          if (mounted) setIsAdmin(false);
        });
    };
    refreshAdmin();
    const unsub = modexApi.onAuthStateChange(refreshAdmin);
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const load = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await modexApi.fetchDesigns({
        category: cat,
        season,
        status,
        search: debouncedQuery,
      });
      if (reqId === reqIdRef.current) {
        setDesigns(data);
      }
    } catch (e) {
      if (reqId === reqIdRef.current) {
        setError(e instanceof Error ? e.message : 'Failed to load');
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [cat, season, status, debouncedQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  // Dynamic ownership check for PDF printing on sold pieces
  useEffect(() => {
    if (!selected || isAdmin || selected.status !== 'sold') {
      setVerifiedPrintSku(null);
      return;
    }
    let mounted = true;
    const sku = selected.sku;
    modexApi
      .verifyCertificate(sku)
      .then((res) => {
        if (mounted) {
          setVerifiedPrintSku(res.verified ? sku : null);
        }
      })
      .catch(() => {
        if (mounted) setVerifiedPrintSku(null);
      });
    return () => {
      mounted = false;
    };
  }, [selected, isAdmin]);

  // Mount PrintTechPackView and invoke window.print() when modex-print fires
  useEffect(() => {
    const onPrintEvent = (event: Event) => {
      const custom = event as CustomEvent<DesignWithPack>;
      if (custom.detail) {
        setPrintDesign(custom.detail);
      }
    };
    const onAfterPrint = () => setPrintDesign(null);
    window.addEventListener('modex-print', onPrintEvent);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('modex-print', onPrintEvent);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  useEffect(() => {
    if (!printDesign) return;
    const frame = window.requestAnimationFrame(() => {
      window.print();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [printDesign]);

  const printUnlocked = Boolean(
    selected && (isAdmin || (selected.status === 'sold' && verifiedPrintSku === selected.sku))
  );

  const chip = (active: boolean) =>
    `px-4 py-2 text-[11px] tracking-[0.1em] uppercase rounded-sm border whitespace-nowrap transition-colors duration-300 ${
      active ? 'bg-obsidian text-alabaster border-obsidian' : 'bg-ivory text-slate border-hairline hover:border-slate'
    }`;

  const selectCls =
    'rounded-sm border border-hairline bg-ivory px-3 py-2 text-[11px] tracking-wide text-obsidian focus:outline-none focus:border-champagne transition-colors duration-300';

  return (
    <div>
      <div className="no-print">
        <Hero />

        {/* Filter toolbar */}
        <div className="sticky top-16 z-30 backdrop-blur-md bg-[#F9F8F6]/85 border-b border-hairline">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 space-y-3">
            <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
              <SlidersHorizontal className="w-4 h-4 text-slate shrink-0" strokeWidth={1.5} />
              <button className={chip(cat === 'all')} onClick={() => setCat('all')}>{t('all')}</button>
              {CATEGORIES.map((c) => (
                <button key={c} className={chip(cat === c)} onClick={() => setCat(c)}>
                  {categoryLabel(c, lang)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select value={season} onChange={(e) => setSeason(e.target.value as SeasonFilter)} className={selectCls} aria-label={t('season')}>
                <option value="all">{t('season')}: {t('all')}</option>
                {SEASONS.map((s) => (
                  <option key={s} value={s}>{seasonLabel(s)}</option>
                ))}
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={selectCls} aria-label={t('availability')}>
                <option value="all">{t('availability')}: {t('all')}</option>
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>{statusLabel(s, lang)}</option>
                ))}
              </select>
              <div className="relative flex-1 min-w-[200px] max-w-sm ms-auto">
                <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full rounded-sm border border-hairline bg-ivory ps-10 pe-4 py-2 text-xs text-obsidian placeholder:text-slate/60 focus:outline-none focus:border-champagne transition-colors duration-300"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Grid */}
        <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-12">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : designs.length === 0 ? (
            !hasActiveFilter ? (
              <EmptyState title={t('emptyCatalogTitle')} body={t('emptyCatalogBody')} />
            ) : (
              <EmptyState
                title={lang === 'ar' ? 'لا نتائج مطابقة' : 'No Matching Designs'}
                body={lang === 'ar' ? 'جرّب تعديل عوامل التصفية أو مصطلح البحث.' : 'Try adjusting the filters or search term.'}
              />
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {designs.map((d) => (
                <DesignCard key={d.id} design={d} onOpen={setSelected} />
              ))}
            </div>
          )}
        </main>

        {selected && !checkout && (
          <DesignModal
            design={selected}
            onClose={() => setSelected(null)}
            onAcquire={(d) => setCheckout(d)}
            onPrint={(d) => {
              window.dispatchEvent(new CustomEvent('modex-print', { detail: d }));
            }}
            printUnlocked={printUnlocked}
          />
        )}
        {checkout && (
          <CheckoutModal
            design={checkout}
            onClose={() => {
              setCheckout(null);
              setSelected(null);
              void load();
            }}
          />
        )}
      </div>

      {printDesign && (
        <div className="hidden print:block">
          <PrintTechPackView design={printDesign} />
        </div>
      )}
    </div>
  );
}
