# Website Be Quick '28

Statische clubsite. Inhoud komt uit Sanity (project 19o0pdrn, dataset production); beheer via https://bequick28.sanity.studio (repo Be-Quick-28/studio).

- `public/`: de site. Draait nu nog als demo onder inside-ai.nl/demo/bequick, daarom staan paden op /demo/bequick/.
- `netlify/functions/pupil-van-de-week.ts` + `netlify/lib/pupil.ts`: formulier pupil van de week (env `SANITY_PUPIL_TOKEN`).
- `netlify/edge-functions/demo-auth.ts`: afscherming en lanceringsschakelaar van de demo.

Bij de verhuizing naar een eigen Netlify-site moeten de paden naar de root en de functies aangepast worden.
