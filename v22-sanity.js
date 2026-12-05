const PROJECT_ID = "19o0pdrn";
const DATASET = "production";
const API_VERSION = "2025-02-19";
const NEWS_GRID_COUNT = 10;
const AGENDA_COUNT = 4;
const RESULTS_COUNT = 3;
const HOME_TEAMS = ["Heren 1", "Vrouwen 1"];
const LOCALE = "nl-NL";
const TIME_ZONE = "Europe/Amsterdam";

const IMAGE = `{alt, hotspot, asset->{url}}`;
const NEWS_FIELDS = `{titel, datum, categorie, samenvatting, link, foto${IMAGE}}`;
const QUERY = `{
  "lead": *[_type == "nieuwsbericht" && plaats == "hoofd"] | order(datum desc)[0]${NEWS_FIELDS},
  "news": *[_type == "nieuwsbericht" && !(plaats == "hoofd")] | order(datum desc)[0...${NEWS_GRID_COUNT}]${NEWS_FIELDS},
  "agenda": *[_type == "activiteit" && datum >= now()] | order(datum asc)[0...${AGENDA_COUNT}]{titel, datum, details, link},
  "home": *[_type == "wedstrijd" && locatie == "thuis" && aftrap >= now()] | order(aftrap asc){tegenstander, aftrap, "team": team->korteNaam},
  "results": *[_type == "wedstrijd" && defined(doelpuntenBeQuick)] | order(aftrap desc)[0...${RESULTS_COUNT}]{tegenstander, doelpuntenBeQuick, doelpuntenTegenstander, "team": team->korteNaam},
  "page": *[_id == "voorpagina"][0]{
    meldingAan, meldingTekst, meldingLinktekst, meldingLink,
    pupil{naam, toelichting, foto${IMAGE}},
    vrijwilliger{naam, toelichting, foto${IMAGE}},
    "sponsor": sponsorVanDeWeek->{naam, verhaal, website, logo${IMAGE}},
    sponsorplekken[]${IMAGE}
  },
  "sponsors": *[_type == "sponsor"] | order(naam asc){naam, niveau, website, inSponsorbalk, logo${IMAGE}}
}`;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const safeUrl = (value, fallback = "#") => (/^https?:\/\//.test(value ?? "") ? value : fallback);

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

function renderLead(lead) {
  const target = document.querySelector("[data-news-lead]");
  if (!target || !lead) return;
  target.innerHTML = `
        <a class="sticker news-lead__card is-stuck" href="${esc(safeUrl(lead.link))}">
          <img src="${esc(imageUrl(lead.foto, 1600, 1000))}" width="1600" height="1000" alt="${esc(lead.foto?.alt)}">
          <span class="news-lead__text"><span class="tag">${esc(lead.categorie || "Clubnieuws")}</span><strong>${esc(lead.titel)}</strong><em>${esc(lead.samenvatting || longDate(lead.datum))}</em><span class="more">Lees het bericht</span></span>
        </a>`;
}

function renderNewsGrid(items) {
  const target = document.querySelector("[data-news-grid]");
  if (!target || !items?.length) return;
  target.innerHTML = items
    .map(
      (item) => `
        <article class="slot">
          <a class="sticker is-stuck" href="${esc(safeUrl(item.link))}">
            <img src="${esc(imageUrl(item.foto, 640, 427))}" width="640" height="427" alt="${esc(item.foto?.alt)}" loading="lazy">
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
      (r) => `<li><span>${esc(r.team)} <i>tegen</i> ${esc(r.tegenstander)}</span><b class="sc-nums">${esc(r.doelpuntenBeQuick)}-${esc(r.doelpuntenTegenstander)}</b></li>`,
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
    link.href = safeUrl(page.meldingLink);
    link.textContent = page.meldingLinktekst || "Lees meer";
  }
}

function renderSpotlight(page) {
  const items = document.querySelectorAll(".sticker--swap .swap");
  [page?.pupil, page?.vrijwilliger].forEach((person, i) => {
    const item = items[i];
    if (!item || !person?.foto) return;
    const label = i === 0 ? "Pupil van de week" : "Vrijwilliger van de week";
    item.querySelector("img").src = imageUrl(person.foto, 800, 533);
    item.querySelector(".swap__cap").innerHTML = `<b>03</b> ${esc(label)}: ${esc(person.naam)}`;
  });
}

function renderSponsorWeek(sponsor) {
  const week = document.querySelector("[data-sponsor-week]");
  if (!week || !sponsor) return;
  const logo = week.querySelector(".spons__logo");
  logo.innerHTML = sponsor.logo ? `<img src="${esc(sponsor.logo.asset.url)}" alt="${esc(sponsor.naam)}">` : `<span class="tier__text">${esc(sponsor.naam)}</span>`;
  week.querySelector(".spons__copy h3").textContent = sponsor.naam;
  if (sponsor.verhaal) week.querySelector(".spons__copy p:not(.spons__kicker)").textContent = sponsor.verhaal;
  if (sponsor.website) week.querySelector(".spons__copy .link").href = safeUrl(sponsor.website);
}

function renderSponsorPhotos(photos) {
  const park = document.querySelector(".spons__park");
  if (!park || !photos?.length) return;
  park.querySelectorAll("img").forEach((img) => img.remove());
  const html = photos.map((p, i) => `<img${i === 0 ? ' class="is-active"' : ""} src="${esc(imageUrl(p, 900, 600))}" alt="${esc(p.alt)}" loading="lazy">`).join("");
  park.insertAdjacentHTML("afterbegin", html);
}

const sponsorMark = (s, alt = s.naam) =>
  s.logo ? `<img src="${esc(s.logo.asset.url)}" alt="${esc(alt)}" loading="lazy">` : `<span class="tier__text">${esc(s.naam)}</span>`;

function renderTiers(sponsors) {
  const tiers = document.querySelector("[data-sponsor-tiers]");
  if (!tiers || !sponsors?.length) return;
  ["goud", "zilver", "brons"].forEach((level) => {
    const list = tiers.querySelector(`.tier--${level} ul`);
    const members = sponsors.filter((s) => s.niveau === level);
    if (!list || !members.length) return;
    list.innerHTML = members.map((s) => `<li>${sponsorMark(s)}</li>`).join("");
  });
}

function renderTicker(sponsors) {
  const track = document.querySelector("[data-ticker-track]");
  const shown = sponsors?.filter((s) => s.inSponsorbalk !== false) ?? [];
  if (!track || !shown.length) return;
  const repeats = Math.max(2, Math.ceil(12 / shown.length));
  const items = (isCopy) =>
    Array.from({ length: repeats }, () =>
      shown.map((s) => (s.logo ? `<li>${sponsorMark(s, isCopy ? "" : s.naam)}</li>` : `<li class="ticker__text">${esc(s.naam)}</li>`)).join(""),
    ).join("");
  track.innerHTML = `<ul class="ticker__set">${items(false)}</ul><ul class="ticker__set" aria-hidden="true">${items(true)}</ul>`;
}

function render(content) {
  renderLead(content.lead);
  renderNewsGrid(content.news);
  renderAgenda(content.agenda);
  renderHomeMatches(content.home);
  renderResults(content.results);
  renderNotice(content.page);
  renderSpotlight(content.page);
  renderSponsorWeek(content.page?.sponsor);
  renderSponsorPhotos(content.page?.sponsorplekken);
  renderTiers(content.sponsors);
  renderTicker(content.sponsors);
  document.documentElement.dataset.content = "sanity";
}

fetchContent()
  .then(render)
  .catch((error) => {
    console.error("[bequick] inhoud uit Sanity niet geladen, vaste demo-inhoud blijft staan", error);
  });
