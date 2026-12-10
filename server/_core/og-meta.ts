import type { Request, Response, NextFunction } from "express";
import { getArticleBySlug, getCandidateById } from "../db";
import { getCanonicalUrl, getCandidateUrl, getHomepageUrl, getPublicBaseUrl } from "../url-helpers";
import { generateShareAssetOGMeta, type ShareAsset } from "./share-meta";

const DEFAULT_IMAGE_PATH = "/logo/miss-mister-dour-logo-transparent.webp";
const defaultImage = () => `${getPublicBaseUrl()}${DEFAULT_IMAGE_PATH}`;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function baseMeta({ title, description, url, image = defaultImage(), type = "website" }: { title: string; description: string; url: string; image?: string; type?: string }) {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  const safeImage = escapeHtml(image);
  return `
    <meta name="description" content="${safeDescription}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${safeUrl}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${safeImage}" />
    <meta property="og:image:secure_url" content="${safeImage}" />
    <meta property="og:image:alt" content="${safeTitle}" />
    <meta property="og:site_name" content="Miss &amp; Mister Dour 2027" />
    <meta property="og:locale" content="fr_BE" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${safeImage}" />
  `;
}


// Pages publiques : titre + description servis dans le HTML (lisibles sans JavaScript).
export const STATIC_PAGE_META: Record<string, { title: string; description: string }> = {
  "/candidates": { title: "Les candidats — Miss & Mister Dour 2027", description: "Découvrez les candidates et candidats officiels de Miss & Mister Dour 2027 : portraits, parcours et photos." },
  "/ranking": { title: "Classement 2027 — Miss & Mister Dour", description: "Suivez le classement public des candidats de Miss & Mister Dour 2027, mis à jour au fil du concours." },
  "/gallery": { title: "Galerie photos — Miss & Mister Dour 2027", description: "Photos officielles, shootings et coulisses de Miss & Mister Dour 2027 à Dour, en Belgique." },
  "/inscription-candidat": { title: "Devenir candidat(e) — Miss & Mister Dour 2027", description: "Inscris-toi pour participer à Miss & Mister Dour 2027 : conditions, étapes et formulaire de candidature en ligne." },
  "/public": { title: "Actualités — Miss & Mister Dour 2027", description: "Les dernières nouvelles de Miss & Mister Dour 2027 : candidats, événements, partenaires et coulisses." },
  "/about": { title: "À propos — Miss & Mister Dour 2027", description: "L'histoire, les valeurs et l'équipe de Miss & Mister Dour, concours organisé par STARLIGHT ASBL à Dour (Hainaut)." },
  "/sponsors": { title: "Partenaires & sponsors — Miss & Mister Dour 2027", description: "Les entreprises et partenaires qui soutiennent Miss & Mister Dour 2027. Devenez partenaire de l'édition." },
  "/press": { title: "Espace presse — Miss & Mister Dour 2027", description: "Espace presse officiel de Miss & Mister Dour : communiqués, identité visuelle, photos et contacts." },
  "/contact": { title: "Contact — Miss & Mister Dour 2027", description: "Contactez l'équipe Miss & Mister Dour pour une candidature, un partenariat, la presse ou toute autre demande." },
  "/legal/cgu": { title: "Conditions d'utilisation — Miss & Mister Dour", description: "Conditions d'utilisation de la plateforme officielle Miss & Mister Dour." },
  "/legal/privacy": { title: "Confidentialité — Miss & Mister Dour", description: "Traitement des données personnelles sur la plateforme Miss & Mister Dour." },
  "/legal/cookies": { title: "Cookies — Miss & Mister Dour", description: "Cookies et stockage local utilisés par la plateforme Miss & Mister Dour." },
  "/mentions-legales": { title: "Mentions légales — Miss & Mister Dour", description: "Mentions légales et informations d'édition du site officiel Miss & Mister Dour." },
};

export function generateHomepageOGMeta() {
  const title = "Miss & Mister Dour 2027 — Site officiel";
  const description = "Découvrez les candidats, la galerie, le classement, les actualités, les partenaires et les inscriptions de Miss & Mister Dour 2027 à Dour, en Belgique.";
  return baseMeta({ title, description, url: getHomepageUrl() });
}

export function generateCandidateOGMeta(candidate: { id: number; firstName: string; lastName: string; category: string; bio?: string | null; profilePhoto?: string | null }) {
  const category = candidate.category === "miss" ? "Miss" : candidate.category === "mister" ? "Mister" : candidate.category;
  const title = `${candidate.firstName} ${candidate.lastName} — ${category} · Miss & Mister Dour 2027`;
  const description = candidate.bio || `Découvrez le profil officiel de ${candidate.firstName} ${candidate.lastName} pour Miss & Mister Dour 2027.`;
  return baseMeta({ title, description, url: getCandidateUrl(candidate.id), image: candidate.profilePhoto || defaultImage(), type: "profile" });
}

export async function ogMetaMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.path === "/") {
    res.locals.ogMeta = generateHomepageOGMeta();
    res.locals.pageTitle = "Miss & Mister Dour 2027 — Site officiel";
    res.locals.pageDescription = "Site officiel de Miss & Mister Dour 2027 à Dour (Belgique) : candidats, galerie, classement, inscriptions, actualités et partenaires.";
    return next();
  }

  const shareMatch = req.path.match(/^\/share\/(\d+)\/(\d+)$/);
  if (shareMatch) {
    const candidateId = Number(shareMatch[1]);
    const assetId = Number(shareMatch[2]);
    try {
      const candidate = await getCandidateById(candidateId);
      if (candidate) {
        const asset: ShareAsset = {
          id: assetId,
          candidateId,
          candidateName: `${candidate.firstName} ${candidate.lastName}`,
          candidateCategory: candidate.category,
          assetType: "photo",
          assetUrl: candidate.profilePhoto || defaultImage(),
          caption: `Profil de ${candidate.firstName} ${candidate.lastName} — Miss & Mister Dour 2027`,
        };
        res.locals.ogMeta = generateShareAssetOGMeta(asset);
        res.locals.pageTitle = `Profil de ${candidate.firstName} ${candidate.lastName}`;
      }
    } catch (error) {
      console.error("[OG] share metadata error", error);
    }
    return next();
  }

  const cleanPath = req.path.length > 1 ? req.path.replace(/\/+$/, "") : req.path;
  const staticPage = STATIC_PAGE_META[cleanPath];
  if (staticPage) {
    res.locals.ogMeta = baseMeta({ ...staticPage, url: getCanonicalUrl(cleanPath) });
    res.locals.pageTitle = staticPage.title;
    res.locals.pageDescription = staticPage.description;
    return next();
  }

  const articleMatch = req.path.match(/^\/article\/([^/]+)$/);
  if (articleMatch) {
    try {
      const article = await getArticleBySlug(decodeURIComponent(articleMatch[1]));
      if (article && article.status === "published") {
        const description = (article.excerpt || `${article.title} — actualité Miss & Mister Dour 2027.`).slice(0, 160);
        res.locals.ogMeta = baseMeta({ title: article.title, description, url: getCanonicalUrl(`/article/${article.slug}`), image: article.imageUrl || undefined, type: "article" });
        res.locals.pageTitle = `${article.title} — Miss & Mister Dour`;
        res.locals.pageDescription = description;
      }
    } catch (error) {
      console.error("[OG] article metadata error", error);
    }
    return next();
  }

  const candidateMatch = req.path.match(/^\/(?:candidate|candidat|candidates)\/(\d+)$/);
  if (candidateMatch) {
    try {
      const candidate = await getCandidateById(Number(candidateMatch[1]));
      if (candidate) {
        res.locals.ogMeta = generateCandidateOGMeta(candidate);
        res.locals.pageTitle = `${candidate.firstName} ${candidate.lastName} — Miss & Mister Dour 2027`;
        res.locals.pageDescription = candidate.bio || `Profil officiel de ${candidate.firstName} ${candidate.lastName}, candidat(e) Miss & Mister Dour 2027.`;
      }
    } catch (error) {
      console.error("[OG] candidate metadata error", error);
    }
  }
  next();
}

// Balises de index.html remplacées par celles propres à chaque page (sinon doublons).
const PER_PAGE_TAGS = [
  /\s*<meta\s+name="description"[^>]*>/gi,
  /\s*<meta\s+name="robots"[^>]*>/gi,
  /\s*<link\s+rel="canonical"[^>]*>/gi,
  /\s*<meta\s+property="og:(?:type|url|title|description|image|image:secure_url|image:alt|site_name|locale)"[^>]*>/gi,
  /\s*<meta\s+name="twitter:(?:card|title|description|image|image:alt)"[^>]*>/gi,
];

export function injectOGMetaIntoHTML(html: string, ogMeta?: string, pageTitle?: string, pageDescription?: string): string {
  // Le domaine officiel vient de PUBLIC_BASE_URL (www ou non) : on aligne toutes les URL absolues du gabarit.
  const base = getPublicBaseUrl();
  if (base !== "https://missetmisterdour.be") html = html.split("https://missetmisterdour.be").join(base);
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(")/g, `$1${escapeHtml(base)}/$2`);
  if (!ogMeta) return html;
  for (const re of PER_PAGE_TAGS) html = html.replace(re, "");
  if (pageTitle) html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace("</head>", `${ogMeta}\n</head>`);
  if (pageTitle) {
    // Texte lisible par les robots sans JavaScript ; React le remplace au chargement.
    const fallback = `<main><h1>${escapeHtml(pageTitle)}</h1>${pageDescription ? `<p>${escapeHtml(pageDescription)}</p>` : ""}</main>`;
    html = html.replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
  }
  return html;
}
