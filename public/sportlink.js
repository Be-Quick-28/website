const CLIENT_ID = "q610F4UNDg";
const BASE_URL = "https://data.sportlink.com";
const TIMEOUT_MS = 8000;

export const HEADLINE_TEAMS = ["Heren 1", "Vrouwen 1"];

export const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function sportlink(endpoint, params = {}) {
  const query = new URLSearchParams({ ...params, client_id: CLIENT_ID });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${BASE_URL}/${endpoint}?${query}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Sportlink ${endpoint}: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error(`Sportlink ${endpoint}: onverwacht antwoord`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

const isOwn = (name) => /^Be Quick\s?'28/.test(name ?? "");

export function teamLabel(name) {
  const code = String(name ?? "").replace(/^Be Quick\s?'28\s*/, "").trim();
  if (/^\d+$/.test(code)) return `Heren ${code}`;
  const women = code.match(/^VR(\d+)$/);
  if (women) return `Vrouwen ${women[1]}`;
  return code.replace(/JM$/, "");
}

export const ownTeam = (match) => (isOwn(match.thuisteam) ? match.thuisteam : match.uitteam);
export const opponent = (match) => (isOwn(match.thuisteam) ? match.uitteam : match.thuisteam);

export function matchScore(match) {
  const parts = String(match.uitslag ?? "").match(/(\d+)\s*-\s*(\d+)/);
  return parts ? `${parts[1]}-${parts[2]}` : null;
}

export function ownScore(match) {
  const parts = String(match.uitslag ?? "").match(/(\d+)\s*-\s*(\d+)/);
  if (!parts) return null;
  const [home, away] = [parts[1], parts[2]];
  return isOwn(match.thuisteam) ? `${home}-${away}` : `${away}-${home}`;
}

export function kickoff(match, options = { weekday: "short", day: "numeric", month: "short" }) {
  const date = new Date(match.wedstrijddatum);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("nl-NL", options);
  const time = date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time.replace(":", ".")} uur`;
}

const refereeRoom = (value) => String(value ?? "").split(" - ").pop().trim();

export function dressingRooms(match) {
  if (!isOwn(match.thuisteam)) return [];
  return [
    { wie: "Be Quick", nr: match.kleedkamerthuisteam },
    { wie: "Gasten", nr: match.kleedkameruitteam },
    { wie: "Scheids", nr: refereeRoom(match.kleedkamerscheidsrechter) },
  ].filter((room) => room.nr);
}

export function placeInfo(match) {
  const [own, guest] = [match.kleedkamerthuisteam, match.kleedkameruitteam];
  return [
    match.veld && match.veld.replace(/^veld/i, "Veld"),
    own && `Kleedkamer ${own}`,
    guest && `gasten ${guest}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const fieldName = (match) => [match.veld && match.veld.replace(/^veld/i, "Veld"), match.kleedkamerthuisteam && "kleedkamers"].filter(Boolean).join(" · ");

export function headlineFirst(matches) {
  const rank = (match) => {
    const index = HEADLINE_TEAMS.indexOf(teamLabel(ownTeam(match)));
    return index === -1 ? HEADLINE_TEAMS.length : index;
  };
  return [...matches].sort((a, b) => rank(a) - rank(b));
}

export const isCancelled = (match) => /afgelast/i.test(match.status ?? "");
