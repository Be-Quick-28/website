import { describe, expect, it, vi } from "vitest";
import demoAuth, { config, isAuthorized, isPublicAsset, launchStatus, isStudioPreview, parseBasicAuth, resetStatusCache, TEASER_PATH } from "../netlify/edge-functions/demo-auth";

const PASSWORD = "geheim-wachtwoord";
const basic = (user: string, password: string) => `Basic ${btoa(`${user}:${password}`)}`;
const request = (authorization?: string) =>
  new Request("https://www.bequick28.nl/", authorization ? { headers: { Authorization: authorization } } : {});
const contextReturning = (body = "demo") => ({
  next: vi.fn(async () => new Response(body, { status: 200 })),
  rewrite: vi.fn(async () => new Response("tussenpagina", { status: 200 })),
});
const sanityStatus = (open: boolean | null, ok = true, tussenpagina = true) =>
  vi.fn(async () => new Response(JSON.stringify({ result: open === null ? null : { open, tussenpagina } }), { status: ok ? 200 : 500 }));

const studioFrame = (referer: string, dest = "iframe") =>
  new Request("https://www.bequick28.nl/pagina.html?bericht=voorbeeld&voorbeeld=1", {
    headers: { "Sec-Fetch-Dest": dest, Referer: referer },
  });

describe("demo-auth", () => {
  it("laat opmaak, scripts en beelden zonder inlog door", () => {
    expect(isPublicAsset(new URL("https://www.bequick28.nl/v27.css?v=3"))).toBe(true);
    expect(isPublicAsset(new URL("https://www.bequick28.nl/pagina.js"))).toBe(true);
    expect(isPublicAsset(new URL("https://www.bequick28.nl/media/logo.PNG"))).toBe(true);
    expect(isPublicAsset(new URL("https://www.bequick28.nl/"))).toBe(false);
    expect(isPublicAsset(new URL("https://www.bequick28.nl/pagina.html"))).toBe(false);
  });

  it("herkent alleen een iframe vanuit de Studio als voorbeeld", () => {
    expect(isStudioPreview(studioFrame("https://bequick28.sanity.studio/"))).toBe(true);
    expect(isStudioPreview(studioFrame("https://bequick28.sanity.studio/structure/nieuws"))).toBe(true);
    expect(isStudioPreview(studioFrame("https://bequick28.sanity.studio/", "document"))).toBe(false);
    expect(isStudioPreview(studioFrame("https://bequick28.sanity.studio.evil.nl/"))).toBe(false);
    expect(isStudioPreview(studioFrame("geen-url"))).toBe(false);
    expect(isStudioPreview(request())).toBe(false);
  });

  it("dekt de hele demomap af, ook zonder slash", () => {
    expect(config).toEqual({ path: "/*", excludedPath: ["/.netlify/*"] });
  });

  it("leest gebruikersnaam en wachtwoord uit een Basic-header", () => {
    expect(parseBasicAuth(basic("webmaster", "a:b"))).toEqual({ user: "webmaster", password: "a:b" });
  });

  it("weigert ontbrekende of kapotte headers", () => {
    expect(parseBasicAuth(null)).toBeNull();
    expect(parseBasicAuth("Bearer abc")).toBeNull();
    expect(parseBasicAuth("Basic !!!")).toBeNull();
  });

  it("accepteert alleen webmaster met het juiste wachtwoord", () => {
    expect(isAuthorized(basic("webmaster", PASSWORD), PASSWORD)).toBe(true);
    expect(isAuthorized(basic("webmaster", "fout"), PASSWORD)).toBe(false);
    expect(isAuthorized(basic("peter", PASSWORD), PASSWORD)).toBe(false);
  });

  it("weigert alles als er geen wachtwoord is ingesteld", () => {
    expect(isAuthorized(basic("webmaster", ""), undefined)).toBe(false);
    expect(isAuthorized(basic("webmaster", ""), "")).toBe(false);
  });

  it("geeft 503 en serveert niets zonder ingesteld wachtwoord", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const context = contextReturning();
    const response = await demoAuth(request(basic("webmaster", PASSWORD)), context);
    expect(response.status).toBe(503);
    expect(context.next).not.toHaveBeenCalled();
  });

  describe("met ingesteld wachtwoord", () => {
    const withEnv = async (fn: () => Promise<void>, open: boolean | null = false, tussenpagina = true) => {
      vi.stubGlobal("Netlify", { env: { get: (name: string) => (name === "DEMO_BEQUICK_PASSWORD" ? PASSWORD : undefined) } });
      vi.stubGlobal("fetch", sanityStatus(open, true, tussenpagina));
      resetStatusCache();
      try {
        await fn();
      } finally {
        vi.unstubAllGlobals();
      }
    };

    it("geeft 401 met inlogvraag als iemand op Inloggen klikt", () =>
      withEnv(async () => {
        const context = contextReturning();
        const response = await demoAuth(new Request("https://www.bequick28.nl/?login"), context);
        expect(response.status).toBe(401);
        expect(response.headers.get("WWW-Authenticate")).toContain("Basic");
        expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
        expect(context.next).not.toHaveBeenCalled();
      }));

    it("serveert de demo met noindex en zonder gedeelde cache bij geldige inlog", () =>
      withEnv(async () => {
        const context = contextReturning("pagina");
        const response = await demoAuth(request(basic("webmaster", PASSWORD)), context);
        expect(response.status).toBe(200);
        expect(await response.text()).toBe("pagina");
        expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
        expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      }));

    it("serveert het Studio-voorbeeld zonder inlog", () =>
      withEnv(async () => {
        const context = contextReturning("voorbeeld");
        const response = await demoAuth(studioFrame("https://bequick28.sanity.studio/"), context);
        expect(response.status).toBe(200);
        expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
      }));

    it("serveert bestanden zonder inlog maar pagina's niet", () =>
      withEnv(async () => {
        const asset = await demoAuth(new Request("https://www.bequick28.nl/pagina.js?v=7"), contextReturning());
        expect(asset.status).toBe(200);
        const context = contextReturning();
        const page = await demoAuth(new Request("https://www.bequick28.nl/pagina.html"), context);
        expect(await page.text()).toBe("tussenpagina");
        expect(context.next).not.toHaveBeenCalled();
      }));

    it("toont bezoekers zonder inlog de tussenpagina zolang de site dicht is", () =>
      withEnv(async () => {
        const context = contextReturning();
        const response = await demoAuth(request(), context);
        expect(response.status).toBe(200);
        expect(context.rewrite).toHaveBeenCalledWith(TEASER_PATH);
        expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
        expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      }));

    it("serveert de tussenpagina zelf zonder inlog", () =>
      withEnv(async () => {
        const context = contextReturning("teaser");
        const response = await demoAuth(new Request(`https://www.bequick28.nl${TEASER_PATH}`), context);
        expect(await response.text()).toBe("teaser");
      }));

    it("laat iedereen de site zien als de schakelaar in de Studio aan staat", () =>
      withEnv(async () => {
        const context = contextReturning("site");
        const response = await demoAuth(request(), context);
        expect(await response.text()).toBe("site");
        expect(context.rewrite).not.toHaveBeenCalled();
      }, true));

    it("vraagt om het wachtwoord als de tussenpagina uit staat", () =>
      withEnv(async () => {
        const context = contextReturning();
        const response = await demoAuth(request(), context);
        expect(response.status).toBe(401);
        expect(context.rewrite).not.toHaveBeenCalled();
      }, false, false));

    it("houdt de site dicht en vraagt het wachtwoord als de schakelaars ontbreken", () =>
      withEnv(async () => {
        const context = contextReturning();
        const response = await demoAuth(request(), context);
        expect(response.status).toBe(401);
        expect(context.next).not.toHaveBeenCalled();
      }, null));
  });

  describe("schakelaar uit Sanity", () => {
    it("houdt de site dicht als Sanity niet bereikbaar is", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      resetStatusCache();
      expect(await launchStatus(0, sanityStatus(true, false))).toEqual({ open: false, teaser: false });
      resetStatusCache();
      expect(await launchStatus(0, vi.fn(async () => { throw new Error("netwerk"); }))).toEqual({ open: false, teaser: false });
    });

    it("vraagt de status hooguit eens per 15 seconden op", async () => {
      resetStatusCache();
      const fetcher = sanityStatus(true);
      expect((await launchStatus(1000, fetcher)).open).toBe(true);
      expect((await launchStatus(5000, fetcher)).open).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(1);
      await launchStatus(1000 + 16000, fetcher);
      expect(fetcher).toHaveBeenCalledTimes(2);
    });
  });
});
