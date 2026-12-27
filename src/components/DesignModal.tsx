import { useMemo, useState } from 'react';
import { X, ZoomIn, Scissors, Info } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { StatusPill } from '@/components/StateViews';
import { categoryLabel, formatUsd, seasonLabel, t as tr } from '@/lib/i18n';
import type { DesignWithPack } from '@/services/modexApi';

interface Props {
  design: DesignWithPack;
  onClose: () => void;
  onAcquire: (d: DesignWithPack) => void;
  onPrint: (d: DesignWithPack) => void;
  printUnlocked: boolean;
}

type VisualTab = 'render' | 'sketch';
type PackTab = 'bom' | 'sizes' | 'sewing' | 'bagspec';

export function DesignModal({ design, onClose, onAcquire, onPrint, printUnlocked }: Props) {
  const { lang, t } = useApp();
  const [visual, setVisual] = useState<VisualTab>('render');
  const [tab, setTab] = useState<PackTab>('bom');
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [zoomed, setZoomed] = useState(false);

  const isBag = design.category === 'bags-leather';
  const sold = design.status === 'sold';
  const pending = design.status === 'pending';

  const sizes = useMemo(() => design.size_measurements.slice().sort((a, b) => a.position - b.position), [design]);
  const measurementNames = useMemo(() => {
    const seen: string[] = [];
    for (const s of sizes) if (!seen.includes(s.measurement_name)) seen.push(s.measurement_name);
    return seen;
  }, [sizes]);
  const sizeLabels = useMemo(() => {
    const seen: string[] = [];
    for (const s of sizes) if (!seen.includes(s.size_label)) seen.push(s.size_label);
    return seen;
  }, [sizes]);

  const title = lang === 'ar' ? design.title : design.title_en || design.title;
  const desc = lang === 'ar' ? design.description : design.description_en || design.description;

  const visualSrc = visual === 'render' ? design.model_render_url : design.flat_sketch_url;

  return (
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-0 md:p-6 overflow-y-auto">
      <div className="fixed inset-0 bg-obsidian/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-ivory w-full max-w-6xl rounded-none md:rounded-sm border border-hairline shadow-float animate-modal-in my-0 md:my-6">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 end-4 z-20 w-9 h-9 rounded-full border border-hairline bg-ivory/90 backdrop-blur flex items-center justify-center text-slate hover:text-obsidian hover:border-slate transition-colors duration-300"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-2">
          {/* Left: visual stage */}
          <div className="border-b lg:border-b-0 lg:border-e border-hairline p-6 md:p-8 bg-stone/40">
            <div className="flex gap-2 mb-4">
              {(['render', 'sketch'] as VisualTab[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setVisual(v)}
                  className={`px-4 py-2 text-[11px] tracking-[0.12em] uppercase rounded-sm border transition-colors duration-300 ${
                    visual === v
                      ? 'bg-obsidian text-alabaster border-obsidian'
                      : 'bg-ivory text-slate border-hairline hover:border-slate'
                  }`}
                >
                  {v === 'render' ? t('studioModel') : t('flatSketch')}
                </button>
              ))}
            </div>

            <div
              className="relative aspect-[3/4] bg-ivory border border-hairline rounded-sm overflow-hidden cursor-zoom-in group/stage"
              onClick={() => setZoomed((z) => !z)}
            >
              {visualSrc ? (
                <img
                  src={visualSrc}
                  alt={title}
                  className={`w-full h-full object-cover transition-transform duration-500 ease-out ${zoomed ? 'scale-150 cursor-zoom-out' : 'group-hover/stage:scale-[1.03]'}`}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate/50">
                  {visual === 'render' ? (
                    <Info className="w-8 h-8" strokeWidth={1} />
                  ) : (
                    <Scissors className="w-8 h-8" strokeWidth={1} />
                  )}
                  <span className="text-xs tracking-widest uppercase">{visual === 'render' ? t('studioModel') : t('flatSketch')}</span>
                </div>
              )}
              {visualSrc && !zoomed && (
                <div className="absolute bottom-3 end-3 bg-ivory/90 backdrop-blur rounded-sm px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] tracking-widest uppercase text-slate">
                  <ZoomIn className="w-3 h-3" /> {lang === 'ar' ? 'تكبير' : 'Zoom'}
                </div>
              )}
              {!sold && <div className="absolute inset-[-20%] pointer-events-none flex items-center justify-center rotate-[-30deg]"><span className="text-xs font-heading font-semibold tracking-[0.5em] uppercase text-white/25 select-none">MODEX PREVIEW</span></div>}
            </div>

            <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-slate">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-champagne" strokeWidth={1.5} />
              {t('aiDraftNotice')}
            </p>
          </div>

          {/* Right: details */}
          <div className="p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-hairline">
              <div>
                <h2 className="font-heading text-2xl font-semibold text-obsidian tracking-tight leading-tight">{title}</h2>
                <p className="mt-1 font-mono text-xs text-slate tabular" dir="ltr">{design.sku}</p>
                <p className="mt-2 text-xs text-slate tracking-wide">
                  {seasonLabel(design.season)} · {categoryLabel(design.category, lang)}
                </p>
              </div>
              <div className="text-end">
                <StatusPill status={design.status} long={sold} />
                <p className="mt-2 font-serif text-2xl font-semibold text-obsidian tabular" dir="ltr">
                  {formatUsd(design.price_usd)}
                </p>
              </div>
            </div>

            {desc && <p className="mt-4 text-sm text-slate leading-relaxed">{desc}</p>}

            {/* Tabs */}
            <div className="mt-6 border-b border-hairline flex gap-6 overflow-x-auto no-scrollbar">
              {([
                ['bom', t('bom')],
                ['sizes', t('sizeChart')],
                ['sewing', t('sewingNotes')],
                ...(isBag ? [['bagspec', t('bagSpec')] as [PackTab, string]] : []),
              ]).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setTab(key as PackTab)}
                  className={`relative pb-3 text-[11px] tracking-[0.12em] uppercase whitespace-nowrap transition-colors duration-300 ${
                    tab === key ? 'text-obsidian font-semibold' : 'text-slate hover:text-obsidian'
                  }`}
                >
                  {label}
                  <span className={`absolute inset-x-0 -bottom-px h-0.5 bg-champagne transition-transform duration-300 origin-center ${tab === key ? 'scale-x-100' : 'scale-x-0'}`} />
                </button>
              ))}
            </div>

            <div className="mt-5 min-h-[220px] max-h-[320px] overflow-y-auto pe-1">
              {tab === 'bom' && (
                <table className="w-full text-xs border border-hairline rounded-sm overflow-hidden">
                  <thead>
                    <tr className="bg-stone text-start">
                      <th className="p-2.5 font-heading font-semibold text-start">{t('component')}</th>
                      <th className="p-2.5 font-heading font-semibold text-start">{t('composition')}</th>
                      <th className="p-2.5 font-heading font-semibold text-start">{t('weight')}</th>
                      <th className="p-2.5 font-heading font-semibold text-start">{t('supplier')}</th>
                      <th className="p-2.5 font-heading font-semibold text-start">{t('pantone')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {design.bom_items.slice().sort((a, b) => a.position - b.position).map((b) => (
                      <tr key={b.id} className="border-t border-hairline">
                        <td className="p-2.5 font-medium">{b.component}</td>
                        <td className="p-2.5 text-slate">{b.composition}</td>
                        <td className="p-2.5 tabular" dir="ltr">{b.weight_gsm}</td>
                        <td className="p-2.5 text-slate">{b.supplier_spec}</td>
                        <td className="p-2.5">
                          <span className="inline-flex items-center gap-1.5" dir="ltr">
                            <span className="w-3 h-3 rounded-full border border-hairline inline-block" style={{ backgroundColor: b.pantone_hex ?? '#ccc' }} />
                            <span className="tabular">{b.pantone}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'sizes' && (
                <div>
                  <div className="flex justify-end mb-3">
                    <div className="inline-flex rounded-full border border-hairline overflow-hidden">
                      {(['cm', 'in'] as const).map((u) => (
                        <button
                          key={u}
                          onClick={() => setUnit(u)}
                          className={`px-4 py-1 text-[10px] tracking-[0.12em] uppercase rounded-full transition-colors duration-300 ${
                            unit === u ? 'bg-obsidian text-alabaster' : 'text-slate hover:text-obsidian'
                          }`}
                        >
                          {u === 'cm' ? t('cm') : t('inch')}
                        </button>
                      ))}
                    </div>
                  </div>
                  {measurementNames.length === 0 ? (
                    <p className="text-xs text-slate py-8 text-center">—</p>
                  ) : (
                    <table className="w-full text-xs border border-hairline">
                      <thead>
                        <tr className="bg-stone">
                          <th className="p-2.5 font-heading font-semibold text-start"> </th>
                          {sizeLabels.map((l) => (
                            <th key={l} className="p-2.5 font-heading font-semibold tabular">{l}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {measurementNames.map((name) => (
                          <tr key={name} className="border-t border-hairline">
                            <td className="p-2.5 font-medium whitespace-nowrap">{name}</td>
                            {sizeLabels.map((l) => {
                              const cell = sizes.find((s) => s.measurement_name === name && s.size_label === l);
                              const v = cell ? Number(cell.value_cm) : null;
                              return (
                                <td key={l} className="p-2.5 text-center tabular" dir="ltr">
                                  {v === null
                                    ? '—'
                                    : unit === 'cm'
                                      ? `${v.toFixed(1)}`
                                      : `${(v / 2.54).toFixed(1)}"`}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <p className="mt-2 text-[10px] text-slate/70 tracking-wide text-end">
                    {unit === 'cm' ? 'centimetres' : 'inches (1 in = 2.54 cm)'}
                  </p>
                </div>
              )}

              {tab === 'sewing' && (
                <ol className="space-y-3">
                  {design.sewing_notes.slice().sort((a, b) => a.position - b.position).map((n, i) => (
                    <li key={n.id} className="flex gap-3 text-sm leading-relaxed">
                      <span className="shrink-0 w-6 h-6 rounded-full border border-hairline bg-stone flex items-center justify-center text-[10px] font-semibold tabular">
                        {i + 1}
                      </span>
                      <span className="text-slate">{n.step}</span>
                    </li>
                  ))}
                  {design.sewing_notes.length === 0 && <p className="text-xs text-slate text-center py-8">—</p>}
                </ol>
              )}

              {tab === 'bagspec' && isBag && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {([
                    [t('leatherThickness'), design.bag_specs[0]?.leather_thickness_mm],
                    [t('tanning'), design.bag_specs[0]?.tanning_type],
                    [t('reinforcement'), design.bag_specs[0]?.reinforcement],
                    [t('hardware'), design.bag_specs[0]?.hardware_spec],
                    [t('stressPoints'), design.bag_specs[0]?.stress_points],
                  ] as Array<[string, string | null | undefined]>).map(([label, val]) => (
                    <div key={label} className="border border-hairline rounded-sm p-3">
                      <dt className="text-[10px] uppercase tracking-[0.12em] text-slate mb-1">{label}</dt>
                      <dd className="text-sm tabular">{val || '—'}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </div>

        {/* Sticky action footer */}
        <div className="sticky bottom-0 inset-x-0 border-t border-hairline bg-ivory/95 backdrop-blur-md p-4 md:px-8 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <button
            onClick={() => onAcquire(design)}
            disabled={sold || pending}
            className={`px-6 py-3 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
              sold || pending
                ? 'bg-stone text-slate cursor-not-allowed border border-hairline'
                : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
            }`}
          >
            {sold
              ? tr('sold_long', lang)
              : pending
                ? tr('pending_long', lang)
                : t('acquire')}
          </button>
          <button
            onClick={() => onPrint(design)}
            disabled={!printUnlocked}
            title={printUnlocked ? undefined : (lang === 'ar' ? 'متاح بعد التحقق من الملكية' : 'Unlocked after verified ownership')}
            className={`px-6 py-3 text-xs tracking-[0.15em] uppercase rounded-sm border transition-colors duration-300 ${
              printUnlocked
                ? 'border-obsidian text-obsidian hover:bg-stone'
                : 'border-hairline text-slate/50 cursor-not-allowed'
            }`}
          >
            {t('printPdf')}
          </button>
        </div>
      </div>
    </div>
  );
}
