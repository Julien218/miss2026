import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { injectOGMetaIntoHTML, STATIC_PAGE_META, ogMetaMiddleware } from "./og-meta";

const template = fs.readFileSync(path.resolve(__dirname, "../../client/index.html"), "utf-8");

async function render(p: string) {
  const req: any = { path: p };
  const res: any = { locals: {} };
  await ogMetaMiddleware(req, res, () => {});
  return injectOGMetaIntoHTML(template, res.locals.ogMeta, res.locals.pageTitle, res.locals.pageDescription);
}
const count = (html: string, re: RegExp) => (html.match(re) || []).length;

describe("SEO par page servi dans le HTML", () => {
  it("chaque page publique a son titre, une seule description et un canonical vers elle-même", async () => {
    for (const p of ["/", ...Object.keys(STATIC_PAGE_META)]) {
      const html = await render(p);
      expect(count(html, /<link rel="canonical"/g)).toBe(1);
      expect(count(html, /<meta name="description"/g)).toBe(1);
      expect(count(html, /property="og:url"/g)).toBe(1);
      expect(html).toContain(`<link rel="canonical" href="https://missetmisterdour.be${p === "/" ? "/" : p}" />`);
      if (p !== "/") expect(html).toContain(`<title>${STATIC_PAGE_META[p].title.replace(/&/g, "&amp;").replace(/'/g, "&#039;")}</title>`);
      expect(html).toMatch(/<div id="root"><main><h1>/);
    }
  });

  it("suit PUBLIC_BASE_URL (www)", async () => {
    process.env.PUBLIC_BASE_URL = "https://www.missetmisterdour.be";
    const html = await render("/candidates");
    delete process.env.PUBLIC_BASE_URL;
    expect(html).toContain('<link rel="canonical" href="https://www.missetmisterdour.be/candidates" />');
    expect(html).not.toMatch(/https:\/\/missetmisterdour\.be/);
  });
});

import { domainRedirectMiddleware } from "./domain-redirect";
describe("redirection www ↔ sans www", () => {
  const run = (host: string, base: string) => {
    process.env.PUBLIC_BASE_URL = base;
    process.env.CANONICAL_DOMAIN_REDIRECT_ENABLED = "true";
    let redirected: string | null = null; let nexted = false;
    const req: any = { get: () => host, path: "/about", originalUrl: "/about" };
    const res: any = { redirect: (_c: number, u: string) => { redirected = u; }, setHeader: () => {} };
    domainRedirectMiddleware(req, res, () => { nexted = true; });
    delete process.env.PUBLIC_BASE_URL; delete process.env.CANONICAL_DOMAIN_REDIRECT_ENABLED;
    return { redirected, nexted };
  };
  it("sans www → www quand le domaine officiel est www", () => {
    expect(run("missetmisterdour.be", "https://www.missetmisterdour.be").redirected).toBe("https://www.missetmisterdour.be/about");
  });
  it("www → sans www quand le domaine officiel est sans www", () => {
    expect(run("www.missetmisterdour.be", "https://missetmisterdour.be").redirected).toBe("https://missetmisterdour.be/about");
  });
  it("domaine officiel : pas de redirection", () => {
    expect(run("www.missetmisterdour.be", "https://www.missetmisterdour.be").nexted).toBe(true);
  });
});
