import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getBookingDpState } from "@/lib/booking-dp";

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase Admin not configured" }, { status: 500 });
  }

  // Fetch all orders with profiles join using service role key (bypasses RLS)
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('*, profiles!user_id(full_name, company_name, whatsapp)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase Admin not configured" }, { status: 500 });
  }

  try {
    const {
      id,
      status,
      cancellation_note,
      tracking_number,
      courier,
      shipping_method,
    } = await request.json();

    if (!id || (!status && tracking_number === undefined && courier === undefined)) {
      return NextResponse.json(
        { error: "ID dan status atau data pengiriman wajib diisi" },
        { status: 400 }
      );
    }

    // Get existing order data for notification context and DP validation
    const { data: orderData } = await supabaseAdmin
      .from('orders')
      .select('user_id, status, courier, tracking_number, is_booking, dp_option, dp_amount, total_amount, booking_period, notes')
      .eq('id', id)
      .single();

    const effectiveStatus = status || orderData?.status || 'shipping';
    const dpState = getBookingDpState(orderData);
    if (
      effectiveStatus === 'shipping' &&
      orderData?.status !== 'shipping' &&
      dpState.isPartialDp &&
      !dpState.settlementProofUrl
    ) {
      return NextResponse.json(
        { error: "Pesanan Pre-Order DP belum melunasi sisa pembayaran, belum dapat dikirim." },
        { status: 400 }
      );
    }
    const updateData: any = { status: effectiveStatus };

    if (effectiveStatus === 'canceled') {
      updateData.cancellation_note = cancellation_note || null;
    }
    if (tracking_number !== undefined) {
      updateData.tracking_number = String(tracking_number || "").trim() || null;
    }
    if (courier !== undefined) {
      updateData.courier = String(courier || "").trim() || null;
    }
    if (shipping_method !== undefined) {
      updateData.shipping_method = String(shipping_method || "").trim() || null;
    }

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update(updateData)
      .eq('id', id)
      .select('*, profiles!user_id(full_name, company_name, whatsapp)');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Send notification if user_id exists
    if (orderData?.user_id) {
      const statusText = effectiveStatus === 'delivered' ? 'Selesai' :
        effectiveStatus === 'shipping' ? 'Sedang Dikirim' :
        effectiveStatus === 'processing' ? 'Sedang Diproses' :
        effectiveStatus === 'pending' ? 'Belum Bayar' :
        effectiveStatus === 'canceled' ? 'Batal' : effectiveStatus;

      let notificationMessage = `Status pesanan Anda telah diperbarui menjadi: ${statusText.toUpperCase()}.`;
      let notificationLink = `/my-account?tab=orders&id=${id}`;

      if (tracking_number) {
        const courierName = updateData.courier || orderData.courier || "Kurir";
        notificationMessage = `Pesanan Anda sedang dikirim melalui ${courierName} dengan nomor resi: ${updateData.tracking_number}.`;
        notificationLink = `/tracking?id=${id}`;
      } else if (effectiveStatus === 'canceled' && cancellation_note) {
        notificationMessage = `Pesanan Anda DIBATALKAN. Alasan: ${cancellation_note}`;
      }

      await supabaseAdmin.from('notifications').insert([
        {
          user_id: orderData.user_id,
          type: 'order',
          title: `Update Pesanan #${id.slice(-6).toUpperCase()}`,
          message: notificationMessage,
          link: notificationLink,
          status: statusText
        }
      ]);
    }

    return NextResponse.json(data[0]);
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase Admin not configured" }, { status: 500 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('order_returns')
      .delete()
      .eq('order_id', id);
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
      console.warn("Cleanup order_returns warning:", error.message);
    }

    const { error: deleteErr } = await supabaseAdmin
      .from('orders')
      .delete()
      .eq('id', id);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
