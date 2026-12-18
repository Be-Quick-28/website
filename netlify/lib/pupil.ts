export const MIN_FILL_MS = 5000;
const MAX_ANSWER = 200;

export const QUESTIONS = [
  { key: "naam", label: "Naam", required: true },
  { key: "leeftijd", label: "Leeftijd" },
  { key: "sinds", label: "Bij Be Quick '28 sinds" },
  { key: "team", label: "Speelt in team", required: true },
  { key: "positie", label: "Positie" },
  { key: "besteBeQuick", label: "Beste speler Be Quick '28" },
  { key: "besteWereld", label: "Beste speler van de wereld" },
  { key: "besteTrainer", label: "Beste trainer van de wereld" },
  { key: "club", label: "Beste voetbalclub" },
  { key: "hobbys", label: "Hobby's" },
  { key: "eten", label: "Lekkerste eten" },
  { key: "nooit", label: "Eet nooit" },
  { key: "tv", label: "Leukste tv-programma" },
  { key: "beroep", label: "Leuk beroep later" },
  { key: "moment", label: "Mooiste voetbalmoment" },
  { key: "uitslag", label: "Voorspelde uitslag" },
] as const;

export type Answers = Record<string, string>;
export type Validation = { ok: true; answers: Answers } | { ok: false; error: string };

const text = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === "string" ? value.trim().slice(0, MAX_ANSWER) : "";
};

export function validateForm(data: FormData, now = Date.now()): Validation {
  if (text(data, "website")) return { ok: false, error: "spam" };
  const started = Number(text(data, "gestart"));
  if (!started || now - started < MIN_FILL_MS) return { ok: false, error: "spam" };
  if (text(data, "toestemming") !== "ja") return { ok: false, error: "Zet het vinkje voor toestemming." };
  const answers: Answers = {};
  for (const q of QUESTIONS) {
    const value = text(data, q.key);
    if ("required" in q && q.required && !value) return { ok: false, error: `Vul ${q.label.toLowerCase()} in.` };
    if (value) answers[q.key] = value;
  }
  return { ok: true, answers };
}

const key = (prefix: string, i: number) => `${prefix}${i}`;

const line = (label: string, value: string, i: number) => ({
  _type: "block" as const,
  _key: key("r", i),
  style: "normal",
  markDefs: [],
  children: [
    { _type: "span" as const, _key: key("l", i), text: `${label}:`, marks: ["strong"] },
    { _type: "span" as const, _key: key("v", i), text: ` ${value}`, marks: [] },
  ],
});

export function buildDraft(answers: Answers, id: string, imageAssetId: string | null, date: Date) {
  const firstName = answers.naam.split(/\s+/)[0];
  const samenvatting = answers.uitslag
    ? `Pupil voorspelt ${answers.uitslag}`
    : `${firstName} uit ${answers.team} is deze week pupil van de week.`;
  return {
    _id: `drafts.pupil-${id}`,
    _type: "nieuwsbericht",
    titel: `${answers.naam} is pupil van de week`.slice(0, 90),
    datum: date.toISOString(),
    auteur: "Ingestuurd via formulier",
    categorie: "Jeugd",
    samenvatting,
    ...(imageAssetId ? { foto: { _type: "image", asset: { _type: "reference", _ref: imageAssetId }, alt: `${answers.naam}, pupil van de week` } } : {}),
    tekst: QUESTIONS.filter((q) => answers[q.key]).map((q, i) => line(q.label, answers[q.key], i)),
  };
}

export const NOTIFY_FORM = "bequick-pupil";
const STUDIO_URL = "https://bequick28.sanity.studio";

export function buildNotification(answers: Answers, id: string, hasPhoto: boolean): Record<string, string> {
  return {
    "form-name": NOTIFY_FORM,
    naam: answers.naam,
    team: answers.team,
    foto: hasPhoto ? "ja" : "nee, nog opvragen",
    studio: `${STUDIO_URL}/intent/edit/id=pupil-${id};type=nieuwsbericht`,
  };
}
