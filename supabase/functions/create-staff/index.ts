import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const permissions = [
  "manage_categories",
  "manage_coupons",
  "manage_customers",
  "manage_inventory",
  "manage_orders",
  "manage_products",
  "manage_reviews",
  "manage_settings",
  "manage_staff",
  "view_reports",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return respond({ error: "Server configuration error" }, 500);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return respond({ error: "Unauthorized" }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });

  const { data: authData, error: authError } =
    await userClient.auth.getUser();

  if (authError || !authData.user) {
    return respond({ error: "Invalid session" }, 401);
  }

  const { data: primaryAdmin, error: adminError } = await adminClient
    .from("staff_profiles")
    .select("id")
    .eq("user_id", authData.user.id)
    .eq("role", "admin")
    .eq("is_active", true)
    .eq("is_primary_admin", true)
    .maybeSingle();

  if (adminError || !primaryAdmin) {
    return respond({ error: "Only the primary admin can add staff" }, 403);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return respond({ error: "Invalid JSON" }, 400);
  }

  const fullName = String(body.full_name ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const username = String(body.username ?? "").trim().replace(/\s+/g, " ");
  const role = String(body.role ?? "employee");
  const requestedPermissions = body.permissions;

  if (!fullName || !email || !password || !username) {
    return respond({
      error: "Name, username, email and password are required",
    }, 400);
  }

  if (username.length < 3 || username.length > 30 ||
      !/^[\p{L}\p{N} -]+$/u.test(username)) {
    return respond({
      error: "Username must be 3 to 30 characters",
    }, 400);
  }

  if (password.length < 8) {
    return respond({ error: "Password must be at least 8 characters" }, 400);
  }

  if (!["manager", "employee"].includes(role)) {
    return respond({ error: "Invalid staff role" }, 400);
  }

  if (
    !Array.isArray(requestedPermissions) ||
    requestedPermissions.some(
      (p) => typeof p !== "string" || !permissions.includes(p),
    )
  ) {
    return respond({ error: "Invalid permissions" }, 400);
  }

  const { data: existingUsername, error: usernameError } =
    await adminClient
      .from("staff_profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

  if (usernameError) {
    return respond({ error: "Could not verify username" }, 500);
  }

  if (existingUsername) {
    return respond({ error: "Username is already in use" }, 409);
  }

  const { data: createdUser, error: createError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, username },
    });

  if (createError || !createdUser.user) {
    return respond({
      error: createError?.message ?? "Could not create user",
    }, 400);
  }

  const userId = createdUser.user.id;

  const { data: profile, error: profileError } = await adminClient
    .from("staff_profiles")
    .insert({
      id: userId,
      user_id: userId,
      full_name: fullName,
      username,
      phone: phone || null,
      role,
      is_active: true,
      is_primary_admin: false,
    })
    .select("id")
    .single();

  if (profileError || !profile) {
    await adminClient.auth.admin.deleteUser(userId);
    return respond({
      error: profileError?.code === "23505"
        ? "Username is already in use"
        : "Could not create staff profile",
    }, 500);
  }

  const permissionRows = permissions.map((permission) => ({
    staff_id: profile.id,
    permission_name: permission,
    is_allowed: requestedPermissions.includes(permission),
  }));

  const { error: permissionError } = await adminClient
    .from("staff_permissions")
    .insert(permissionRows);

  if (permissionError) {
    await adminClient.from("staff_profiles").delete().eq("id", profile.id);
    await adminClient.auth.admin.deleteUser(userId);
    return respond({ error: "Could not save staff permissions" }, 500);
  }

  return respond({
    success: true,
    message: "Staff account created successfully",
    staff_id: profile.id,
  });
});
