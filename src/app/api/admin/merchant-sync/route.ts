import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isSearchConsoleConfigured } from "@/lib/google-search-console";
import {
  getMerchantAccountId,
  getMerchantServiceAccountEmail,
  listMerchantDataSources,
  pickTargetApiDataSource,
  syncProductsToMerchantApi,
} from "@/lib/google-merchant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  const accountId = getMerchantAccountId();
  const serviceAccountEmail = getMerchantServiceAccountEmail();

  if (!isSearchConsoleConfigured()) {
    return NextResponse.json({
      configured: false,
      accountId,
      serviceAccountEmail,
      dataSources: [],
    });
  }

  try {
    const dataSources = await listMerchantDataSources();
    const selectedSource = pickTargetApiDataSource(dataSources);
    return NextResponse.json({
      configured: true,
      ready: Boolean(selectedSource),
      accountId,
      serviceAccountEmail,
      dataSources,
      selectedDataSourceId: selectedSource?.dataSourceId || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        configured: true,
        ready: false,
        accountId,
        serviceAccountEmail,
        dataSources: [],
        error: err.message || "Gagal menghubungi Google Merchant API",
        reason: err.reason || "",
        activationUrl: err.activationUrl || "",
      },
      { status: err.status === 401 || err.status === 403 ? err.status : 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isSearchConsoleConfigured()) {
    return NextResponse.json(
      { error: "Kredensial Google Service Account belum dikonfigurasi." },
      { status: 400 }
    );
  }

  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const dbClient = supabaseAdmin || supabase;
    const { data: products, error } = await dbClient
      .from("products")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result = await syncProductsToMerchantApi(
      products || [],
      typeof body?.dataSourceId === "string" ? body.dataSourceId : undefined,
      {
        storeCode: typeof body?.storeCode === "string" ? body.storeCode : undefined,
        excludeLocalListings:
          typeof body?.excludeLocalListings === "boolean"
            ? body.excludeLocalListings
            : undefined,
      }
    );

    return NextResponse.json({
      configured: true,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: err.message || "Gagal menyinkronkan produk ke Google Merchant API",
        reason: err.reason || "",
        activationUrl: err.activationUrl || "",
      },
      { status: err.status === 401 || err.status === 403 ? err.status : 500 }
    );
  }
}
