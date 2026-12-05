import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  if (req.method !== "POST") {
    return respond(
      { success: false, message: "طريقة الطلب غير مسموحة" },
      405,
    );
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      throw new Error("إعدادات الخادم غير مكتملة");
    }

    const body = await req.json();

    const customer = body?.customer;
    const deliveryAreaId = body?.delivery_area_id;
    const items = body?.items;

    if (!customer || typeof customer !== "object") {
      return respond({
        success: false,
        message: "بيانات العميل غير مكتملة",
      }, 400);
    }

    if (
      !customer.customer_name?.trim() ||
      !customer.customer_phone?.trim() ||
      !customer.address?.trim()
    ) {
      return respond({
        success: false,
        message: "الاسم ورقم الهاتف والعنوان مطلوبة",
      }, 400);
    }

    if (
      typeof deliveryAreaId !== "string" ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return respond({
        success: false,
        message: "بيانات المنتجات أو التوصيل غير صحيحة",
      }, 400);
    }

    if (items.length > 100) {
      return respond({
        success: false,
        message: "عدد المنتجات في الطلب كبير جداً",
      }, 400);
    }

    for (const item of items) {
      if (
        typeof item?.product_id !== "string" ||
        !Number.isInteger(item?.quantity) ||
        item.quantity < 1 ||
        item.quantity > 1000
      ) {
        return respond({
          success: false,
          message: "بيانات أحد المنتجات غير صحيحة",
        }, 400);
      }
    }

    const supabase = createClient(
      SUPABASE_URL,
      SERVICE_ROLE_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    const { data, error } = await supabase.rpc("create_store_order", {
      p_customer: customer,
      p_delivery_area_id: deliveryAreaId,
      p_items: items,
    });

    if (error) {
      console.error("Create order error:", error.message);

      return respond({
        success: false,
        message: error.message,
      }, 400);
    }

    if (!data?.success) {
      return respond({
        success: false,
        message: "تعذر إنشاء الطلب",
      }, 400);
    }

    return respond(data, 200);
  } catch (error) {
    console.error("Unexpected error:", error);

    return respond({
      success: false,
      message: error instanceof Error
        ? error.message
        : "حدث خطأ غير متوقع",
    }, 500);
  }
});
