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

const PAYMENT_METHODS = ["wire_transfer", "whatsapp_reservation", "sham_cash"];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    if (req.method !== "POST") {
      return json({ error: "Method not allowed." }, 405);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const body = await req.json();
    const {
      designId,
      companyName,
      countryCity,
      commercialRegistration,
      whatsappNumber,
      paymentMethod,
    } = body ?? {};

    if (typeof designId !== "string" || !/^[0-9a-fA-F-]{36}$/.test(designId)) {
      return json({ error: "A valid design is required." }, 400);
    }
    if (typeof companyName !== "string" || companyName.trim().length < 2 || companyName.trim().length > 200) {
      return json({ error: "Company name is required." }, 400);
    }
    if (typeof countryCity !== "string" || countryCity.trim().length < 2 || countryCity.trim().length > 200) {
      return json({ error: "Country / city is required." }, 400);
    }
    if (typeof whatsappNumber !== "string" || !/^\+?[0-9\s-]{7,20}$/.test(whatsappNumber.trim())) {
      return json({ error: "A valid WhatsApp business number is required." }, 400);
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return json({ error: "Please choose a payment method." }, 400);
    }

    const { data: design, error: designError } = await supabase
      .from("designs")
      .select("id, sku, title, status, price_usd")
      .eq("id", designId)
      .maybeSingle();

    if (designError || !design) {
      return json({ error: "Design not found." }, 404);
    }
    if (design.status !== "available") {
      return json({ error: "This design is no longer available for reservation." }, 409);
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        design_id: design.id,
        company_name: companyName.trim(),
        country_city: countryCity.trim(),
        commercial_registration: typeof commercialRegistration === "string" && commercialRegistration.trim() ? commercialRegistration.trim().slice(0, 100) : null,
        whatsapp_number: whatsappNumber.trim(),
        payment_method: paymentMethod,
        status: "pending_verification",
      })
      .select("id, reference, status, created_at")
      .maybeSingle();

    if (orderError || !order) {
      return json({ error: orderError?.message ?? "Could not create the reservation." }, 500);
    }

    return json({
      order: {
        id: order.id,
        reference: order.reference,
        status: order.status,
        createdAt: order.created_at,
      },
      design: {
        sku: design.sku,
        title: design.title,
        priceUsd: Number(design.price_usd),
      },
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected server error." }, 500);
  }
});
