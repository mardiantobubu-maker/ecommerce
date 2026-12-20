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
  created_at: string;
  updated_at: string;
  storage_source?: "order_returns" | "contacts";
}

export const RETURN_CONTACT_SUBJECT_PREFIX = "[KOMPLAIN_RETURN]";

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
      created_at: parsed.created_at || row.created_at,
      updated_at: parsed.updated_at || row.created_at,
      storage_source: "contacts",
    };
  } catch {
    return null;
  }
};

export async function listOrderReturns(): Promise<OrderReturnRecord[]> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { data, error } = await supabaseAdmin
    .from("order_returns")
    .select("*")
    .order("created_at", { ascending: false });

  if (!error) {
    return (data || []).map((row: any) => ({
      ...row,
      storage_source: "order_returns" as const,
    }));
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
    return data?.[0] ? { ...data[0], storage_source: "order_returns" } : null;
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
    return (data || []).map((row: any) => ({
      ...row,
      storage_source: "order_returns" as const,
    }));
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
    return { ...data, storage_source: "order_returns" };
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

export async function deleteOrderReturn(id: string): Promise<void> {
  if (!supabaseAdmin) throw new Error("Supabase Admin not configured");

  const { error } = await supabaseAdmin
    .from("order_returns")
    .delete()
    .eq("id", id);

  if (!error) return;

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
