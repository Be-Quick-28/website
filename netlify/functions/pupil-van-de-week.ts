import { buildDraft, buildNotification, validateForm, type Answers } from "../lib/pupil";

const PROJECT = "19o0pdrn";
const DATASET = "production";
const API = `https://${PROJECT}.api.sanity.io/v2025-02-19`;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const ALLOWED_ORIGINS = ["https://bequick28.nl", "https://www.bequick28.nl", "http://localhost:8888"];
const isAllowedOrigin = (origin: string) =>
  ALLOWED_ORIGINS.includes(origin) || [process.env.URL, process.env.DEPLOY_PRIME_URL].includes(origin);

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function uploadPhoto(photo: File, token: string): Promise<string> {
  const response = await fetch(`${API}/assets/images/${DATASET}?filename=${encodeURIComponent(photo.name || "pupil.jpg")}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": photo.type },
    body: await photo.arrayBuffer(),
  });
  if (!response.ok) throw new Error(`Foto-upload mislukt: ${response.status}`);
  return (await response.json()).document._id;
}

async function createDraft(doc: Record<string, unknown>, token: string) {
  const response = await fetch(`${API}/data/mutate/${DATASET}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mutations: [{ create: doc }] }),
  });
  if (!response.ok) throw new Error(`Concept maken mislukt: ${response.status} ${await response.text()}`);
}

async function notifyWebmaster(answers: Answers, id: string, hasPhoto: boolean) {
  const site = process.env.URL;
  if (!site) return console.error("URL ontbreekt, geen melding verstuurd");
  try {
    const response = await fetch(`${site}/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(buildNotification(answers, id, hasPhoto)).toString(),
    });
    if (!response.ok) console.error(`Melding pupil van de week mislukt: ${response.status}`);
  } catch (error) {
    console.error("Melding pupil van de week mislukt:", error);
  }
}

export default async (request: Request) => {
  if (request.method !== "POST") return json(405, { error: "Alleen versturen via het formulier." });
  const origin = request.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) return json(403, { error: "Niet toegestaan." });
  const token = process.env.SANITY_PUPIL_TOKEN;
  if (!token) {
    console.error("SANITY_PUPIL_TOKEN ontbreekt");
    return json(500, { error: "Het formulier is nog niet ingesteld. Probeer het later opnieuw." });
  }

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return json(400, { error: "Het formulier kon niet gelezen worden." });
  }
  const result = validateForm(data);
  if (!result.ok) return result.error === "spam" ? json(200, { ok: true }) : json(400, { error: result.error });

  const photo = data.get("foto");
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && (photo.size > MAX_PHOTO_BYTES || !PHOTO_TYPES.includes(photo.type))) {
    return json(400, { error: "De foto moet een JPG, PNG of HEIC zijn van maximaal 10 MB." });
  }

  try {
    const id = crypto.randomUUID();
    const assetId = hasPhoto ? await uploadPhoto(photo, token) : null;
    await createDraft(buildDraft(result.answers, id, assetId, new Date()), token);
    await notifyWebmaster(result.answers, id, hasPhoto);
    return json(200, { ok: true });
  } catch (error) {
    console.error("Pupil van de week niet opgeslagen:", error);
    return json(502, { error: "Versturen is niet gelukt. Probeer het later opnieuw." });
  }
};
