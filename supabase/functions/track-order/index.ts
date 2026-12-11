import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const allowedOrigins = new Set([
  "https://store-tawfeer.netlify.app",
  "https://store-tawfeer.pages.dev",
]);

function corsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
  };

  if (origin && allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

function response(
  data: unknown,
  status: number,
  headers: Record<string, string>,
) {
  return new Response(JSON.stringify(data), { status, headers });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return response({ error: "Method not allowed" }, 405, headers);
  }

  if (origin && !allowedOrigins.has(origin)) {
    return response({ error: "Forbidden" }, 403, headers);
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return response({ error: "Server configuration error" }, 500, headers);
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > 5000) {
    return response({ error: "Request too large" }, 413, headers);
  }

  let body: Record<string, unknown>;

  try {
    const rawBody = await req.text();

    if (rawBody.length > 5000) {
      return response({ error: "Request too large" }, 413, headers);
    }

    body = JSON.parse(rawBody);
  } catch {
    return response({ error: "Invalid request" }, 400, headers);
  }

  const orderNumber = String(body.order_number ?? "").trim();
  const phone = String(body.phone ?? "").trim();

  if (
    !/^[0-9]{1,18}$/.test(orderNumber) ||
    phone.length < 7 ||
    phone.length > 25
  ) {
    return response(
      { error: "بيانات الطلب غير صحيحة أو غير مطابقة" },
      400,
      headers,
    );
  }

  // عنوان IP الذي يمرره وسيط الاستضافة.
  const ip =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  if (!ip) {
    return response({ error: "تعذر التحقق من الطلب" }, 503, headers);
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // تحديد عدد محاولات التتبع: 5 محاولات خلال 15 دقيقة لكل IP.
  const { data: allowed, error: limitError } = await supabase.rpc(
    "check_order_tracking_limit",
    { p_ip: ip },
  );

  if (limitError) {
    console.error("Tracking limit error:", limitError.message);
    return response({ error: "تعذر تنفيذ الطلب حاليًا" }, 503, headers);
  }

  if (allowed !== true) {
    return response(
      { error: "تجاوزت عدد المحاولات. حاول بعد 15 دقيقة." },
      429,
      headers,
    );
  }

  // البحث برقم الطلب ورقم الهاتف معًا.
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select(`
      id,
      order_number,
      created_at,
      status,
      customer_phone,
      city,
      area,
      address,
      delivery_fee,
      subtotal,
      discount_amount,
      total_amount,
      payment_method,
      payment_status
    `)
    .eq("order_number", orderNumber)
    .eq("customer_phone", phone)
    .maybeSingle();

  if (orderError) {
    console.error("Order lookup error:", orderError.message);
    return response({ error: "تعذر تنفيذ الطلب حاليًا" }, 503, headers);
  }

  if (!order) {
    return response(
      { error: "بيانات الطلب غير صحيحة أو غير مطابقة" },
      404,
      headers,
    );
  }

  const [itemsResult, historyResult] = await Promise.all([
    supabase
      .from("order_items")
      .select("product_name, product_image, unit_price, quantity, total_price")
      .eq("order_id", order.id),

    supabase
      .from("order_status_history")
      .select("old_status, new_status, changed_at, notes")
      .eq("order_id", order.id)
      .order("changed_at", { ascending: true }),
  ]);

  if (itemsResult.error || historyResult.error) {
    console.error(
      "Tracking details error:",
      itemsResult.error?.message || historyResult.error?.message,
    );
    return response({ error: "تعذر تحميل تفاصيل الطلب" }, 503, headers);
  }

  return response(
    {
      order: {
        order_number: order.order_number,
        created_at: order.created_at,
        status: order.status,
        city: order.city,
        area: order.area,
        address: order.address,
        delivery_fee: order.delivery_fee,
        subtotal: order.subtotal,
        discount_amount: order.discount_amount,
        total_amount: order.total_amount,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
      },
      items: itemsResult.data,
      history: historyResult.data,
    },
    200,
    headers,
  );
});
