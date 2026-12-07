import { esc, isCancelled, kickoff, opponent, ownScore, ownTeam, placeInfo, sportlink, teamLabel } from "./sportlink.js";

const PROGRAM_DAYS = 7;
const RESULT_DAYS = 7;
const TEAM_PROGRAM_DAYS = 90;
const TEAM_RESULT_DAYS = 220;
const TEAM_RESULT_WEEK_OFFSET = -30;
const DEFAULT_TEAM = "157915";
const CATEGORY_ORDER = ["Senioren", "Senioren Vrouwen", "Onder 23", "Onder 20", "Onder 19", "Onder 17", "Onder 15", "Onder 13", "Onder 12", "Onder 11", "Onder 10", "Onder 9", "Onder 8"];

const isOwnName = (name) => /^Be Quick\s?'28/.test(name ?? "");
const ownTeamCode = (m) => String(isOwnName(m.thuisteam) ? m.thuisteamid : m.uitteamid);
const dayKey = (m) => String(m.wedstrijddatum ?? "").slice(0, 10);
const dayTitle = (key) => {
  const label = new Date(`${key}T12:00:00`).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const timeOf = (m) => new Date(m.wedstrijddatum).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }).replace(":", ".");

function groupByDay(matches) {
  return matches.reduce((groups, match) => {
    const key = dayKey(match);
    return { ...groups, [key]: [...(groups[key] ?? []), match] };
  }, {});
}

function matchRow(m, { withScore = false, linkTeam = true } = {}) {
  const team = teamLabel(ownTeam(m));
  const teamCell = linkTeam ? `<a href="team.html?team=${esc(ownTeamCode(m))}">${esc(team)}</a>` : esc(team);
  const home = isOwnName(m.thuisteam);
  const score = withScore ? ownScore(m) : null;
  const status = isCancelled(m) ? `<span class="tag tag--off">Afgelast</span>` : "";
  const where = home ? placeInfo(m) : m.accommodatie ? `Uit · ${m.accommodatie}` : "Uit";
  return `<li class="fixture${home ? " fixture--home" : ""}">
    <span class="fixture__time sc-nums">${esc(timeOf(m))}</span>
    <span class="fixture__team">${teamCell}</span>
    <span class="fixture__match">${esc(m.thuisteam)} <i>-</i> ${esc(m.uitteam)}</span>
    <span class="fixture__where">${esc(where)}</span>
    <span class="fixture__end">${score ? `<b class="sc-nums">${esc(score)}</b>` : status}</span>
  </li>`;
}

function renderDays(target, matches, options) {
  if (!target) return;
  if (!matches.length) {
    target.innerHTML = `<p class="sl-empty">Geen wedstrijden in deze periode.</p>`;
    return;
  }
  const groups = groupByDay(matches);
  const keys = Object.keys(groups).sort(options.newestFirst ? (a, b) => b.localeCompare(a) : (a, b) => a.localeCompare(b));
  target.innerHTML = keys
    .map((key) => `<section class="day"><h3>${esc(dayTitle(key))}</h3><ol class="fixtures">${groups[key].map((m) => matchRow(m, options)).join("")}</ol></section>`)
    .join("");
}

function bindFilter(target, matches, options) {
  const buttons = document.querySelectorAll("[data-filter]");
  const apply = (mode) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === mode)));
    const filtered = matches.filter((m) => mode === "alles" || (mode === "thuis") === isOwnName(m.thuisteam));
    renderDays(target, filtered, options);
  };
  buttons.forEach((b) => b.addEventListener("click", () => apply(b.dataset.filter)));
  apply("alles");
}

async function matchesPage() {
  const [program, results, cancelled] = await Promise.all([
    sportlink("programma", { aantaldagen: PROGRAM_DAYS, eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { aantaldagen: RESULT_DAYS, eigenwedstrijden: "JA" }),
    sportlink("afgelastingen", { aantaldagen: PROGRAM_DAYS }),
  ]);
  bindFilter(document.querySelector("[data-program]"), program, {});
  renderDays(document.querySelector("[data-results]"), results, { withScore: true, newestFirst: true });
  const off = document.querySelector("[data-cancelled]");
  if (off) {
    off.innerHTML = cancelled.length
      ? `<ol class="fixtures">${cancelled.map((m) => matchRow(m)).join("")}</ol>`
      : `<p class="sl-empty">Er zijn op dit moment geen wedstrijden afgelast.</p>`;
  }
}

function uniqueTeams(teams) {
  const byCode = new Map();
  for (const team of teams) {
    const current = byCode.get(team.teamcode);
    if (!current || (team.competitiesoort === "regulier" && current.competitiesoort !== "regulier")) byCode.set(team.teamcode, team);
  }
  return [...byCode.values()];
}

function renderTeamSelect(teams, selected) {
  const select = document.querySelector("[data-team-select]");
  if (!select) return;
  const categories = [...new Set(teams.map((t) => t.leeftijdscategorie || "Overig"))].sort(
    (a, b) => (CATEGORY_ORDER.indexOf(a) + 1 || 99) - (CATEGORY_ORDER.indexOf(b) + 1 || 99),
  );
  select.innerHTML = categories
    .map(
      (cat) =>
        `<optgroup label="${esc(cat)}">${teams
          .filter((t) => (t.leeftijdscategorie || "Overig") === cat)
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

async function teamPage() {
  const requested = new URLSearchParams(location.search).get("team");
  const code = /^\d+$/.test(requested ?? "") ? requested : DEFAULT_TEAM;
  const teams = uniqueTeams(await sportlink("teams"));
  const team = teams.find((t) => String(t.teamcode) === code) ?? teams.find((t) => String(t.teamcode) === DEFAULT_TEAM);
  if (!team) throw new Error("Team niet gevonden");
  renderTeamSelect(teams, String(team.teamcode));
  document.querySelector("[data-team-name]").textContent = teamLabel(team.teamnaam);
  document.querySelector("[data-team-meta]").textContent = [team.klassepoule, team.speeldag].filter(Boolean).join(" · ");
  document.title = `${teamLabel(team.teamnaam)} | Be Quick '28`;
  const [program, results, standing] = await Promise.all([
    sportlink("programma", { teamcode: team.teamcode, aantaldagen: TEAM_PROGRAM_DAYS, eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { teamcode: team.teamcode, aantaldagen: TEAM_RESULT_DAYS, weekoffset: TEAM_RESULT_WEEK_OFFSET, eigenwedstrijden: "JA" }),
    team.poulecode ? sportlink("poulestand", { poulecode: team.poulecode }) : Promise.resolve([]),
  ]);
  renderDays(document.querySelector("[data-program]"), program, { linkTeam: false });
  renderDays(document.querySelector("[data-results]"), results, { withScore: true, newestFirst: true, linkTeam: false });
  renderStanding(standing);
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
