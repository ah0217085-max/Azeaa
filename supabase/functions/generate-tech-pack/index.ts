import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const CATEGORIES = [
  "modest-abayas",
  "outerwear",
  "streetwear",
  "eveningwear",
  "activewear",
  "bags-leather",
];
const SEASONS = ["SS26", "FW26", "RAMADAN_EID"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function slugToWords(slug: string): string {
  return slug.replace(/-/g, " ");
}

// Deterministic pseudo-random from a string seed so the same brief always
// yields the same draft (no external AI key needed; drafts are editable).
function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return json({ error: "Authentication required." }, 401);
    }
    const isAdmin = userData.user.app_metadata?.role === "admin";
    if (!isAdmin) {
      return json({ error: "Admin role required." }, 403);
    }

    const body = await req.json();
    const {
      title,
      category = "modest-abayas",
      season = "SS26",
      priceUsd,
      prompt,
      colors = [],
    } = body ?? {};

    if (typeof title !== "string" || !title.trim()) {
      return json({ error: "Title is required." }, 400);
    }
    if (!CATEGORIES.includes(category)) {
      return json({ error: "Unknown category." }, 400);
    }
    if (!SEASONS.includes(season)) {
      return json({ error: "Unknown season." }, 400);
    }
    const price = Number(priceUsd);
    if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) {
      return json({ error: "A valid target price in USD is required." }, 400);
    }
    if (typeof prompt !== "string" || !prompt.trim()) {
      return json({ error: "Material & silhouette prompt is required." }, 400);
    }

    const rand = seededRandom(`${title}|${category}|${season}|${prompt}`);
    const catLabel = slugToWords(category);
    const seasonLabel = slugToWords(season).toUpperCase().replace("RAMADAN EID", "RAMADAN/EID");

    const mainFabrics = category === "bags-leather"
      ? ["Full-grain calfskin", "Pebbled lambskin", "Saffiano embossed leather", "Vegetable-tanned cowhide"]
      : ["Double-faced wool crepe", "Silk-cotton voile", "Japanese technical twill", "Heavyweight matte satin", "Premium jersey crepe"];
    const linings = ["Bemberg cupro lining", "Viscose twill lining", "Silk habotai lining"];
    const hardware = ["Brushed brass zip", "Gunmetal magnetic closure", "Nickel-free buckle set", "Gold-tone plated clasp"];

    const bom = [
      { component: "Main Body Fabric", composition: `${pick(rand, mainFabrics)} — ${pick(rand, ["96% wool / 4% elastane", "100% silk", "80% cotton / 20% poly"])}`, weight_gsm: `${Math.round(180 + rand() * 260)} gsm`, supplier_spec: "Certified mill, lot-matched dye", pantone: pick(rand, ["Pantone 426 C", "Pantone 7540 C", "Pantone Black 6 C"]), pantone_hex: pick(rand, ["#2B2B2B", "#8A8D8F", "#1F2937"]) },
      { component: "Lining", composition: pick(rand, linings), weight_gsm: `${Math.round(60 + rand() * 60)} gsm`, supplier_spec: "Anti-static finish", pantone: "Pantone 11-0602 TCX", pantone_hex: "#EDE7DA" },
      ...(category === "bags-leather"
        ? [{ component: "Hardware Set", composition: pick(rand, hardware), weight_gsm: "—", supplier_spec: "Corrosion-tested plating", pantone: "Pantone 871 C", pantone_hex: "#BFA05E" }]
        : [{ component: "Interfacing / Structure", composition: "Woven fusible weft insertion", weight_gsm: `${Math.round(40 + rand() * 50)} gsm`, supplier_spec: "Fuse at 130°C, 8s press", pantone: "Pantone Black C", pantone_hex: "#0D0D0D" }]),
      { component: "Thread & Seam Binding", composition: "Core-spun polyester, 120wt", weight_gsm: "—", supplier_spec: "Color-matched to body", pantone: "Match to main", pantone_hex: "#6B6661" },
    ];

    const baseSizes = ["XS", "S", "M", "L", "XL"];
    const bustBase = category === "bags-leather" ? null : 84 + rand() * 6;
    const measurements = bustBase
      ? [
          { measurement_name: "Full Bust", value_cm: bustBase },
          { measurement_name: "Waist", value_cm: bustBase - 14 },
          { measurement_name: "Hip", value_cm: bustBase + 8 },
          { measurement_name: "Total Length", value_cm: 118 + rand() * 14 },
          { measurement_name: "Shoulder Width", value_cm: 38 + rand() * 4 },
          { measurement_name: "Sleeve Length", value_cm: 57 + rand() * 4 },
        ]
      : [
          { measurement_name: "Body Height", value_cm: 28 + rand() * 10 },
          { measurement_name: "Body Width", value_cm: 20 + rand() * 8 },
          { measurement_name: "Body Depth", value_cm: 9 + rand() * 4 },
          { measurement_name: "Handle Drop", value_cm: 22 + rand() * 8 },
        ];
    const sizeChart = measurements.map((m, i) => ({
      measurement_name: m.measurement_name,
      rows: baseSizes.map((s, si) => ({
        size_label: s,
        value_cm: Number((m.value_cm + si * (bustBase ? 4 : 2)).toFixed(1)),
        position: i,
      })),
    }));

    const sewing = [
      "Pre-shrink and relax fabric 24h before cutting; single-ply lay on grain.",
      "Cut all panels with nap/direction consistent; mark notches and balance marks.",
      "Stay-stitch curves at 1cm; ease shoulder seam 0.5cm.",
      "Seam allowance 1cm body, 2.5cm hems; press seams open at 130°C without shine.",
      category === "bags-leather"
        ? "Skive seam edges 0.8mm; saddle-stitch at 7 SPI with waxed polyester thread; edge-paint 3 coats."
        : "Stitch 2.5mm straight lockstitch (ISO 301); overedge raw edges (ISO 504); topstitch 0.2cm.",
      "Insert and bar-tack all stress points; attach hardware with reinforcement.",
      "Final QC: measure flat against graded chart ±0.5cm tolerance; steam finish.",
    ].map((step, position) => ({ position, step }));

    const draft = {
      title: title.trim(),
      category,
      season,
      price_usd: Number(price.toFixed(2)),
      material_summary: `${prompt.trim().slice(0, 120)} · ${pick(rand, mainFabrics)}`,
      color_palette: (Array.isArray(colors) && colors.length ? colors : [pick(rand, ["#0D0D0D", "#BFA05E", "#6B6661"]), pick(rand, ["#F2F0EC", "#1F4E3D", "#9A6B16"])]).slice(0, 6),
      bom,
      size_chart: sizeChart,
      sewing_notes: sewing,
      bag_spec: category === "bags-leather"
        ? {
            leather_thickness_mm: `${(1.2 + rand() * 1.6).toFixed(1)}`,
            tanning_type: pick(rand, ["Vegetable tanning", "Chrome tanning", "Semi-chrome tanning"]),
            reinforcement: pick(rand, ["Double-layer fused hem", "Nappa-backed straps", "Hidden canvas body layer"]),
            hardware_spec: pick(rand, ["YKK Excella zip, brushed brass", "Custom cast buckle, gold plating", "Magnetic snap, gunmetal"]),
            stress_points: "Strap-to-body anchors, handle base, flap corners",
          }
        : null,
      notes: [
        `Draft generated for the ${seasonLabel} ${catLabel} line. AI-generated draft — a pattern maker must review and confirm all measurements and construction steps before any mass cutting.`,
      ],
      render_prompt: `${catLabel} · ${prompt.trim()}`,
    };

    return json({ draft });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected server error." }, 500);
  }
});
