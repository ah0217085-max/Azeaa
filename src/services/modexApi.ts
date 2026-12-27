import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type Category =
  | 'modest-abayas'
  | 'outerwear'
  | 'streetwear'
  | 'eveningwear'
  | 'activewear'
  | 'bags-leather';

export type Season = 'SS26' | 'FW26' | 'RAMADAN_EID';

export type DesignStatus = 'available' | 'pending' | 'sold';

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

export type PaymentMethod = 'wire_transfer' | 'whatsapp_reservation' | 'sham_cash';

export interface ReservationInput {
  designId: string;
  companyName: string;
  countryCity: string;
  commercialRegistration?: string;
  whatsappNumber: string;
  paymentMethod: PaymentMethod;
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
  company_name: string;
  country_city: string;
  commercial_registration: string | null;
  whatsapp_number: string;
  payment_method: PaymentMethod;
  created_at: string;
  design_id: string;
  designs: {
    sku: string;
    title: string;
    title_en: string | null;
    price_usd: number;
    status: DesignStatus;
  } | null;
}

export interface ModexConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export function loadConfig(): ModexConfig | null {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return { supabaseUrl, supabaseAnonKey };
}

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  const cfg = loadConfig();
  if (!client) {
    if (!cfg) throw new Error('VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing');
    client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  }
  return client;
}

async function callEdgeFunction<T>(name: string, init?: RequestInit): Promise<T> {
  const cfg = loadConfig();
  if (!cfg) throw new Error('Backend not configured');
  const res = await fetch(`${cfg.supabaseUrl}/functions/v1/${name}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || (body && typeof body === 'object' && 'error' in body && body.error)) {
    const message = body && typeof body === 'object' && 'error' in body ? String(body.error) : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export const modexApi = {
  async isConfigured(): Promise<boolean> {
    return loadConfig() !== null;
  },

  async fetchDesigns(): Promise<DesignWithPack[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from('designs')
      .select(`
        id, sku, title, title_en, description, description_en, category, season,
        status, price_usd, material_summary, model_render_url, flat_sketch_url, color_palette,
        bom_items(id, design_id, position, component, composition, weight_gsm, supplier_spec, pantone, pantone_hex),
        size_measurements(id, design_id, size_label, measurement_name, value_cm, position),
        sewing_notes(id, design_id, position, step),
        bag_specs(id, design_id, leather_thickness_mm, tanning_type, reinforcement, hardware_spec, stress_points)
      `)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as DesignWithPack[];
  },

  async fetchDesignBySku(sku: string): Promise<DesignWithPack | null> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from('designs')
      .select(`
        id, sku, title, title_en, description, description_en, category, season,
        status, price_usd, material_summary, model_render_url, flat_sketch_url, color_palette,
        bom_items(id, design_id, position, component, composition, weight_gsm, supplier_spec, pantone, pantone_hex),
        size_measurements(id, design_id, size_label, measurement_name, value_cm, position),
        sewing_notes(id, design_id, position, step),
        bag_specs(id, design_id, leather_thickness_mm, tanning_type, reinforcement, hardware_spec, stress_points)
      `)
      .eq('sku', sku)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as unknown as DesignWithPack) ?? null;
  },

  async reserveOrder(input: ReservationInput): Promise<ReservationResult> {
    return callEdgeFunction<ReservationResult>('orders-reserve', {
      method: 'POST',
      body: JSON.stringify({
        designId: input.designId,
        companyName: input.companyName,
        countryCity: input.countryCity,
        commercialRegistration: input.commercialRegistration ?? '',
        whatsappNumber: input.whatsappNumber,
        paymentMethod: input.paymentMethod,
      }),
    });
  },

  async lookupCertificate(sku: string): Promise<CertificateLookup> {
    return callEdgeFunction<CertificateLookup>('certificates?sku=' + encodeURIComponent(sku));
  },

  async generateTechPackDraft(input: {
    title: string;
    category: Category;
    season: Season;
    priceUsd: number;
    prompt: string;
    colors: string[];
  }): Promise<TechPackDraft> {
    return callEdgeFunction<{ draft: TechPackDraft }>('generate-tech-pack', {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((r) => r.draft);
  },

  async getSessionUser() {
    const supabase = getClient();
    const { data } = await supabase.auth.getUser();
    return data?.user ?? null;
  },

  async isAdminUser(): Promise<boolean> {
    const user = await this.getSessionUser();
    if (!user) return false;
    const role = (user.app_metadata as { role?: string } | null)?.role;
    return role === 'admin';
  },

  async signIn(email: string, password: string) {
    const supabase = getClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  },

  async signOut() {
    const supabase = getClient();
    await supabase.auth.signOut();
  },

  onAuthStateChange(cb: () => void) {
    const supabase = getClient();
    const { data } = supabase.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  },

  async uploadDesignMedia(file: File, designId: string, kind: 'render' | 'sketch'): Promise<string> {
    const supabase = getClient();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const path = `designs/${designId}/${kind}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('design-media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('design-media').getPublicUrl(path);
    return data.publicUrl;
  },

  async publishDesign(payload: {
    design: {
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
    };
    bom: Array<Omit<BomItem, 'id' | 'design_id'>>;
    sizes: Array<Omit<SizeMeasurement, 'id' | 'design_id'>>;
    notes: Array<Omit<SewingNote, 'id' | 'design_id'>>;
    bagSpec: Omit<BagSpec, 'id' | 'design_id'> | null;
  }): Promise<DesignWithPack> {
    const supabase = getClient();
    const { data: design, error } = await supabase
      .from('designs')
      .insert(payload.design)
      .select()
      .maybeSingle();
    if (error || !design) throw new Error(error?.message ?? 'Publish failed');

    const designId = design.id;
    const rows = payload.bom.map((b, i) => ({ ...b, design_id: designId, position: b.position ?? i }));
    if (rows.length) {
      const { error: bomErr } = await supabase.from('bom_items').insert(rows);
      if (bomErr) throw new Error(bomErr.message);
    }

    if (payload.sizes.length) {
      const { error: sizeErr } = await supabase
        .from('size_measurements')
        .insert(payload.sizes.map((s, i) => ({ ...s, design_id: designId, position: s.position ?? i })));
      if (sizeErr) throw new Error(sizeErr.message);
    }

    if (payload.notes.length) {
      const { error: noteErr } = await supabase
        .from('sewing_notes')
        .insert(payload.notes.map((n, i) => ({ ...n, design_id: designId, position: n.position ?? i })));
      if (noteErr) throw new Error(noteErr.message);
    }

    if (payload.bagSpec) {
      const { error: specErr } = await supabase
        .from('bag_specs')
        .insert({ ...payload.bagSpec, design_id: designId });
      if (specErr) throw new Error(specErr.message);
    }

    return design as unknown as DesignWithPack;
  },

  async fetchAdminOrders(): Promise<AdminOrderRow[]> {
    const cfg = loadConfig();
    if (!cfg) throw new Error('Backend not configured');
    const supabase = getClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) throw new Error('Authentication required');
    const res = await fetch(`${cfg.supabaseUrl}/functions/v1/admin-orders`, {
      headers: {
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
    });
    void userData;
    const body = await res.json().catch(() => null);
    if (!res.ok || (body && typeof body === 'object' && 'error' in body && body.error)) {
      const message = body && typeof body === 'object' && 'error' in body ? String(body.error) : `Request failed (${res.status})`;
      throw new Error(message);
    }
    return (body as { orders: AdminOrderRow[] }).orders ?? [];
  },

  async verifyOrder(orderId: string, action: 'verify' | 'reject'): Promise<{ status: string; certificate: { code: string } | null }> {
    const cfg = loadConfig();
    if (!cfg) throw new Error('Backend not configured');
    const supabase = getClient();
    const { data: session } = await supabase.auth.getSession();
    const token = session?.session?.access_token ?? cfg.supabaseAnonKey;
    const res = await fetch(`${cfg.supabaseUrl}/functions/v1/admin-orders`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ orderId, action }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || (body && typeof body === 'object' && 'error' in body && body.error)) {
      const message = body && typeof body === 'object' && 'error' in body ? String(body.error) : `Request failed (${res.status})`;
      throw new Error(message);
    }
    return body as { status: string; certificate: { code: string } | null };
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
