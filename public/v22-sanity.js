import { icon } from "./iconen.js";
import { renderTimeline } from "./historie.js?v=1";
import { renderHomePhotos } from "./fotos.js?v=1";

const PROJECT_ID = "19o0pdrn";
const DATASET = "production";
const API_VERSION = "2025-02-19";
const NEWS_GRID_COUNT = 12;
const NEWS_ROWS = 2;
const NEWS_ROWS_NARROW = 3;
const AGENDA_COUNT = 4;
const RESULTS_COUNT = 3;
const HOME_TEAMS = ["Heren 1", "Vrouwen 1"];
const LOCALE = "nl-NL";
const TIME_ZONE = "Europe/Amsterdam";
const INSTAGRAM_COUNT = 6;
const NAV_PLATFORMS = ["instagram", "facebook"];

const IMAGE = `{alt, hotspot, asset->{url}}`;
const NEWS_FIELDS = `{_id, titel, datum, categorie, samenvatting, link, "heeftTekst": defined(tekst[0]), foto${IMAGE}}`;
const QUERY = `{
  "lead": *[_type == "nieuwsbericht" && gearchiveerd != true] | order(datum desc)[0]${NEWS_FIELDS},
  "news": *[_type == "nieuwsbericht" && gearchiveerd != true] | order(datum desc)[1...${NEWS_GRID_COUNT + 1}]${NEWS_FIELDS},
  "pupilBericht": *[_type == "nieuwsbericht" && (_id match "pupil-*" || titel match "pupil van de week")] | order(datum desc)[0]{_id, titel, foto${IMAGE}},
  "agenda": *[_type == "activiteit" && datum >= now()] | order(datum asc)[0...${AGENDA_COUNT}]{titel, datum, details, link},
  "home": *[_type == "wedstrijd" && locatie == "thuis" && aftrap >= now()] | order(aftrap asc){tegenstander, aftrap, "team": team->korteNaam},
  "results": *[_type == "wedstrijd" && defined(doelpuntenBeQuick)] | order(aftrap desc)[0...${RESULTS_COUNT}]{tegenstander, locatie, doelpuntenBeQuick, doelpuntenTegenstander, "team": team->korteNaam},
  "page": *[_id == "voorpagina"][0]{
    meldingAan, meldingTekst, meldingLinktekst, meldingLink,
    plaatje01{tekst, foto${IMAGE}}, plaatje02{tekst, foto${IMAGE}}, plaatje03{tekst, foto${IMAGE}},
    heroKnoppen[]{titel, toevoeging, link, icoon, logo${IMAGE}},
    partner{label, link, logo${IMAGE}},
    instagramAccount, instagramFeedUrl, socials[]{platform, url, label},
    pupil{tonen, naam, toelichting, foto${IMAGE}},
    vrijwilliger{tonen, naam, toelichting, foto${IMAGE}},
    "sponsor": sponsorVanDeWeek->{naam, verhaal, website, logo${IMAGE}},
    snelkoppelingen[]{titel, toelichting, link},
    redactie[]{naam, rol, email},
    "sponsorfilm": sponsorfilm.asset->url,
    tijdlijn[]{jaar, tekst, foto${IMAGE}}
  },
  "fotos": *[_id == "homefotos"][0]{
    openingFotos[]${IMAGE}, clubFotos[]${IMAGE}, sponsorplekken[]${IMAGE},
    blokFotos{jeugd${IMAGE}, senioren${IMAGE}, recreatief${IMAGE}}
  },
  "sponsors": *[_type == "sponsor"] | order(naam asc){naam, niveau, website, verhaal, inSponsorbalk, logo${IMAGE}}
}`;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const safeUrl = (value, fallback = "#") => (/^https?:\/\//.test(value ?? "") ? value : fallback);
const pageUrl = (value) => (/^[a-z0-9-]+\.html(?:[?#][^\s"'<>]*)?$/i.test(value ?? "") ? value : safeUrl(value));

function imageUrl(image, width, height) {
  const base = image?.asset?.url;
  if (!base) return "";
  const params = new URLSearchParams({ w: width, h: height, fit: "crop", auto: "format" });
  if (image.hotspot) {
    params.set("crop", "focalpoint");
    params.set("fp-x", image.hotspot.x.toFixed(3));
    params.set("fp-y", image.hotspot.y.toFixed(3));
  }
  return `${base}?${params}`;
}

const formatDate = (iso, options) => new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, ...options }).format(new Date(iso));
const longDate = (iso) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });

async function fetchContent() {
  const url = `https://${PROJECT_ID}.apicdn.sanity.io/v${API_VERSION}/data/query/${DATASET}?query=${encodeURIComponent(QUERY)}&perspective=published`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Sanity antwoordde met ${response.status}`);
  const { result } = await response.json();
  return result;
}

const newsHref = (item) => (item._id ? `pagina.html?bericht=${encodeURIComponent(item._id)}` : safeUrl(item.link));

function renderLead(lead) {
  const target = document.querySelector("[data-news-lead]");
  if (!target || !lead) return;
  target.innerHTML = `
        <a class="sticker news-lead__card is-stuck" href="${esc(newsHref(lead))}">
          <img src="${esc(imageUrl(lead.foto, 1800, 1200))}" width="1800" height="1200" alt="${esc(lead.foto?.alt)}">
          <span class="news-lead__text"><span class="tag">${esc(lead.categorie || "Clubnieuws")}</span><strong>${esc(lead.titel)}</strong><em>${esc(lead.samenvatting || longDate(lead.datum))}</em><span class="more">Lees het bericht</span></span>
        </a>`;
}

const PREVIEW_ORIGINS = ["https://bequick28.sanity.studio", "http://localhost:3333"];
const isPreview = new URLSearchParams(location.search).has("voorbeeld") && window.parent !== window;
let previewItem = null;
let loadedContent = null;

function isValidPreview(item) {
  return item && typeof item.titel === "string" && (!item.foto || typeof item.foto?.asset?.url === "string");
}

function applyPreview() {
  if (!previewItem) return;
  renderLead({ ...previewItem, heeftTekst: false, link: "#" });
  if (loadedContent) renderNewsGrid((loadedContent.news ?? []).filter((n) => n._id !== previewItem._id));
  trimNewsGrid();
  document.querySelector("[data-news-lead]")?.scrollIntoView({ block: "center" });
}

function startPreview() {
  const bar = document.createElement("div");
  bar.className = "voorbeeld-balk";
  bar.setAttribute("role", "status");
  bar.textContent = "Voorbeeld: zo komt het bericht op de voorpagina. Nog niet gepubliceerd? Dan ziet alleen u dit.";
  document.body.prepend(bar);
  addEventListener("message", (event) => {
    if (!PREVIEW_ORIGINS.includes(event.origin) || event.data?.type !== "bq-voorbeeld") return;
    if (!isValidPreview(event.data.bericht)) return;
    previewItem = event.data.bericht;
    applyPreview();
  });
  PREVIEW_ORIGINS.forEach((origin) => window.parent.postMessage({ type: "bq-voorbeeld-klaar" }, origin));
}

function renderNewsGrid(items) {
  const target = document.querySelector("[data-news-grid]");
  if (!target || !items?.length) return;
  target.innerHTML = items
    .map(
      (item) => `
        <article class="slot">
          <a class="sticker is-stuck" href="${esc(newsHref(item))}">
            <img src="${esc(imageUrl(item.foto, 600, 400))}" width="600" height="400" alt="${esc(item.foto?.alt)}" loading="lazy">
            <span class="sticker__label"><span><span class="tag">${esc(item.categorie || "Clubnieuws")}</span><strong>${esc(item.titel)}</strong><em>${esc(longDate(item.datum))}</em></span></span>
          </a>
        </article>`,
    )
    .join("");
}

function renderAgenda(items) {
  const target = document.querySelector("[data-agenda]");
  if (!target || !items?.length) return;
  target.innerHTML = items
    .map(
      (item) => `<li><time datetime="${esc(item.datum)}"><b>${esc(formatDate(item.datum, { day: "numeric" }))}</b> ${esc(formatDate(item.datum, { month: "short" }).replace(".", ""))}</time><span><strong>${esc(item.titel)}</strong><em>${esc(item.details)}</em></span></li>`,
    )
    .join("");
}

function renderHomeMatches(matches) {
  const target = document.querySelector("[data-home-matches]");
  if (!target || !matches) return;
  const next = HOME_TEAMS.map((team) => matches.find((match) => match.team === team)).filter(Boolean);
  if (!next.length) return;
  target.innerHTML = next
    .map(
      (match) => `<li><span class="home__team">${esc(match.team)}</span><strong>Be Quick '28 <i>tegen</i> ${esc(match.tegenstander)}</strong><time datetime="${esc(match.aftrap)}">${esc(formatDate(match.aftrap, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))} uur</time></li>`,
    )
    .join("");
}

function renderResults(results) {
  const target = document.querySelector("[data-results]");
  if (!target || !results?.length) return;
  target.innerHTML = results
    .map(
      (r) => {
        const own = `Be Quick '28 ${r.team ?? ""}`.trim();
        const away = r.locatie === "uit";
        const [home, guest] = away ? [r.tegenstander, own] : [own, r.tegenstander];
        const score = away ? `${r.doelpuntenTegenstander}-${r.doelpuntenBeQuick}` : `${r.doelpuntenBeQuick}-${r.doelpuntenTegenstander}`;
        return `<li><span>${esc(home)} <i>-</i> ${esc(guest)}</span><b class="sc-nums">${esc(score)}</b></li>`;
      },
    )
    .join("");
}

function renderNotice(page) {
  const notice = document.querySelector("[data-notice]");
  if (!notice || !page) return;
  if (page.meldingAan === false) {
    notice.remove();
    document.documentElement.style.setProperty("--notice-h", "0px");
    return;
  }
  const text = notice.querySelector("p");
  const link = notice.querySelector("a");
  if (text && page.meldingTekst) text.textContent = page.meldingTekst;
  if (link && page.meldingLink) {
    link.href = SAFE_LINK.test(page.meldingLink) ? page.meldingLink : "#";
    link.textContent = page.meldingLinktekst || "Lees meer";
  }
}

const SPOTLIGHT_LABELS = ["Pupil van de week", "Vrijwilliger van de week"];
const hasPhoto = (item) => Boolean(item?.foto?.asset?.url);
const newsPlaatje = (item) => item && { foto: item.foto, tekst: item.categorie || "Clubnieuws", zin: item.titel };

function fillSwap(item, foto, caption) {
  item.querySelector("img").src = imageUrl(foto, 800, 533);
  item.querySelector(".swap__cap").innerHTML = caption;
}

const PUPIL_SUFFIX = /\s+is\s+pupil\s+van\s+de\s+week\s*$/i;

function pupilFromPost(post, fallback) {
  if (!hasPhoto(post)) return fallback;
  return { tonen: fallback?.tonen, naam: post.titel.replace(PUPIL_SUFFIX, ""), foto: post.foto };
}

function renderSpotlight(page, news, pupilPost) {
  const figure = document.querySelector(".sticker--swap");
  if (!figure) return;
  const items = [...figure.querySelectorAll(".swap")];
  const people = [pupilFromPost(pupilPost, page?.pupil), page?.vrijwilliger]
    .map((person, i) => ({ ...person, label: SPOTLIGHT_LABELS[i] }))
    .filter((person) => person.tonen !== false && hasPhoto(person));
  const single = hasPhoto(page?.plaatje03) ? page.plaatje03 : people.length ? null : newsPlaatje(news?.[1]);
  if (!single && !people.length) {
    figure.closest(".loose")?.remove();
    return;
  }
  const shown = single ? [{ foto: single.foto, caption: `<b>03</b> ${esc(single.tekst)}` }] : people.map((p) => ({ foto: p.foto, caption: `<b>03</b> ${esc(p.label)}<span class="swap__name">${esc(p.naam)}</span>` }));
  items.forEach((item, i) => {
    if (!shown[i]) return item.remove();
    fillSwap(item, shown[i].foto, shown[i].caption);
    item.classList.toggle("is-active", i === 0);
  });
}

const WALL_SIZE = 6;
const WALL_INTERVAL_MS = 5000;
const WALL_FADE_MS = 600;
const TIER_LEVELS = ["goud", "zilver", "brons", "website", "overig"];
const LEVEL_ORDER = ["hoofd", ...TIER_LEVELS];
const SPONSOR_INFO_URL = "pagina.html?p=sponsor-worden";
let wallTimer;

const logoUrl = (logo, height) => (logo?.asset?.url ? `${logo.asset.url}?h=${height}&fit=max&auto=format` : "");

const sponsorMark = (s, height, alt = s.naam) =>
  s.logo ? `<img src="${esc(logoUrl(s.logo, height))}" alt="${esc(alt)}" loading="lazy">` : `<span class="tile--text">${esc(s.naam)}</span>`;

const sponsorLink = (s, inner) => (/^https?:\/\//.test(s.website ?? "") ? `<a href="${esc(s.website)}" target="_blank" rel="noopener" title="${esc(s.naam)}">${inner}</a>` : inner);

const HERO_BUTTON_MAX = 4;
const MOBILE_HERO_BUTTONS = 3;
const SAFE_LINK = /^(https:\/\/|mailto:|[a-z0-9-]+\.html)/i;

function renderHeroButtons(buttons) {
  const nav = document.querySelector("[data-hero-cta]");
  const usable = (buttons ?? []).filter((b) => b?.titel && SAFE_LINK.test(b.link ?? "")).slice(0, HERO_BUTTON_MAX);
  if (!nav || !usable.length) return;
  nav.innerHTML = usable.map((b, i) => {
    const classes = [i === 0 && "is-main", i >= MOBILE_HERO_BUTTONS && "is-extra"].filter(Boolean).join(" ");
    const external = /^https:/.test(b.link) ? ' target="_blank" rel="noopener"' : "";
    const mark = b.logo?.asset?.url ? `<img class="hero-cta__logo" src="${esc(logoUrl(b.logo, 48))}" alt="${esc(b.toevoeging || "")}">` : "";
    const extra = mark || (b.toevoeging ? ` <small>${esc(b.toevoeging)}</small>` : "");
    return `<a${classes ? ` class="${classes}"` : ""} href="${esc(b.link)}"${external}>${icon(b.icoon)}${esc(b.titel)}${extra}</a>`;
  }).join("");
}

function renderHeroSponsors(sponsors) {
  const list = document.querySelector("[data-hero-sponsors]");
  const main = (sponsors ?? []).filter((s) => s.niveau === "hoofd" && s.logo);
  if (!list || !main.length) return;
  list.innerHTML = main.map((s) => {
    const href = /^https?:\/\//.test(s.website ?? "") ? `${esc(s.website)}" target="_blank" rel="noopener` : "#sponsoren";
    return `<a href="${href}"><img src="${esc(logoUrl(s.logo, 320))}" alt="${esc(s.naam)}"></a>`;
  }).join("");
}

function renderHeroPartner(partner) {
  const slot = document.querySelector("[data-hero-partner]");
  if (!slot || !partner?.logo?.asset?.url) return;
  const href = /^https?:\/\//.test(partner.link ?? "") ? partner.link : null;
  const img = `<img src="${esc(logoUrl(partner.logo, 120))}" alt="${esc(partner.label || "Partner")}">`;
  slot.innerHTML = `<span class="hero-sponsors__label">${esc(partner.label || "Partner")}</span><span class="hero-sponsors__logos">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${img}</a>` : `<a>${img}</a>`}</span>`;
  slot.hidden = false;
}

function renderSponsorMain(mains) {
  const card = document.querySelector("[data-sponsor-main]");
  if (!card || !mains.length) return;
  const [first] = mains;
  card.querySelector(".spons2__logo").innerHTML = mains.map((s) => sponsorLink(s, sponsorMark(s, 320))).join("");
  card.querySelector(".spons2__kicker").textContent = mains.length > 1 ? "Hoofdsponsors" : "Hoofdsponsor";
  const text = card.querySelector(".spons2__text");
  const link = card.querySelector(".link");
  if (mains.length > 1) {
    text.remove();
    link.remove();
    return;
  }
  if (first.verhaal) text.textContent = first.verhaal;
  else if (/^https?:\/\//.test(first.website ?? "")) link.href = first.website;
}

function renderSponsorWeek(sponsor) {
  const week = document.querySelector("[data-sponsor-week]");
  if (!week || !sponsor) return;
  week.querySelector(".spons2__weeklogo").innerHTML = sponsorMark(sponsor, 180);
  week.querySelector("h3").textContent = sponsor.naam;
  if (sponsor.verhaal) week.querySelector(".spons2__text").textContent = sponsor.verhaal;
  if (/^https?:\/\//.test(sponsor.website ?? "")) week.querySelector(".link").href = sponsor.website;
}

function renderSponsorPhotos(photos) {
  const park = document.querySelector(".spons2__park");
  if (!park || !photos?.length) return;
  park.querySelectorAll("img").forEach((img) => img.remove());
  const html = photos.map((p, i) => `<img${i === 0 ? ' class="is-active"' : ""} src="${esc(imageUrl(p, 900, 600))}" alt="${esc(p.alt)}" loading="lazy">`).join("");
  park.insertAdjacentHTML("afterbegin", html);
}

function renderTiers(sponsors) {
  const tiers = document.querySelector("[data-sponsor-tiers]");
  if (!tiers || !sponsors?.length) return;
  TIER_LEVELS.forEach((level) => {
    const row = tiers.querySelector(`.tier2--${level}`);
    if (!row) return;
    const members = sponsors.filter((s) => s.niveau === level);
    const cta = `<li class="tile tile--cta"><a href="${SPONSOR_INFO_URL}">Jouw bedrijf hier?</a></li>`;
    row.hidden = members.length === 0 && level !== "overig";
    row.querySelector("ul").innerHTML = members.map((s) => `<li class="tile">${sponsorLink(s, sponsorMark(s, 160))}</li>`).join("") + (level === "overig" ? cta : "");
  });
}

function showWallSet(items, start) {
  items.forEach((item, i) => {
    item.hidden = i < start || i >= start + WALL_SIZE;
  });
}

function startWall() {
  const list = document.querySelector("[data-wall]");
  if (!list) return;
  clearInterval(wallTimer);
  const items = [...list.children];
  let start = 0;
  showWallSet(items, start);
  if (items.length <= WALL_SIZE || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const wall = list.closest(".wall") ?? list;
  wallTimer = setInterval(() => {
    if (document.hidden || document.documentElement.dataset.motion === "paused" || wall.matches(":hover, :focus-within")) return;
    list.classList.add("is-fading");
    setTimeout(() => {
      start = start + WALL_SIZE >= items.length ? 0 : start + WALL_SIZE;
      showWallSet(items, start);
      list.classList.remove("is-fading");
    }, WALL_FADE_MS);
  }, WALL_INTERVAL_MS);
}

function renderWall(sponsors) {
  const list = document.querySelector("[data-wall]");
  const shown = (sponsors ?? [])
    .filter((s) => s.inSponsorbalk !== false)
    .sort((a, b) => LEVEL_ORDER.indexOf(a.niveau) - LEVEL_ORDER.indexOf(b.niveau));
  if (!list || !shown.length) return;
  list.innerHTML = shown.map((s) => (s.logo ? `<li>${sponsorMark(s, 80)}</li>` : `<li class="wall__text">${esc(s.naam)}</li>`)).join("");
  startWall();
}

function renderMemberLinks(links) {
  const list = document.querySelector("[data-member-links]");
  if (!list || !links?.length) return;
  list.innerHTML = links
    .map((l) => `<li><a href="${esc(pageUrl(l.link))}"><strong>${esc(l.titel)}</strong><span>${esc(l.toelichting)}</span></a></li>`)
    .join("");
}

const ICONS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/>',
  facebook: '<path fill="currentColor" d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H6v4h3v9h4v-9h3l1-4h-4V9c0-.6.4-1 1-1z"/>',
  x: '<path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/>',
  linkedin: '<path fill="currentColor" d="M4 9h4v11H4zM6 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm4 6h4v1.6c.6-1 1.9-1.9 3.6-1.9 3 0 3.4 2 3.4 4.5V20h-4v-5.8c0-1.4 0-3-2-3s-2 1.4-2 2.9V20h-4z"/>',
  tiktok: '<path fill="currentColor" d="M16 3c.4 2.3 1.9 3.9 4 4.1v3.3c-1.5 0-2.9-.5-4-1.3V15a6 6 0 1 1-6-6v3.3a2.7 2.7 0 1 0 2.7 2.7V3H16z"/>',
  youtube: '<path fill="currentColor" d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12a31 31 0 0 0 .4 3.8 3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1c.3-1.2.4-2.5.4-3.8s-.1-2.6-.4-3.8zM10 15.2V8.8l5.2 3.2-5.2 3.2z"/>',
};
const PLATFORM_NAMES = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn", tiktok: "TikTok", youtube: "YouTube" };

function renderOpening(page, lead, news, pupilPost) {
  const auto = [lead, ...(news ?? [])].filter((item) => item && item._id !== pupilPost?._id).slice(0, 2).map(newsPlaatje);
  const chosen = [page?.plaatje01, page?.plaatje02];
  document.querySelectorAll("[data-opening]").forEach((figure) => {
    const index = Number(figure.dataset.opening);
    const plaatje = hasPhoto(chosen[index]) ? chosen[index] : auto[index];
    if (!hasPhoto(plaatje)) return;
    figure.querySelector("img").src = imageUrl(plaatje.foto, 800, 533);
    const zin = index === 0 && plaatje.zin ? `<span class="opening__zin">${esc(plaatje.zin)}</span>` : "";
    figure.classList.toggle("sticker--rechts", index === 0);
    figure.querySelector("figcaption").innerHTML = `<b>0${index + 1}</b> ${esc(plaatje.tekst)}${zin}`;
  });
}

function socialItems(socials) {
  return socials
    .filter((social) => ICONS[social.platform] && /^https?:\/\//.test(social.url ?? ""))
    .map((social) => `<li><a href="${esc(social.url)}" aria-label="Be Quick op ${esc(PLATFORM_NAMES[social.platform])}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[social.platform]}</svg></a></li>`)
    .join("");
}

function renderSocials(socials) {
  if (!socials?.length) return;
  document.querySelectorAll("[data-socials]").forEach((list) => {
    const isNav = list.classList.contains("socials--nav");
    const club = socials.filter((s) => !s.label);
    list.innerHTML = socialItems(isNav ? club.filter((s) => NAV_PLATFORMS.includes(s.platform)) : club);
  });
}

const instagramPosts = (feed) => (Array.isArray(feed) ? feed : feed?.posts ?? []);
const postImage = (post) => post.sizes?.medium?.mediaUrl || post.thumbnailUrl || post.mediaUrl;

async function renderInstagram(page) {
  const link = document.querySelector("[data-insta-link]");
  if (link && page?.instagramAccount) {
    link.href = `https://www.instagram.com/${encodeURIComponent(page.instagramAccount)}/`;
    link.textContent = `@${page.instagramAccount}`;
  }
  const grid = document.querySelector("[data-insta-grid]");
  if (!grid || !/^https?:\/\//.test(page?.instagramFeedUrl ?? "")) return;
  try {
    const response = await fetch(page.instagramFeedUrl);
    if (!response.ok) throw new Error(`Instagram-feed antwoordde met ${response.status}`);
    const posts = instagramPosts(await response.json()).filter(postImage).slice(0, INSTAGRAM_COUNT);
    if (!posts.length) return;
    grid.innerHTML = posts
      .map((post) => `<li><a href="${esc(safeUrl(post.permalink))}"><img src="${esc(postImage(post))}" alt="${esc((post.prunedCaption || post.caption || "Instagram-post van Be Quick").slice(0, 120))}" loading="lazy"></a></li>`)
      .join("");
  } catch (error) {
    console.error("[bequick] Instagram-feed niet geladen, vaste foto's blijven staan", error);
  }
}

function trimNewsGrid() {
  const grid = document.querySelector("[data-news-grid]");
  if (!grid) return;
  const items = [...grid.children];
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const rows = columns <= 2 ? NEWS_ROWS_NARROW : NEWS_ROWS;
  const fullRows = Math.min(rows, Math.floor(items.length / columns));
  const visible = Math.max(columns, fullRows * columns);
  items.forEach((item, i) => {
    item.hidden = i >= visible;
  });
}

const socialLabel = (s) => `${PLATFORM_NAMES[s.platform]}${s.label ? ` ${s.label}` : ""}`;

function renderEditors(editors) {
  const list = document.querySelector("[data-editors]");
  if (!list || !editors?.length) return;
  list.innerHTML = editors
    .map((e) => {
      const inner = `<strong>${esc(e.naam)}</strong><span>${esc(e.rol)}</span>`;
      return /^[^@\s]+@[^@\s]+$/.test(e.email ?? "") ? `<li><a href="mailto:${esc(e.email)}">${inner}</a></li>` : `<li><span class="crew__item">${inner}</span></li>`;
    })
    .join("");
}

function renderSocialChips(socials) {
  const list = document.querySelector("[data-social-chips]");
  if (!list || !socials?.length) return;
  list.innerHTML = socials
    .filter((s) => ICONS[s.platform] && /^https?:\/\//.test(s.url ?? ""))
    .map((s) => `<li><a href="${esc(s.url)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[s.platform]}</svg>${esc(socialLabel(s))}</a></li>`)
    .join("");
}

function renderInstaTeams(socials) {
  const target = document.querySelector("[data-insta-teams]");
  const teams = (socials ?? []).filter((s) => s.platform === "instagram" && s.label && /^https?:\/\//.test(s.url ?? ""));
  if (!target || !teams.length) return;
  target.innerHTML = teams.map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join("");
}

function renderSponsorFilm(url) {
  const media = document.querySelector("[data-sponsor-media]");
  if (!media || !/^https?:\/\//.test(url ?? "")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  media.innerHTML = `<video src="${esc(url)}" muted playsinline loop ${reduced ? "controls" : "autoplay"} aria-label="Dronebeelden van de sponsorplekken op het sportpark"></video>`;
}

function render(content) {
  renderOpening(content.page, content.lead, content.news, content.pupilBericht);
  renderSocials(content.page?.socials);
  renderInstagram(content.page);
  renderLead(content.lead);
  renderNewsGrid(content.news);
  trimNewsGrid();
  renderAgenda(content.agenda);
  if (document.documentElement.dataset.sportlink !== "ok") {
    renderHomeMatches(content.home);
    renderResults(content.results);
  }
  renderNotice(content.page);
  renderSpotlight(content.page, content.news, content.pupilBericht);
  renderMemberLinks(content.page?.snelkoppelingen);
  renderEditors(content.page?.redactie);
  renderSocialChips(content.page?.socials);
  renderInstaTeams(content.page?.socials);
  renderSponsorFilm(content.page?.sponsorfilm);
  renderHeroButtons(content.page?.heroKnoppen);
  renderHeroSponsors(content.sponsors);
  renderHeroPartner(content.page?.partner);
  renderSponsorMain((content.sponsors ?? []).filter((s) => s.niveau === "hoofd"));
  renderSponsorWeek(content.page?.sponsor);
  renderSponsorPhotos(content.fotos?.sponsorplekken);
  renderTiers(content.sponsors);
  renderWall(content.sponsors);
  renderTimeline(content.page?.tijdlijn);
  renderHomePhotos(content.fotos);
  document.documentElement.dataset.content = "sanity";
  loadedContent = content;
  applyPreview();
}

if (isPreview) startPreview();
startWall();
trimNewsGrid();
addEventListener("resize", trimNewsGrid);

fetchContent()
  .then(render)
  .catch((error) => {
    console.error("[bequick] inhoud uit Sanity niet geladen, vaste demo-inhoud blijft staan", error);
  });
