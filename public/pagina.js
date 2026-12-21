import { esc } from "./sportlink.js";
import { icon } from "./iconen.js";
import { renderSponsorPage } from "./sponsoren.js?v=4";
import { contactFormHtml, setupContactForm } from "./contact.js?v=3";

const CONTACT_SLUGS = ["contactpersonen", "contactformulier"];
const OWN_FILES = { "pupil-van-de-week": "pupil-van-de-week.html", wedstrijden: "wedstrijden.html", agenda: "agenda.html" };

const SANITY_QUERY_URL = "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production";
const IMAGE_WIDTH = 1200;
const SMALL_PHOTO = 420;
const UPSCALE = 1.5;
const PORTRAIT_RATIO = 1.1;
const EMBED_HOSTS = ["www.youtube.com", "youtube.com", "youtu.be", "www.youtube-nocookie.com", "www.google.com", "calendar.google.com", "maps.google.com"];
const MENU_ORDER = ["Wedstrijden", "Lid worden", "Club", "Sponsoren", "Contact", "Footer"];
const EXTRA_LINKS = {
  Wedstrijden: [{ titel: "Programma en uitslagen", href: "wedstrijden.html" }, { titel: "Teams en standen", href: "team.html" }],
  Sponsoren: [{ titel: "Alle sponsoren", href: "pagina.html?sponsoren" }],
};

const CLUB_MENU = [
  ["Algemeen", "over-be-quick"],
  ["Lidmaatschap", "kies-je-plek"],
  ["Clubhuis / accommodatie", "clubhuis-en-sportpark"],
  ["Sponsoring", "sponsor-worden"],
  ["Gedragscode", "regels-en-beleid"],
  ["Social Media Protocol", "social-media-protocol"],
  ["Impressie sportpark", "clubhuis-en-sportpark#impressie-sportpark"],
  ["Parkeren", "route-en-parkeren#parkeren"],
  ["Medisch", "veiligheid"],
  ["Vertrouwenscontactpersoon", "veiligheid#vertrouwenscontactpersoon"],
  ["Historie", "historie"],
  ["Ereleden, leden van verdienste en leden die koninklijk onderscheiden zijn", "ereleden"],
  ["Instagram", "https://www.instagram.com/bequick28_zwolle/"],
];

const PAGE_QUERY = `*[_type == "infopagina" && slug.current == $slug][0]{
  titel, ontbreekt, weergave, menu,
  onderdelen[]{titel, anker, bron, inhoud[]{..., _type == "image" => {"url": asset->url, "w": asset->metadata.dimensions.width, "h": asset->metadata.dimensions.height}, _type == "knop" => {"qrUrl": qr.asset->url}}},
  "zusjes": *[_type == "infopagina" && menu == ^.menu] | order(volgorde asc){titel, "slug": slug.current}
}`;
const INDEX_QUERY = `*[_type == "infopagina" && menu != "Niet in menu"] | order(volgorde asc){titel, menu, ontbreekt, "slug": slug.current}`;

const IMAGE_FIELDS = `"url": asset->url, "w": asset->metadata.dimensions.width, "h": asset->metadata.dimensions.height`;
const ARTICLE_QUERY = `*[_type == "nieuwsbericht" && _id == $id][0]{
  _id, titel, datum, auteur, categorie, samenvatting, link, gearchiveerd,
  foto{alt, onderschrift, ${IMAGE_FIELDS}},
  tekst[]{..., _type == "image" => {${IMAGE_FIELDS}}, _type == "video" => {"url": asset->url}}
}`;
const RECENT_QUERY = `*[_type == "nieuwsbericht" && _id != $id && gearchiveerd != true] | order(datum desc)[0...6]{_id, titel, link, "heeftTekst": defined(tekst[0])}`;
const PREVIEW_ORIGINS = ["https://bequick28.sanity.studio", "http://localhost:3333"];

async function sanity(query, params = {}) {
  const search = new URLSearchParams({ query, perspective: "published" });
  for (const [name, value] of Object.entries(params)) search.set(`$${name}`, JSON.stringify(value));
  const response = await fetch(`${SANITY_QUERY_URL}?${search}`);
  if (!response.ok) throw new Error(`Sanity: ${response.status}`);
  return (await response.json()).result;
}

const LINKS_QUERY = `*[_type == "nieuwsbericht" && defined(link) && !(_id in path("drafts.**"))]{_id, link}`;
let ownLinks = new Map();
const linkKey = (url) => String(url ?? "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
let pageSlugs = new Set();
const PAGES_QUERY = `*[_type == "infopagina" && !(_id in path("drafts.**"))].slug.current`;

function ownHref(url) {
  const key = linkKey(url);
  const file = /^bequick28\.nl\/([\w-]+?)(?:\.html)?\/?$/.exec(key)?.[1];
  if (file && OWN_FILES[file]) return OWN_FILES[file];
  if (ownLinks.has(key)) return ownLinks.get(key);
  const match = /^bequick28\.nl\/(?:[\w-]+\/)*([\w-]+)$/.exec(key);
  return match && pageSlugs.has(match[1]) ? `pagina.html?p=${encodeURIComponent(match[1])}` : undefined;
}

async function loadOwnLinks() {
  try {
    const [rows, slugs] = await Promise.all([sanity(LINKS_QUERY), sanity(PAGES_QUERY)]);
    pageSlugs = new Set(slugs);
    ownLinks = new Map(rows.map((row) => [linkKey(row.link), `pagina.html?bericht=${encodeURIComponent(row._id)}`]));
  } catch (error) {
    console.error("Eigen berichtlinks niet geladen, links naar de oude site blijven staan", error);
  }
}

function safeHref(href) {
  const value = String(href ?? "").trim();
  if (/^(https?:|mailto:|tel:|#|[a-z0-9-]+\.html)/i.test(value)) return value;
  return value.startsWith("www.") ? `https://${value}` : "";
}

function linkAttrs(href) {
  const target = /^https?:/i.test(href) && !href.includes("inside-ai.nl/demo") ? ' target="_blank" rel="noopener"' : "";
  return `href="${esc(href)}"${target}`;
}

function renderSpans(block) {
  const defs = Object.fromEntries((block.markDefs ?? []).map((d) => [d._key, d]));
  return (block.children ?? [])
    .map((span) => {
      let html = esc(span.text).replace(/\n/g, "<br>");
      for (const mark of span.marks ?? []) {
        if (mark === "strong") html = `<strong>${html}</strong>`;
        else if (mark === "em") html = `<em>${html}</em>`;
        else if (mark === "underline") html = `<u>${html}</u>`;
        else if (defs[mark]?._type === "link") {
          const href = ownHref(defs[mark].href) ?? safeHref(defs[mark].href);
          if (href) html = `<a ${linkAttrs(href)}>${html}</a>`;
        }
      }
      return html;
    })
    .join("");
}

const TEXT_TAGS = { normal: "p", h1: "h2", h2: "h2", h3: "h3", h4: "h4", h5: "h4", h6: "h4", blockquote: "blockquote" };

const SIDES = ["links", "rechts"];
const isSide = (block) => SIDES.includes(block?.plaatsing);

const kindOf = (block) => (block._type === "icoon" ? "icoon" : block.weergave || "foto");

function renderImage(image, kind, single) {
  if (!image.url) return "";
  const natural = image.w ?? IMAGE_WIDTH;
  const isPortrait = (image.h ?? 0) > natural * PORTRAIT_RATIO;
  const side = kind === "foto" && single && SIDES.includes(image.plaatsing) ? image.plaatsing : null;
  const small = side !== null || (kind === "foto" && single && (natural < SMALL_PHOTO || isPortrait));
  const width = kind === "foto" ? Math.min(Math.round(natural * UPSCALE), IMAGE_WIDTH) : Math.min(natural, IMAGE_WIDTH);
  const style = kind === "logo" ? "" : ` style="max-width:min(100%, ${width}px)"`;
  const img = `<img src="${esc(image.url)}?w=${IMAGE_WIDTH}&auto=format" alt="${esc(image.alt)}" loading="lazy"${style}>`;
  const href = safeHref(image.link);
  const inner = href
    ? `<a ${linkAttrs(href)}>${img}</a>`
    : kind === "logo"
      ? img
      : `<button type="button" class="zoom" data-zoom="${esc(image.url)}?w=2000&auto=format" aria-label="Vergroot afbeelding${image.alt ? `: ${esc(image.alt)}` : ""}">${img}</button>`;
  const caption = kind === "foto" && image.onderschrift ? `<figcaption>${esc(image.onderschrift)}</figcaption>` : "";
  return `<figure class="info-img info-img--${kind}${small ? " info-img--small" : ""}${side ? ` info-img--${side}` : ""}">${inner}${caption}</figure>`;
}

function renderGroup(group) {
  const kind = kindOf(group[0]);
  if (kind === "icoon") {
    return `<div class="info-icons">${group.map((b) => `<span class="info-icon" title="${esc(b.label)}">${icon(b.naam)}</span>`).join("")}</div>`;
  }
  const single = group.length === 1;
  const html = group.map((b) => renderImage(b, kind, single)).join("");
  if (kind === "logo") return `<div class="info-logos">${html}</div>`;
  if (kind === "foto" && group.length > 1) return `<div class="info-gallery${group.length === 2 ? " info-gallery--two" : ""}">${html}</div>`;
  return html;
}

const AUTO_LINK = /^(\S+@\S+\.\w+|https?:\/\/\S+|www\.\S+)$/i;

function cellHtml(value) {
  const text = typeof value === "string" ? value : value?.tekst ?? "";
  const raw = typeof value === "object" && value?.link ? value.link : AUTO_LINK.test(text) ? (text.includes("@") && !text.startsWith("http") ? `mailto:${text}` : text) : "";
  const href = safeHref(raw);
  const label = esc(text).replace("@", "@<wbr>");
  return href ? `<a ${linkAttrs(href)}>${label}</a>` : label;
}

const cellText = (value) => (typeof value === "string" ? value : value?.tekst ?? "");

function renderTable(table) {
  const rows = (table.rijen ?? []).map((r) => r.cellen ?? []).filter((cells) => cells.some((c) => cellText(c)));
  if (!rows.length) return "";
  const columns = Math.max(...rows.map((r) => r.length));
  const [first, ...rest] = rows;
  const hasHead = rest.length > 1 && (!cellText(first[0]) || columns >= 4);
  const tag = (name, value) => `<${name}>${cellHtml(value)}</${name}>`;
  if (columns === 2 && !hasHead) {
    return `<dl class="info-facts">${rows.map((r) => `<div><dt>${cellHtml(r[0])}</dt><dd>${cellHtml(r[1])}</dd></div>`).join("")}</dl>`;
  }
  const head = hasHead ? `<thead><tr>${first.map((c) => tag("th", c)).join("")}</tr></thead>` : "";
  const body = (hasHead ? rest : rows).map((r) => `<tr>${r.map((c) => tag("td", c)).join("")}</tr>`).join("");
  const wide = columns >= 3 ? " info-table--wide" : "";
  return `<div class="info-table${wide}"><table>${head}<tbody>${body}</tbody></table></div>`;
}

const YOUTUBE_ID = /^[\w-]{11}$/;

function noCookie(url) {
  if (!url.hostname.includes("youtu")) return url;
  const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") ?? url.pathname.split("/").filter(Boolean).pop();
  return YOUTUBE_ID.test(id ?? "") ? new URL(`https://www.youtube-nocookie.com/embed/${id}`) : url;
}

function renderEmbed(embed) {
  let url;
  try {
    url = new URL(embed.url);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || !EMBED_HOSTS.includes(url.hostname)) return `<p><a ${linkAttrs(embed.url)}>${esc(embed.titel || embed.url)}</a></p>`;
  url = noCookie(url);
  const kind = url.hostname.includes("youtube") ? "video" : url.pathname.includes("calendar") || url.hostname.startsWith("calendar") ? "agenda" : "kaart";
  return `<div class="info-embed info-embed--${kind}"><iframe src="${esc(url.href)}" title="${esc(embed.titel || kind)}" loading="lazy" allowfullscreen></iframe></div>`;
}

const VIDEO_SOURCE = /^https:\/\/cdn\.sanity\.io\/files\/19o0pdrn\/production\/[\w-]+\.(mp4|mov|webm)$/i;

function renderVideo(video) {
  if (!VIDEO_SOURCE.test(video.url ?? "")) return "";
  const caption = video.onderschrift ? `<figcaption>${esc(video.onderschrift)}</figcaption>` : "";
  return `<figure class="info-video"><video src="${esc(video.url)}#t=0.1" controls playsinline preload="metadata"></video>${caption}</figure>`;
}

function renderList(items) {
  let html = "";
  const stack = [];
  for (const item of items) {
    const level = item.level ?? 1;
    const tag = item.listItem === "number" ? "ol" : "ul";
    while (stack.length > level) html += `</li></${stack.pop()}>`;
    if (stack.length === level) html += "</li>";
    while (stack.length < level) {
      stack.push(tag);
      html += `<${tag}>`;
    }
    html += `<li>${renderSpans(item)}`;
  }
  while (stack.length) html += `</li></${stack.pop()}>`;
  return html;
}

function renderButton(block) {
  const href = ownHref(block.link) ?? safeHref(block.link);
  if (!href || !block.tekst) return "";
  const qr = block.qrUrl ? `<img class="info-cta__qr" src="${esc(block.qrUrl)}?w=240&auto=format" alt="" width="120" height="120" loading="lazy"><span class="info-cta__hint">of scan de QR-code</span>` : "";
  return `<div class="info-cta"><a class="btn btn--accent info-cta__btn" ${linkAttrs(href)}><span>${esc(block.tekst)}<span aria-hidden="true">&nbsp;&rarr;</span></span></a>${qr}</div>`;
}

function renderBlocks(blocks = []) {
  const out = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block._type === "block" && block.listItem) {
      const items = [];
      while (blocks[i]?._type === "block" && blocks[i].listItem) items.push(blocks[i++]);
      i -= 1;
      out.push(renderList(items));
    } else if (block._type === "block") {
      const tag = TEXT_TAGS[block.style] ?? "p";
      out.push(`<${tag}>${renderSpans(block)}</${tag}>`);
    } else if (block._type === "image" || block._type === "icoon") {
      const kind = kindOf(block);
      const group = [];
      if (isSide(block)) group.push(blocks[i++]);
      else while ((blocks[i]?._type === "image" || blocks[i]?._type === "icoon") && kindOf(blocks[i]) === kind && !isSide(blocks[i])) group.push(blocks[i++]);
      i -= 1;
      out.push(renderGroup(group));
    } else if (block._type === "tabel") out.push(renderTable(block));
    else if (block._type === "insluiten") out.push(renderEmbed(block));
    else if (block._type === "video") out.push(renderVideo(block));
    else if (block._type === "knop") {
      const group = [];
      while (blocks[i]?._type === "knop") group.push(blocks[i++]);
      i -= 1;
      out.push(`<div class="info-ctas">${group.map(renderButton).join("")}</div>`);
    }
    else if (block._type === "formulier") out.push(`<p class="info-form">Hier stond op de oude site een formulier${block.omschrijving ? ` (${esc(block.omschrijving)})` : ""}. Dat formulier moet nog opnieuw gebouwd worden.</p>`);
  }
  return out.join("");
}

const notice = (text) =>
  `<aside class="info-missing"><strong>Bestaat nog niet of is nog niet compleet</strong><p>${esc(text).replace(/\n/g, "<br>")}</p></aside>`;

function renderSection(section, page, index) {
  const title = section.titel && !(page.onderdelen.length === 1 && section.titel === page.titel) ? section.titel : "";
  const body = renderBlocks(section.inhoud);
  if (page.weergave === "uitklap" && page.onderdelen.length > 1) {
    return `<details class="info-part info-part--fold" id="${esc(section.anker)}"${index === 0 ? " open" : ""}><summary>${esc(section.titel)}</summary><div class="info-text">${body}</div></details>`;
  }
  return `<section class="info-part" id="${esc(section.anker)}">${title ? `<h2 class="sc-display sc-display--md">${esc(title)}</h2>` : ""}<div class="info-text">${body}</div></section>`;
}

function renderSideNav(page, slug) {
  const links = page.menu === "Club"
    ? CLUB_MENU.map(([titel, target]) => ({ titel, href: target.startsWith("https://") ? target : `pagina.html?p=${target}`, current: target === slug }))
    : [
      ...page.zusjes.map((p) => ({ titel: p.titel, href: `pagina.html?p=${p.slug}`, current: p.slug === slug })),
      ...(EXTRA_LINKS[page.menu] ?? []),
    ];
  const inClubMenu = new Set(page.menu === "Club" ? CLUB_MENU.map(([, target]) => target).filter((t) => t.startsWith(`${slug}#`)).map((t) => t.split("#")[1]) : []);
  const clubLabel = page.menu === "Club" ? CLUB_MENU.find(([, target]) => target === slug)?.[0] : null;
  const onderdelen = page.onderdelen.filter((o) => !inClubMenu.has(o.anker) && o.titel !== clubLabel);
  const sub =
    onderdelen.length > 1
      ? `<ul class="info-nav__sub" aria-label="Op deze pagina">${onderdelen.map((o) => `<li><a href="#${esc(o.anker)}">${esc(o.titel)}</a></li>`).join("")}</ul>`
      : "";
  const hasCurrent = links.some((l) => l.current);
  return `<p class="info-nav__label">${esc(page.menu === "Footer" ? "Overig" : page.menu)}</p><ul>${links
    .map((l) => `<li><a href="${esc(l.href)}"${l.current ? ' aria-current="page"' : ""}>${esc(l.titel)}</a>${l.current ? sub : ""}</li>`)
    .join("")}</ul>${!hasCurrent && sub ? `<p class="info-nav__label">Op deze pagina</p>${sub}` : ""}`;
}

function setupZoom() {
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  dialog.innerHTML = '<img alt=""><button type="button" class="lightbox__prev" aria-label="Vorige">&#8249;</button><button type="button" class="lightbox__next" aria-label="Volgende">&#8250;</button><button type="button" class="lightbox__close" aria-label="Sluiten">&times;</button>';
  document.body.append(dialog);
  const img = dialog.querySelector("img");
  let list = [];
  let index = 0;
  const show = (i) => {
    index = (i + list.length) % list.length;
    img.src = list[index].dataset.zoom;
    img.alt = list[index].querySelector("img")?.alt ?? "";
  };
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-zoom]");
    if (!button) return;
    list = [...button.closest(".info-text").querySelectorAll("[data-zoom]")];
    show(list.indexOf(button));
    dialog.showModal();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest(".lightbox__prev")) show(index - 1);
    else if (event.target.closest(".lightbox__next")) show(index + 1);
    else dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
}

function openFromHash() {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target?.tagName === "DETAILS") {
    target.open = true;
    target.scrollIntoView();
  }
}

async function renderPage(slug) {
  const page = await sanity(PAGE_QUERY, { slug });
  if (!page) return renderIndex(`De pagina "${slug}" bestaat niet (meer). Kies hieronder een pagina.`);
  document.title = `${page.titel} | Be Quick '28`;
  document.querySelector("[data-info-kicker]").textContent = "Be Quick '28";
  document.querySelector("[data-info-title]").textContent = page.titel;
  document.querySelector("[data-info-nav]").innerHTML = renderSideNav(page, slug);
  document.querySelector("[data-info-body]").innerHTML =
    (page.ontbreekt ? notice(page.ontbreekt) : "") + (page.onderdelen ?? []).map((s, i) => renderSection(s, page, i)).join("") + (CONTACT_SLUGS.includes(slug) ? contactFormHtml() : "");
  setupContactForm();
  for (const link of document.querySelectorAll('.nav__links a[href^="pagina.html"]')) {
    if (page.zusjes.some((p) => link.getAttribute("href") === `pagina.html?p=${p.slug}`)) link.setAttribute("aria-current", "page");
  }
  setupZoom();
  openFromHash();
  window.addEventListener("hashchange", openFromHash);
}

const NEWS_LIST_FIELDS = "{_id, titel, datum, categorie}";
const ARCHIVE_QUERY = `*[_type == "nieuwsbericht" && !(_id in path("drafts.**")) && gearchiveerd != true] | order(datum desc)${NEWS_LIST_FIELDS}`;
const OLD_NEWS_QUERY = `*[_type == "nieuwsbericht" && !(_id in path("drafts.**")) && gearchiveerd == true] | order(datum desc)${NEWS_LIST_FIELDS}`;
const SEASON_START_MONTH = 6;
const seasonOf = (iso) => {
  const d = new Date(iso);
  const start = d.getMonth() >= SEASON_START_MONTH ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${start + 1}`;
};
const CATEGORIES = ["Heren 1", "Vrouwen 1", "Senioren", "Jeugd", "Activiteiten", "Clubnieuws"];
const monthLabel = (iso) => new Date(iso).toLocaleDateString("nl-NL", { month: "long", year: "numeric" });
const shortDate = (iso) => new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });

function renderArchiveList(items) {
  const months = [];
  for (const item of items) {
    const label = item.datum ? monthLabel(item.datum) : "Zonder datum";
    if (months.at(-1)?.label !== label) months.push({ label, items: [] });
    months.at(-1).items.push(item);
  }
  return months
    .map(({ label, items: list }) =>
      `<section class="block news-archive__month"><h2 class="page__kicker">${esc(label)}</h2><ul class="news-archive__list">${list
        .map((item) => `<li><a href="${esc(articleHref(item))}"><span class="news-archive__date">${item.datum ? esc(shortDate(item.datum)) : ""}</span><span class="news-archive__title">${esc(item.titel)}</span><span class="news-archive__cat">${esc(item.categorie || "Clubnieuws")}</span></a></li>`)
        .join("")}</ul></section>`,
    )
    .join("");
}

function renderNewsList(body, items) {
  const present = CATEGORIES.filter((cat) => items.some((item) => (item.categorie || "Clubnieuws") === cat));
  body.querySelector("[data-news-filter]").innerHTML = ["Alles", ...present]
    .map((cat, i) => `<button type="button" data-cat="${esc(cat)}" aria-pressed="${i === 0}">${esc(cat)}</button>`)
    .join("");
  body.querySelector("[data-archive-list]").innerHTML = items.length ? renderArchiveList(items) : '<p class="sl-empty">Geen berichten.</p>';
  body.querySelector("[data-news-filter]").onclick = (event) => {
    const button = event.target.closest("button[data-cat]");
    if (!button) return;
    const cat = button.dataset.cat;
    body.querySelectorAll("[data-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    const shown = cat === "Alles" ? items : items.filter((item) => (item.categorie || "Clubnieuws") === cat);
    body.querySelector("[data-archive-list]").innerHTML = renderArchiveList(shown);
  };
}

function setNewsHeader(title) {
  document.title = `${title} | Be Quick '28`;
  document.querySelector("[data-info-kicker]").textContent = "Be Quick '28";
  document.querySelector("[data-info-title]").textContent = title;
  document.querySelector("[data-info-nav]")?.remove();
}

async function renderArchive() {
  const items = await sanity(ARCHIVE_QUERY);
  setNewsHeader("Alle berichten");
  const body = document.querySelector("[data-info-body]");
  body.innerHTML = `<div class="news-archive"><div class="news-archive__filter" role="group" aria-label="Filter op categorie" data-news-filter></div><div data-archive-list></div><p class="news-archive__more"><a class="spread__more" href="pagina.html?archief">Oudere berichten in het archief</a></p></div>`;
  renderNewsList(body, items);
}

async function renderOldNews(requested) {
  const items = await sanity(OLD_NEWS_QUERY);
  setNewsHeader("Nieuwsarchief");
  markNoindex();
  const seasons = [...new Set(items.filter((i) => i.datum).map((i) => seasonOf(i.datum)))];
  const body = document.querySelector("[data-info-body]");
  if (!seasons.length) {
    body.innerHTML = '<div class="news-archive"><p class="sl-empty">Er staan nog geen berichten in het archief.</p><p><a class="spread__more" href="pagina.html?nieuws">Naar het nieuws</a></p></div>';
    return;
  }
  const show = (season) => {
    body.querySelectorAll("[data-season]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.season === season)));
    history.replaceState(null, "", `pagina.html?archief=${season}`);
    renderNewsList(body, items.filter((i) => i.datum && seasonOf(i.datum) === season));
  };
  body.innerHTML = `<div class="news-archive"><label class="news-archive__season">Seizoen <select data-season-select>${seasons
    .map((season) => `<option value="${esc(season)}">${esc(season)}</option>`)
    .join("")}</select></label><div class="news-archive__filter" role="group" aria-label="Filter op categorie" data-news-filter></div><div data-archive-list></div><p class="news-archive__more"><a class="spread__more" href="pagina.html?nieuws">Naar het actuele nieuws</a></p></div>`;
  const select = body.querySelector("[data-season-select]");
  select.value = seasons.includes(requested) ? requested : seasons[0];
  select.addEventListener("change", () => show(select.value));
  show(select.value);
}

const SEARCH_MIN = 2;
const SEARCH_QUERY = `{
  "paginas": *[_type == "infopagina" && !(_id in path("drafts.**")) && menu != "Niet in menu" && (titel match $q || count(onderdelen[titel match $q || pt::text(inhoud) match $q]) > 0)]
    | score(boost(titel match $q, 3))
    | order(_score desc)[0...12]{titel, "slug": slug.current, menu, "anker": onderdelen[titel match $q || pt::text(inhoud) match $q][0].anker},
  "teams": *[_type == "team" && (naam match $q || korteNaam match $q) && defined(sportlinkTeamcode)][0...8]{naam, korteNaam, sportlinkTeamcode},
  "berichten": *[_type == "nieuwsbericht" && !(_id in path("drafts.**")) && (titel match $q || samenvatting match $q || pt::text(tekst) match $q)]
    | score(boost(titel match $q, 4), boost(samenvatting match $q, 2))
    | order(_score desc, datum desc)[0...40]{_id, titel, datum, categorie, gearchiveerd}
}`;

const searchTerms = (text) => text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, "")).filter((w) => w.length >= SEARCH_MIN).map((w) => `${w}*`);

function searchResults(result) {
  const pages = result.paginas.map((p) => `<li><a href="pagina.html?p=${esc(p.slug)}${p.anker ? `#${esc(p.anker)}` : ""}"><span class="news-archive__title">${esc(p.titel)}</span><span class="news-archive__cat">${esc(p.menu === "Footer" ? "Overig" : p.menu)}</span></a></li>`);
  const teams = result.teams.map((t) => `<li><a href="team.html?team=${esc(t.sportlinkTeamcode)}"><span class="news-archive__title">${esc(t.korteNaam || t.naam)}</span><span class="news-archive__cat">Team</span></a></li>`);
  const news = result.berichten.map((b) => `<li><a href="${esc(articleHref(b))}"><span class="news-archive__date">${b.datum ? esc(longDate(b.datum)) : ""}</span><span class="news-archive__title">${esc(b.titel)}</span><span class="news-archive__cat">${esc(b.gearchiveerd && b.datum ? `Archief ${seasonOf(b.datum)}` : b.categorie || "Clubnieuws")}</span></a></li>`);
  const group = (title, items) => (items.length ? `<section class="block news-archive__month"><h2 class="page__kicker">${title}</h2><ul class="news-archive__list">${items.join("")}</ul></section>` : "");
  const total = pages.length + teams.length + news.length;
  return total ? group("Pagina's", pages) + group("Teams", teams) + group("Nieuws", news) : '<p class="sl-empty">Niets gevonden. Probeer een ander woord.</p>';
}

async function renderSearch(text) {
  setNewsHeader("Zoeken");
  document.querySelector("[data-info-kicker]").textContent = "Be Quick '28";
  const body = document.querySelector("[data-info-body]");
  body.innerHTML = `<div class="news-archive"><form class="site-search" role="search" action="pagina.html"><label class="visually-hidden" for="zoekveld">Zoeken op de site</label><input id="zoekveld" name="zoek" type="search" placeholder="Zoek op nieuws, teams of pagina's" value="${esc(text)}" autocomplete="off"><button type="submit">Zoeken</button></form><div data-search-results></div></div>`;
  const input = body.querySelector("#zoekveld");
  if (!text) input.focus();
  const terms = searchTerms(text);
  const out = body.querySelector("[data-search-results]");
  if (!terms.length) {
    out.innerHTML = text ? '<p class="sl-empty">Typ minstens twee letters.</p>' : "";
    return;
  }
  out.innerHTML = '<p class="sl-empty">Zoeken…</p>';
  const result = await sanity(SEARCH_QUERY, { q: terms });
  out.innerHTML = searchResults(result);
}

async function renderIndex(message = "") {
  const pages = await sanity(INDEX_QUERY);
  const groups = MENU_ORDER.map((menu) => [menu, pages.filter((p) => p.menu === menu)]).filter(([, list]) => list.length);
  document.querySelector("[data-info-title]").textContent = "Alle pagina's";
  document.querySelector("[data-info-nav]").remove();
  document.querySelector("[data-info-body]").innerHTML =
    (message ? `<p class="sl-empty">${esc(message)}</p>` : "") +
    `<div class="info-index">${groups
      .map(
        ([menu, list]) =>
          `<section class="block"><h2 class="sc-display sc-display--md">${esc(menu === "Footer" ? "Overig" : menu)}</h2><ul>${list
            .map((p) => `<li><a href="pagina.html?p=${esc(p.slug)}">${esc(p.titel)}</a>${p.ontbreekt ? ' <span class="tag tag--todo">aan te vullen</span>' : ""}</li>`)
            .join("")}</ul></section>`,
      )
      .join("")}</div>`;
}

const articleHref = (item) => `pagina.html?bericht=${encodeURIComponent(item._id)}`;
const longDate = (iso) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

function renderArticleBody(article) {
  const label = article.gearchiveerd && article.datum ? `Archief · seizoen ${seasonOf(article.datum)}` : article.categorie || "Clubnieuws";
  const meta = [label, article.datum ? longDate(article.datum) : "", article.auteur ? `door ${article.auteur.trim()}` : ""].filter(Boolean).join(" · ");
  const date = meta ? `<p class="info-source">${esc(meta)}</p>` : "";
  const intro = article.samenvatting ? `<p><strong>${esc(article.samenvatting)}</strong></p>` : "";
  const photo = article.foto?.url ? renderImage(article.foto, "foto", false) : "";
  const body = article.tekst?.length ? renderBlocks(article.tekst) : "";
  return `<section class="info-part"><div class="info-text">${date}${photo}${intro}${body}</div></section>`;
}

function markNoindex() {
  if (document.querySelector('meta[name="robots"]')) return;
  const meta = document.createElement("meta");
  meta.name = "robots";
  meta.content = "noindex";
  document.head.append(meta);
}

function showArticle(article, recent = []) {
  document.title = `${article.titel} | Be Quick '28`;
  if (article.gearchiveerd) markNoindex();
  document.querySelector("[data-info-kicker]").textContent = "Be Quick '28";
  document.querySelector("[data-info-title]").textContent = article.titel;
  const nav = document.querySelector("[data-info-nav]");
  if (nav) {
    const links = recent.map((item) => [articleHref(item), item.titel]).filter(([href]) => href);
    nav.innerHTML = links.length ? `<p class="page__kicker">Meer nieuws</p><ul>${links.map(([href, titel]) => `<li><a ${linkAttrs(href)}>${esc(titel)}</a></li>`).join("")}</ul>` : "";
  }
  document.querySelector("[data-info-body]").innerHTML = renderArticleBody(article);
  setupZoom();
}

async function renderArticle(id) {
  const [article, recent] = await Promise.all([sanity(ARTICLE_QUERY, { id }), sanity(RECENT_QUERY, { id })]);
  if (!article) return renderIndex("Dit bericht bestaat niet (meer).");
  showArticle(article, recent);
}

function isValidPreview(item) {
  return item && typeof item.titel === "string" && (!item.tekst || Array.isArray(item.tekst));
}

function startArticlePreview() {
  const bar = document.createElement("div");
  bar.className = "voorbeeld-balk";
  bar.setAttribute("role", "status");
  bar.textContent = "Voorbeeld: zo komt het bericht op de site. Nog niet gepubliceerd? Dan ziet alleen u dit.";
  document.body.prepend(bar);
  addEventListener("message", (event) => {
    if (!PREVIEW_ORIGINS.includes(event.origin) || event.data?.type !== "bq-voorbeeld") return;
    if (isValidPreview(event.data.bericht)) showArticle(event.data.bericht);
  });
  PREVIEW_ORIGINS.forEach((origin) => window.parent.postMessage({ type: "bq-voorbeeld-klaar" }, origin));
}

const MOVED_PAGES = {
  "lidmaatschap-regelen": { wijzigingen: "wijzigingen", overschrijven: "overschrijven", afmelden: "afmelden", verzekeringen: "verzekeringen", jeugdsportfonds: "jeugdsportfonds", "": "wijzigingen" },
  vrijwilligers: { "info-begeleiding": "info-begeleiding", "": "info-begeleiding" },
};
function redirectMovedPage() {
  const moved = MOVED_PAGES[new URLSearchParams(location.search).get("p")];
  if (!moved) return;
  const target = moved[location.hash.slice(1)] ?? moved[""];
  location.replace(`pagina.html?p=${target}`);
}
redirectMovedPage();

const params = new URLSearchParams(location.search);
const slug = params.get("p");
const articleId = params.get("bericht");
const isPreview = params.has("voorbeeld") && window.parent !== window;
const route = () => isPreview && articleId === "voorbeeld"
  ? startArticlePreview()
  : articleId
    ? renderArticle(articleId)
    : params.has("nieuws")
      ? renderArchive()
    : params.has("zoek")
      ? renderSearch(params.get("zoek") ?? "")
    : params.has("archief")
      ? renderOldNews(params.get("archief"))
      : params.has("sponsoren")
        ? renderSponsorPage(sanity)
      : slug
        ? renderPage(slug)
      : renderIndex();
const start = loadOwnLinks().then(route);
start.catch((error) => {
  console.error("Pagina niet geladen:", error);
  document.querySelector("[data-info-body]").innerHTML = '<p class="sl-empty">Deze pagina kon niet geladen worden. Probeer het later opnieuw.</p>';
});
