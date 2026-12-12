import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, message: "الطريقة غير مسموحة" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ success: false, message: "إعدادات الخادم غير مكتملة" }, 500);
    }

    const body = await req.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password) {
      return jsonResponse(
        { success: false, message: "أدخل اسم المستخدم وكلمة المرور" },
        400
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: profile, error: profileError } = await adminClient
      .from("staff_profiles")
      .select("user_id, is_active")
      .ilike("username", username)
      .maybeSingle();

    if (profileError || !profile || !profile.user_id) {
      return jsonResponse(
        { success: false, message: "اسم المستخدم أو كلمة المرور غير صحيحة" },
        401
      );
    }

    if (profile.is_active !== true) {
      return jsonResponse(
        { success: false, message: "هذا الحساب معطّل، تواصل مع المسؤول" },
        403
      );
    }

    const { data: authUserData, error: authUserError } =
      await adminClient.auth.admin.getUserById(profile.user_id);

    const email = authUserData?.user?.email;
    if (authUserError || !email) {
      return jsonResponse(
        { success: false, message: "تعذر إتمام تسجيل الدخول" },
        401
      );
    }

    const { data: signInData, error: signInError } =
      await adminClient.auth.signInWithPassword({
        email,
        password,
      });

    if (signInError || !signInData?.session) {
      return jsonResponse(
        { success: false, message: "اسم المستخدم أو كلمة المرور غير صحيحة" },
        401
      );
    }

    return jsonResponse({
      success: true,
      session: signInData.session,
    });
  } catch {
    return jsonResponse(
      { success: false, message: "حدث خطأ أثناء تسجيل الدخول" },
      500
    );
  }
});
