import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    if (req.method !== "GET") {
      return json({ error: "Method not allowed." }, 405);
    }

    const url = new URL(req.url);
    const sku = url.searchParams.get("sku");
    if (typeof sku !== "string" || !sku.trim()) {
      return json({ error: "A design SKU is required, e.g. ?sku=MDX-2026-104" }, 400);
    }

    const serviceRole = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: design, error: designError } = await serviceRole
      .from("designs")
      .select("id, sku, title, title_en, status, price_usd, season, category")
      .eq("sku", sku.trim())
      .maybeSingle();

    if (designError) {
      return json({ error: "Lookup failed." }, 500);
    }
    if (!design) {
      return json({ error: "No design matches this SKU." }, 404);
    }

    // Ownership = a verified order + issued certificate for this design.
    const { data: cert, error: certError } = await serviceRole
      .from("certificates")
      .select("id, code, company_name, issued_at, order_id, design_id")
      .eq("design_id", design.id)
      .maybeSingle();

    if (certError) {
      return json({ error: "Lookup failed." }, 500);
    }
    if (!cert) {
      return json({
        verified: false,
        design: { sku: design.sku, title: design.title, titleEn: design.title_en, status: design.status },
      });
    }

    return json({
      verified: true,
      design: {
        sku: design.sku,
        title: design.title,
        titleEn: design.title_en,
        status: design.status,
        season: design.season,
        priceUsd: Number(design.price_usd),
      },
      certificate: {
        code: cert.code,
        companyName: cert.company_name,
        issuedAt: cert.issued_at,
      },
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected server error." }, 500);
  }
});
