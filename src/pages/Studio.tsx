import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Upload, Sparkles, Check, Plus, Trash2, ImageIcon } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { modexApi, type BomItem, type Category, type DesignWithPack, type Season, type SizeMeasurement, type TechPackDraft } from '@/services/modexApi';
import { CATEGORIES, SEASONS, categoryLabel } from '@/lib/i18n';
import { StudioGate } from '@/components/StudioGate';
import { ErrorState, LoadingState } from '@/components/StateViews';

const GEN_STEPS = ['stepAnalyze', 'stepBom', 'stepSizes', 'stepSew', 'stepDone'] as const;

interface EditableBomRow {
  component: string;
  composition: string;
  weight_gsm: string;
  supplier_spec: string;
  pantone: string;
  pantone_hex: string;
}

interface EditableSizeRow {
  size_label: string;
  measurement_name: string;
  value_cm: string;
}

const SIZE_LABELS = ['XS', 'S', 'M', 'L', 'XL'];

export function Studio() {
  const { lang, t } = useApp();
  const [authState, setAuthState] = useState<'checking' | 'admin' | 'guest'>('checking');
  const [isAdmin, setIsAdmin] = useState(false);

  // form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('modest-abayas');
  const [season, setSeason] = useState<Season>('SS26');
  const [price, setPrice] = useState('');
  const [prompt, setPrompt] = useState('');
  const [colors, setColors] = useState<string[]>(['#0D0D0D', '#BFA05E']);
  const [refImage, setRefImage] = useState<File | null>(null);

  // generation + draft
  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);
  const [draft, setDraft] = useState<TechPackDraft | null>(null);
  const [bom, setBom] = useState<EditableBomRow[]>([]);
  const [sizes, setSizes] = useState<EditableSizeRow[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [bagSpec, setBagSpec] = useState<Record<string, string> | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedSku, setPublishedSku] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const admin = await modexApi.isAdminUser();
        if (!mounted) return;
        setIsAdmin(admin);
        setAuthState(admin ? 'admin' : 'guest');
      } catch {
        if (mounted) setAuthState('guest');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const formValid = title.trim().length >= 2 && Number(price) > 0 && prompt.trim().length >= 8;

  async function generate() {
    if (!formValid || generating) return;
    setGenerating(true);
    setPublishedSku(null);
    setPublishError(null);
    setGenStep(0);
    const stepTimer = setInterval(() => setGenStep((s) => Math.min(s + 1, GEN_STEPS.length - 1)), 600);
    try {
      const d = await modexApi.generateTechPackDraft({
        title: title.trim(),
        category,
        season,
        priceUsd: Number(price),
        prompt: prompt.trim(),
        colors,
      });
      applyDraft(d);
      setGenStep(GEN_STEPS.length - 1);
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : 'Generation failed');
    } finally {
      clearInterval(stepTimer);
      setGenerating(false);
    }
  }

  function applyDraft(d: TechPackDraft) {
    setDraft(d);
    setBom(d.bom.map((b) => ({ ...b })));
    setSizes(
      d.size_chart.flatMap((m) =>
        m.rows.map((r) => ({ size_label: r.size_label, measurement_name: m.measurement_name, value_cm: String(r.value_cm) }))
      )
    );
    setNotes(d.sewing_notes.sort((a, b) => a.position - b.position).map((n) => n.step));
    setBagSpec(d.bag_spec ? { ...d.bag_spec } : null);
  }

  async function uploadReference(designId: string): Promise<string | null> {
    if (!refImage) return null;
    try {
      return await modexApi.uploadDesignMedia(refImage, designId, 'render');
    } catch {
      return null;
    }
  }

  async function publish() {
    if (!draft || publishing) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const sku = `MDX-${season.replace('_', '').replace('RAMADANEID', 'RE')}-${Date.now().toString().slice(-6)}`;
      const designId = crypto.randomUUID();
      const renderUrl = await uploadReference(designId);
      await modexApi.publishDesign({
        design: {
          sku,
          title: draft.title,
          title_en: lang === 'ar' ? null : draft.title,
          description: draft.notes.join(' ') || null,
          description_en: draft.notes.join(' ') || null,
          category: draft.category,
          season: draft.season,
          status: 'available',
          price_usd: draft.price_usd,
          material_summary: draft.material_summary,
          model_render_url: renderUrl,
          flat_sketch_url: renderUrl,
          color_palette: draft.color_palette,
        },
        bom: bom.map((b, i) => ({
          position: i,
          component: b.component,
          composition: b.composition,
          weight_gsm: b.weight_gsm,
          supplier_spec: b.supplier_spec,
          pantone: b.pantone,
          pantone_hex: b.pantone_hex,
        })),
        sizes: sizes.map((s, i) => ({
          position: i,
          size_label: s.size_label,
          measurement_name: s.measurement_name,
          value_cm: Number(s.value_cm) || 0,
        })),
        notes: notes.map((step, i) => ({ position: i, step })),
        bagSpec: draft.category === 'bags-leather' && bagSpec
          ? {
              leather_thickness_mm: bagSpec.leather_thickness_mm ?? '',
              tanning_type: bagSpec.tanning_type ?? '',
              reinforcement: bagSpec.reinforcement ?? '',
              hardware_spec: bagSpec.hardware_spec ?? '',
              stress_points: bagSpec.stress_points ?? '',
            }
          : null,
      });
      setPublishedSku(sku);
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setPublishing(false);
    }
  }

  function exportCatalog() {
    setExportError(null);
    try {
      const blob = new Blob([JSON.stringify({ designs: [draft], bom, sizes, notes, bagSpec }, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'modex-catalog.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Export failed');
    }
  }

  async function importCatalog(file: File) {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TechPackDraft;
      if (!parsed || typeof parsed.title !== 'string') throw new Error('Invalid file format');
      setTitle(parsed.title);
      setCategory(parsed.category);
      setSeason(parsed.season);
      setPrice(String(parsed.price_usd));
      setPrompt(parsed.material_summary ?? '');
      setColors(parsed.color_palette ?? []);
      applyDraft(parsed);
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Import failed');
    }
  }

  if (authState === 'checking') return <LoadingState />;
  if (authState === 'guest') return <StudioGate onAuthed={() => setAuthState('checking')} />;

  const inputCls =
    'w-full rounded-sm border border-hairline bg-stone/60 px-4 py-3 text-sm text-obsidian placeholder:text-slate/60 focus:outline-none focus:border-champagne transition-colors duration-300';
  const labelCls = 'text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block';

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-obsidian tracking-tight">{t('workspaceStudio')}</h1>
          <p className="mt-1 text-xs text-slate">{t('livePreview')}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={exportCatalog}
            disabled={!draft}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-[11px] tracking-[0.12em] uppercase rounded-sm border transition-colors duration-300 ${
              draft ? 'border-obsidian text-obsidian hover:bg-stone' : 'border-hairline text-slate/50 cursor-not-allowed'
            }`}
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.5} /> {t('exportJson')}
          </button>
          <button
            onClick={() => importInput.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-[11px] tracking-[0.12em] uppercase rounded-sm border border-obsidian text-obsidian hover:bg-stone transition-colors duration-300"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.5} /> {t('importJson')}
          </button>
          <input
            ref={importInput}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importCatalog(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {exportError && <p className="mb-4 text-xs text-amber bg-amber-soft rounded-sm px-4 py-3">{exportError}</p>}
      {importError && <p className="mb-4 text-xs text-amber bg-amber-soft rounded-sm px-4 py-3">{importError}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: generator form */}
        <section className="bg-ivory border border-hairline rounded-sm p-6 md:p-8 space-y-5 self-start">
          <label className="block">
            <span className={labelCls}>{t('gTitle')} *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className={labelCls}>{t('gCategory')}</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className={inputCls}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{categoryLabel(c, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>{t('gSeason')}</span>
              <select value={season} onChange={(e) => setSeason(e.target.value as Season)} className={inputCls}>
                {SEASONS.map((s) => (
                  <option key={s} value={s}>{s === 'RAMADAN_EID' ? 'Ramadan/Eid' : s}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className={labelCls}>{t('gPrice')} *</span>
            <input
              type="number"
              min="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`${inputCls} tabular`}
              dir="ltr"
            />
          </label>

          <label className="block">
            <span className={labelCls}>{t('gPrompt')} *</span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className={`${inputCls} resize-y`}
            />
          </label>

          <div>
            <span className={labelCls}>{t('gColors')}</span>
            <div className="flex flex-wrap gap-3">
              {colors.map((c, i) => (
                <div key={i} className="flex items-center gap-2 border border-hairline rounded-sm px-2 py-1.5 bg-stone/40">
                  <input
                    type="color"
                    value={c}
                    onChange={(e) => setColors(colors.map((x, xi) => (xi === i ? e.target.value : x)))}
                    className="w-7 h-7 cursor-pointer border-0 bg-transparent p-0"
                    aria-label={`Color ${i + 1}`}
                  />
                  <span className="font-mono text-[10px] text-slate" dir="ltr">{c.toUpperCase()}</span>
                  <button
                    onClick={() => setColors(colors.filter((_, xi) => xi !== i))}
                    className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                    aria-label="Remove color"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {colors.length < 6 && (
                <button
                  onClick={() => setColors([...colors, '#6B6661'])}
                  className="text-[11px] tracking-wide text-champagne hover:text-obsidian transition-colors duration-300"
                >
                  + {t('addRow')}
                </button>
              )}
            </div>
          </div>

          <div>
            <span className={labelCls}>{t('gReference')}</span>
            <div
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f && f.type.startsWith('image/')) setRefImage(f);
              }}
              className="border border-dashed border-hairline rounded-sm bg-stone/40 py-8 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-champagne transition-colors duration-300"
            >
              <ImageIcon className="w-6 h-6 text-slate/50" strokeWidth={1.25} />
              <p className="text-xs text-slate">{refImage ? refImage.name : t('dropHere')}</p>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setRefImage(e.target.files?.[0] ?? null)}
            />
          </div>

          <button
            onClick={() => void generate()}
            disabled={!formValid || generating}
            className={`w-full flex items-center justify-center gap-2 px-6 py-3.5 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
              !formValid || generating
                ? 'bg-stone text-slate border border-hairline cursor-not-allowed'
                : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
            }`}
          >
            <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            {generating ? t('generating') : t('generate')}
          </button>

          {generating && (
            <ol className="space-y-2 pt-2">
              {GEN_STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-xs">
                  <span className={`w-5 h-5 rounded-full border flex items-center justify-center ${i <= genStep ? 'border-champagne text-champagne' : 'border-hairline text-slate/40'}`}>
                    {i <= genStep ? <Check className="w-3 h-3" /> : i + 1}
                  </span>
                  <span className={i <= genStep ? 'text-obsidian' : 'text-slate/60'}>{t(s)}</span>
                </li>
              ))}
            </ol>
          )}

          {publishError && <p className="text-xs text-amber bg-amber-soft rounded-sm px-4 py-3">{publishError}</p>}
          {publishedSku && (
            <p className="text-xs text-forest bg-forest-soft rounded-sm px-4 py-3">
              {t('publishSuccess')} · <span className="font-mono tabular" dir="ltr">{publishedSku}</span>
            </p>
          )}
        </section>

        {/* Right: live editable preview */}
        <section className="bg-ivory border border-hairline rounded-sm p-6 md:p-8 self-start">
          {!draft ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
              <Sparkles className="w-8 h-8 text-champagne" strokeWidth={1.25} />
              <p className="text-sm text-slate max-w-xs leading-relaxed">{t('aiDraftNotice')}</p>
            </div>
          ) : (
            <div className="space-y-8">
              <div>
                <h3 className="font-heading text-xl font-semibold text-obsidian">{draft.title}</h3>
                <p className="mt-1 text-xs text-slate">{draft.material_summary}</p>
              </div>

              {/* Editable BOM */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate mb-3">{t('bom')}</p>
                <div className="space-y-2">
                  {bom.map((row, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_90px_auto] gap-2 items-center">
                      <input
                        value={row.component}
                        onChange={(e) => setBom(bom.map((r, ri) => (ri === i ? { ...r, component: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs focus:outline-none focus:border-champagne"
                        placeholder={t('component')}
                      />
                      <input
                        value={row.composition}
                        onChange={(e) => setBom(bom.map((r, ri) => (ri === i ? { ...r, composition: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs focus:outline-none focus:border-champagne"
                        placeholder={t('composition')}
                      />
                      <input
                        value={row.weight_gsm}
                        onChange={(e) => setBom(bom.map((r, ri) => (ri === i ? { ...r, weight_gsm: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs tabular focus:outline-none focus:border-champagne"
                        placeholder={t('weight')}
                      />
                      <button
                        onClick={() => setBom(bom.filter((_, ri) => ri !== i))}
                        className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                        aria-label="Remove row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setBom([...bom, { component: '', composition: '', weight_gsm: '', supplier_spec: '', pantone: '', pantone_hex: '#cccccc' }])}
                    className="text-[11px] tracking-wide text-champagne hover:text-obsidian transition-colors duration-300"
                  >
                    + {t('addRow')}
                  </button>
                </div>
              </div>

              {/* Editable sizes */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate mb-3">{t('sizeChart')}</p>
                <div className="space-y-2">
                  {sizes.map((row, i) => (
                    <div key={i} className="grid grid-cols-[90px_1fr_90px_auto] gap-2 items-center">
                      <select
                        value={row.size_label}
                        onChange={(e) => setSizes(sizes.map((r, ri) => (ri === i ? { ...r, size_label: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2 py-2 text-xs focus:outline-none focus:border-champagne"
                      >
                        {SIZE_LABELS.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                      <input
                        value={row.measurement_name}
                        onChange={(e) => setSizes(sizes.map((r, ri) => (ri === i ? { ...r, measurement_name: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs focus:outline-none focus:border-champagne"
                        placeholder="Measurement"
                      />
                      <input
                        value={row.value_cm}
                        onChange={(e) => setSizes(sizes.map((r, ri) => (ri === i ? { ...r, value_cm: e.target.value } : r)))}
                        className="rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs tabular focus:outline-none focus:border-champagne"
                        dir="ltr"
                        placeholder="cm"
                      />
                      <button
                        onClick={() => setSizes(sizes.filter((_, ri) => ri !== i))}
                        className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                        aria-label="Remove size"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setSizes([...sizes, { size_label: 'S', measurement_name: '', value_cm: '' }])}
                    className="text-[11px] tracking-wide text-champagne hover:text-obsidian transition-colors duration-300"
                  >
                    + {t('addRow')}
                  </button>
                </div>
              </div>

              {/* Editable notes */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate mb-3">{t('sewingNotes')}</p>
                <div className="space-y-2">
                  {notes.map((n, i) => (
                    <div key={i} className="flex gap-2 items-center">
                      <span className="shrink-0 w-6 h-6 rounded-full border border-hairline bg-stone flex items-center justify-center text-[10px] tabular">{i + 1}</span>
                      <textarea
                        value={n}
                        onChange={(e) => setNotes(notes.map((x, xi) => (xi === i ? e.target.value : x)))}
                        rows={2}
                        className="flex-1 rounded-sm border border-hairline bg-stone/60 px-2.5 py-2 text-xs resize-y focus:outline-none focus:border-champagne"
                      />
                      <button
                        onClick={() => setNotes(notes.filter((_, xi) => xi !== i))}
                        className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                        aria-label="Remove note"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setNotes([...notes, ''])}
                    className="text-[11px] tracking-wide text-champagne hover:text-obsidian transition-colors duration-300"
                  >
                    + {t('addRow')}
                  </button>
                </div>
              </div>

              {/* Editable bag spec */}
              {draft.category === 'bags-leather' && bagSpec && (
                <div>
                  <p className="text-[11px] uppercase tracking-[0.12em] text-slate mb-3">{t('bagSpec')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([
                      ['leather_thickness_mm', t('leatherThickness')],
                      ['tanning_type', t('tanning')],
                      ['reinforcement', t('reinforcement')],
                      ['hardware_spec', t('hardware')],
                      ['stress_points', t('stressPoints')],
                    ] as Array<[keyof typeof bagSpec, string]>).map(([key, label]) => (
                      <label key={key} className="block">
                        <span className="text-[10px] text-slate block mb-1">{label}</span>
                        <input
                          value={bagSpec[key] ?? ''}
                          onChange={(e) => setBagSpec({ ...bagSpec, [key]: e.target.value })}
                          className={inputCls}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Publish bar */}
      {draft && (
        <div className="sticky bottom-0 mt-6 border-t border-hairline bg-ivory/95 backdrop-blur-md p-4 flex justify-end">
          <button
            onClick={() => void publish()}
            disabled={publishing}
            className={`px-8 py-3.5 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
              publishing ? 'bg-stone text-slate border border-hairline cursor-not-allowed' : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
            }`}
          >
            {publishing ? '…' : t('publish')}
          </button>
        </div>
      )}
    </div>
  );
}
