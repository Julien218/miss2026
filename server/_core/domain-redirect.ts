import type { Request, Response, NextFunction } from "express";
import { getPublicBaseUrl } from "../url-helpers";

function hostname(value: string) {
  return value.toLowerCase().split(":")[0];
}

export function domainRedirectMiddleware(req: Request, res: Response, next: NextFunction) {
  const host = hostname(req.get("host") || "");
  const official = new URL(getPublicBaseUrl()).hostname.toLowerCase();
  const isLocalhost = host === "localhost" || host === "127.0.0.1" || host === "::1";
  if (isLocalhost || !host) return next();

  // Le domaine Railway doit rester utilisable tant que le DNS et le certificat
  // du domaine officiel ne sont pas prêts. La canonicalisation ne s'active
  // qu'explicitement après validation du domaine personnalisé.
  const canonicalRedirectEnabled = process.env.CANONICAL_DOMAIN_REDIRECT_ENABLED === "true";

  // Ne jamais rediriger les API : les redirections cross-origin peuvent supprimer
  // Authorization et casser les webhooks/intégrations serveur-à-serveur.
  if (req.path.startsWith("/api/")) {
    if (host !== official) res.setHeader("X-Robots-Tag", "noindex, nofollow");
    return next();
  }

  // www ↔ sans www : l'autre variante du domaine officiel doit toujours rediriger,
  // sinon elle reçoit « noindex » et Google peut garder la mauvaise variante.
  const apex = official.replace(/^www\./, "");
  const isDomainVariant = host !== official && (host === apex || host === `www.${apex}`);

  const shouldCanonicalize =
    canonicalRedirectEnabled &&
    host !== official &&
    (isDomainVariant ||
      host.endsWith(".up.railway.app") ||
      host.endsWith(".manus.space") ||
      host.endsWith(".manus.computer"));

  if (shouldCanonicalize) {
    return res.redirect(301, `${getPublicBaseUrl()}${req.originalUrl}`);
  }

  if (host !== official) res.setHeader("X-Robots-Tag", "noindex, nofollow");
  return next();
}

export function addNoindexForNonOfficialDomains(req: Request, res: Response, next: NextFunction) {
  const host = hostname(req.get("host") || "");
  const official = new URL(getPublicBaseUrl()).hostname.toLowerCase();
  if (host && host !== official && host !== "localhost" && host !== "127.0.0.1") {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.locals.noindex = true;
  }
  next();
}
