import { esc, headlineFirst, isCancelled, kickoff, matchScore, ownTeam, placeInfo, sportlink, teamLabel } from "./sportlink.js?v=3";

const HOME_COUNT = 3;
const RESULTS_COUNT = 3;
const LOOKAHEAD_DAYS = 14;
const LOOKBACK_DAYS = 7;
const MATCHES_PAGE = "wedstrijden.html";

function pickHomeMatches(matches) {
  const playable = matches.filter((m) => !isCancelled(m));
  const firstPerTeam = [];
  const seen = new Set();
  for (const match of headlineFirst(playable)) {
    const team = teamLabel(ownTeam(match));
    if (seen.has(team)) continue;
    seen.add(team);
    firstPerTeam.push(match);
  }
  return firstPerTeam.slice(0, HOME_COUNT);
}

const matchName = (m) => `${m.thuisteam} - ${m.uitteam}`.replace(/(\S)JM\b/g, "$1");

function renderHome(matches, cancelled) {
  const target = document.querySelector("[data-home-matches]");
  if (!target) return;
  const picked = pickHomeMatches(matches);
  target.innerHTML = picked.length
    ? picked
        .map((m) => {
          const where = placeInfo(m);
          return `<li><span class="home__team">${esc(teamLabel(ownTeam(m)))}</span><strong>${esc(matchName(m))}</strong><time datetime="${esc(m.wedstrijddatum)}">${esc(kickoff(m))}</time>${where ? `<small class="home__where">${esc(where)}</small>` : ""}</li>`;
        })
        .join("")
    : `<li class="home__empty">Geen thuiswedstrijden in de komende twee weken.</li>`;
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
    sportlink("programma", { aantaldagen: LOOKAHEAD_DAYS, thuis: "JA", uit: "NEE", eigenwedstrijden: "JA" }),
    sportlink("uitslagen", { aantaldagen: LOOKBACK_DAYS, eigenwedstrijden: "JA" }),
    sportlink("afgelastingen", { aantaldagen: LOOKBACK_DAYS }),
  ]);
  document.documentElement.dataset.sportlink = "ok";
  renderHome(home, cancelled);
  renderResults(results);
}

loadSportlink().catch((error) => console.error("Sportlink niet geladen, handmatige gegevens blijven staan:", error));
