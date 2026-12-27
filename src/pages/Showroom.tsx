import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { modexApi, type Category, type DesignStatus, type DesignWithPack, type Season } from '@/services/modexApi';
import { CATEGORIES, SEASONS, STATUS_ORDER, categoryLabel, seasonLabel, statusLabel, t as tr } from '@/lib/i18n';
import { DesignCard } from '@/components/DesignCard';
import { DesignModal } from '@/components/DesignModal';
import { CheckoutModal } from '@/components/CheckoutModal';
import { CardSkeleton, EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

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
  const [selected, setSelected] = useState<DesignWithPack | null>(null);
  const [checkout, setCheckout] = useState<DesignWithPack | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await modexApi.fetchDesigns();
      setDesigns(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return designs.filter((d) => {
      if (cat !== 'all' && d.category !== cat) return false;
      if (season !== 'all' && d.season !== season) return false;
      if (status !== 'all' && d.status !== status) return false;
      if (q) {
        const hay = `${d.sku} ${d.title} ${d.title_en ?? ''} ${d.material_summary ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [designs, cat, season, status, query]);

  const chip = (active: boolean) =>
    `px-4 py-2 text-[11px] tracking-[0.1em] uppercase rounded-sm border whitespace-nowrap transition-colors duration-300 ${
      active ? 'bg-obsidian text-alabaster border-obsidian' : 'bg-ivory text-slate border-hairline hover:border-slate'
    }`;

  const selectCls =
    'rounded-sm border border-hairline bg-ivory px-3 py-2 text-[11px] tracking-wide text-obsidian focus:outline-none focus:border-champagne transition-colors duration-300';

  return (
    <div>
      {/* Hero */}
      <header className="border-b border-hairline bg-ivory">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-20">
          <p className="text-[11px] tracking-[0.3em] uppercase text-champagne mb-4 font-heading font-semibold">
            MODEX · B2B
          </p>
          <h1 className="font-heading text-3xl md:text-5xl font-semibold text-obsidian tracking-tight leading-[1.2] max-w-3xl">
            {t('heroTitle')}
          </h1>
          <p className="mt-5 text-sm md:text-base text-slate leading-relaxed max-w-2xl">
            {t('heroBody')}
          </p>
          <div className="mt-8 h-px w-full bg-gradient-to-r from-champagne via-hairline to-transparent" />
        </div>
      </header>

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
        ) : filtered.length === 0 ? (
          designs.length === 0 ? (
            <EmptyState title={t('emptyCatalogTitle')} body={t('emptyCatalogBody')} />
          ) : (
            <EmptyState
              title={lang === 'ar' ? 'لا نتائج مطابقة' : 'No Matching Designs'}
              body={lang === 'ar' ? 'جرّب تعديل عوامل التصفية أو مصطلح البحث.' : 'Try adjusting the filters or search term.'}
            />
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((d) => (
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
          printUnlocked={false}
        />
      )}
      {checkout && <CheckoutModal design={checkout} onClose={() => { setCheckout(null); setSelected(null); void load(); }} />}
    </div>
  );
}
