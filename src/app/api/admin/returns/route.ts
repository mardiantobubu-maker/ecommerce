import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  deleteOrderReturn,
  listOrderReturns,
  ReturnStatus,
  updateOrderReturnStatus,
} from "@/lib/order-returns";

export const dynamic = "force-dynamic";

const ALLOWED_RETURN_STATUSES = new Set<ReturnStatus>([
  "pending",
  "approved",
  "rejected",
  "completed",
]);

const STATUS_LABELS: Record<ReturnStatus, string> = {
  pending: "Menunggu Tinjauan",
  approved: "Pengembalian Disetujui",
  rejected: "Pengembalian Ditolak",
  completed: "Pengembalian Selesai",
};

export async function GET() {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const returns = await listOrderReturns();
    const orderIds = Array.from(new Set(returns.map((r) => r.order_id))).filter(
      Boolean
    );

    let ordersMap = new Map<string, any>();
    if (orderIds.length > 0) {
      const { data: ordersData } = await supabaseAdmin
        .from("orders")
        .select("id, total_amount, status, items, created_at, profiles!user_id(full_name, company_name, whatsapp)")
        .in("id", orderIds);

      (ordersData || []).forEach((order: any) => {
        ordersMap.set(order.id, order);
      });
    }

    const enriched = returns.map((item) => ({
      ...item,
      order: ordersMap.get(item.order_id) || null,
    }));

    return NextResponse.json(enriched);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal mengambil data komplain" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const { id, status, admin_note } = await request.json();

    if (!id || !status || !ALLOWED_RETURN_STATUSES.has(status)) {
      return NextResponse.json(
        { error: "ID dan status valid wajib diisi" },
        { status: 400 }
      );
    }

    const updated = await updateOrderReturnStatus(id, status, admin_note);

    if (updated.user_id) {
      const statusText = STATUS_LABELS[status as ReturnStatus] || status;
      const noteText = admin_note ? ` Catatan admin: ${admin_note}` : "";

      await supabaseAdmin
        .from("notifications")
        .insert([
          {
            user_id: updated.user_id,
            type: "order",
            title: `Update Komplain #${updated.order_id.slice(-6).toUpperCase()}`,
            message: `Status pengajuan pengembalian barang Anda: ${statusText}.${noteText}`,
            link: `/tracking?id=${updated.order_id}`,
            status: statusText,
          },
        ])
        .then(() => {});
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal memperbarui komplain" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    await deleteOrderReturn(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal menghapus komplain" },
      { status: 500 }
    );
  }
}
