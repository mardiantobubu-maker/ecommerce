export interface BookingDpOrderLike {
  is_booking?: boolean | null;
  dp_option?: string | null;
  dp_amount?: number | string | null;
  total_amount?: number | string | null;
  booking_period?: string | null;
  status?: string | null;
  payment_proof?: string | null;
  notes?: string | null;
}

export interface BookingDpState {
  isDpBooking: boolean;
  isPartialDp: boolean;
  dpAmount: number;
  remainingAmount: number;
  dpPercentLabel: string;
  isDpPaid: boolean;
  settlementProofUrl: string | null;
  dueDate: Date | null;
  dueDateLong: string;
  dueDateShort: string;
  daysLeft: number | null;
  isNearDue: boolean;
  isForfeited: boolean;
}

import { normalizeImageSrc } from "@/lib/image-url";

const SETTLEMENT_MARKER_REGEX = /\[PELUNASAN:(https?:\/\/[^\]\s]+)\]/i;

/** Extracts the uploaded remaining-balance (pelunasan) proof URL stored in `orders.notes`. */
export function extractSettlementProofUrl(notes?: string | null): string | null {
  if (!notes) return null;
  const match = String(notes).match(SETTLEMENT_MARKER_REGEX);
  return match?.[1] ? normalizeImageSrc(match[1]) : null;
}

/** Removes the internal `[PELUNASAN:...]` marker from user-visible order notes. */
export function stripSettlementMarker(notes?: string | null): string {
  if (!notes) return "";
  return String(notes).replace(SETTLEMENT_MARKER_REGEX, "").trim();
}

/** Saves or replaces the `[PELUNASAN:url]` marker inside `orders.notes` while preserving existing notes. */
export function appendSettlementProofToNotes(
  notes: string | null | undefined,
  proofUrl: string
): string {
  const cleaned = stripSettlementMarker(notes);
  const marker = `[PELUNASAN:${proofUrl}]`;
  return cleaned ? `${cleaned}\n${marker}` : marker;
}

const ID_MONTH_MAP: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

const SETTLED_OR_SHIPPED_STATUSES = new Set([
  "shipping",
  "shipped",
  "delivered",
  "completed",
]);

const PAID_DP_STATUSES = new Set([
  "processing",
  "shipping",
  "shipped",
  "delivered",
  "completed",
]);

const ACTIVE_UNPAID_BALANCE_STATUSES = new Set([
  "pending",
  "on-hold",
  "processing",
]);

export const DP_POLICY_TITLE = "Ketentuan Pelunasan & DP";

export const DP_POLICY_SHORT =
  "Sisa pembayaran wajib dilunasi paling lambat pada tanggal jatuh tempo. Apabila melewati batas waktu tersebut tanpa pelunasan atau konfirmasi, pesanan dianggap batal secara otomatis dan DP yang telah dibayarkan dinyatakan hangus (tidak dapat dikembalikan) karena dana telah dialokasikan untuk produksi dan pengamanan stok.";

export const DP_FORFEITED_NOTICE =
  "Batas waktu pelunasan telah terlewati. Sesuai ketentuan pemesanan Pre-Order, pesanan ini dinyatakan melewati jatuh tempo dan DP yang telah dibayarkan hangus (tidak dapat dikembalikan).";

/** Parses the payment due date (end of target month, 23:59:59 WIB) from `booking_period`. */
export function parseBookingDueDate(
  bookingPeriod?: string | null
): Date | null {
  if (!bookingPeriod) return null;
  const match = String(bookingPeriod)
    .toLowerCase()
    .match(
      /(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/
    );
  if (!match) return null;

  const monthIndex = ID_MONTH_MAP[match[1]];
  const year = Number(match[2]);
  if (monthIndex === undefined || !Number.isFinite(year)) return null;

  // Last day of month at 23:59:59.999 WIB (UTC+7 = 16:59:59.999 UTC)
  return new Date(Date.UTC(year, monthIndex + 1, 0, 16, 59, 59, 999));
}

export function formatBookingDueDate(
  date: Date | null,
  style: "long" | "short" = "long"
): string {
  if (!date) return "";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: style,
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export function getBookingDpState(
  order?: BookingDpOrderLike | null,
  now: Date = new Date()
): BookingDpState {
  const dpAmount = Number(order?.dp_amount || 0);
  const totalAmount = Number(order?.total_amount || 0);
  const isPartialDp =
    Boolean(order?.is_booking) &&
    order?.dp_option !== "lunas" &&
    dpAmount > 0;
  const dpPercentLabel =
    order?.dp_option === "dp30"
      ? "30%"
      : order?.dp_option === "dp50"
      ? "50%"
      : "";
  const normalizedStatus = String(order?.status || "pending").toLowerCase();
  const isDpPaid =
    Boolean(order?.is_booking) &&
    (Boolean(order?.payment_proof) || PAID_DP_STATUSES.has(normalizedStatus));

  const dueDate = parseBookingDueDate(order?.booking_period);
  const dueDateLong = formatBookingDueDate(dueDate, "long");
  const dueDateShort = formatBookingDueDate(dueDate, "short");

  let daysLeft: number | null = null;
  if (dueDate) {
    daysLeft = Math.ceil((dueDate.getTime() - now.getTime()) / 86_400_000);
  }

  const settlementProofUrl = extractSettlementProofUrl(order?.notes);

  const isUnsettledActive =
    isPartialDp &&
    !settlementProofUrl &&
    !SETTLED_OR_SHIPPED_STATUSES.has(normalizedStatus) &&
    ACTIVE_UNPAID_BALANCE_STATUSES.has(normalizedStatus);

  const isForfeited = Boolean(
    isUnsettledActive && dueDate && now.getTime() > dueDate.getTime()
  );

  const isNearDue = Boolean(
    isUnsettledActive && !isForfeited && daysLeft !== null && daysLeft <= 7
  );

  return {
    isDpBooking: isPartialDp,
    isPartialDp,
    dpAmount,
    remainingAmount: Math.max(0, totalAmount - dpAmount),
    dpPercentLabel,
    isDpPaid,
    settlementProofUrl,
    dueDate,
    dueDateLong,
    dueDateShort,
    daysLeft,
    isNearDue,
    isForfeited,
  };
}
