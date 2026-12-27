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
    if (userData.user.app_metadata?.role !== "admin") {
      return json({ error: "Admin role required." }, 403);
    }

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("orders")
        .select("id, reference, status, company_name, country_city, commercial_registration, whatsapp_number, payment_method, created_at, design_id, designs(sku, title, title_en, price_usd, status)")
        .order("created_at", { ascending: false });

      if (error) {
        return json({ error: "Could not load orders." }, 500);
      }
      return json({ orders: data ?? [] });
    }

    if (req.method === "PUT") {
      const body = await req.json();
      const { orderId, action } = body ?? {};
      if (typeof orderId !== "string" || !/^[0-9a-fA-F-]{36}$/.test(orderId)) {
        return json({ error: "A valid order is required." }, 400);
      }
      if (action !== "verify" && action !== "reject") {
        return json({ error: "Action must be verify or reject." }, 400);
      }

      const { data: order } = await supabase
        .from("orders")
        .select("id, design_id, status, company_name, designs(sku)")
        .eq("id", orderId)
        .maybeSingle();

      if (!order) {
        return json({ error: "Order not found." }, 404);
      }
      if (order.status !== "pending_verification") {
        return json({ error: "This order has already been processed." }, 409);
      }

      const newStatus = action === "verify" ? "verified" : "rejected";
      const { error: updateError } = await supabase
        .from("orders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", orderId);

      if (updateError) {
        return json({ error: "Could not update the order." }, 500);
      }

      let certificate: { code: string } | null = null;
      if (action === "verify") {
        const designSku = order.designs?.sku ?? "";
        const { data: cert, error: certError } = await supabase
          .from("certificates")
          .insert({
            order_id: order.id,
            design_id: order.design_id,
            design_sku: designSku,
            company_name: order.company_name,
          })
          .select("code")
          .maybeSingle();

        if (certError || !cert) {
          return json({ error: "Order verified but certificate issuance failed.", code: null }, 500);
        }
        certificate = { code: cert.code };
      }

      return json({ status: newStatus, certificate });
    }

    return json({ error: "Method not allowed." }, 405);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected server error." }, 500);
  }
});
