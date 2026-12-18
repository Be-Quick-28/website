const REALM = "Inside AI demo";
const DEMO_USER = "webmaster";
const PASSWORD_ENV = "DEMO_BEQUICK_PASSWORD";
const STUDIO_ORIGINS = ["https://bequick28.sanity.studio"];
const PUBLIC_ASSET = /\.(css|js|jpe?g|png|svg|webp|gif|ico|woff2?|mp4|webm)$/i;
export const TEASER_PATH = "/demo/bequick/binnenkort.html";
const STATUS_URL =
  "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production?perspective=published&query=" +
  encodeURIComponent('*[_id == "voorpagina"][0].lancering{open, tussenpagina}');
const STATUS_TTL_MS = 15000;

type EnvReader = { get(name: string): string | undefined };
type EdgeContext = { next(): Promise<Response>; rewrite?(url: string): Promise<Response> };
type Fetcher = (url: string) => Promise<Response>;

type LaunchStatus = { open: boolean; teaser: boolean };
const CLOSED: LaunchStatus = { open: false, teaser: false };
let status: (LaunchStatus & { at: number }) | null = null;

export function resetStatusCache() {
  status = null;
}

export async function launchStatus(now = Date.now(), fetcher: Fetcher = (url) => fetch(url)): Promise<LaunchStatus> {
  if (status && now - status.at < STATUS_TTL_MS) return { open: status.open, teaser: status.teaser };
  let result = CLOSED;
  try {
    const response = await fetcher(STATUS_URL);
    if (!response.ok) throw new Error(`Sanity ${response.status}`);
    const data = (await response.json()).result ?? {};
    result = { open: data.open === true, teaser: data.tussenpagina === true };
  } catch (error) {
    console.error("[demo-auth] status lancering niet opgehaald; site blijft dicht", error);
  }
  status = { ...result, at: now };
  return result;
}

function readEnv(name: string): string | undefined {
  return typeof Netlify === "undefined" ? undefined : Netlify.env.get(name);
}

function safeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function parseBasicAuth(header: string | null): { user: string; password: string } | null {
  if (!header || !header.startsWith("Basic ")) return null;
  let decoded: string;
  try {
    decoded = atob(header.slice("Basic ".length).trim());
  } catch {
    return null;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;
  return { user: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

export function isAuthorized(header: string | null, expectedPassword: string | undefined): boolean {
  if (!expectedPassword) return false;
  const credentials = parseBasicAuth(header);
  if (!credentials) return false;
  const isUserValid = safeEqual(credentials.user, DEMO_USER);
  const isPasswordValid = safeEqual(credentials.password, expectedPassword);
  return isUserValid && isPasswordValid;
}

export function isPublicAsset(url: URL): boolean {
  return PUBLIC_ASSET.test(url.pathname);
}

function originOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isStudioPreview(request: Request): boolean {
  if (request.headers.get("Sec-Fetch-Dest") !== "iframe") return false;
  const origin = originOf(request.headers.get("Referer"));
  return origin !== null && STUDIO_ORIGINS.includes(origin);
}

const PRIVATE_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "private, no-store",
};

export function unauthorizedResponse(): Response {
  return new Response("Deze demo is afgeschermd.", {
    status: 401,
    headers: {
      ...PRIVATE_HEADERS,
      "WWW-Authenticate": `Basic realm="${REALM}", charset="UTF-8"`,
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export function misconfiguredResponse(): Response {
  return new Response("Demo tijdelijk niet beschikbaar.", {
    status: 503,
    headers: { ...PRIVATE_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export default async function demoAuth(request: Request, context: EdgeContext): Promise<Response> {
  const expectedPassword = readEnv(PASSWORD_ENV);
  if (!expectedPassword) {
    console.error(`[demo-auth] ${PASSWORD_ENV} ontbreekt; toegang geweigerd`);
    return misconfiguredResponse();
  }
  const url = new URL(request.url);
  const isFree = isPublicAsset(url) || isStudioPreview(request) || url.pathname === TEASER_PATH;
  if (isFree || isAuthorized(request.headers.get("Authorization"), expectedPassword)) return withPrivateHeaders(await context.next());
  const launch = await launchStatus();
  if (launch.open) return context.next();
  if (!launch.teaser || url.searchParams.has("login")) return unauthorizedResponse();
  const teaser = context.rewrite ? await context.rewrite(TEASER_PATH) : await fetch(new URL(TEASER_PATH, url));
  return withPrivateHeaders(teaser, 200);
}

function withPrivateHeaders(response: Response, statusCode = response.status): Response {
  const headers = new Headers(response.headers);
  Object.entries(PRIVATE_HEADERS).forEach(([name, value]) => headers.set(name, value));
  return new Response(response.body, { status: statusCode, statusText: statusCode === response.status ? response.statusText : "OK", headers });
}

export const config = { path: ["/demo/bequick", "/demo/bequick/*"] };
