import { esc } from "./sportlink.js";

const LEVELS = [
  { niveau: "hoofd", titel: "Hoofdsponsors", anker: "hoofdsponsors", hoogte: 200 },
  { niveau: "goud", titel: "Goud", anker: "goud", hoogte: 160 },
  { niveau: "zilver", titel: "Zilver", anker: "zilver", hoogte: 140 },
  { niveau: "brons", titel: "Brons", anker: "brons", hoogte: 120 },
  { niveau: "website", titel: "Websitesponsor", anker: "websitesponsor", hoogte: 120 },
  { niveau: "overig", titel: "Overige sponsoren", anker: "overige-sponsoren", hoogte: 100 },
];
const SPONSORS_QUERY = `*[_type == "sponsor" && !(_id in path("drafts.**"))] | order(naam asc){naam, niveau, website, "logo": logo.asset->url}`;
const INFO_QUERY = `*[_type == "infopagina" && menu == "Sponsoren" && !(_id in path("drafts.**"))] | order(volgorde asc){titel, "slug": slug.current, onderdelen[]{titel, anker}}`;

const logo = (s, height) =>
  s.logo ? `<img src="${esc(`${s.logo}?h=${height}&fit=max&auto=format`)}" alt="${esc(s.naam)}" loading="lazy">` : `<span>${esc(s.naam)}</span>`;

const tile = (s, height) => {
  const inner = logo(s, height);
  return /^https?:\/\//.test(s.website ?? "")
    ? `<li><a href="${esc(s.website)}" target="_blank" rel="noopener" title="${esc(s.naam)}">${inner}</a></li>`
    : `<li title="${esc(s.naam)}">${inner}</li>`;
};

function renderNav(groups, info) {
  const overview = `<li><a href="pagina.html?sponsoren" aria-current="page">Alle sponsoren</a><ul class="info-nav__sub" aria-label="Op deze pagina">${groups
    .map((g) => `<li><a href="#${g.anker}">${esc(g.titel)}</a></li>`)
    .join("")}</ul></li>`;
  const pages = info
    .map((p) => {
      const sub = (p.onderdelen ?? []).length > 1
        ? `<ul class="info-nav__sub">${p.onderdelen.map((o) => `<li><a href="pagina.html?p=${esc(p.slug)}#${esc(o.anker)}">${esc(o.titel)}</a></li>`).join("")}</ul>`
        : "";
      return `<li><a href="pagina.html?p=${esc(p.slug)}">${esc(p.titel)}</a>${sub}</li>`;
    })
    .join("");
  return `<p class="info-nav__label">Sponsoren</p><ul>${pages}${overview}</ul>`;
}

export async function renderSponsorPage(sanity) {
  const [sponsors, info] = await Promise.all([sanity(SPONSORS_QUERY), sanity(INFO_QUERY)]);
  const groups = LEVELS.map((level) => ({ ...level, leden: sponsors.filter((s) => s.niveau === level.niveau) })).filter((g) => g.leden.length);
  document.title = "Onze sponsoren | Be Quick '28";
  document.querySelector("[data-info-kicker]").textContent = "Be Quick '28";
  document.querySelector("[data-info-title]").textContent = "Onze sponsoren";
  document.querySelector("[data-info-nav]").innerHTML = renderNav(groups, info);
  const cta = info[0] ? `<p class="sponsor-wall__cta">Ook sponsor worden? <a href="pagina.html?p=${esc(info[0].slug)}">Bekijk de mogelijkheden</a></p>` : "";
  document.querySelector("[data-info-body]").innerHTML =
    groups
      .map(
        (g) =>
          `<section class="info-part sponsor-wall sponsor-wall--${g.niveau}" id="${g.anker}"><h2 class="sc-display sc-display--md">${esc(g.titel)}</h2><ul>${g.leden
            .map((s) => tile(s, g.hoogte))
            .join("")}</ul></section>`,
      )
      .join("") + cta;
  for (const link of document.querySelectorAll('.nav__links a[href="pagina.html?sponsoren"]')) link.setAttribute("aria-current", "page");
}
