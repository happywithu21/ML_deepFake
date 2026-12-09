import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const authHeader = req.headers.get("Authorization") || "";

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { data: rows, error } = await supabase
      .from("forensic_cases")
      .select("modality, risk_level, authenticity_score, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cases = rows || [];
    const totalScans = cases.length;
    const criticalHighCount = cases.filter((c) => c.risk_level === "critical" || c.risk_level === "high").length;
    const moderateCount = cases.filter((c) => c.risk_level === "moderate").length;
    const authenticCount = cases.filter((c) => c.risk_level === "low" || c.authenticity_score >= 70).length;
    const suspiciousMessages = cases.filter((c) => c.modality === "scam").length;
    const deepfakesDetected = cases.filter(
      (c) => c.modality !== "scam" && (c.risk_level === "critical" || c.risk_level === "high")
    ).length;

    // Build last 14 days daily buckets
    const dayMap = new Map<string, { day: string; auth: number; flag: number }>();
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const isoKey = d.toISOString().slice(0, 10);
      dayMap.set(isoKey, { day: d.toISOString().slice(8, 10), auth: 0, flag: 0 });
    }

    for (const c of cases) {
      const key = String(c.created_at || "").slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) {
        if (c.risk_level === "critical" || c.risk_level === "high") bucket.flag += 1;
        else bucket.auth += 1;
      }
    }

    const denom = Math.max(1, totalScans);
    const critPct = Number(((criticalHighCount / denom) * 100).toFixed(1));
    const modPct = Number(((moderateCount / denom) * 100).toFixed(1));
    const authPct = Number(Math.max(0, 100 - critPct - modPct).toFixed(1));

    const payload = {
      totalScans,
      totalScansDelta: totalScans > 0 ? `+${totalScans} vault scan(s)` : "Ready for first scan",
      deepfakesDetected,
      deepfakesRatio: `${totalScans > 0 ? ((deepfakesDetected / denom) * 100).toFixed(1) : "0.0"}% synthetic rate`,
      suspiciousMessages,
      authenticMedia: authenticCount,
      authenticRatio: `${authPct}% verified genuine`,
      dailyIngestion: Array.from(dayMap.values()),
      riskDistribution: {
        criticalHighPercent: totalScans > 0 ? critPct : 0,
        criticalHighCount,
        moderatePercent: totalScans > 0 ? modPct : 0,
        moderateCount,
        authenticPercent: totalScans > 0 ? authPct : 100,
        authenticCount,
      },
      isLiveBackend: true,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error)?.message || "Metrics aggregation error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
