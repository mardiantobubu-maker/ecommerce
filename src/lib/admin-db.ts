export interface AdminDbOptions {
  table?: string;
  action: "select" | "insert" | "update" | "upsert" | "delete" | "rpc";
  data?: any;
  columns?: string;
  orderBy?: { column: string; ascending?: boolean };
  limit?: number;
  match?: { column: string; value: any };
  inFilter?: { column: string; values: any[] };
  neqFilter?: { column: string; value: any };
  upsertOptions?: { onConflict?: string };
  rpcName?: string;
  rpcParams?: Record<string, any>;
}

export async function adminDb(options: AdminDbOptions): Promise<{ data: any; error: { message: string } | null }> {
  try {
    const res = await fetch("/api/admin/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(options),
    });
    const result = await res.json();
    if (!res.ok) {
      return { data: null, error: { message: result.error || "Terjadi kesalahan pada server" } };
    }
    return { data: result.data, error: null };
  } catch (err: any) {
    return { data: null, error: { message: err.message || "Gagal terhubung ke server" } };
  }
}

const PRODUCT_REVALIDATE_PATHS = [
  "/",
  "/seragamsekolah-details",
  "/seragamsekolah",
  "/shop-without-sidebar",
];

const BLOG_REVALIDATE_PATHS = [
  "/",
  "/blogs/seragamsekolah",
  "/blogs",
];

async function revalidatePaths(paths: string[]) {
  try {
    await Promise.all(
      paths.map((path) =>
        fetch("/api/revalidate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path }),
        })
      )
    );
  } catch (err) {
    console.error("Failed to revalidate cache:", err);
  }
}

/** Revalidate public storefront and product detail caches after an admin product mutation. */
export async function revalidateProductCaches() {
  await revalidatePaths(PRODUCT_REVALIDATE_PATHS);
}

/** Revalidate homepage and blog caches after an admin blog mutation. */
export async function revalidateBlogCaches() {
  await revalidatePaths(BLOG_REVALIDATE_PATHS);
}
