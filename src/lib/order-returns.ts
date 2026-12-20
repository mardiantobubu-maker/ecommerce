import { supabaseAdmin } from "@/lib/supabase-admin";

export type ReturnStatus = "pending" | "approved" | "rejected" | "completed";

export interface OrderReturnRecord {
  id: string;
  order_id: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  reason: string;
  detail: string;
  proof_url: string;
  status: ReturnStatus;
  admin_note: string | null;
  return_courier?: string | null;
  return_tracking_number?: string | null;
  return_receipt_url?: string | null;
  created_at: string;
  updated_at: string;
  storage_source?: "order_returns" | "contacts";
}

export const RETURN_CONTACT_SUBJECT_PREFIX = "[KOMPLAIN_RETURN]";
export const RETURN_SHIPPING_SUBJECT_PREFIX = "[KOMPLAIN_RETURN]_RESI";

const isMissingTableError = (error: any) => {
  const code = error?.code || "";
  const msg = (error?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
};

const isMissingColumnError = (error: any) => {
  const code = error?.code || "";
  const msg = (error?.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes("column") && msg.includes("does not exist")) ||
    msg.includes("schema cache")
  );
};

const parseContactRowToReturn = (row: any): OrderReturnRecord | null => {
  if (!row?.message) return null;
  try {
    const parsed = JSON.parse(row.message);
    if (parsed?.type !== "order_return" || !parsed?.order_id) return null;
    return {
      id: String(row.id),
      order_id: parsed.order_id,
      user_id: parsed.user_id || null,
      customer_name: parsed.customer_name || row.first_name || "Pelanggan",
      customer_phone: parsed.customer_phone || row.phone || "",
      reason: parsed.reason || "Barang tidak sesuai",
      detail: parsed.detail || "",
      proof_url: parsed.proof_url || "",
      status: parsed.status || "pending",
      admin_note: parsed.admin_note || null,
      return_courier: parsed.return_courier || null,
      return_tracking_number: parsed.return_tracking_number || null,
      return_receipt_url: parsed.return_receipt_url || null,
      created_at: parsed.created_at || row.created_at,
      updated_at: parsed.updated_at || row.created_at,
      storage_source: "contacts",
    };
  } catch {
    return null;
  }
};

interface FallbackShippingPayload {
  return_id: string;
  order_id: string;
  return_courier: string | null;
  return_tracking_number: string | null;
  return_receipt_url: string | null;
  updated_at: string;
}

const parseShippingFallbackRow = (row: any): FallbackShippingPayload | null => {
  if (!row?.message) return null;
  try {
    const parsed = JSON.parse(row.message);
    if (parsed?.type !== "order_return_shipping" || !parsed?.order_id) {
      return null;
    }
    return {
      return_id: String(parsed.return_id || ""),
      order_id: String(parsed.order_id),
      return_courier: parsed.return_courier || null,
      return_tracking_number: parsed.return_tracking_number || null,
      return_receipt_url: parsed.return_receipt_url || null,
      updated_at: parsed.updated_at || row.created_at,
    };
  } catch {
    return null;
  }
};

async function listFallbackShippingMap(
  orderIds?: string[]
): Promise<Map<string, FallbackShippingPayload>> {
  const map = new Map<string, FallbackShippingPayload>();
  if (!supabaseAdmin) return map;

  const { data, error } = await supabaseAdmin
    .from("contacts")
    .select("*")
    .ilike("subject", `${RETURN_SHIPPING_SUBJECT_PREFIX}%`)
    .order("created_at", { ascending: false });

  if (error || !data) return map;

  const orderIdSet = orderIds ? new Set(orderIds) : null;
  for (const row of data) {
    const parsed = parseShippingFallbackRow(row);
    if (!parsed) continue;
    if (orderIdSet && !orderIdSet.has(parsed.order_id)) continue;
    if (!map.has(parsed.order_id)) {
      map.set(parsed.order_id, parsed);
    }
  }
  return map;
}

function mergeShippingInfo(
  records: OrderReturnRecord[],
  shippingMap: Map<string, FallbackShippingPayload>
): OrderReturnRecord[] {
  return records.map((record) => {
    const fallback = shippingMap.get(record.order_id);
    if (!fallback) return record;
    return {
      ...record,
      return_courier: record.return_courier ?? fallback.return_courier ?? null,
      return_tracking_number:
        record.return_tracking_number ?? fallback.return_tracking_number ?? null,
      return_receipt_url:
        record.return_receipt_url ?? fallback.return_receipt_url ?? null,
    };
  });
}

export async function listOrderReturns(): Promise<OrderReturnRecord[]> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .select("*")
    .order("created_at", { ascending: false });

  if (!error) {
    const records: OrderReturnRecord[] = (data || []).map((row: any) => ({
      ...row,
      storage_source: "order_returns" as const,
    }));
    const needsFallback = records.some(
      (r) => !r.return_tracking_number && !r.return_receipt_url
    );
    if (!needsFallback) return records;
    const shippingMap = await listFallbackShippingMap(
      records.map((r) => r.order_id)
    );
    return mergeShippingInfo(records, shippingMap);
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const { data: contactRows, error: contactError } = await supabaseAdmin
    .from("contacts")
    .select("*")
    .ilike("subject", `${RETURN_CONTACT_SUBJECT_PREFIX}%`)
    .order("created_at", { ascending: false });

  if (contactError) {
    throw new Error(contactError.message);
  }

  return (contactRows || [])
    .map(parseContactRowToReturn)
    .filter((item): item is OrderReturnRecord => item !== null);
}

export async function getOrderReturnByOrderId(
  orderId: string
): Promise<OrderReturnRecord | null> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(1);

  if (!error) {
    if (!data?.[0]) return null;
    const record: OrderReturnRecord = {
      ...data[0],
      storage_source: "order_returns",
    };
    if (!record.return_tracking_number && !record.return_receipt_url) {
      const shippingMap = await listFallbackShippingMap([orderId]);
      return mergeShippingInfo([record], shippingMap)[0];
    }
    return record;
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const allFallback = await listOrderReturns();
  return allFallback.find((item) => item.order_id === orderId) || null;
}

export async function listOrderReturnsByUserId(
  userId: string
): Promise<OrderReturnRecord[]> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!error) {
    const records: OrderReturnRecord[] = (data || []).map((row: any) => ({
      ...row,
      storage_source: "order_returns" as const,
    }));
    const needsFallback = records.some(
      (r) => !r.return_tracking_number && !r.return_receipt_url
    );
    if (!needsFallback) return records;
    const shippingMap = await listFallbackShippingMap(
      records.map((r) => r.order_id)
    );
    return mergeShippingInfo(records, shippingMap);
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const allFallback = await listOrderReturns();
  return allFallback.filter((item) => item.user_id === userId);
}

export async function createOrderReturn(payload: {
  order_id: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  reason: string;
  detail: string;
  proof_url: string;
}): Promise<OrderReturnRecord> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const now = new Date().toISOString();
  const insertRow = {
    order_id: payload.order_id,
    user_id: payload.user_id,
    customer_name: payload.customer_name,
    customer_phone: payload.customer_phone,
    reason: payload.reason,
    detail: payload.detail,
    proof_url: payload.proof_url,
    status: "pending" as ReturnStatus,
    admin_note: null,
  };

  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .insert([insertRow])
    .select()
    .single();

  if (!error && data) {
    return { ...data, storage_source: "order_returns" };
  }

  if (!isMissingTableError(error)) {
    throw new Error(error?.message || "Gagal menyimpan komplain");
  }

  const shortId = payload.order_id.slice(-8).toUpperCase();
  const structuredMessage = JSON.stringify({
    type: "order_return",
    ...insertRow,
    return_courier: null,
    return_tracking_number: null,
    return_receipt_url: null,
    created_at: now,
    updated_at: now,
  });

  const { data: contactData, error: contactError } = await supabaseAdmin
    .from("contacts")
    .insert([
      {
        first_name: payload.customer_name || "Pelanggan",
        last_name: `#${shortId}`,
        subject: `${RETURN_CONTACT_SUBJECT_PREFIX} #${shortId}`,
        phone: payload.customer_phone || "",
        message: structuredMessage,
      },
    ])
    .select()
    .single();

  if (contactError || !contactData) {
    throw new Error(contactError?.message || "Gagal menyimpan komplain");
  }

  return (
    parseContactRowToReturn(contactData) || {
      id: String(contactData.id),
      ...insertRow,
      created_at: now,
      updated_at: now,
      storage_source: "contacts",
    }
  );
}

export async function updateOrderReturnStatus(
  id: string,
  status: ReturnStatus,
  adminNote?: string
): Promise<OrderReturnRecord> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .update({
      status,
      admin_note: adminNote ?? null,
      updated_at: now,
    })
    .eq("id", id)
    .select()
    .single();

  if (!error && data) {
    const record: OrderReturnRecord = {
      ...data,
      storage_source: "order_returns",
    };
    const shippingMap = await listFallbackShippingMap([record.order_id]);
    return mergeShippingInfo([record], shippingMap)[0];
  }

  if (!isMissingTableError(error)) {
    throw new Error(error?.message || "Gagal memperbarui status komplain");
  }

  const { data: existingRow, error: fetchError } = await supabaseAdmin
    .from("contacts")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !existingRow) {
    throw new Error(fetchError?.message || "Komplain tidak ditemukan");
  }

  const parsed = parseContactRowToReturn(existingRow);
  if (!parsed) {
    throw new Error("Format data komplain tidak valid");
  }

  const updatedMessage = JSON.stringify({
    type: "order_return",
    order_id: parsed.order_id,
    user_id: parsed.user_id,
    customer_name: parsed.customer_name,
    customer_phone: parsed.customer_phone,
    reason: parsed.reason,
    detail: parsed.detail,
    proof_url: parsed.proof_url,
    status,
    admin_note: adminNote ?? parsed.admin_note,
    return_courier: parsed.return_courier ?? null,
    return_tracking_number: parsed.return_tracking_number ?? null,
    return_receipt_url: parsed.return_receipt_url ?? null,
    created_at: parsed.created_at,
    updated_at: now,
  });

  const { data: updatedContact, error: updateContactError } = await supabaseAdmin
    .from("contacts")
    .update({ message: updatedMessage })
    .eq("id", id)
    .select()
    .single();

  if (updateContactError || !updatedContact) {
    throw new Error(updateContactError?.message || "Gagal memperbarui komplain");
  }

  return (
    parseContactRowToReturn(updatedContact) || {
      ...parsed,
      status,
      admin_note: adminNote ?? parsed.admin_note,
      updated_at: now,
      storage_source: "contacts",
    }
  );
}

export async function updateOrderReturnShipping(
  existing: OrderReturnRecord,
  shipping: {
    return_courier?: string | null;
    return_tracking_number?: string | null;
    return_receipt_url?: string | null;
  }
): Promise<OrderReturnRecord> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const now = new Date().toISOString();
  const nextCourier =
    shipping.return_courier !== undefined
      ? shipping.return_courier?.trim() || null
      : existing.return_courier ?? null;
  const nextTracking =
    shipping.return_tracking_number !== undefined
      ? shipping.return_tracking_number?.trim() || null
      : existing.return_tracking_number ?? null;
  const nextReceipt =
    shipping.return_receipt_url !== undefined
      ? shipping.return_receipt_url
      : existing.return_receipt_url ?? null;

  if (existing.storage_source !== "contacts") {
    const { data, error } = await supabaseAdmin
      .from("order_returns")
      .update({
        return_courier: nextCourier,
        return_tracking_number: nextTracking,
        return_receipt_url: nextReceipt,
        updated_at: now,
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (!error && data) {
      return { ...data, storage_source: "order_returns" };
    }

    if (!isMissingColumnError(error) && !isMissingTableError(error)) {
      throw new Error(
        error?.message || "Gagal menyimpan nomor resi pengembalian"
      );
    }

    // Fallback when order_returns table exists without the new return shipping columns
    const shortId = existing.order_id.slice(-8).toUpperCase();
    const subject = `${RETURN_SHIPPING_SUBJECT_PREFIX} #${shortId}`;
    const payload = JSON.stringify({
      type: "order_return_shipping",
      return_id: existing.id,
      order_id: existing.order_id,
      return_courier: nextCourier,
      return_tracking_number: nextTracking,
      return_receipt_url: nextReceipt,
      updated_at: now,
    });

    const { data: existingFallback } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("subject", subject)
      .order("created_at", { ascending: false })
      .limit(1);

    if (existingFallback?.[0]?.id) {
      const { error: fbUpdateErr } = await supabaseAdmin
        .from("contacts")
        .update({ message: payload })
        .eq("id", existingFallback[0].id);
      if (fbUpdateErr) throw new Error(fbUpdateErr.message);
    } else {
      const { error: fbInsertErr } = await supabaseAdmin.from("contacts").insert([
        {
          first_name: existing.customer_name || "Pelanggan",
          last_name: `#${shortId}`,
          subject,
          phone: existing.customer_phone || "",
          message: payload,
        },
      ]);
      if (fbInsertErr) throw new Error(fbInsertErr.message);
    }

    return {
      ...existing,
      return_courier: nextCourier,
      return_tracking_number: nextTracking,
      return_receipt_url: nextReceipt,
      updated_at: now,
    };
  }

  // Contacts-only fallback mode
  const updatedMessage = JSON.stringify({
    type: "order_return",
    order_id: existing.order_id,
    user_id: existing.user_id,
    customer_name: existing.customer_name,
    customer_phone: existing.customer_phone,
    reason: existing.reason,
    detail: existing.detail,
    proof_url: existing.proof_url,
    status: existing.status,
    admin_note: existing.admin_note,
    return_courier: nextCourier,
    return_tracking_number: nextTracking,
    return_receipt_url: nextReceipt,
    created_at: existing.created_at,
    updated_at: now,
  });

  const { data: updatedContact, error: updateContactError } = await supabaseAdmin
    .from("contacts")
    .update({ message: updatedMessage })
    .eq("id", existing.id)
    .select()
    .single();

  if (updateContactError || !updatedContact) {
    throw new Error(
      updateContactError?.message || "Gagal menyimpan nomor resi pengembalian"
    );
  }

  return (
    parseContactRowToReturn(updatedContact) || {
      ...existing,
      return_courier: nextCourier,
      return_tracking_number: nextTracking,
      return_receipt_url: nextReceipt,
      updated_at: now,
      storage_source: "contacts",
    }
  );
}

export async function deleteOrderReturn(id: string): Promise<void> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { data: existingRow } = await supabaseAdmin
    .from("order_returns")
    .select("order_id")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("order_returns")
    .delete()
    .eq("id", id);

  if (!error) {
    if (existingRow?.order_id) {
      const shortId = String(existingRow.order_id).slice(-8).toUpperCase();
      await supabaseAdmin
        .from("contacts")
        .delete()
        .eq("subject", `${RETURN_SHIPPING_SUBJECT_PREFIX} #${shortId}`);
    }
    return;
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const { error: contactError } = await supabaseAdmin
    .from("contacts")
    .delete()
    .eq("id", id);

  if (contactError) {
    throw new Error(contactError.message);
  }
}
