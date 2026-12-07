import { esc } from "./sportlink.js";

const SANITY_QUERY_URL = "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production";
const IMAGE_WIDTH = 1200;
const EMBED_HOSTS = ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "www.google.com", "calendar.google.com", "maps.google.com"];
const MENU_ORDER = ["Wedstrijden", "Lid worden", "Club", "Sponsoren", "Contact", "Footer"];
const EXTRA_LINKS = {
  Wedstrijden: [{ titel: "Programma en uitslagen", href: "wedstrijden.html" }, { titel: "Teams en standen", href: "team.html" }],
  Sponsoren: [{ titel: "Onze sponsoren", href: "index.html#sponsoren" }],
};

const PAGE_QUERY = `*[_type == "infopagina" && slug.current == $slug][0]{
  titel, ontbreekt, weergave, menu,
  onderdelen[]{titel, anker, bron, inhoud[]{..., _type == "image" => {"url": asset->url, "w": asset->metadata.dimensions.width}}},
  "zusjes": *[_type == "infopagina" && menu == ^.menu] | order(volgorde asc){titel, "slug": slug.current}
}`;
const INDEX_QUERY = `*[_type == "infopagina" && menu != "Niet in menu"] | order(volgorde asc){titel, menu, ontbreekt, "slug": slug.current}`;

async function sanity(query, params = {}) {
  const search = new URLSearchParams({ query, perspective: "published" });
  for (const [name, value] of Object.entries(params)) search.set(`$${name}`, JSON.stringify(value));
  const response = await fetch(`${SANITY_QUERY_URL}?${search}`);
  if (!response.ok) throw new Error(`Sanity: ${response.status}`);
  return (await response.json()).result;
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
          const href = safeHref(defs[mark].href);
          if (href) html = `<a ${linkAttrs(href)}>${html}</a>`;
        }
      }
      return html;
    })
    .join("");
}

const TEXT_TAGS = { normal: "p", h2: "h2", h3: "h3", h4: "h4", blockquote: "blockquote" };

function renderImage(image) {
  if (!image.url) return "";
  const width = Math.min(image.w ?? IMAGE_WIDTH, IMAGE_WIDTH);
  const img = `<img src="${esc(image.url)}?w=${IMAGE_WIDTH}&auto=format" alt="${esc(image.alt)}" loading="lazy" style="max-width:min(100%, ${width}px)">`;
  const href = safeHref(image.link);
  return `<figure class="info-img">${href ? `<a ${linkAttrs(href)}>${img}</a>` : img}</figure>`;
}

function renderTable(table) {
  const rows = table.rijen ?? [];
  if (!rows.length) return "";
  const cell = (tag, text) => `<${tag}>${esc(text)}</${tag}>`;
  const [first, ...rest] = rows;
  const hasHead = rest.length > 1 && (!first.cellen[0] || first.cellen.length >= 4);
  const head = hasHead ? `<thead><tr>${first.cellen.map((c) => cell("th", c)).join("")}</tr></thead>` : "";
  const body = (head ? rest : rows).map((r) => `<tr>${r.cellen.map((c) => cell("td", c)).join("")}</tr>`).join("");
  const wide = rows.some((r) => r.cellen.length >= 3) ? " info-table--wide" : "";
  return `<div class="info-table${wide}"><table>${head}<tbody>${body}</tbody></table></div>`;
}

function renderEmbed(embed) {
  let url;
  try {
    url = new URL(embed.url);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || !EMBED_HOSTS.includes(url.hostname)) return `<p><a ${linkAttrs(embed.url)}>${esc(embed.titel || embed.url)}</a></p>`;
  const kind = url.hostname.includes("youtube") ? "video" : url.pathname.includes("calendar") || url.hostname.startsWith("calendar") ? "agenda" : "kaart";
  return `<div class="info-embed info-embed--${kind}"><iframe src="${esc(url.href)}" title="${esc(embed.titel || kind)}" loading="lazy" allowfullscreen></iframe></div>`;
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
    } else if (block._type === "image") {
      const images = [];
      while (blocks[i]?._type === "image") images.push(blocks[i++]);
      i -= 1;
      out.push(images.length > 2 ? `<div class="info-gallery">${images.map(renderImage).join("")}</div>` : images.map(renderImage).join(""));
    } else if (block._type === "tabel") out.push(renderTable(block));
    else if (block._type === "insluiten") out.push(renderEmbed(block));
    else if (block._type === "formulier") out.push(`<p class="info-form">Hier stond op de oude site een formulier${block.omschrijving ? ` (${esc(block.omschrijving)})` : ""}. Dat formulier moet nog opnieuw gebouwd worden.</p>`);
  }
  return out.join("");
}

const notice = (text) =>
  `<aside class="info-missing"><strong>Bestaat nog niet of is nog niet compleet</strong><p>${esc(text).replace(/\n/g, "<br>")}</p></aside>`;

function renderSection(section, page, index) {
  const title = section.titel && !(page.onderdelen.length === 1 && section.titel === page.titel) ? section.titel : "";
  const source = section.bron ? `<p class="info-source">Overgenomen van <a ${linkAttrs(section.bron)}>${esc(section.bron.replace(/^https:\/\/www\./, ""))}</a></p>` : "";
  const body = `${renderBlocks(section.inhoud)}${source}`;
  if (page.weergave === "uitklap" && page.onderdelen.length > 1) {
    return `<details class="info-part info-part--fold" id="${esc(section.anker)}"${index === 0 ? " open" : ""}><summary>${esc(section.titel)}</summary><div class="info-text">${body}</div></details>`;
  }
  return `<section class="info-part" id="${esc(section.anker)}">${title ? `<h2 class="sc-display sc-display--md">${esc(title)}</h2>` : ""}<div class="info-text">${body}</div></section>`;
}

function renderSideNav(page, slug) {
  const links = [
    ...page.zusjes.map((p) => ({ titel: p.titel, href: `pagina.html?p=${p.slug}`, current: p.slug === slug })),
    ...(EXTRA_LINKS[page.menu] ?? []),
  ];
  const toc =
    page.onderdelen.length > 1
      ? `<p class="info-nav__label">Op deze pagina</p><ul>${page.onderdelen.map((o) => `<li><a href="#${esc(o.anker)}">${esc(o.titel)}</a></li>`).join("")}</ul>`
      : "";
  return `<p class="info-nav__label">${esc(page.menu === "Footer" ? "Overig" : page.menu)}</p><ul>${links
    .map((l) => `<li><a href="${esc(l.href)}"${l.current ? ' aria-current="page"' : ""}>${esc(l.titel)}</a></li>`)
    .join("")}</ul>${toc}`;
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
  document.querySelector("[data-info-kicker]").textContent = page.menu === "Footer" ? "Be Quick '28" : page.menu;
  document.querySelector("[data-info-title]").textContent = page.titel;
  document.querySelector("[data-info-nav]").innerHTML = renderSideNav(page, slug);
  document.querySelector("[data-info-body]").innerHTML =
    (page.ontbreekt ? notice(page.ontbreekt) : "") + (page.onderdelen ?? []).map((s, i) => renderSection(s, page, i)).join("");
  for (const link of document.querySelectorAll('.nav__links a[href^="pagina.html"]')) {
    if (page.zusjes.some((p) => link.getAttribute("href") === `pagina.html?p=${p.slug}`)) link.setAttribute("aria-current", "page");
  }
  openFromHash();
  window.addEventListener("hashchange", openFromHash);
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

const slug = new URLSearchParams(location.search).get("p");
(slug ? renderPage(slug) : renderIndex()).catch((error) => {
  console.error("Pagina niet geladen:", error);
  document.querySelector("[data-info-body]").innerHTML = '<p class="sl-empty">Deze pagina kon niet geladen worden. Probeer het later opnieuw.</p>';
});
