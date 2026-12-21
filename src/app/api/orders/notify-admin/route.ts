import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const { orderId } = await request.json();
    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json(
        { error: "orderId is required" },
        { status: 400 }
      );
    }

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        "id, total_amount, payment_method, shipping_method, created_at, profiles!user_id(full_name, company_name)"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      );
    }

    const profile = Array.isArray((order as any).profiles)
      ? (order as any).profiles[0]
      : (order as any).profiles;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      const payload = {
        id: order.id,
        total_amount: order.total_amount,
        payment_method: order.payment_method,
        shipping_method: order.shipping_method,
        created_at: order.created_at,
        customer_name: profile?.full_name || "Pelanggan",
        company_name: profile?.company_name || "",
      };
      await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              topic: "admin_order_alerts",
              event: "new_order",
              payload,
            },
            {
              topic: "admin_header_order_alerts",
              event: "new_order",
              payload,
            },
          ],
        }),
      }).catch(() => {});
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
