import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  Sparkles,
  Check,
  Trash2,
  ImageIcon,
  Save,
  FolderOpen,
  ClipboardList,
  Layers,
  Eye,
  EyeOff,
  LogOut,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  modexApi,
  type AdminOrderRow,
  type Category,
  type DbDesignDraftRow,
  type DbOrderStatus,
  type DesignWithPack,
  type Season,
  type TechPackDraft,
} from '@/services/modexApi';
import { CATEGORIES, SEASONS, categoryLabel, formatUsd, paymentLabel, seasonLabel, statusLabel } from '@/lib/i18n';
import { StudioGate } from '@/components/StudioGate';
import { LoadingState, StatusPill } from '@/components/StateViews';

const GEN_STEPS = ['stepAnalyze', 'stepBom', 'stepSizes', 'stepSew', 'stepDone'] as const;
const SIZE_LABELS = ['XS', 'S', 'M', 'L', 'XL'];

type AuthState = 'checking' | 'unauthenticated' | 'unauthorized' | 'authorized';
type StudioTab = 'studio' | 'drafts' | 'catalog' | 'orders';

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

interface ExportBundleV1 {
  version: 1;
  design: TechPackDraft;
  bom: EditableBomRow[];
  sizes: EditableSizeRow[];
  notes: string[];
  bagSpec: Record<string, string> | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isValidDraft(v: unknown): v is TechPackDraft {
  return (
    isRecord(v) &&
    typeof v.title === 'string' &&
    typeof v.category === 'string' &&
    typeof v.season === 'string' &&
    Number.isFinite(Number(v.price_usd))
  );
}

export function Studio() {
  const { lang, t } = useApp();
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTab>('studio');
  const authCheckSeq = useRef(0);

  // Generator form state
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [category, setCategory] = useState<Category>('modest-abayas');
  const [season, setSeason] = useState<Season>('SS26');
  const [price, setPrice] = useState('');
  const [prompt, setPrompt] = useState('');
  const [colors, setColors] = useState<string[]>(['#0D0D0D', '#BFA05E']);
  const [refImage, setRefImage] = useState<File | null>(null);
  const [uploadedRefUrl, setUploadedRefUrl] = useState<string | null>(null);
  const [publishImmediately, setPublishImmediately] = useState(true);

  // Generation + editable draft state
  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);
  const [draft, setDraft] = useState<TechPackDraft | null>(null);
  const [bom, setBom] = useState<EditableBomRow[]>([]);
  const [sizes, setSizes] = useState<EditableSizeRow[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [bagSpec, setBagSpec] = useState<Record<string, string> | null>(null);

  // Studio action banners
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [studioSuccess, setStudioSuccess] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);

  // Drafts tab state
  const [savedDrafts, setSavedDrafts] = useState<DbDesignDraftRow[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  const [draftBusyId, setDraftBusyId] = useState<string | null>(null);

  // Catalog management tab state
  const [catalogDesigns, setCatalogDesigns] = useState<DesignWithPack[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSuccess, setCatalogSuccess] = useState<string | null>(null);
  const [catalogBusyId, setCatalogBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Reservations queue tab state
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<DbOrderStatus | 'all'>('all');
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersSuccess, setOrdersSuccess] = useState<string | null>(null);
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});

  // Authoritative 4-state auth machine (never loops after sign-in)
  const checkAuth = useCallback(async () => {
    const seq = ++authCheckSeq.current;
    setAuthState('checking');
    setAuthError(null);
    try {
      const user = await modexApi.getSessionUser();
      if (seq !== authCheckSeq.current) return;
      if (!user) {
        setAuthState('unauthenticated');
        return;
      }
      const admin = await modexApi.isAdminUser();
      if (seq !== authCheckSeq.current) return;
      setAuthState(admin ? 'authorized' : 'unauthorized');
    } catch (e) {
      if (seq !== authCheckSeq.current) return;
      setAuthError(e instanceof Error ? e.message : 'Authentication check failed');
      setAuthState('unauthenticated');
    }
  }, []);

  useEffect(() => {
    void checkAuth();
    const unsub = modexApi.onAuthStateChange(() => {
      void checkAuth();
    });
    return () => {
      authCheckSeq.current += 1;
      unsub();
    };
  }, [checkAuth]);

  const loadDrafts = useCallback(async () => {
    setDraftsLoading(true);
    setDraftsError(null);
    try {
      const rows = await modexApi.fetchDrafts();
      setSavedDrafts(rows);
    } catch (e) {
      setDraftsError(e instanceof Error ? e.message : 'Failed to load drafts');
    } finally {
      setDraftsLoading(false);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const rows = await modexApi.fetchDesigns({ includeUnpublished: true });
      setCatalogDesigns(rows);
    } catch (e) {
      setCatalogError(e instanceof Error ? e.message : 'Failed to load catalog');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const rows = await modexApi.fetchAdminOrders(
        orderStatusFilter === 'all' ? undefined : orderStatusFilter
      );
      setOrders(rows);
    } catch (e) {
      setOrdersError(e instanceof Error ? e.message : 'Failed to load reservations');
    } finally {
      setOrdersLoading(false);
    }
  }, [orderStatusFilter]);

  useEffect(() => {
    if (authState !== 'authorized') return;
    if (tab === 'drafts') void loadDrafts();
    if (tab === 'catalog') void loadCatalog();
    if (tab === 'orders') void loadOrders();
  }, [authState, tab, loadDrafts, loadCatalog, loadOrders]);

  function applyDraft(d: TechPackDraft) {
    setDraft(d);
    setBom((d.bom ?? []).map((b) => ({ ...b })));
    setSizes(
      (d.size_chart ?? []).flatMap((m) =>
        (m.rows ?? []).map((r) => ({
          size_label: r.size_label,
          measurement_name: m.measurement_name,
          value_cm: String(r.value_cm),
        }))
      )
    );
    setNotes((d.sewing_notes ?? []).slice().sort((a, b) => a.position - b.position).map((n) => n.step));
    setBagSpec(d.bag_spec ? { ...d.bag_spec } : null);
  }

  function buildCurrentDraftPayload(): TechPackDraft | null {
    if (!draft) return null;
    const groupedSizes = new Map<string, Array<{ size_label: string; value_cm: number; position: number }>>();
    sizes.forEach((row, idx) => {
      const name = row.measurement_name.trim();
      if (!name) return;
      const list = groupedSizes.get(name) ?? [];
      list.push({
        size_label: row.size_label,
        value_cm: Number(row.value_cm) || 0,
        position: idx,
      });
      groupedSizes.set(name, list);
    });

    return {
      ...draft,
      title: title.trim() || draft.title,
      category,
      season,
      price_usd: Number(price) > 0 ? Number(price) : draft.price_usd,
      material_summary: draft.material_summary,
      color_palette: colors,
      bom: bom.map((b) => ({ ...b })),
      size_chart: Array.from(groupedSizes.entries()).map(([measurement_name, rows]) => ({
        measurement_name,
        rows,
      })),
      sewing_notes: notes.map((step, position) => ({ position, step })),
      bag_spec:
        category === 'bags-leather' && bagSpec
          ? {
              leather_thickness_mm: bagSpec.leather_thickness_mm ?? '',
              tanning_type: bagSpec.tanning_type ?? '',
              reinforcement: bagSpec.reinforcement ?? '',
              hardware_spec: bagSpec.hardware_spec ?? '',
              stress_points: bagSpec.stress_points ?? '',
            }
          : null,
    };
  }

  const formValid = title.trim().length >= 2 && Number(price) > 0 && prompt.trim().length >= 8;

  async function generate() {
    if (!formValid || generating) return;
    setGenerating(true);
    setStudioSuccess(null);
    setStudioError(null);
    setGenStep(0);
    const stepTimer = window.setInterval(
      () => setGenStep((s) => Math.min(s + 1, GEN_STEPS.length - 1)),
      600
    );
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
      setStudioError(e instanceof Error ? e.message : 'Generation failed');
    } finally {
      window.clearInterval(stepTimer);
      setGenerating(false);
    }
  }

  async function uploadReferenceOrThrow(designId: string): Promise<string | null> {
    if (!refImage) return uploadedRefUrl;
    const url = await modexApi.uploadDesignMedia(refImage, designId, 'render');
    setUploadedRefUrl(url);
    return url;
  }

  async function saveCurrentDraft() {
    const payload = buildCurrentDraftPayload();
    if (!payload || savingDraft) return;
    setSavingDraft(true);
    setStudioError(null);
    setStudioSuccess(null);
    try {
      const draftKey = activeDraftId ?? crypto.randomUUID();
      const refUrl = await uploadReferenceOrThrow(draftKey);
      const saved = await modexApi.saveDraft({
        id: activeDraftId ?? undefined,
        titleAr: title.trim() || payload.title,
        titleEn: titleEn.trim() || payload.title,
        category,
        season,
        targetPriceUsd: Number(price) > 0 ? Number(price) : null,
        prompt: prompt.trim() || undefined,
        colorPalette: colors,
        referenceImageUrl: refUrl,
        draftPayload: payload,
      });
      setActiveDraftId(saved.id);
      setStudioSuccess(lang === 'ar' ? 'تم حفظ المسودة في قاعدة البيانات.' : 'Draft saved to database.');
    } catch (e) {
      setStudioError(e instanceof Error ? e.message : 'Failed to save draft');
    } finally {
      setSavingDraft(false);
    }
  }

  async function publish() {
    const current = buildCurrentDraftPayload();
    if (!current || publishing) return;
    setPublishing(true);
    setStudioError(null);
    setStudioSuccess(null);
    try {
      const sku = `MDX-${season.replace('_', '').replace('RAMADANEID', 'RE')}-${Date.now().toString().slice(-6)}`;
      const designId = crypto.randomUUID();
      // Surface upload errors explicitly — never swallow failures into null.
      const renderUrl = await uploadReferenceOrThrow(designId);
      const created = await modexApi.publishDesign({
        design: {
          sku,
          title: current.title,
          title_en: titleEn.trim() || current.title,
          description: current.notes.join(' ') || null,
          description_en: current.notes.join(' ') || null,
          category: current.category,
          season: current.season,
          status: 'available',
          price_usd: current.price_usd,
          material_summary: current.material_summary,
          model_render_url: renderUrl,
          flat_sketch_url: renderUrl,
          color_palette: current.color_palette,
          is_published: publishImmediately,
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
        bagSpec:
          current.category === 'bags-leather' && bagSpec
            ? {
                leather_thickness_mm: bagSpec.leather_thickness_mm ?? '',
                tanning_type: bagSpec.tanning_type ?? '',
                reinforcement: bagSpec.reinforcement ?? '',
                hardware_spec: bagSpec.hardware_spec ?? '',
                stress_points: bagSpec.stress_points ?? '',
              }
            : null,
      });

      setStudioSuccess(
        publishImmediately
          ? `${t('publishSuccess')} · ${created.sku}`
          : `${lang === 'ar' ? 'تم الحفظ كتصميم غير منشور' : 'Saved as unpublished design'} · ${created.sku}`
      );
      setActiveDraftId(null);
      setRefImage(null);
      setUploadedRefUrl(null);
    } catch (e) {
      setStudioError(e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setPublishing(false);
    }
  }

  function exportCatalog() {
    setStudioError(null);
    setStudioSuccess(null);
    try {
      const current = buildCurrentDraftPayload();
      if (!current) return;
      const bundle: ExportBundleV1 = {
        version: 1,
        design: current,
        bom: bom.map((b) => ({ ...b })),
        sizes: sizes.map((s) => ({ ...s })),
        notes: [...notes],
        bagSpec: bagSpec ? { ...bagSpec } : null,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `modex-${(current.title || 'tech-pack').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStudioSuccess(lang === 'ar' ? 'تم تصدير ملف JSON بنجاح.' : 'Exported tech pack JSON.');
    } catch (e) {
      setStudioError(e instanceof Error ? e.message : 'Export failed');
    }
  }

  async function importCatalog(file: File) {
    setStudioError(null);
    setStudioSuccess(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);

      // Strict round-trip v1 bundle support
      if (isRecord(parsed) && parsed.version === 1 && isValidDraft(parsed.design)) {
        const bundle = parsed as unknown as ExportBundleV1;
        setActiveDraftId(null);
        setTitle(bundle.design.title);
        setCategory(bundle.design.category);
        setSeason(bundle.design.season);
        setPrice(String(bundle.design.price_usd));
        setPrompt(bundle.design.material_summary ?? '');
        setColors(Array.isArray(bundle.design.color_palette) ? bundle.design.color_palette : []);
        setDraft(bundle.design);
        setBom(Array.isArray(bundle.bom) ? bundle.bom.map((b) => ({ ...b })) : []);
        setSizes(Array.isArray(bundle.sizes) ? bundle.sizes.map((s) => ({ ...s })) : []);
        setNotes(Array.isArray(bundle.notes) ? [...bundle.notes] : []);
        setBagSpec(bundle.bagSpec ? { ...bundle.bagSpec } : null);
        setStudioSuccess(lang === 'ar' ? 'تم استيراد المسودة بنجاح.' : 'Imported tech pack bundle.');
        return;
      }

      // Direct TechPackDraft support
      if (isValidDraft(parsed)) {
        setActiveDraftId(null);
        setTitle(parsed.title);
        setCategory(parsed.category);
        setSeason(parsed.season);
        setPrice(String(parsed.price_usd));
        setPrompt(parsed.material_summary ?? '');
        setColors(Array.isArray(parsed.color_palette) ? parsed.color_palette : []);
        applyDraft(parsed);
        setStudioSuccess(lang === 'ar' ? 'تم استيراد المسودة بنجاح.' : 'Imported tech pack draft.');
        return;
      }

      throw new Error(
        lang === 'ar'
          ? 'صيغة ملف JSON غير صالحة. استخدم ملفًا مُصدَّرًا من الاستوديو.'
          : 'Invalid JSON schema. Use a MODEX v1 bundle or valid TechPackDraft file.'
      );
    } catch (e) {
      setStudioError(e instanceof Error ? e.message : 'Import failed');
    }
  }

  function loadDraftIntoEditor(row: DbDesignDraftRow) {
    const payload = row.draft_payload;
    setActiveDraftId(row.id);
    setTitle(row.title_ar || payload?.title || '');
    setTitleEn(row.title_en || '');
    setCategory(payload?.category ?? 'modest-abayas');
    setSeason(row.season);
    setPrice(row.target_price_usd ? String(row.target_price_usd) : String(payload?.price_usd ?? ''));
    setPrompt(row.prompt ?? payload?.material_summary ?? '');
    setColors(Array.isArray(row.color_palette) ? row.color_palette : []);
    setUploadedRefUrl(row.reference_image_url);
    setRefImage(null);
    if (isValidDraft(payload)) {
      applyDraft(payload);
    }
    setStudioError(null);
    setStudioSuccess(lang === 'ar' ? 'تم تحميل المسودة للتعديل.' : 'Draft loaded into Studio editor.');
    setTab('studio');
  }

  async function handleDeleteDraft(id: string) {
    setDraftBusyId(id);
    setDraftsError(null);
    try {
      await modexApi.deleteDraft(id);
      setSavedDrafts((prev) => prev.filter((d) => d.id !== id));
      if (activeDraftId === id) setActiveDraftId(null);
    } catch (e) {
      setDraftsError(e instanceof Error ? e.message : 'Failed to delete draft');
    } finally {
      setDraftBusyId(null);
    }
  }

  async function handleTogglePublish(design: DesignWithPack) {
    setCatalogBusyId(design.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      const next = !design.is_published;
      const updated = await modexApi.setDesignPublished(design.id, next);
      setCatalogDesigns((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setCatalogSuccess(
        next
          ? `${design.sku} — ${lang === 'ar' ? 'منشور في المعرض' : 'Published to showroom'}`
          : `${design.sku} — ${lang === 'ar' ? 'مخفي عن المعرض' : 'Unpublished from showroom'}`
      );
    } catch (e) {
      setCatalogError(e instanceof Error ? e.message : 'Failed to update publication state');
    } finally {
      setCatalogBusyId(null);
    }
  }

  async function handleDeleteDesign(design: DesignWithPack) {
    setCatalogBusyId(design.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      await modexApi.deleteDesign(design.id);
      setCatalogDesigns((prev) => prev.filter((d) => d.id !== design.id));
      setConfirmDeleteId(null);
      setCatalogSuccess(`${design.sku} — ${lang === 'ar' ? 'تم حذف التصميم' : 'Design deleted'}`);
    } catch (e) {
      setCatalogError(e instanceof Error ? e.message : 'Failed to delete design');
    } finally {
      setCatalogBusyId(null);
    }
  }

  async function handleReviewOrder(orderId: string, action: 'verify' | 'reject') {
    setOrderBusyId(orderId);
    setOrdersError(null);
    setOrdersSuccess(null);
    try {
      const res = await modexApi.verifyOrder(orderId, action, orderNotes[orderId]);
      setOrdersSuccess(
        action === 'verify' && res.certificate
          ? `${lang === 'ar' ? 'تم توثيق الطلب وإصدار الشهادة' : 'Order verified & certificate issued'}: ${res.certificate.code}`
          : lang === 'ar'
            ? 'تم رفض الطلب وإعادة التصميم كمتاح.'
            : 'Order rejected and design restored to available.'
      );
      await loadOrders();
    } catch (e) {
      setOrdersError(e instanceof Error ? e.message : 'Failed to process order');
    } finally {
      setOrderBusyId(null);
    }
  }

  if (authState === 'checking') return <LoadingState />;

  if (authState === 'unauthenticated') {
    return (
      <div>
        {authError && (
          <div className="max-w-md mx-auto mt-8 px-6">
            <p className="text-xs text-amber bg-amber-soft rounded-sm px-4 py-3" role="alert">{authError}</p>
          </div>
        )}
        <StudioGate onAuthed={() => void checkAuth()} />
      </div>
    );
  }

  if (authState === 'unauthorized') {
    return (
      <div className="max-w-md mx-auto my-20 px-6">
        <div className="bg-ivory border border-hairline rounded-sm shadow-float p-10 text-center">
          <div className="mx-auto mb-6 w-14 h-14 rounded-full border border-hairline bg-amber-soft flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-amber" strokeWidth={1.5} />
          </div>
          <h2 className="font-heading text-2xl font-semibold text-obsidian mb-2">
            {lang === 'ar' ? 'صلاحية غير كافية' : 'Admin Access Required'}
          </h2>
          <p className="text-sm text-slate leading-relaxed mb-8">
            {lang === 'ar'
              ? 'هذا الحساب مسجّل لكنه ليس ضمن قائمة مسؤولي MODEX.'
              : 'This account is signed in, but it does not have MODEX admin privileges.'}
          </p>
          <button
            type="button"
            onClick={() => void modexApi.signOut().then(() => checkAuth())}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-obsidian text-alabaster text-xs tracking-[0.15em] uppercase rounded-sm hover:bg-obsidian/90 transition-colors duration-300"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            {t('signOut')}
          </button>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-sm border border-hairline bg-stone/60 px-4 py-3 text-sm text-obsidian placeholder:text-slate/60 focus:outline-none focus:border-champagne transition-colors duration-300';
  const labelCls = 'text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block';
  const tabBtnCls = (id: StudioTab) =>
    `inline-flex items-center gap-2 px-4 py-2.5 text-[11px] tracking-[0.1em] uppercase rounded-sm border whitespace-nowrap transition-colors duration-300 ${
      tab === id
        ? 'bg-obsidian text-alabaster border-obsidian'
        : 'bg-ivory text-slate border-hairline hover:border-obsidian/50 hover:text-obsidian'
    }`;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-obsidian tracking-tight">{t('workspaceStudio')}</h1>
          <p className="mt-1 text-xs text-slate">{t('livePreview')}</p>
        </div>
        {tab === 'studio' && (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={exportCatalog}
              disabled={!draft}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-[11px] tracking-[0.12em] uppercase rounded-sm border transition-colors duration-300 ${
                draft ? 'border-obsidian text-obsidian hover:bg-stone' : 'border-hairline text-slate/50 cursor-not-allowed'
              }`}
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.5} /> {t('exportJson')}
            </button>
            <button
              type="button"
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
        )}
      </div>

      {/* Workspace Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-6 border-b border-hairline mb-6" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'studio'} className={tabBtnCls('studio')} onClick={() => setTab('studio')}>
          <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
          {t('workspaceStudio')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'drafts'} className={tabBtnCls('drafts')} onClick={() => setTab('drafts')}>
          <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
          {lang === 'ar' ? 'المسودات' : 'Drafts'}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'catalog'} className={tabBtnCls('catalog')} onClick={() => setTab('catalog')}>
          <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
          {lang === 'ar' ? 'إدارة المعرض' : 'Catalog'}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={tabBtnCls('orders')} onClick={() => setTab('orders')}>
          <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.5} />
          {t('ordersQueue')}
        </button>
      </div>

      {/* TAB 1: STUDIO GENERATOR & EDITOR */}
      {tab === 'studio' && (
        <>
          {studioError && (
            <p className="mb-4 text-xs text-amber bg-amber-soft border border-amber/20 rounded-sm px-4 py-3" role="alert">
              {studioError}
            </p>
          )}
          {studioSuccess && (
            <p className="mb-4 text-xs text-forest bg-forest-soft border border-forest/20 rounded-sm px-4 py-3" role="status">
              {studioSuccess}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: generator form */}
            <section className="bg-ivory border border-hairline rounded-sm p-6 md:p-8 space-y-5 self-start">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className={labelCls}>{t('gTitle')} *</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
                </label>
                <label className="block">
                  <span className={labelCls}>{lang === 'ar' ? 'العنوان بالإنجليزية (اختياري)' : 'English Title (optional)'}</span>
                  <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className={inputCls} dir="ltr" />
                </label>
              </div>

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
                      <option key={s} value={s}>{seasonLabel(s)}</option>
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
                        type="button"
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
                      type="button"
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
                    if (f && f.type.startsWith('image/')) {
                      setRefImage(f);
                      setUploadedRefUrl(null);
                    }
                  }}
                  className="border border-dashed border-hairline rounded-sm bg-stone/40 py-8 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-champagne transition-colors duration-300"
                >
                  <ImageIcon className="w-6 h-6 text-slate/50" strokeWidth={1.25} />
                  <p className="text-xs text-slate">
                    {refImage ? refImage.name : uploadedRefUrl ? (lang === 'ar' ? 'تم إرفاق صورة محفوظة' : 'Saved reference image attached') : t('dropHere')}
                  </p>
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    setRefImage(e.target.files?.[0] ?? null);
                    setUploadedRefUrl(null);
                  }}
                />
              </div>

              <button
                type="button"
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
                    <h3 className="font-heading text-xl font-semibold text-obsidian">{title.trim() || draft.title}</h3>
                    <p className="mt-1 text-xs text-slate">{draft.material_summary}</p>
                    {activeDraftId && (
                      <p className="mt-2 font-mono text-[10px] text-champagne" dir="ltr">
                        Draft ID: {activeDraftId}
                      </p>
                    )}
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
                            type="button"
                            onClick={() => setBom(bom.filter((_, ri) => ri !== i))}
                            className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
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
                            type="button"
                            onClick={() => setSizes(sizes.filter((_, ri) => ri !== i))}
                            className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                            aria-label="Remove size"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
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
                            type="button"
                            onClick={() => setNotes(notes.filter((_, xi) => xi !== i))}
                            className="text-slate/60 hover:text-obsidian transition-colors duration-300"
                            aria-label="Remove note"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => setNotes([...notes, ''])}
                        className="text-[11px] tracking-wide text-champagne hover:text-obsidian transition-colors duration-300"
                      >
                        + {t('addRow')}
                      </button>
                    </div>
                  </div>

                  {/* Editable bag spec */}
                  {category === 'bags-leather' && bagSpec && (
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

          {/* Sticky Publish / Save Draft bar */}
          {draft && (
            <div className="sticky bottom-0 mt-6 border-t border-hairline bg-ivory/95 backdrop-blur-md p-4 flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2.5 text-xs text-obsidian cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="w-4 h-4 accent-[#0B0B0C]"
                />
                {lang === 'ar' ? 'نشر مباشر إلى المعرض (is_published)' : 'Publish immediately to Showroom (is_published)'}
              </label>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void saveCurrentDraft()}
                  disabled={savingDraft}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs tracking-[0.12em] uppercase rounded-sm border border-obsidian text-obsidian hover:bg-stone disabled:opacity-50 transition-colors duration-300"
                >
                  <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {savingDraft ? '…' : (lang === 'ar' ? 'حفظ المسودة' : 'Save Draft')}
                </button>
                <button
                  type="button"
                  onClick={() => void publish()}
                  disabled={publishing}
                  className={`px-8 py-3 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
                    publishing ? 'bg-stone text-slate border border-hairline cursor-not-allowed' : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
                  }`}
                >
                  {publishing ? '…' : t('publish')}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: DRAFTS PERSISTENCE */}
      {tab === 'drafts' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold text-obsidian">
              {lang === 'ar' ? 'المسودات المحفوظة' : 'Saved Studio Drafts'}
            </h2>
            <button
              type="button"
              onClick={() => void loadDrafts()}
              className="inline-flex items-center gap-1.5 text-xs text-slate hover:text-obsidian border border-hairline rounded-sm px-3 py-1.5 bg-ivory"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t('retry')}
            </button>
          </div>
          {draftsError && <p className="text-xs text-amber bg-amber-soft rounded-sm px-4 py-3" role="alert">{draftsError}</p>}
          {draftsLoading ? (
            <LoadingState />
          ) : savedDrafts.length === 0 ? (
            <div className="bg-ivory border border-hairline rounded-sm p-12 text-center text-sm text-slate">
              {lang === 'ar' ? 'لا توجد مسودات محفوظة بعد.' : 'No saved drafts yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedDrafts.map((row) => (
                <article key={row.id} className="bg-ivory border border-hairline rounded-sm p-5 flex flex-col gap-3">
                  <div>
                    <h3 className="font-heading text-base font-semibold text-obsidian">{row.title_ar || row.title_en || 'Untitled Draft'}</h3>
                    <p className="text-xs text-slate mt-1">
                      {seasonLabel(row.season)} · {row.category}
                      {row.target_price_usd ? ` · ${formatUsd(Number(row.target_price_usd))}` : ''}
                    </p>
                    <p className="font-mono text-[10px] text-slate/70 mt-1" dir="ltr">
                      {new Date(row.updated_at).toLocaleString(lang === 'ar' ? 'ar' : 'en-GB')}
                    </p>
                  </div>
                  <div className="mt-auto flex gap-2 pt-3 border-t border-hairline">
                    <button
                      type="button"
                      onClick={() => loadDraftIntoEditor(row)}
                      className="flex-1 px-4 py-2 bg-obsidian text-alabaster text-[11px] tracking-[0.1em] uppercase rounded-sm hover:bg-obsidian/90"
                    >
                      {lang === 'ar' ? 'فتح للتعديل' : 'Open Draft'}
                    </button>
                    <button
                      type="button"
                      disabled={draftBusyId === row.id}
                      onClick={() => void handleDeleteDraft(row.id)}
                      aria-label={lang === 'ar' ? 'حذف المسودة' : 'Delete draft'}
                      className="px-3 py-2 border border-hairline rounded-sm text-slate hover:text-amber hover:border-amber disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CATALOG MANAGEMENT (is_published toggle & delete) */}
      {tab === 'catalog' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold text-obsidian">
              {lang === 'ar' ? 'إدارة التصاميم والنشر' : 'Catalog & Publication Control'}
            </h2>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="inline-flex items-center gap-1.5 text-xs text-slate hover:text-obsidian border border-hairline rounded-sm px-3 py-1.5 bg-ivory"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t('retry')}
            </button>
          </div>
          {catalogError && <p className="text-xs text-amber bg-amber-soft rounded-sm px-4 py-3" role="alert">{catalogError}</p>}
          {catalogSuccess && <p className="text-xs text-forest bg-forest-soft rounded-sm px-4 py-3" role="status">{catalogSuccess}</p>}
          {catalogLoading ? (
            <LoadingState />
          ) : catalogDesigns.length === 0 ? (
            <div className="bg-ivory border border-hairline rounded-sm p-12 text-center text-sm text-slate">
              {t('emptyCatalogTitle')}
            </div>
          ) : (
            <div className="bg-ivory border border-hairline rounded-sm overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-stone border-b border-hairline">
                  <tr>
                    <th className="p-3 text-start font-heading">SKU</th>
                    <th className="p-3 text-start font-heading">{t('gTitle')}</th>
                    <th className="p-3 text-start font-heading">{t('availability')}</th>
                    <th className="p-3 text-start font-heading">{lang === 'ar' ? 'الحالة' : 'Visibility'}</th>
                    <th className="p-3 text-start font-heading">{t('exclusivePrice')}</th>
                    <th className="p-3 text-end font-heading">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {catalogDesigns.map((d) => {
                    const busy = catalogBusyId === d.id;
                    return (
                      <tr key={d.id} className="border-t border-hairline">
                        <td className="p-3 font-mono tabular whitespace-nowrap" dir="ltr">{d.sku}</td>
                        <td className="p-3 font-medium">{lang === 'ar' ? d.title : d.title_en || d.title}</td>
                        <td className="p-3">
                          {d.status === 'available' ? (
                            <span className="text-forest">{statusLabel(d.status, lang)}</span>
                          ) : (
                            <StatusPill status={d.status} />
                          )}
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${d.is_published ? 'bg-forest-soft text-forest' : 'bg-stone text-slate'}`}>
                            {d.is_published ? (lang === 'ar' ? 'منشور' : 'Published') : (lang === 'ar' ? 'مخفي' : 'Hidden')}
                          </span>
                        </td>
                        <td className="p-3 tabular" dir="ltr">{formatUsd(d.price_usd)}</td>
                        <td className="p-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleTogglePublish(d)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-hairline hover:border-obsidian text-[11px] disabled:opacity-50"
                            >
                              {d.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              {d.is_published ? (lang === 'ar' ? 'إخفاء' : 'Unpublish') : (lang === 'ar' ? 'نشر' : 'Publish')}
                            </button>
                            {confirmDeleteId === d.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteDesign(d)}
                                  className="px-2.5 py-1.5 rounded-sm bg-obsidian text-alabaster text-[10px] uppercase disabled:opacity-50"
                                >
                                  {lang === 'ar' ? 'تأكيد' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1.5 rounded-sm border border-hairline text-[10px] uppercase"
                                >
                                  {t('cancel')}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteId(d.id)}
                                aria-label="Delete design"
                                className="p-1.5 rounded-sm border border-hairline text-slate hover:text-amber hover:border-amber disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: RESERVATIONS QUEUE */}
      {tab === 'orders' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-semibold text-obsidian">{t('ordersQueue')}</h2>
            <div className="flex items-center gap-2">
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as DbOrderStatus | 'all')}
                className="rounded-sm border border-hairline bg-ivory px-3 py-1.5 text-xs text-obsidian focus:outline-none focus:border-champagne"
              >
                <option value="all">{t('all')}</option>
                <option value="pending_verification">{t('pending')}</option>
                <option value="confirmed">{t('verified')}</option>
                <option value="cancelled">{t('reject')}</option>
              </select>
              <button
                type="button"
                onClick={() => void loadOrders()}
                className="inline-flex items-center gap-1.5 text-xs text-slate hover:text-obsidian border border-hairline rounded-sm px-3 py-1.5 bg-ivory"
              >
                <RefreshCw className="w-3.5 h-3.5" /> {t('retry')}
              </button>
            </div>
          </div>

          {ordersError && <p className="text-xs text-amber bg-amber-soft rounded-sm px-4 py-3" role="alert">{ordersError}</p>}
          {ordersSuccess && <p className="text-xs text-forest bg-forest-soft rounded-sm px-4 py-3" role="status">{ordersSuccess}</p>}

          {ordersLoading ? (
            <LoadingState />
          ) : orders.length === 0 ? (
            <div className="bg-ivory border border-hairline rounded-sm p-12 text-center text-sm text-slate">
              {t('noOrders')}
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const isPending = order.order_status === 'pending_verification';
                const busy = orderBusyId === order.id;
                return (
                  <article key={order.id} className="bg-ivory border border-hairline rounded-sm p-5 md:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
                      <div>
                        <p className="font-mono text-xs text-champagne font-semibold tabular" dir="ltr">
                          {order.reference}
                        </p>
                        <h3 className="font-heading text-lg font-semibold text-obsidian mt-1">{order.company_name}</h3>
                        <p className="text-xs text-slate mt-0.5">
                          {order.designs ? `${order.sku} — ${lang === 'ar' ? order.designs.title : order.designs.title_en || order.designs.title}` : order.sku}
                          {order.designs ? ` · ${formatUsd(order.designs.price_usd)}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                          order.order_status === 'confirmed'
                            ? 'bg-forest-soft text-forest'
                            : order.order_status === 'cancelled'
                              ? 'bg-stone text-slate'
                              : 'bg-amber-soft text-amber'
                        }`}
                      >
                        {order.order_status}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate">{t('countryCity')}</dt>
                        <dd className="text-obsidian mt-0.5">{order.country_city || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate">{lang === 'ar' ? 'جهة الاتصال' : 'Contact'}</dt>
                        <dd className="text-obsidian mt-0.5">{order.contact_name || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate">{t('whatsapp')}</dt>
                        <dd className="font-mono text-obsidian mt-0.5" dir="ltr">{order.whatsapp_number}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate">{t('paymentMethod')}</dt>
                        <dd className="text-obsidian mt-0.5">{paymentLabel(order.payment_method, lang)}</dd>
                      </div>
                    </dl>

                    {isPending && (
                      <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-hairline">
                        <input
                          value={orderNotes[order.id] ?? ''}
                          onChange={(e) => setOrderNotes((prev) => ({ ...prev, [order.id]: e.target.value }))}
                          placeholder={lang === 'ar' ? 'ملاحظة تحقق داخلية (اختياري)' : 'Internal verification note (optional)'}
                          className="flex-1 rounded-sm border border-hairline bg-stone/60 px-3 py-2 text-xs focus:outline-none focus:border-champagne"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewOrder(order.id, 'verify')}
                            className="px-5 py-2 bg-obsidian text-alabaster text-[11px] tracking-[0.12em] uppercase rounded-sm hover:bg-obsidian/90 disabled:opacity-50"
                          >
                            {busy ? '…' : t('verify')}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewOrder(order.id, 'reject')}
                            className="px-5 py-2 border border-hairline text-slate hover:text-amber hover:border-amber text-[11px] tracking-[0.12em] uppercase rounded-sm disabled:opacity-50"
                          >
                            {t('reject')}
                          </button>
                        </div>
                      </div>
                    )}
                    {!isPending && order.notes && (
                      <p className="text-xs text-slate border-t border-hairline pt-2">{order.notes}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
