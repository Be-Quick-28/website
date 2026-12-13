import { dressingRooms, esc, fieldName, isCancelled, kickoff, matchScore, opponent, sportlink, teamLabel } from "./sportlink.js?v=3";

const PROGRAM_WEEKS = 6;
const PROGRAM_DAYS = PROGRAM_WEEKS * 7;
const RESULT_DAYS = 7;
const TEAM_PROGRAM_DAYS = 90;
const TEAM_RESULT_DAYS = 220;
const TEAM_RESULT_WEEK_OFFSET = -30;
const RECENT_RESULTS = 3;
const RESIZE_DELAY = 150;
const MIN_PROGRAM = 2;
const SANITY_QUERY_URL = "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production";
const SPONSOR_INFO_URL = "pagina.html?p=sponsor-worden";
const TEAM_SPONSORS_QUERY = `{
  "team": *[_type == "team" && sportlinkTeamcode == $code][0].sponsoren[]->{naam, website, "logo": logo.asset->url},
  "kleding": *[_type == "sponsor" && kledingsponsorJeugd == true && !(_id in path("drafts.**"))]{naam, website, "logo": logo.asset->url}
}`;
const LOCAL_TEAMS_QUERY = `*[_type == "team" && defined(sportlinkTeamcode) && !(_id in path("drafts.**"))] | order(korteNaam asc){korteNaam, categorie, "code": sportlinkTeamcode, omschrijving}`;
const RECREANT_CATEGORY = "Recreanten";
const LOCAL_TEXT = {
  [RECREANT_CATEGORY]: "Dit team speelt recreatief en doet niet mee aan een bondscompetitie. Daarom staan hier geen stand, programma of uitslagen.",
  default: "Dit team speelt geen bondscompetitie. Daarom staan hier geen stand, programma of uitslagen.",
};
const localCategory = (t) => {
  if (t.categorie === RECREANT_CATEGORY) return RECREANT_CATEGORY;
  const age = /^J?O(\d+)/i.exec(t.korteNaam ?? "");
  return age ? `Onder ${age[1]}` : "Overig";
};
const ADULT_CATEGORY = /senior|veteran|overig|recreant/i;
const CATEGORY_ORDER = ["Senioren", "Senioren Vrouwen", RECREANT_CATEGORY, "Onder 23", "Onder 20", "Onder 19", "Onder 17", "Onder 15", "Onder 13", "Onder 12", "Onder 11", "Onder 10", "Onder 9", "Onder 8", "Onder 7"];

const stripJM = (name) => String(name ?? "").replace(/(\S)JM\b/g, "$1");
const isOwnName = (name) => /^Be Quick\s?'28/.test(name ?? "");
const ownTeamCode = (m) => String(isOwnName(m.thuisteam) ? m.thuisteamid : m.uitteamid);
const dayKey = (m) => String(m.wedstrijddatum ?? "").slice(0, 10);
const dayTitle = (key) => {
  const label = new Date(`${key}T12:00:00`).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const refereeName = (m) => String(m.scheidsrechter ?? "").replace(/^\S+\s+\(([^)]+)\)\s*/, "$1 ").trim();
const timeOf = (m) => new Date(m.wedstrijddatum).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }).replace(":", ".");

const weekNumber = (key) => {
  const d = new Date(`${key}T12:00:00Z`);
  const thursday = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * 86400000);
  const firstThursday = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((thursday - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
};

function groupByDay(matches) {
  return matches.reduce((groups, match) => {
    const key = dayKey(match);
    return { ...groups, [key]: [...(groups[key] ?? []), match] };
  }, {});
}

function roomsHtml(rooms) {
  if (!rooms.length) return "";
  const chips = rooms.map((r) => `<span class="room"><b>${esc(r.nr)}</b>${esc(r.wie)}</span>`).join("");
  return `<span class="fixture__rooms" aria-label="Kleedkamers" title="Kleedkamers">${chips}</span>`;
}

const MATCH_TYPES = [
  { test: /^regulier$/i, label: "Competitie", mod: "comp" },
  { test: /beker/i, label: "Beker", mod: "beker" },
  { test: /oefen/i, label: "Oefen", mod: "oefen" },
  { test: /nacompetitie/i, label: "Nacompetitie", mod: "beker" },
];
function typeTag(m) {
  const soort = String(m.competitiesoort ?? "");
  if (!soort) return "";
  const type = MATCH_TYPES.find((t) => t.test.test(soort)) ?? { label: soort.charAt(0).toUpperCase() + soort.slice(1), mod: "comp" };
  return `<span class="tag tag--type tag--${type.mod}">${esc(type.label)}</span>`;
}

function matchName(m, linkTeam) {
  const side = (name) => {
    if (!isOwnName(name)) return esc(stripJM(name));
    const own = `<b>${esc(stripJM(name))}</b>`;
    return linkTeam ? `<a class="fixture__own" href="team.html?team=${esc(ownTeamCode(m))}">${own}</a>` : own;
  };
  return `${side(m.thuisteam)} <i>-</i> ${side(m.uitteam)}`;
}

function matchRow(m, { withScore = false, linkTeam = true } = {}) {
  const home = isOwnName(m.thuisteam);
  const score = withScore ? matchScore(m) : null;
  const status = isCancelled(m) ? `<span class="tag tag--off">Afgelast</span>` : "";
  const where = home ? fieldName(m) : m.accommodatie ? `Uit · ${m.accommodatie}` : "Uit";
  const rooms = home && !withScore ? roomsHtml(dressingRooms(m)) : "";
  return `<li class="fixture${home ? " fixture--home" : ""}">
    <span class="fixture__time sc-nums">${esc(timeOf(m))}</span>
    <span class="fixture__type">${typeTag(m)}</span>
    <span class="fixture__match">${matchName(m, linkTeam)}</span>
    <span class="fixture__where">${esc(where)}${rooms}${!withScore && refereeName(m) ? `<span class="fixture__ref">Scheidsrechter: ${esc(refereeName(m))}</span>` : ""}</span>
    <span class="fixture__end">${score ? `<b class="sc-nums">${esc(score)}</b>` : status}</span>
  </li>`;
}

function renderDays(target, matches, options) {
  if (!target) return;
  if (!matches.length) {
    target.innerHTML = `<p class="sl-empty">${options.weeks ? "Geen wedstrijden gepland in deze week." : "Geen wedstrijden in deze periode."}</p>`;
    return;
  }
  const groups = groupByDay(matches);
  const keys = Object.keys(groups).sort(options.newestFirst ? (a, b) => b.localeCompare(a) : (a, b) => a.localeCompare(b));
  target.innerHTML = keys
    .map((key) => `<section class="day"><h3>${esc(dayTitle(key))}</h3><ol class="fixtures">${groups[key].map((m) => matchRow(m, options)).join("")}</ol></section>`)
    .join("");
}

const mondayOf = (key) => {
  const d = new Date(`${key}T12:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
};
const shortDate = (key, offset = 0) =>
  new Date(new Date(`${key}T12:00:00Z`).getTime() + offset * 86400000).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });

function renderWeekNav(nav, weeks, current, onPick) {
  const restStart = addDays(weeks.at(-1), 7);
  nav.innerHTML = weeks
    .map((w) => `<button type="button" data-week="${w}" aria-pressed="${w === current}"><b>Week ${weekNumber(w)}</b><span>${esc(shortDate(w))} - ${esc(shortDate(w, 6))}</span></button>`)
    .join("") +
    `<button type="button" data-week="${REST}" aria-pressed="${current === REST}"><b>Week ${weekNumber(restStart)} - einde seizoen</b><span>${esc(shortDate(restStart))} - ${esc(shortDate(seasonEnd()))}</span></button>`;
  nav.querySelectorAll("[data-week]").forEach((b) => b.addEventListener("click", () => onPick(b.dataset.week)));
  nav.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

const REST = "rest";
const SEASON_END_MONTH = 5;
const SEASON_END_DAY = 30;
const MAX_REST_BLOCKS = 6;
const addDays = (key, days) => new Date(new Date(`${key}T12:00:00Z`).getTime() + days * 86400000).toISOString().slice(0, 10);
function seasonEnd(today = new Date()) {
  const year = today.getMonth() > SEASON_END_MONTH ? today.getFullYear() + 1 : today.getFullYear();
  return new Date(Date.UTC(year, SEASON_END_MONTH, SEASON_END_DAY, 12)).toISOString().slice(0, 10);
}

let restMatches = null;
async function loadRestOfSeason() {
  if (restMatches) return restMatches;
  const end = seasonEnd();
  const blocks = [];
  for (let i = 1; i <= MAX_REST_BLOCKS; i += 1) {
    const block = await sportlink("programma", { aantaldagen: PROGRAM_DAYS, weekoffset: i * PROGRAM_WEEKS, eigenwedstrijden: "JA" });
    blocks.push(...block);
    if (!block.length || block.some((m) => dayKey(m) > end)) break;
  }
  restMatches = blocks.filter((m) => dayKey(m) <= end);
  return restMatches;
}

function bindFilter(target, matches, options) {
  const buttons = document.querySelectorAll("[data-filter]");
  const nav = options.weeks ? document.querySelector("[data-weeks]") : null;
  const firstWeek = mondayOf(new Date().toISOString().slice(0, 10));
  const weeks = Array.from({ length: PROGRAM_WEEKS }, (_, i) =>
    new Date(new Date(`${firstWeek}T12:00:00Z`).getTime() + i * 7 * 86400000).toISOString().slice(0, 10));
  let state = { mode: "alles", week: weeks[0] };
  const restFrom = addDays(weeks.at(-1), 7);
  const apply = async (next) => {
    state = { ...state, ...next };
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === state.mode)));
    if (nav) renderWeekNav(nav, weeks, state.week, (week) => apply({ week }));
    const isRest = nav && state.week === REST;
    if (isRest && !restMatches) target.innerHTML = `<p class="sl-empty">Wedstrijden tot het einde van het seizoen laden...</p>`;
    let source = matches;
    if (isRest) {
      try {
        const rest = await loadRestOfSeason();
        const seen = new Set(matches.map((m) => m.wedstrijdcode));
        source = [...matches, ...rest.filter((m) => !seen.has(m.wedstrijdcode))];
      } catch (error) {
        console.error("Programma einde seizoen laden mislukt", error);
        target.innerHTML = `<p class="sl-empty">Het programma tot het einde van het seizoen kon niet geladen worden. Probeer het later opnieuw.</p>`;
        return;
      }
    }
    const filtered = source.filter((m) =>
      (state.mode === "alles" || (state.mode === "thuis") === isOwnName(m.thuisteam)) &&
      (!nav || (isRest ? dayKey(m) >= restFrom : mondayOf(dayKey(m)) === state.week)));
    renderDays(target, filtered, isRest ? { ...options, weeks: false } : options);
  };
  buttons.forEach((b) => b.addEventListener("click", () => apply({ mode: b.dataset.filter })));
  apply({});
}

async function matchesPage() {
  const [program, results, cancelled] = await Promise.all([
    sportlink("programma", { aantaldagen: PROGRAM_DAYS, eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { aantaldagen: RESULT_DAYS, eigenwedstrijden: "JA" }),
    sportlink("afgelastingen", { aantaldagen: PROGRAM_DAYS }),
  ]);
  bindFilter(document.querySelector("[data-program]"), program, { weeks: true });
  renderDays(document.querySelector("[data-results]"), results, { withScore: true, newestFirst: true });
  const off = document.querySelector("[data-cancelled]");
  if (off) {
    off.innerHTML = cancelled.length
      ? `<ol class="fixtures">${cancelled.map((m) => matchRow(m)).join("")}</ol>`
      : `<p class="sl-empty">Er zijn op dit moment geen wedstrijden afgelast.</p>`;
  }
  scrollToHash();
}

function scrollToHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
}

const isRegular = (team) => team.competitiesoort === "regulier";
const byPoule = (a, b) => Number(a.poulecode) - Number(b.poulecode);

function uniqueTeams(teams) {
  const byCode = new Map();
  for (const team of teams) {
    const current = byCode.get(team.teamcode);
    const better = !current || (isRegular(team) && (!isRegular(current) || byPoule(team, current) > 0));
    if (better) byCode.set(team.teamcode, team);
  }
  return [...byCode.values()];
}

function competitionsOf(teams, teamcode) {
  const list = teams.filter((t) => String(t.teamcode) === String(teamcode) && t.poulecode);
  return [...list.filter(isRegular).sort(byPoule), ...list.filter((t) => !isRegular(t)).sort(byPoule)];
}

function phaseLabel(competition) {
  const phase = /(\d+)e fase/i.exec(competition.competitienaam ?? "");
  if (phase) return `${phase[1]}e fase`;
  if (/beker/i.test(competition.competitiesoort ?? competition.competitienaam ?? "")) return "Beker";
  return isRegular(competition) ? "Competitie" : competition.competitienaam || "Overig";
}

const hasPlayed = (rows) => rows.some((r) => Number(r.gespeeldewedstrijden) > 0);

function currentIndex(competitions, standings) {
  const regular = competitions.map((c, i) => (isRegular(c) ? i : -1)).filter((i) => i >= 0);
  const started = regular.filter((i) => hasPlayed(standings[i]));
  return started.at(-1) ?? regular[0] ?? 0;
}

function renderPhases(competitions, standings, team, onChange) {
  const tabs = document.querySelector("[data-phase-tabs]");
  const show = (index) => {
    const chosen = competitions[index];
    document.querySelector("[data-team-meta]").textContent = [chosen.klassepoule, team.speeldag].filter(Boolean).join(" · ");
    tabs?.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.phase) === index)));
    renderStanding(standings[index]);
  };
  const start = currentIndex(competitions, standings);
  if (tabs && competitions.length > 1) {
    tabs.innerHTML = competitions.map((c, i) => `<button type="button" data-phase="${i}">${esc(phaseLabel(c))}${i === start ? " <small>nu</small>" : ""}</button>`).join("");
    tabs.hidden = false;
    tabs.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      show(Number(b.dataset.phase));
      onChange?.();
    }));
  }
  show(start);
}

function renderTeamSelect(teams, selected) {
  const select = document.querySelector("[data-team-select]");
  if (!select) return;
  select.innerHTML = byCategory(teams)
    .map(
      ([cat, list]) =>
        `<optgroup label="${esc(CATEGORY_TITLES[cat] ?? cat)}">${list
          .map((t) => `<option value="${esc(t.teamcode)}"${String(t.teamcode) === selected ? " selected" : ""}>${esc(teamLabel(t.teamnaam))}</option>`)
          .join("")}</optgroup>`,
    )
    .join("");
  select.addEventListener("change", () => {
    location.search = `?team=${encodeURIComponent(select.value)}`;
  });
}

function renderStanding(rows) {
  const target = document.querySelector("[data-standing]");
  if (!target) return;
  if (!rows.length) {
    target.innerHTML = `<p class="sl-empty">Voor dit team is geen stand beschikbaar. Bij de jongste jeugd worden geen standen bijgehouden.</p>`;
    return;
  }
  const body = rows
    .map(
      (r) => `<tr${r.eigenteam === "true" ? ` class="is-own"` : ""}><td>${esc(r.positie)}</td><th scope="row">${esc(r.teamnaam)}</th><td>${esc(r.gespeeldewedstrijden)}</td><td>${esc(r.gewonnen)}</td><td>${esc(r.gelijk)}</td><td>${esc(r.verloren)}</td><td>${esc(r.doelpuntenvoor)}-${esc(r.doelpuntentegen)}</td><td><b>${esc(r.punten)}</b></td></tr>`,
    )
    .join("");
  target.innerHTML = `<table class="standing sc-nums"><thead><tr><th>#</th><th>Team</th><th title="Gespeeld">G</th><th title="Gewonnen">W</th><th title="Gelijk">GL</th><th title="Verloren">V</th><th>Doelpunten</th><th>Ptn</th></tr></thead><tbody>${body}</tbody></table>`;
}

const byCategory = (teams) => {
  const categories = [...new Set(teams.map((t) => t.leeftijdscategorie || "Overig"))].sort(
    (a, b) => (CATEGORY_ORDER.indexOf(a) + 1 || 99) - (CATEGORY_ORDER.indexOf(b) + 1 || 99),
  );
  return categories.map((cat) => [cat, teams.filter((t) => (t.leeftijdscategorie || "Overig") === cat)]);
};

const CATEGORY_TITLES = { Senioren: "Heren", "Senioren Vrouwen": "Vrouwen" };

function renderOverview(teams) {
  const target = document.querySelector("[data-team-overview]");
  target.innerHTML = byCategory(teams)
    .map(
      ([cat, list]) => `<section class="teams-group"><h2>${esc(CATEGORY_TITLES[cat] ?? cat)}</h2><ul class="teams-grid">${list
        .map((t) => `<li><a href="team.html?team=${esc(t.teamcode)}"><strong>${esc(teamLabel(t.teamnaam))}</strong><span>${esc([t.klassepoule, t.speeldag].filter(Boolean).join(" · "))}</span></a></li>`)
        .join("")}</ul></section>`,
    )
    .join("");
}

async function teamSponsors(code, isYouth) {
  const query = new URLSearchParams({ query: TEAM_SPONSORS_QUERY, $code: JSON.stringify(String(code)), perspective: "published" });
  const response = await fetch(`${SANITY_QUERY_URL}?${query}`);
  if (!response.ok) throw new Error(`Sanity: ${response.status}`);
  const { result } = await response.json();
  const team = (result?.team ?? []).filter(Boolean);
  const kleding = isYouth ? (result?.kleding ?? []).filter((k) => !team.some((t) => t.naam === k.naam)) : [];
  return [...kleding.map((k) => ({ ...k, rol: "Kledingsponsor jeugd" })), ...team];
}

function renderSponsors(sponsors) {
  const target = document.querySelector("[data-team-sponsors]");
  if (!target) return;
  const safe = (url) => (/^https?:\/\//.test(url ?? "") ? url : null);
  const tiles = sponsors
    .map((sp) => {
      const mark = safe(sp.logo) ? `<img src="${esc(sp.logo)}?h=120&fit=max&auto=format" alt="${esc(sp.naam)}" loading="lazy">` : `<span>${esc(sp.naam)}</span>`;
      const rol = sp.rol ? `<small class="team-sponsors__rol">${esc(sp.rol)}</small>` : "";
      return `<li${sp.rol ? ' class="team-sponsors__kleding"' : ""}>${safe(sp.website) ? `<a href="${esc(sp.website)}" target="_blank" rel="noopener" title="${esc(sp.naam)}">${mark}</a>` : mark}${rol}</li>`;
    })
    .join("");
  target.innerHTML = `<ul class="team-sponsors">${tiles}<li class="team-sponsors__cta"><a href="${SPONSOR_INFO_URL}">${sponsors.some((sp) => !sp.rol) ? "Ook sponsor worden?" : "Sponsor van dit team worden?"}</a></li></ul>`;
}

function renderCollapsed(target, matches, count, { newestFirst, label }) {
  if (!target) return;
  if (!matches.length) {
    renderDays(target, matches, {});
    return;
  }
  const sorted = [...matches].sort((a, b) => (newestFirst ? -1 : 1) * String(a.wedstrijddatum).localeCompare(String(b.wedstrijddatum)));
  const shown = sorted.slice(0, count);
  const rest = sorted.slice(count);
  target.innerHTML = `<div data-shown></div>${rest.length ? `<details class="more"><summary>${esc(label)} (${sorted.length})</summary><div data-rest></div></details>` : ""}`;
  const options = { withScore: newestFirst, newestFirst, linkTeam: false };
  renderDays(target.querySelector("[data-shown]"), shown, options);
  if (rest.length) renderDays(target.querySelector("[data-rest]"), rest, options);
}

const PROGRAM_LABEL = { newestFirst: false, label: "Volledig programma" };
const RESULTS_LABEL = { newestFirst: true, label: "Alle uitslagen dit seizoen" };
const isTwoColumns = (grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length > 1;

function fitResults(program, results) {
  const grid = document.querySelector(".team-detail");
  const programBox = document.querySelector("[data-program]");
  const resultsBox = document.querySelector("[data-results]");
  if (!grid || !programBox || !resultsBox) return;
  const [left, right] = grid.children;
  const height = (column) => [...column.children].reduce((sum, block) => sum + block.scrollHeight, 0);
  const counts = { program: Math.min(MIN_PROGRAM, program.length), results: Math.min(RECENT_RESULTS, results.length) };
  const draw = () => {
    renderCollapsed(programBox, program, counts.program, PROGRAM_LABEL);
    renderCollapsed(resultsBox, results, counts.results, RESULTS_LABEL);
  };
  grid.classList.add("is-measuring");
  draw();
  if (isTwoColumns(grid)) {
    const grow = (key, total) => {
      while (counts[key] < total) {
        counts[key] += 1;
        draw();
        if (height(right) > height(left)) {
          counts[key] -= 1;
          draw();
          return false;
        }
      }
      return true;
    };
    if (grow("results", results.length)) grow("program", program.length);
  }
  grid.classList.remove("is-measuring");
}

function watchFit(program, results) {
  let timer;
  const refit = () => {
    clearTimeout(timer);
    timer = setTimeout(() => fitResults(program, results), RESIZE_DELAY);
  };
  addEventListener("resize", refit);
  return refit;
}


async function localTeams() {
  try {
    const query = new URLSearchParams({ query: LOCAL_TEAMS_QUERY, perspective: "published" });
    const response = await fetch(`${SANITY_QUERY_URL}?${query}`);
    if (!response.ok) throw new Error(`Sanity: ${response.status}`);
    const { result } = await response.json();
    return (result ?? [])
      .filter((t) => !/^\d+$/.test(t.code))
      .map((t) => {
        const category = localCategory(t);
        return {
          teamcode: t.code,
          teamnaam: t.korteNaam,
          leeftijdscategorie: category,
          speeldag: category === RECREANT_CATEGORY ? "Recreatief" : "Geen bondscompetitie",
          omschrijving: t.omschrijving,
          isLocal: true,
        };
      });
  } catch (error) {
    console.error("Teams uit Sanity niet geladen:", error);
    return [];
  }
}

function localTeamPage(team) {
  const isRecreant = team.leeftijdscategorie === RECREANT_CATEGORY;
  document.querySelector("[data-team-meta]").textContent = `${team.leeftijdscategorie} · geen bondscompetitie`;
  document.querySelector("#stand h2").textContent = "Over dit team";
  const info = document.querySelector("[data-standing]");
  info.removeAttribute("data-loading");
  info.innerHTML = `<p class="team-about">${esc(team.omschrijving || (isRecreant ? LOCAL_TEXT[RECREANT_CATEGORY] : LOCAL_TEXT.default))}</p>`;
  document.querySelectorAll("#programma, #uitslagen").forEach((el) => el.remove());
  teamSponsors(team.teamcode, !ADULT_CATEGORY.test(team.leeftijdscategorie))
    .then(renderSponsors)
    .catch((error) => {
      console.error("Teamsponsoren niet geladen:", error);
      renderSponsors([]);
    });
}

async function teamPage() {
  const requested = new URLSearchParams(location.search).get("team");
  const [allTeams, extra] = await Promise.all([sportlink("teams"), localTeams()]);
  const teams = [...uniqueTeams(allTeams), ...extra];
  const team = /^[\w-]+$/.test(requested ?? "") ? teams.find((t) => String(t.teamcode) === requested) : null;
  if (!team) {
    document.body.classList.add("is-overview");
    renderOverview(teams);
    return;
  }
  renderTeamSelect(teams, String(team.teamcode));
  document.querySelector("[data-team-name]").textContent = teamLabel(team.teamnaam);
  document.querySelector("[data-team-meta]").textContent = [team.klassepoule, team.speeldag].filter(Boolean).join(" · ");
  document.title = `${teamLabel(team.teamnaam)} | Be Quick '28`;
  if (team.isLocal) return localTeamPage(team);
  const competitions = competitionsOf(allTeams, team.teamcode);
  const [program, results, standings] = await Promise.all([
    sportlink("programma", { teamcode: team.teamcode, aantaldagen: TEAM_PROGRAM_DAYS, eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { teamcode: team.teamcode, aantaldagen: TEAM_RESULT_DAYS, weekoffset: TEAM_RESULT_WEEK_OFFSET, eigenwedstrijden: "JA" }),
    Promise.all(competitions.map((c) => sportlink("poulestand", { poulecode: c.poulecode }).catch(() => []))),
  ]);
  if (competitions.length) renderPhases(competitions, standings, team, () => fitResults(program, results));
  else renderStanding([]);
  fitResults(program, results);
  const refit = watchFit(program, results);
  teamSponsors(team.teamcode, !ADULT_CATEGORY.test(team.leeftijdscategorie || "Overig"))
    .then(renderSponsors)
    .catch((error) => {
      console.error("Teamsponsoren niet geladen:", error);
      renderSponsors([]);
    })
    .finally(refit);
}

function showError(error) {
  console.error(error);
  document.querySelectorAll("[data-loading]").forEach((el) => {
    el.innerHTML = `<p class="sl-empty">De wedstrijdgegevens konden niet worden geladen. Probeer het later opnieuw of kijk in de Voetbal.nl-app.</p>`;
  });
}

const page = document.body.dataset.page;
const run = page === "team" ? teamPage : page === "wedstrijden" ? matchesPage : null;
if (run) run().catch(showError);
