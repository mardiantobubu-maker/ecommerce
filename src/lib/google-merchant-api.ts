import { domain } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";
import { buildProductSeoDetails } from "@/lib/product-seo";
import { getProductAbsoluteUrl } from "@/lib/product-url";
import {
  getGoogleAccessToken,
  getSearchConsoleCredentials,
} from "@/lib/google-search-console";
import {
  mapGoogleProductCategory,
  mapMerchantAgeGroup,
  mapMerchantGender,
  toAbsoluteSiteUrl,
} from "@/lib/merchant-xml";
import { KODI_SIZE, calculateKodiPrice } from "@/utils/kodiPricing";

const DEFAULT_MERCHANT_ACCOUNT_ID = "5924154801";
const MERCHANT_API_SCOPE = "https://www.googleapis.com/auth/content";

export interface MerchantDataSourceInfo {
  name: string;
  dataSourceId: string;
  displayName: string;
  input: string;
  contentLanguage: string;
  feedLabel: string;
  countries: string[];
  isPrimaryApi: boolean;
}

export function getMerchantAccountId(): string {
  return (
    process.env.GOOGLE_MERCHANT_ACCOUNT_ID?.trim() || DEFAULT_MERCHANT_ACCOUNT_ID
  );
}

export function getMerchantServiceAccountEmail(): string | null {
  return getSearchConsoleCredentials()?.clientEmail || null;
}

function parseGoogleApiError(rawBody: string, fallback: string) {
  try {
    const parsed = JSON.parse(rawBody);
    const err = parsed?.error || {};
    const message = String(err.message || fallback);
    const reason = String(
      err.details?.find((d: any) => d?.reason)?.reason || ""
    );
    const activationUrl = String(
      err.details?.find((d: any) => d?.metadata?.activationUrl)?.metadata
        ?.activationUrl || ""
    );
    return { message, reason, activationUrl };
  } catch {
    return { message: rawBody || fallback, reason: "", activationUrl: "" };
  }
}

export async function listMerchantDataSources(): Promise<
  MerchantDataSourceInfo[]
> {
  const accountId = getMerchantAccountId();
  const { token } = await getGoogleAccessToken([MERCHANT_API_SCOPE]);

  const res = await fetch(
    `https://merchantapi.googleapis.com/datasources/v1/accounts/${encodeURIComponent(accountId)}/dataSources`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );

  const rawText = await res.text();
  if (!res.ok) {
    const parsed = parseGoogleApiError(
      rawText,
      `Google Merchant API error (${res.status})`
    );
    const err = new Error(parsed.message) as Error & {
      status?: number;
      reason?: string;
      activationUrl?: string;
    };
    err.status = res.status;
    err.reason = parsed.reason;
    err.activationUrl = parsed.activationUrl;
    throw err;
  }

  const json = rawText ? JSON.parse(rawText) : {};
  const list = Array.isArray(json.dataSources) ? json.dataSources : [];

  return list.map((ds: any) => {
    const primary = ds.primaryProductDataSource || null;
    const isPrimaryApi = ds.input === "API" && Boolean(primary);
    return {
      name: String(ds.name || ""),
      dataSourceId: String(ds.dataSourceId || String(ds.name || "").split("/").pop() || ""),
      displayName: String(ds.displayName || ds.dataSourceId || ""),
      input: String(ds.input || ""),
      contentLanguage: String(primary?.contentLanguage || "id"),
      feedLabel: String(primary?.feedLabel || "ID"),
      countries: Array.isArray(primary?.countries) ? primary.countries : ["ID"],
      isPrimaryApi,
    };
  });
}

export function pickTargetApiDataSource(
  dataSources: MerchantDataSourceInfo[],
  requestedId?: string
): MerchantDataSourceInfo | null {
  const apiSources = dataSources.filter((ds) => ds.isPrimaryApi);
  if (apiSources.length === 0) return null;

  const preferred =
    requestedId?.trim() || process.env.GOOGLE_MERCHANT_DATA_SOURCE_ID?.trim();
  if (preferred) {
    const matched = apiSources.find(
      (ds) =>
        ds.dataSourceId === preferred ||
        ds.name === preferred ||
        ds.displayName.toLowerCase() === preferred.toLowerCase()
    );
    if (matched) return matched;
  }

  return (
    apiSources.find(
      (ds) => ds.displayName.toLowerCase() === "seragamgrosir-products"
    ) ||
    apiSources.find((ds) =>
      ds.displayName.toLowerCase().includes("seragam")
    ) ||
    apiSources[0]
  );
}

export function buildMerchantProductInput(
  rawProduct: any,
  dataSource: Pick<MerchantDataSourceInfo, "contentLanguage" | "feedLabel">
) {
  const product = normalizeProduct(rawProduct);
  if (!product || !product.id || !product.title) return null;

  const imageLink = toAbsoluteSiteUrl(
    product.image_url || product.imgs?.previews?.[0]
  );
  if (!imageLink) return null;

  const effectiveUnitPrice = Number(
    product.discountedPrice || product.price || 0
  );
  const normalUnitPrice = Number(product.price || effectiveUnitPrice || 0);
  if (effectiveUnitPrice <= 0 || normalUnitPrice <= 0) return null;

  const effectiveKodiPrice = calculateKodiPrice(effectiveUnitPrice);
  const normalKodiPrice = calculateKodiPrice(normalUnitPrice);
  const hasSale = effectiveKodiPrice < normalKodiPrice;

  const seoDetails = buildProductSeoDetails(product);
  const additionalImageLinks: string[] = Array.isArray(product.imgs?.previews)
    ? product.imgs.previews
        .map((img: unknown) => toAbsoluteSiteUrl(img))
        .filter((img: string) => Boolean(img) && img !== imageLink)
        .slice(0, 5)
    : [];

  const color =
    Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors.slice(0, 3).join("/")
      : undefined;

  const size =
    Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes.slice(0, 5).map((s: unknown) => String(s)).join(", ")
      : undefined;

  const genderMap: Record<"male" | "female" | "unisex", string> = {
    male: "MALE",
    female: "FEMALE",
    unisex: "UNISEX",
  };
  const ageGroupMap: Record<"kids" | "adult", string> = {
    kids: "KIDS",
    adult: "ADULT",
  };

  return {
    offerId: `SRG-${product.id}`,
    contentLanguage: dataSource.contentLanguage || "id",
    feedLabel: dataSource.feedLabel || "ID",
    productAttributes: {
      title: product.title,
      description: seoDetails.schemaDescription,
      link: getProductAbsoluteUrl(domain, product.id, product.title),
      imageLink,
      ...(additionalImageLinks.length > 0 ? { additionalImageLinks } : {}),
      availability:
        (Number(product.stock) || 0) > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
      condition: "NEW",
      price: {
        amountMicros: String(Math.round(normalKodiPrice * 1_000_000)),
        currencyCode: "IDR",
      },
      ...(hasSale
        ? {
            salePrice: {
              amountMicros: String(Math.round(effectiveKodiPrice * 1_000_000)),
              currencyCode: "IDR",
            },
          }
        : {}),
      brand: "Seragam Grosir",
      mpn: `SRG-${product.id}`,
      multipack: String(KODI_SIZE),
      identifierExists: false,
      googleProductCategory: mapGoogleProductCategory(
        product.title,
        product.category || ""
      ),
      productTypes: [product.category || "Seragam Sekolah"],
      gender: genderMap[mapMerchantGender(product.gender)],
      ageGroup: ageGroupMap[mapMerchantAgeGroup(product.title, product.category || "")],
      ...(color ? { color } : {}),
      ...(size ? { size } : {}),
      shipping: [
        {
          country: "ID",
          service: "Reguler",
          price: {
            amountMicros: "0",
            currencyCode: "IDR",
          },
        },
      ],
    },
  };
}

export function buildMerchantProductInputWithOptions(
  rawProduct: any,
  dataSource: Pick<MerchantDataSourceInfo, "contentLanguage" | "feedLabel">,
  options?: { excludeLocalListings?: boolean }
) {
  const base = buildMerchantProductInput(rawProduct, dataSource);
  if (!base) return null;
  if (options?.excludeLocalListings) {
    return {
      ...base,
      productAttributes: {
        ...base.productAttributes,
        excludedDestinations: ["FREE_LOCAL_LISTINGS", "LOCAL_INVENTORY_ADS"],
      },
    };
  }
  return base;
}

export async function syncProductsToMerchantApi(
  rawProducts: any[],
  requestedDataSourceId?: string,
  options?: { storeCode?: string; excludeLocalListings?: boolean }
) {
  const accountId = getMerchantAccountId();
  const [{ token }, dataSources] = await Promise.all([
    getGoogleAccessToken([MERCHANT_API_SCOPE]),
    listMerchantDataSources(),
  ]);

  const targetSource = pickTargetApiDataSource(dataSources, requestedDataSourceId);
  if (!targetSource) {
    throw new Error(
      "Sumber data tipe Merchant API belum ditemukan di akun Merchant Center Anda."
    );
  }

  const trimmedStoreCode =
    options?.storeCode?.trim() || process.env.MERCHANT_STORE_CODE?.trim() || "";
  const shouldExcludeLocal =
    options?.excludeLocalListings !== undefined
      ? options.excludeLocalListings
      : !trimmedStoreCode;

  const endpoint = `https://merchantapi.googleapis.com/products/v1/accounts/${encodeURIComponent(
    accountId
  )}/productInputs:insert?dataSource=${encodeURIComponent(targetSource.name)}`;

  const entries = rawProducts
    .map((p) => {
      const payload = buildMerchantProductInputWithOptions(p, targetSource, {
        excludeLocalListings: shouldExcludeLocal,
      });
      return payload ? { raw: p, payload } : null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  let synced = 0;
  let failed = 0;
  let localSynced = 0;
  let localFailed = 0;
  const errors: Array<{ offerId: string; title: string; error: string }> = [];

  const batchSize = 5;
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async ({ raw, payload }) => {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        const bodyText = await res.text();
        if (!res.ok) {
          const parsed = parseGoogleApiError(
            bodyText,
            `HTTP ${res.status}`
          );
          return {
            ok: false as const,
            offerId: payload.offerId,
            title: payload.productAttributes.title,
            error: parsed.message,
          };
        }

        if (trimmedStoreCode) {
          const unitStock = Math.max(0, Number(raw?.stock || 0));
          const quantity =
            unitStock >= KODI_SIZE
              ? Math.floor(unitStock / KODI_SIZE)
              : unitStock > 0
                ? 1
                : 0;
          const productResourceId = `${targetSource.contentLanguage || "id"}~${
            targetSource.feedLabel || "ID"
          }~${payload.offerId}`;
          const localRes = await fetch(
            `https://merchantapi.googleapis.com/inventories/v1/accounts/${encodeURIComponent(
              accountId
            )}/products/${encodeURIComponent(
              productResourceId
            )}/localInventories:insert`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                storeCode: trimmedStoreCode,
                availability: payload.productAttributes.availability,
                quantity: String(quantity),
                price:
                  payload.productAttributes.salePrice ||
                  payload.productAttributes.price,
              }),
            }
          );
          if (localRes.ok) {
            localSynced++;
          } else {
            localFailed++;
          }
        }

        return {
          ok: true as const,
          offerId: payload.offerId,
          title: payload.productAttributes.title,
        };
      })
    );

    for (const r of batchResults) {
      if (r.ok) {
        synced++;
      } else {
        failed++;
        errors.push({ offerId: r.offerId, title: r.title, error: r.error });
      }
    }
  }

  return {
    accountId,
    dataSource: targetSource,
    total: entries.length,
    synced,
    failed,
    localSynced,
    localFailed,
    excludeLocalListings: shouldExcludeLocal,
    storeCode: trimmedStoreCode || null,
    errors,
  };
}

export async function syncSingleProductToMerchantApiIfConfigured(
  rawProduct: any
): Promise<void> {
  if (!getSearchConsoleCredentials() || !rawProduct?.id) return;
  try {
    await syncProductsToMerchantApi([rawProduct]);
  } catch {
    // Non-blocking: kegagalan sync Merchant API tidak boleh menggagalkan simpan produk di Admin
  }
}

export async function deleteProductFromMerchantApiIfConfigured(
  productId: string | number
): Promise<void> {
  if (!getSearchConsoleCredentials() || !productId) return;
  try {
    const accountId = getMerchantAccountId();
    const [{ token }, dataSources] = await Promise.all([
      getGoogleAccessToken([MERCHANT_API_SCOPE]),
      listMerchantDataSources(),
    ]);
    const targetSource = pickTargetApiDataSource(dataSources);
    if (!targetSource) return;

    const productInputId = `${targetSource.contentLanguage || "id"}~${
      targetSource.feedLabel || "ID"
    }~SRG-${productId}`;

    await fetch(
      `https://merchantapi.googleapis.com/products/v1/accounts/${encodeURIComponent(
        accountId
      )}/productInputs/${encodeURIComponent(
        productInputId
      )}?dataSource=${encodeURIComponent(targetSource.name)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  } catch {
    // Non-blocking
  }
}
