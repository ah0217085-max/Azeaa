import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

// =============================================================================
// UI / App-Facing Types (Preserved for existing showroom/studio components)
// =============================================================================

export type Category =
  | 'modest-abayas'
  | 'outerwear'
  | 'streetwear'
  | 'eveningwear'
  | 'activewear'
  | 'bags-leather';

export type Season = 'SS26' | 'FW26' | 'RAMADAN_EID';

export type DesignStatus = 'available' | 'pending' | 'sold';

export type PaymentMethod = 'wire_transfer' | 'whatsapp_reservation' | 'sham_cash';

// =============================================================================
// Canonical Supabase Database Types (Matches supabase/schema.sql)
// =============================================================================

export type DbCategory =
  | 'abayas'
  | 'coats'
  | 'streetwear'
  | 'evening'
  | 'sportswear'
  | 'bags_leather';

export type DbPaymentMethod = 'bank_transfer' | 'whatsapp' | 'sham_cash';

export type DbOrderStatus = 'pending_verification' | 'confirmed' | 'cancelled';

export interface TechPackBomEntry {
  component: string;
  composition: string | null;
  weight_gsm: string | null;
  supplier_spec: string | null;
  pantone: string | null;
  pantone_hex: string | null;
}

export interface TechPackSizeEntry {
  size_label: string;
  measurement_name: string;
  value_cm: number;
  value_in?: number;
  position: number;
}

export interface TechPackBagSpec {
  leather_thickness_mm: string | null;
  tanning_type: string | null;
  reinforcement: string | null;
  hardware_spec: string | null;
  stress_points: string | null;
}

export interface TechPackJson {
  bom?: TechPackBomEntry[];
  size_chart?: TechPackSizeEntry[];
  sewing_notes?: Array<{ position: number; step: string }>;
  bag_spec?: TechPackBagSpec | null;
  lining_spec?: string | null;
  render_prompt?: string | null;
  notes?: string[];
}

export interface DbDesignRow {
  id: string;
  sku: string;
  title_ar: string;
  title_en: string;
  description_ar: string | null;
  description_en: string | null;
  category: DbCategory;
  season: Season;
  price_usd: number | string;
  status: DesignStatus;
  material_summary: string | null;
  color_palette: string[];
  images: string[];
  tech_pack: TechPackJson | null;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbReservationOrderRow {
  id: string;
  design_id: string;
  sku: string;
  company_name: string;
  country_city: string | null;
  commercial_registration: string | null;
  contact_name: string | null;
  contact_email_or_whatsapp: string;
  payment_method: DbPaymentMethod;
  reference_number: string;
  order_status: DbOrderStatus;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  designs?: {
    sku: string;
    title_ar: string;
    title_en: string;
    price_usd: number | string;
    status: DesignStatus;
  } | null;
}

export interface DbDesignDraftRow {
  id: string;
  title_ar: string;
  title_en: string;
  category: DbCategory;
  season: Season;
  target_price_usd: number | string | null;
  prompt: string | null;
  color_palette: string[];
  reference_image_url: string | null;
  draft_payload: TechPackDraft;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DbAuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

// =============================================================================
// View Models & Request Payloads
// =============================================================================

export interface Design {
  id: string;
  sku: string;
  title: string;
  title_en: string | null;
  description: string | null;
  description_en: string | null;
  category: Category;
  season: Season;
  status: DesignStatus;
  price_usd: number;
  material_summary: string | null;
  model_render_url: string | null;
  flat_sketch_url: string | null;
  color_palette: string[];
  is_published?: boolean;
  images?: string[];
  tech_pack?: TechPackJson | null;
  created_at?: string;
  updated_at?: string;
}

export interface BomItem {
  id: string;
  design_id: string;
  position: number;
  component: string;
  composition: string | null;
  weight_gsm: string | null;
  supplier_spec: string | null;
  pantone: string | null;
  pantone_hex: string | null;
}

export interface SizeMeasurement {
  id: string;
  design_id: string;
  size_label: string;
  measurement_name: string;
  value_cm: number;
  position: number;
}

export interface SewingNote {
  id: string;
  design_id: string;
  position: number;
  step: string;
}

export interface BagSpec {
  id: string;
  design_id: string;
  leather_thickness_mm: string | null;
  tanning_type: string | null;
  reinforcement: string | null;
  hardware_spec: string | null;
  stress_points: string | null;
}

export interface DesignWithPack extends Design {
  bom_items: BomItem[];
  size_measurements: SizeMeasurement[];
  sewing_notes: SewingNote[];
  bag_specs: BagSpec[];
}

export interface DesignFilters {
  category?: Category | DbCategory | 'all';
  season?: Season | 'all';
  status?: DesignStatus | 'all';
  search?: string;
  includeUnpublished?: boolean;
}

export interface ReservationResult {
  order: {
    id: string;
    reference: string;
    status: string;
    createdAt: string;
  };
  design: {
    sku: string;
    title: string;
    priceUsd: number;
  };
}

export interface ReservationInput {
  designId: string;
  companyName: string;
  countryCity: string;
  commercialRegistration?: string;
  contactName?: string;
  whatsappNumber: string;
  paymentMethod: PaymentMethod | DbPaymentMethod;
}

export interface CertificateLookup {
  verified: boolean;
  design: {
    sku: string;
    title: string;
    titleEn: string | null;
    status: DesignStatus;
    season?: Season;
    priceUsd?: number;
  };
  certificate?: {
    code: string;
    companyName: string;
    issuedAt: string;
  };
}

export interface TechPackDraft {
  title: string;
  category: Category;
  season: Season;
  price_usd: number;
  material_summary: string;
  color_palette: string[];
  bom: Array<{
    component: string;
    composition: string;
    weight_gsm: string;
    supplier_spec: string;
    pantone: string;
    pantone_hex: string;
  }>;
  size_chart: Array<{
    measurement_name: string;
    rows: Array<{ size_label: string; value_cm: number; position: number }>;
  }>;
  sewing_notes: Array<{ position: number; step: string }>;
  bag_spec: {
    leather_thickness_mm: string;
    tanning_type: string;
    reinforcement: string;
    hardware_spec: string;
    stress_points: string;
  } | null;
  notes: string[];
  render_prompt: string;
}

export interface AdminOrderRow {
  id: string;
  reference: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  order_status: DbOrderStatus;
  company_name: string;
  country_city: string;
  commercial_registration: string | null;
  contact_name: string | null;
  whatsapp_number: string;
  payment_method: PaymentMethod;
  notes: string | null;
  created_at: string;
  design_id: string;
  sku: string;
  designs: {
    sku: string;
    title: string;
    title_en: string | null;
    price_usd: number;
    status: DesignStatus;
  } | null;
}

export interface PublishDesignPayload {
  design: {
    sku: string;
    title: string;
    title_en: string | null;
    description: string | null;
    description_en: string | null;
    category: Category | DbCategory;
    season: Season;
    status: DesignStatus;
    price_usd: number;
    material_summary: string | null;
    model_render_url: string | null;
    flat_sketch_url: string | null;
    color_palette: string[];
    is_published?: boolean;
    images?: string[];
  };
  bom: Array<Omit<BomItem, 'id' | 'design_id'>>;
  sizes: Array<Omit<SizeMeasurement, 'id' | 'design_id'>>;
  notes: Array<Omit<SewingNote, 'id' | 'design_id'>>;
  bagSpec: Omit<BagSpec, 'id' | 'design_id'> | null;
}

export interface ModexConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

// =============================================================================
// Constants & Bidirectional Schema Mappers
// =============================================================================

const STORAGE_BUCKET = 'modex-assets';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
]);

const UI_TO_DB_CATEGORY: Record<Category, DbCategory> = {
  'modest-abayas': 'abayas',
  outerwear: 'coats',
  streetwear: 'streetwear',
  eveningwear: 'evening',
  activewear: 'sportswear',
  'bags-leather': 'bags_leather',
};

const DB_TO_UI_CATEGORY: Record<DbCategory, Category> = {
  abayas: 'modest-abayas',
  coats: 'outerwear',
  streetwear: 'streetwear',
  evening: 'eveningwear',
  sportswear: 'activewear',
  bags_leather: 'bags-leather',
};

const UI_TO_DB_PAYMENT: Record<PaymentMethod, DbPaymentMethod> = {
  wire_transfer: 'bank_transfer',
  whatsapp_reservation: 'whatsapp',
  sham_cash: 'sham_cash',
};

const DB_TO_UI_PAYMENT: Record<DbPaymentMethod, PaymentMethod> = {
  bank_transfer: 'wire_transfer',
  whatsapp: 'whatsapp_reservation',
  sham_cash: 'sham_cash',
};

const DB_TO_UI_ORDER_STATUS: Record<DbOrderStatus, AdminOrderRow['status']> = {
  pending_verification: 'pending_verification',
  confirmed: 'verified',
  cancelled: 'rejected',
};

function toDbCategory(cat: Category | DbCategory): DbCategory {
  if (cat in DB_TO_UI_CATEGORY) return cat as DbCategory;
  return UI_TO_DB_CATEGORY[cat as Category];
}

function toDbPaymentMethod(method: PaymentMethod | DbPaymentMethod): DbPaymentMethod {
  if (method in DB_TO_UI_PAYMENT) return method as DbPaymentMethod;
  return UI_TO_DB_PAYMENT[method as PaymentMethod];
}

function sanitizeAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeSearchTerm(raw: string): string {
  // Strip PostgREST filter syntax characters to avoid malformed or injected .or() clauses.
  return raw.replace(/[%,()*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

function mapDbDesignToPack(row: DbDesignRow): DesignWithPack {
  const images = Array.isArray(row.images)
    ? row.images.map((u) => sanitizeAssetUrl(u)).filter((u): u is string => u !== null)
    : [];
  const renderUrl = images[0] ?? null;
  const sketchUrl = images[1] ?? renderUrl;
  const tp = row.tech_pack ?? {};

  const bom_items: BomItem[] = (Array.isArray(tp.bom) ? tp.bom : []).map((b, idx) => ({
    id: `${row.id}-bom-${idx}`,
    design_id: row.id,
    position: idx,
    component: b.component ?? '',
    composition: b.composition ?? null,
    weight_gsm: b.weight_gsm ?? null,
    supplier_spec: b.supplier_spec ?? null,
    pantone: b.pantone ?? null,
    pantone_hex: b.pantone_hex ?? null,
  }));

  const size_measurements: SizeMeasurement[] = (Array.isArray(tp.size_chart) ? tp.size_chart : []).map((s, idx) => ({
    id: `${row.id}-size-${idx}`,
    design_id: row.id,
    size_label: s.size_label,
    measurement_name: s.measurement_name,
    value_cm: Number(s.value_cm) || 0,
    position: typeof s.position === 'number' ? s.position : idx,
  }));

  const sewing_notes: SewingNote[] = (Array.isArray(tp.sewing_notes) ? tp.sewing_notes : []).map((n, idx) => ({
    id: `${row.id}-note-${idx}`,
    design_id: row.id,
    position: typeof n.position === 'number' ? n.position : idx,
    step: n.step ?? '',
  }));

  const bag_specs: BagSpec[] = tp.bag_spec
    ? [
        {
          id: `${row.id}-bag-0`,
          design_id: row.id,
          leather_thickness_mm: tp.bag_spec.leather_thickness_mm ?? null,
          tanning_type: tp.bag_spec.tanning_type ?? null,
          reinforcement: tp.bag_spec.reinforcement ?? null,
          hardware_spec: tp.bag_spec.hardware_spec ?? null,
          stress_points: tp.bag_spec.stress_points ?? null,
        },
      ]
    : [];

  return {
    id: row.id,
    sku: row.sku,
    title: row.title_ar,
    title_en: row.title_en,
    description: row.description_ar,
    description_en: row.description_en,
    category: DB_TO_UI_CATEGORY[row.category] ?? 'modest-abayas',
    season: row.season,
    status: row.status,
    price_usd: Number(row.price_usd),
    material_summary: row.material_summary,
    model_render_url: renderUrl,
    flat_sketch_url: sketchUrl,
    color_palette: Array.isArray(row.color_palette) ? row.color_palette : [],
    is_published: row.is_published,
    images,
    tech_pack: tp,
    created_at: row.created_at,
    updated_at: row.updated_at,
    bom_items,
    size_measurements,
    sewing_notes,
    bag_specs,
  };
}

function mapDbOrderToAdminRow(row: DbReservationOrderRow): AdminOrderRow {
  return {
    id: row.id,
    reference: row.reference_number,
    status: DB_TO_UI_ORDER_STATUS[row.order_status] ?? 'pending_verification',
    order_status: row.order_status,
    company_name: row.company_name,
    country_city: row.country_city ?? '',
    commercial_registration: row.commercial_registration,
    contact_name: row.contact_name,
    whatsapp_number: row.contact_email_or_whatsapp,
    payment_method: DB_TO_UI_PAYMENT[row.payment_method] ?? 'wire_transfer',
    notes: row.notes,
    created_at: row.created_at,
    design_id: row.design_id,
    sku: row.sku,
    designs: row.designs
      ? {
          sku: row.designs.sku,
          title: row.designs.title_ar,
          title_en: row.designs.title_en,
          price_usd: Number(row.designs.price_usd),
          status: row.designs.status,
        }
      : null,
  };
}

// =============================================================================
// Supabase Client Initialization
// =============================================================================

export function loadConfig(): ModexConfig | null {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!supabaseUrl?.trim() || !supabaseAnonKey?.trim()) return null;
  return {
    supabaseUrl: supabaseUrl.trim().replace(/\/+$/, ''),
    supabaseAnonKey: supabaseAnonKey.trim(),
  };
}

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!client) {
    const cfg = loadConfig();
    if (!cfg) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

async function getAuthenticatedAccessToken(): Promise<string> {
  const supabase = getClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  const token = data.session?.access_token;
  if (!token) throw new Error('Authentication required. Please sign in as an admin.');
  return token;
}

async function callEdgeFunction<T>(
  name: string,
  init: RequestInit | undefined,
  requireUserJwt: boolean
): Promise<T> {
  const cfg = loadConfig();
  if (!cfg) throw new Error('Backend not configured.');

  const bearerToken = requireUserJwt
    ? await getAuthenticatedAccessToken()
    : cfg.supabaseAnonKey;

  const res = await fetch(`${cfg.supabaseUrl}/functions/v1/${name}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.supabaseAnonKey,
      Authorization: `Bearer ${bearerToken}`,
      ...(init?.headers ?? {}),
    },
  });

  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || (body && 'error' in body && body.error)) {
    const message =
      body && typeof body.error === 'string'
        ? body.error
        : `Request to ${name} failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

// =============================================================================
// Public API Surface
// =============================================================================

const DESIGN_COLUMNS =
  'id, sku, title_ar, title_en, description_ar, description_en, category, season, price_usd, status, material_summary, color_palette, images, tech_pack, is_published, created_by, created_at, updated_at';

export const modexApi = {
  async isConfigured(): Promise<boolean> {
    return loadConfig() !== null;
  },

  // ---------------------------------------------------------------------------
  // Catalog / Designs
  // ---------------------------------------------------------------------------

  async fetchDesigns(filters?: DesignFilters): Promise<DesignWithPack[]> {
    const supabase = getClient();
    let query = supabase
      .from('designs')
      .select(DESIGN_COLUMNS)
      .order('created_at', { ascending: false });

    if (!filters?.includeUnpublished) {
      query = query.eq('is_published', true);
    }

    if (filters?.category && filters.category !== 'all') {
      query = query.eq('category', toDbCategory(filters.category));
    }

    if (filters?.season && filters.season !== 'all') {
      query = query.eq('season', filters.season);
    }

    if (filters?.status && filters.status !== 'all') {
      query = query.eq('status', filters.status);
    }

    if (filters?.search) {
      const term = sanitizeSearchTerm(filters.search);
      if (term) {
        query = query.or(
          `sku.ilike.%${term}%,title_ar.ilike.%${term}%,title_en.ilike.%${term}%,material_summary.ilike.%${term}%`
        );
      }
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as DbDesignRow[]).map(mapDbDesignToPack);
  },

  async fetchDesignBySku(sku: string): Promise<DesignWithPack | null> {
    const trimmed = sku.trim();
    if (!trimmed) throw new Error('A valid SKU is required.');
    const supabase = getClient();
    const { data, error } = await supabase
      .from('designs')
      .select(DESIGN_COLUMNS)
      .eq('sku', trimmed)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapDbDesignToPack(data as unknown as DbDesignRow) : null;
  },

  async publishDesign(payload: PublishDesignPayload): Promise<DesignWithPack> {
    const supabase = getClient();
    const user = await this.getSessionUser();
    if (!user) throw new Error('Admin authentication required.');

    const images = (
      payload.design.images?.length
        ? payload.design.images
        : [payload.design.model_render_url, payload.design.flat_sketch_url]
    )
      .map((u) => sanitizeAssetUrl(u))
      .filter((u): u is string => u !== null);

    // Deduplicate when flat sketch falls back to render URL
    const uniqueImages = Array.from(new Set(images));

    const techPack: TechPackJson = {
      bom: payload.bom.map((b) => ({
        component: b.component,
        composition: b.composition,
        weight_gsm: b.weight_gsm,
        supplier_spec: b.supplier_spec,
        pantone: b.pantone,
        pantone_hex: b.pantone_hex,
      })),
      size_chart: payload.sizes.map((s, idx) => ({
        size_label: s.size_label,
        measurement_name: s.measurement_name,
        value_cm: Number(s.value_cm) || 0,
        value_in: Number(((Number(s.value_cm) || 0) / 2.54).toFixed(1)),
        position: typeof s.position === 'number' ? s.position : idx,
      })),
      sewing_notes: payload.notes.map((n, idx) => ({
        position: typeof n.position === 'number' ? n.position : idx,
        step: n.step,
      })),
      bag_spec: payload.bagSpec
        ? {
            leather_thickness_mm: payload.bagSpec.leather_thickness_mm,
            tanning_type: payload.bagSpec.tanning_type,
            reinforcement: payload.bagSpec.reinforcement,
            hardware_spec: payload.bagSpec.hardware_spec,
            stress_points: payload.bagSpec.stress_points,
          }
        : null,
    };

    const titleAr = payload.design.title.trim();
    const titleEn = (payload.design.title_en ?? payload.design.title).trim();

    const insertRow = {
      sku: payload.design.sku.trim(),
      title_ar: titleAr,
      title_en: titleEn,
      description_ar: payload.design.description,
      description_en: payload.design.description_en ?? payload.design.description,
      category: toDbCategory(payload.design.category),
      season: payload.design.season,
      price_usd: payload.design.price_usd,
      status: payload.design.status,
      material_summary: payload.design.material_summary,
      color_palette: payload.design.color_palette,
      images: uniqueImages,
      tech_pack: techPack,
      is_published: payload.design.is_published ?? true,
      created_by: user.id,
    };

    const { data, error } = await supabase
      .from('designs')
      .insert(insertRow)
      .select(DESIGN_COLUMNS)
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Failed to publish design.');

    const row = data as unknown as DbDesignRow;
    const { error: auditErr } = await supabase.from('admin_audit_logs').insert({
      actor_id: user.id,
      action: insertRow.is_published ? 'design.published' : 'design.created',
      entity_type: 'designs',
      entity_id: row.id,
      metadata: { sku: row.sku, category: row.category, price_usd: Number(row.price_usd) },
    });
    if (auditErr) {
      throw new Error(`Design saved, but audit log failed: ${auditErr.message}`);
    }

    return mapDbDesignToPack(row);
  },

  async setDesignPublished(designId: string, isPublished: boolean): Promise<DesignWithPack> {
    const supabase = getClient();
    const user = await this.getSessionUser();
    if (!user) throw new Error('Admin authentication required.');

    const { data, error } = await supabase
      .from('designs')
      .update({ is_published: isPublished })
      .eq('id', designId)
      .select(DESIGN_COLUMNS)
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Failed to update publication state.');

    const row = data as unknown as DbDesignRow;
    await supabase.from('admin_audit_logs').insert({
      actor_id: user.id,
      action: isPublished ? 'design.published' : 'design.unpublished',
      entity_type: 'designs',
      entity_id: row.id,
      metadata: { sku: row.sku },
    });

    return mapDbDesignToPack(row);
  },

  async deleteDesign(designId: string): Promise<void> {
    const supabase = getClient();
    const user = await this.getSessionUser();
    if (!user) throw new Error('Admin authentication required.');

    const { error } = await supabase.from('designs').delete().eq('id', designId);
    if (error) throw new Error(error.message);

    await supabase.from('admin_audit_logs').insert({
      actor_id: user.id,
      action: 'design.deleted',
      entity_type: 'designs',
      entity_id: designId,
      metadata: {},
    });
  },

  // ---------------------------------------------------------------------------
  // Atomic Reservations & Orders
  // ---------------------------------------------------------------------------

  async reserveOrder(input: ReservationInput): Promise<ReservationResult> {
    const supabase = getClient();

    const { data, error } = await supabase.rpc('create_reservation', {
      p_design_id: input.designId,
      p_company_name: input.companyName.trim(),
      p_contact_email_or_whatsapp: input.whatsappNumber.trim(),
      p_payment_method: toDbPaymentMethod(input.paymentMethod),
      p_contact_name: input.contactName?.trim() || null,
      p_country_city: input.countryCity.trim() || null,
      p_commercial_registration: input.commercialRegistration?.trim() || null,
    });

    if (error) throw new Error(error.message);
    if (!data || typeof data !== 'object') {
      throw new Error('Reservation RPC returned an empty response.');
    }

    const payload = data as {
      order: {
        id: string;
        reference_number: string;
        order_status: string;
        created_at: string;
      };
      design: {
        sku: string;
        title_ar: string;
        title_en: string;
        price_usd: number | string;
      };
    };

    return {
      order: {
        id: payload.order.id,
        reference: payload.order.reference_number,
        status: payload.order.order_status,
        createdAt: payload.order.created_at,
      },
      design: {
        sku: payload.design.sku,
        title: payload.design.title_ar || payload.design.title_en,
        priceUsd: Number(payload.design.price_usd),
      },
    };
  },

  async fetchAdminOrders(status?: DbOrderStatus): Promise<AdminOrderRow[]> {
    const supabase = getClient();
    const user = await this.getSessionUser();
    if (!user) throw new Error('Authentication required.');

    let query = supabase
      .from('reservations_orders')
      .select(
        'id, design_id, sku, company_name, country_city, commercial_registration, contact_name, contact_email_or_whatsapp, payment_method, reference_number, order_status, notes, reviewed_by, reviewed_at, created_at, updated_at, designs(sku, title_ar, title_en, price_usd, status)'
      )
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('order_status', status);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return ((data ?? []) as unknown as DbReservationOrderRow[]).map(mapDbOrderToAdminRow);
  },

  async verifyOrder(
    orderId: string,
    action: 'verify' | 'reject',
    notes?: string
  ): Promise<{ status: string; certificate: { code: string } | null }> {
    const supabase = getClient();
    const rpcAction = action === 'verify' ? 'confirm' : 'cancel';

    const { data, error } = await supabase.rpc('review_reservation', {
      p_order_id: orderId,
      p_action: rpcAction,
      p_notes: notes?.trim() || null,
    });

    if (error) throw new Error(error.message);
    if (!data || typeof data !== 'object') {
      throw new Error('Order review RPC returned an empty response.');
    }

    const result = data as {
      order_status: DbOrderStatus;
      certificate: { verification_code: string } | null;
    };

    return {
      status: result.order_status,
      certificate: result.certificate ? { code: result.certificate.verification_code } : null,
    };
  },

  // ---------------------------------------------------------------------------
  // Ownership Certificate Verification (#/verify/<sku>)
  // ---------------------------------------------------------------------------

  async verifyCertificate(skuOrCode: string): Promise<CertificateLookup> {
    const key = skuOrCode.trim();
    if (!key) throw new Error('A design SKU or verification code is required.');

    const supabase = getClient();

    // Primary lookup: ownership_certificates joined with basic designs metadata
    const { data: certRow, error: certErr } = await supabase
      .from('ownership_certificates')
      .select(
        'sku, owner_company, verification_code, issued_at, designs(sku, title_ar, title_en, status, season, price_usd)'
      )
      .or(`sku.eq.${sanitizeSearchTerm(key)},verification_code.eq.${sanitizeSearchTerm(key)}`)
      .maybeSingle();

    if (certErr) throw new Error(certErr.message);

    if (certRow) {
      const joined = certRow as unknown as {
        sku: string;
        owner_company: string;
        verification_code: string;
        issued_at: string;
        designs: {
          sku: string;
          title_ar: string;
          title_en: string;
          status: DesignStatus;
          season: Season;
          price_usd: number | string;
        } | null;
      };

      return {
        verified: true,
        design: {
          sku: joined.designs?.sku ?? joined.sku,
          title: joined.designs?.title_ar ?? joined.sku,
          titleEn: joined.designs?.title_en ?? null,
          status: joined.designs?.status ?? 'sold',
          season: joined.designs?.season,
          priceUsd: joined.designs ? Number(joined.designs.price_usd) : undefined,
        },
        certificate: {
          code: joined.verification_code,
          companyName: joined.owner_company,
          issuedAt: joined.issued_at,
        },
      };
    }

    // Fallback check: confirm whether the SKU exists as a published, uncertified design
    const { data: designRow, error: designErr } = await supabase
      .from('designs')
      .select('sku, title_ar, title_en, status')
      .eq('sku', key)
      .eq('is_published', true)
      .maybeSingle();

    if (designErr) throw new Error(designErr.message);
    if (!designRow) {
      throw new Error('No design matches this SKU.');
    }

    return {
      verified: false,
      design: {
        sku: designRow.sku,
        title: designRow.title_ar,
        titleEn: designRow.title_en,
        status: designRow.status as DesignStatus,
      },
    };
  },

  // Backward-compatible alias for Verify.tsx
  async lookupCertificate(sku: string): Promise<CertificateLookup> {
    return this.verifyCertificate(sku);
  },

  // ---------------------------------------------------------------------------
  // AI Design Studio Drafts & Edge Function
  // ---------------------------------------------------------------------------

  async generateTechPackDraft(input: {
    title: string;
    category: Category;
    season: Season;
    priceUsd: number;
    prompt: string;
    colors: string[];
  }): Promise<TechPackDraft> {
    // Sends the authenticated admin's JWT session token (not the anon key).
    const res = await callEdgeFunction<{ draft: TechPackDraft }>(
      'generate-tech-pack',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      true
    );
    return res.draft;
  },

  async fetchDrafts(): Promise<DbDesignDraftRow[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from('design_drafts')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as DbDesignDraftRow[];
  },

  async saveDraft(input: {
    id?: string;
    titleAr: string;
    titleEn?: string;
    category: Category | DbCategory;
    season: Season;
    targetPriceUsd?: number | null;
    prompt?: string;
    colorPalette?: string[];
    referenceImageUrl?: string | null;
    draftPayload: TechPackDraft;
  }): Promise<DbDesignDraftRow> {
    const supabase = getClient();
    const user = await this.getSessionUser();
    if (!user) throw new Error('Admin authentication required.');

    const record = {
      title_ar: input.titleAr,
      title_en: input.titleEn ?? input.titleAr,
      category: toDbCategory(input.category),
      season: input.season,
      target_price_usd: input.targetPriceUsd ?? null,
      prompt: input.prompt ?? null,
      color_palette: input.colorPalette ?? [],
      reference_image_url: sanitizeAssetUrl(input.referenceImageUrl),
      draft_payload: input.draftPayload,
      created_by: user.id,
    };

    const query = input.id
      ? supabase.from('design_drafts').update(record).eq('id', input.id)
      : supabase.from('design_drafts').insert(record);

    const { data, error } = await query.select('*').single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to save draft.');
    return data as unknown as DbDesignDraftRow;
  },

  async deleteDraft(draftId: string): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase.from('design_drafts').delete().eq('id', draftId);
    if (error) throw new Error(error.message);
  },

  // ---------------------------------------------------------------------------
  // Audit Logs (Admin Only)
  // ---------------------------------------------------------------------------

  async fetchAuditLogs(limit = 50): Promise<DbAuditLogRow[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from('admin_audit_logs')
      .select('id, actor_id, action, entity_type, entity_id, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 200));

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as DbAuditLogRow[];
  },

  // ---------------------------------------------------------------------------
  // Storage (modex-assets bucket)
  // ---------------------------------------------------------------------------

  async uploadDesignMedia(
    file: File,
    designId: string,
    kind: 'render' | 'sketch' | 'reference'
  ): Promise<string> {
    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      throw new Error('Unsupported file type. Upload PNG, JPEG, WebP, SVG, or PDF.');
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('File exceeds the 10 MB limit.');
    }

    const safeDesignId = designId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeDesignId) throw new Error('Invalid design identifier for upload path.');

    const rawExt = file.name.split('.').pop()?.toLowerCase() ?? 'png';
    const ext = rawExt.replace(/[^a-z0-9]/g, '') || 'png';
    const path = `designs/${safeDesignId}/${kind}-${Date.now()}.${ext}`;

    const supabase = getClient();
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });
    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return data.publicUrl;
  },

  async deleteDesignMedia(storagePath: string): Promise<void> {
    const cleanPath = storagePath.replace(/^\/+/, '');
    if (!cleanPath || cleanPath.includes('..')) {
      throw new Error('Invalid storage path.');
    }
    const supabase = getClient();
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([cleanPath]);
    if (error) throw new Error(error.message);
  },

  // ---------------------------------------------------------------------------
  // Auth & RBAC (No localStorage role simulation — server-verified Supabase Auth)
  // ---------------------------------------------------------------------------

  async getSessionUser(): Promise<User | null> {
    const supabase = getClient();
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  },

  async isAdminUser(): Promise<boolean> {
    const user = await this.getSessionUser();
    if (!user) return false;

    const jwtRole = (user.app_metadata as { role?: string } | null)?.role;
    if (jwtRole === 'admin' || jwtRole === 'super_admin') return true;

    // Fallback check against public.admin_users via SECURITY DEFINER RPC
    const supabase = getClient();
    const { data, error } = await supabase.rpc('is_admin');
    if (error) return false;
    return data === true;
  },

  async signIn(email: string, password: string): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  },

  async signOut(): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  },

  onAuthStateChange(cb: () => void): () => void {
    const supabase = getClient();
    const { data } = supabase.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  },
};

export const CATEGORY_SKUS: Record<Category, string> = {
  'modest-abayas': 'MDX',
  outerwear: 'MDX',
  streetwear: 'MDX',
  eveningwear: 'MDX',
  activewear: 'MDX',
  'bags-leather': 'MDX',
};
