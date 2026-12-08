import { esc, headlineFirst, isCancelled, kickoff, matchScore, ownTeam, placeInfo, sportlink, teamLabel } from "./sportlink.js?v=3";

const FEATURED_TEAMS = ["Heren 1", "Vrouwen 1"];
const RESULTS_COUNT = 3;
const LOOKAHEAD_DAYS = 90;
const LOOKBACK_DAYS = 7;
const MATCHES_PAGE = "wedstrijden.html";

function pickNextMatches(matches) {
  const playable = matches
    .filter((m) => !isCancelled(m))
    .sort((a, b) => String(a.wedstrijddatum).localeCompare(String(b.wedstrijddatum)));
  return FEATURED_TEAMS.map((team) => playable.find((m) => teamLabel(ownTeam(m)) === team)).filter(Boolean);
}

const isHome = (m) => /^Be Quick\s?'28/.test(m.thuisteam ?? "");
const whereOf = (m) => (isHome(m) ? placeInfo(m) || "Thuis" : `Uit${m.accommodatie ? ` · ${m.accommodatie}` : ""}`);

const matchName = (m) => `${m.thuisteam} - ${m.uitteam}`.replace(/(\S)JM\b/g, "$1");

function renderHome(matches, cancelled) {
  const target = document.querySelector("[data-home-matches]");
  if (!target) return;
  const picked = pickNextMatches(matches);
  target.innerHTML = picked.length
    ? picked
        .map((m) => {
          const where = whereOf(m);
          return `<li><span class="home__team">${esc(teamLabel(ownTeam(m)))}</span><strong>${esc(matchName(m))}</strong><time datetime="${esc(m.wedstrijddatum)}">${esc(kickoff(m))}</time>${where ? `<small class="home__where">${esc(where)}</small>` : ""}</li>`;
        })
        .join("")
    : `<li class="home__empty">Nog geen wedstrijden gepland.</li>`;
  const note = target.parentElement.querySelector(".trio__note");
  if (!note) return;
  const alert = cancelled.length
    ? `<a class="home__alert" href="${MATCHES_PAGE}#afgelastingen">${cancelled.length} ${cancelled.length === 1 ? "wedstrijd" : "wedstrijden"} afgelast</a> `
    : "";
  note.innerHTML = `${alert}<a href="${MATCHES_PAGE}">Volledig programma</a>`;
}

function renderResults(results) {
  const target = document.querySelector("[data-results]");
  if (!target) return;
  const played = headlineFirst(results.filter((r) => matchScore(r))).slice(0, RESULTS_COUNT);
  if (!played.length) return;
  target.innerHTML = played
    .map(
      (r) =>
        `<li><div><span class="home__team">${esc(teamLabel(ownTeam(r)))}</span><strong>${esc(matchName(r))}</strong>${r.accommodatie ? `<small class="home__where">${esc(r.accommodatie)}</small>` : ""}</div><span class="sc-nums">${esc(matchScore(r))}</span></li>`,
    )
    .join("");
  const note = target.parentElement.querySelector(".trio__note");
  if (note) note.innerHTML = `<a href="${MATCHES_PAGE}#uitslagen">Alle uitslagen</a> · <a href="team.html">Standen per team</a>`;
}

async function loadSportlink() {
  const [home, results, cancelled] = await Promise.all([
    sportlink("programma", { aantaldagen: LOOKAHEAD_DAYS, eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { aantaldagen: LOOKBACK_DAYS, eigenwedstrijden: "JA" }),
    sportlink("afgelastingen", { aantaldagen: LOOKBACK_DAYS }),
  ]);
  document.documentElement.dataset.sportlink = "ok";
  renderHome(home, cancelled);
  renderResults(results);
}

loadSportlink().catch((error) => console.error("Sportlink niet geladen, handmatige gegevens blijven staan:", error));
