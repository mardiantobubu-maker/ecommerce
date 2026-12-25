import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  createOrderReturn,
  getOrderReturnByOrderId,
  listOrderReturnsByUserId,
  updateOrderReturnShipping,
} from "@/lib/order-returns";
import {
  trackWaybill,
  validateTrackingNumberFormat,
} from "@/lib/courier-tracking";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("orderId");
    const scope = searchParams.get("scope");

    if (scope === "mine") {
      const authHeader = request.headers.get("authorization") || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";

      if (!token) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }

      const {
        data: { user },
        error: authError,
      } = await supabaseAdmin.auth.getUser(token);

      if (authError || !user) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }

      const returnRequests = await listOrderReturnsByUserId(user.id);
      return NextResponse.json({ returnRequests });
    }

    if (!orderId) {
      return NextResponse.json(
        { error: "orderId diperlukan" },
        { status: 400 }
      );
    }

    const returnRequest = await getOrderReturnByOrderId(orderId);
    return NextResponse.json({ returnRequest });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal mengambil data pengembalian" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const orderId = String(formData.get("orderId") || "").trim();
    const reason = String(formData.get("reason") || "").trim();
    const detail = String(formData.get("detail") || "").trim();
    const photo = formData.get("photo") as File | null;

    if (!orderId || !reason) {
      return NextResponse.json(
        { error: "ID pesanan dan alasan pengembalian wajib diisi" },
        { status: 400 }
      );
    }

    if (!photo || photo.size === 0) {
      return NextResponse.json(
        { error: "Wajib mengambil foto bukti langsung menggunakan kamera" },
        { status: 400 }
      );
    }

    if (photo.type && !photo.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Bukti harus berupa foto dari kamera" },
        { status: 400 }
      );
    }

    const { data: orderData, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, user_id, status, shipping_address, profiles!user_id(full_name, whatsapp)")
      .eq("id", orderId)
      .single();

    if (orderError || !orderData) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan" },
        { status: 404 }
      );
    }

    const existingReturn = await getOrderReturnByOrderId(orderId);
    if (existingReturn && existingReturn.status !== "rejected") {
      return NextResponse.json(
        { error: "Pengajuan pengembalian barang untuk pesanan ini sudah dikirim" },
        { status: 409 }
      );
    }

    const photoExt =
      photo.type === "image/png"
        ? "png"
        : photo.type === "image/jpeg"
          ? "jpg"
          : "webp";
    const fileName = `return-proofs/${orderId}-${Date.now()}.${photoExt}`;
    const buffer = Buffer.from(await photo.arrayBuffer());

    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from("payment-proofs")
      .upload(fileName, buffer, {
        contentType: photo.type || "image/webp",
        upsert: true,
      });

    if (uploadError || !uploadData) {
      throw new Error(uploadError?.message || "Gagal mengunggah foto bukti");
    }

    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from("payment-proofs").getPublicUrl(uploadData.path);

    const profileObj = Array.isArray((orderData as any).profiles)
      ? (orderData as any).profiles[0]
      : (orderData as any).profiles;

    const customerName =
      (orderData as any).shipping_address?.recipientName ||
      profileObj?.full_name ||
      "Pelanggan";
    const customerPhone =
      (orderData as any).shipping_address?.phone ||
      profileObj?.whatsapp ||
      "";

    const returnRequest = await createOrderReturn({
      order_id: orderId,
      user_id: (orderData as any).user_id || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      reason,
      detail,
      proof_url: publicUrl,
    });

    if ((orderData as any).user_id) {
      await supabaseAdmin
        .from("notifications")
        .insert([
          {
            user_id: (orderData as any).user_id,
            type: "order",
            title: `Komplain Barang #${orderId.slice(-6).toUpperCase()}`,
            message: `Pengajuan pengembalian barang (${reason}) telah diterima dan sedang ditinjau admin.`,
            link: `/tracking?id=${orderId}`,
            status: "Menunggu Tinjauan",
          },
        ])
        .then(() => {});
    }

    return NextResponse.json({ success: true, returnRequest });
  } catch (err: any) {
    console.error("Create order return failed:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal mengirim pengajuan pengembalian" },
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
    const formData = await request.formData();
    const orderId = String(formData.get("orderId") || "").trim();
    const returnCourier = String(formData.get("return_courier") || "").trim();
    const returnTrackingNumber = String(
      formData.get("return_tracking_number") || ""
    ).trim();
    const receipt = formData.get("receipt") as File | null;

    if (!orderId) {
      return NextResponse.json(
        { error: "ID pesanan wajib diisi" },
        { status: 400 }
      );
    }

    const hasReceiptFile = Boolean(receipt && receipt.size > 0);
    if (!returnTrackingNumber && !hasReceiptFile) {
      return NextResponse.json(
        {
          error:
            "Isi nomor resi pengiriman atau unggah foto bukti resi pengembalian",
        },
        { status: 400 }
      );
    }

    const existingReturn = await getOrderReturnByOrderId(orderId);
    if (!existingReturn) {
      return NextResponse.json(
        { error: "Data pengajuan pengembalian tidak ditemukan" },
        { status: 404 }
      );
    }

    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (token) {
      const {
        data: { user },
      } = await supabaseAdmin.auth.getUser(token);
      if (
        user &&
        existingReturn.user_id &&
        existingReturn.user_id !== user.id
      ) {
        return NextResponse.json(
          { error: "Tidak memiliki akses untuk pesanan ini" },
          { status: 403 }
        );
      }
    }

    if (existingReturn.status !== "approved") {
      return NextResponse.json(
        {
          error:
            "Nomor resi pengembalian hanya dapat diunggah setelah pengajuan disetujui admin",
        },
        { status: 400 }
      );
    }

    const effectiveCourier =
      returnCourier || existingReturn.return_courier || "";
    let validatedTrackingNumber: string | null = null;
    if (returnTrackingNumber) {
      const formatCheck = validateTrackingNumberFormat(returnTrackingNumber);
      if (!formatCheck.valid) {
        return NextResponse.json(
          { error: formatCheck.error || "Format nomor resi tidak valid." },
          { status: 400 }
        );
      }
      validatedTrackingNumber = formatCheck.normalized;

      const trackingCheck = await trackWaybill(
        effectiveCourier,
        validatedTrackingNumber
      );

      if (trackingCheck.verificationStatus === "missing_courier") {
        return NextResponse.json(
          {
            error:
              "Pilih kurir pengiriman terlebih dahulu agar nomor resi dapat diverifikasi melalui API kurir.",
          },
          { status: 400 }
        );
      }

      if (trackingCheck.verificationStatus === "not_found") {
        const courierLabel = effectiveCourier || trackingCheck.courier || "kurir";
        return NextResponse.json(
          {
            error: `Nomor resi ${validatedTrackingNumber} tidak ditemukan di sistem ${courierLabel}. Pastikan nomor resi dan kurir sudah benar.`,
          },
          { status: 400 }
        );
      }
    }

    let receiptUrl: string | null | undefined = undefined;
    if (receipt && receipt.size > 0) {
      if (receipt.type && !receipt.type.startsWith("image/")) {
        return NextResponse.json(
          { error: "Bukti resi harus berupa file gambar" },
          { status: 400 }
        );
      }

      if (receipt.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Ukuran foto resi maksimal 10MB" },
          { status: 400 }
        );
      }

      const ext =
        receipt.type === "image/png"
          ? "png"
          : receipt.type === "image/jpeg"
            ? "jpg"
            : receipt.type === "image/webp"
              ? "webp"
              : receipt.name?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
                "webp";
      const fileName = `return-receipts/${orderId}-${Date.now()}.${ext}`;
      const buffer = Buffer.from(await receipt.arrayBuffer());

      const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
        .from("payment-proofs")
        .upload(fileName, buffer, {
          contentType: receipt.type || "image/webp",
          upsert: true,
        });

      if (uploadError || !uploadData) {
        throw new Error(
          uploadError?.message || "Gagal mengunggah foto bukti resi"
        );
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from("payment-proofs").getPublicUrl(uploadData.path);
      receiptUrl = publicUrl;
    }

    const updated = await updateOrderReturnShipping(existingReturn, {
      return_courier: effectiveCourier || null,
      return_tracking_number:
        validatedTrackingNumber || existingReturn.return_tracking_number || null,
      return_receipt_url: receiptUrl,
    });

    return NextResponse.json({ success: true, returnRequest: updated });
  } catch (err: any) {
    console.error("Update order return shipping failed:", err);
    return NextResponse.json(
      {
        error:
          err?.message || "Gagal mengirim nomor resi pengiriman pengembalian",
      },
      { status: 500 }
    );
  }
}
