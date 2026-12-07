import crypto from "crypto";
import { domain } from "@/lib/seo";

const DEFAULT_SITE_URL = "sc-domain:seragamgrosir.com";
const DEFAULT_SITEMAP_URL = `${domain}/sitemap.xml`;

interface ServiceAccountCredentials {
  clientEmail: string;
  privateKey: string;
  siteUrl: string;
}

function cleanEnvValue(value?: string): string {
  if (!value) return "";
  return value.trim().replace(/^["']+|["']+$/g, "").trim();
}

function normalizePrivateKey(raw: string): string {
  let key = cleanEnvValue(raw)
    .replace(/\\\\n/g, "\n")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n");

  const headerMatch = key.match(/-----BEGIN ([A-Z0-9 ]+)-----/);
  const footerMatch = key.match(/-----END ([A-Z0-9 ]+)-----/);
  const label = headerMatch?.[1] || footerMatch?.[1] || "PRIVATE KEY";

  const body = key
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, "")
    .replace(/-----END [A-Z0-9 ]+-----/g, "")
    .replace(/[^A-Za-z0-9+/=]/g, "");

  const chunked = body.match(/.{1,64}/g)?.join("\n") || body;
  return `-----BEGIN ${label}-----\n${chunked}\n-----END ${label}-----\n`;
}

function getKeyDiagnostics(raw: string) {
  const cleaned = cleanEnvValue(raw);
  const body = cleaned
    .replace(/\\\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, "")
    .replace(/-----END [A-Z0-9 ]+-----/g, "")
    .replace(/[^A-Za-z0-9+/=]/g, "");
  return {
    hasBeginHeader: cleaned.includes("BEGIN") && cleaned.includes("PRIVATE KEY"),
    hasEndFooter: cleaned.includes("END") && cleaned.includes("PRIVATE KEY"),
    rawLength: raw.length,
    bodyLength: body.length,
    mod4: body.length % 4,
  };
}

export function getSearchConsoleCredentials(): ServiceAccountCredentials | null {
  const siteUrl = cleanEnvValue(process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL) || DEFAULT_SITE_URL;

  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: cleanEnvValue(parsed.client_email),
          privateKey: normalizePrivateKey(String(parsed.private_key)),
          siteUrl,
        };
      }
    } catch {
      // Fall back to separate env vars if JSON parsing fails
    }
  }

  const clientEmail = cleanEnvValue(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL);
  const rawPrivateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!clientEmail || !rawPrivateKey) {
    return null;
  }

  return {
    clientEmail,
    privateKey: normalizePrivateKey(rawPrivateKey),
    siteUrl,
  };
}

export function isSearchConsoleConfigured(): boolean {
  return Boolean(getSearchConsoleCredentials());
}

export async function pingSitemapIfConfigured(): Promise<void> {
  if (!isSearchConsoleConfigured()) return;
  try {
    await submitSitemapToSearchConsole();
  } catch {
    // Non-blocking: kegagalan ping Search Console tidak boleh menggagalkan simpan data
  }
}

export async function getGoogleAccessToken(scopes: string[]): Promise<{
  token: string;
  siteUrl: string;
}> {
  const creds = getSearchConsoleCredentials();
  if (!creds) {
    throw new Error(
      "Kredensial Google Search Console belum dikonfigurasi di environment variables."
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  ).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: scopes.join(" "),
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  ).toString("base64url");

  let signature: string;
  try {
    const sign = crypto.createSign("RSA-SHA256");
    sign.update(`${header}.${claim}`);
    signature = sign.sign(creds.privateKey, "base64url");
  } catch (err: any) {
    const diag = getKeyDiagnostics(
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || ""
    );
    throw new Error(
      `Format GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY tidak valid (${err?.message}). Detail: header=${diag.hasBeginHeader}, footer=${diag.hasEndFooter}, bodyLen=${diag.bodyLength}, mod4=${diag.mod4}`
    );
  }
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Gagal mendapatkan token Google OAuth."
    );
  }

  return { token: data.access_token, siteUrl: creds.siteUrl };
}

export async function getSearchConsoleSitemaps() {
  const { token, siteUrl } = await getGoogleAccessToken([
    "https://www.googleapis.com/auth/webmasters.readonly",
  ]);

  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/sitemaps`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Gagal mengambil daftar sitemap.");
  }

  return {
    siteUrl,
    sitemaps: data.sitemap || [],
  };
}

export async function submitSitemapToSearchConsole(sitemapUrl = DEFAULT_SITEMAP_URL) {
  const { token, siteUrl } = await getGoogleAccessToken([
    "https://www.googleapis.com/auth/webmasters",
  ]);

  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
    siteUrl
  )}/sitemaps/${encodeURIComponent(sitemapUrl)}`;

  const res = await fetch(endpoint, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error?.message || `Gagal submit sitemap (${res.status}).`);
  }

  return {
    success: true,
    siteUrl,
    sitemapUrl,
  };
}

export async function inspectUrlInSearchConsole(inspectionUrl: string) {
  const { token, siteUrl } = await getGoogleAccessToken([
    "https://www.googleapis.com/auth/webmasters.readonly",
  ]);

  const res = await fetch(
    "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inspectionUrl,
        siteUrl,
      }),
      cache: "no-store",
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Gagal memeriksa status URL di Search Console.");
  }

  return data.inspectionResult;
}

export async function getSearchConsoleAnalytics(days = 28) {
  const { token, siteUrl } = await getGoogleAccessToken([
    "https://www.googleapis.com/auth/webmasters.readonly",
  ]);

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - days);

  const formatDate = (d: Date) => d.toISOString().split("T")[0];
  const baseEndpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
    siteUrl
  )}/searchAnalytics/query`;

  const [pagesRes, queriesRes] = await Promise.all([
    fetch(baseEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
        dimensions: ["page"],
        rowLimit: 15,
      }),
      cache: "no-store",
    }),
    fetch(baseEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
        dimensions: ["query"],
        rowLimit: 15,
      }),
      cache: "no-store",
    }),
  ]);

  const [pagesData, queriesData] = await Promise.all([
    pagesRes.json(),
    queriesRes.json(),
  ]);

  if (!pagesRes.ok) {
    throw new Error(pagesData.error?.message || "Gagal mengambil statistik halaman.");
  }

  const pages = pagesData.rows || [];
  const queries = queriesRes.ok ? queriesData.rows || [] : [];

  const totals = pages.reduce(
    (acc: { clicks: number; impressions: number }, row: any) => ({
      clicks: acc.clicks + Number(row.clicks || 0),
      impressions: acc.impressions + Number(row.impressions || 0),
    }),
    { clicks: 0, impressions: 0 }
  );

  return {
    siteUrl,
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
    totals,
    pages,
    queries,
  };
}
