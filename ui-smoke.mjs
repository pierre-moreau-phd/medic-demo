// Smoke test UI (Playwright) : exerce les pages et les Server Actions
// (constantes, suivi, commentaires) et capture des screenshots.
// Usage : node ui-smoke.mjs   (dev server attendu sur BASE_URL, défaut :3456)
// Screenshots dans SHOT_DIR (défaut ./ui-shots). Relancer `npm run db:seed`
// après pour restaurer le jeu de démo.

import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3456";
const OUT = process.env.SHOT_DIR ?? "ui-shots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(15000);

const shot = (name, opts = {}) =>
  page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, ...opts });

let failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (e) {
    failures++;
    console.error(`✗ ${name} — ${e.message?.split("\n")[0]}`);
    await shot(`FAIL-${name.replace(/\W+/g, "-")}`);
  }
}

await check("liste patients + navigation fiche", async () => {
  await page.goto(`${BASE}/patients?q=KERVAL`);
  await page.waitForSelector("text=KERVAL");
  await shot("01-patients");
  await page.locator("a[href^='/patients/']").first().click();
  await page.waitForSelector("h1:has-text('KERVAL')");
});

await check("fiche patient — onglet ordonnances (badge PERFADOM)", async () => {
  await page.waitForSelector("text=PERFADOM");
  await shot("02-fiche-ordonnances");
});

await check("fiche — ouvrir le formulaire PERFADOM depuis le dossier", async () => {
  await page.click("button:has-text('Voir le formulaire S3327')");
  await page.waitForSelector("text=perfusion à domicile (ville ou HAD)");
  await shot("02b-fiche-formulaire", { fullPage: false });
  await page.click("button:has-text('Fermer')");
});

await check("fiche — ordonnance classique (standard) visible depuis le dossier", async () => {
  await page.goto(`${BASE}/patients?q=MOREAU`);
  await page.locator("a[href^='/patients/']").first().click();
  await page.waitForSelector("h1:has-text('MOREAU')");
  await page.click("button:has-text(\"Voir l'ordonnance\")");
  // le rendu ordonnance classique : titre + symbole prescription
  await page.waitForSelector("h2:has-text('Ordonnance')");
  await page.waitForSelector("text=℞");
  await shot("02c-ordonnance-classique", { fullPage: false });
  await page.click("button:has-text('Fermer')");
});

await check("saisie d'une constante (Server Action)", async () => {
  await page.getByRole("tab", { name: /Constantes/ }).click();
  await page.fill("input[name='poidsKg']", "78,1");
  await page.fill("input[name='temperatureC']", "36,7");
  await page.fill("input[name='tensionSystolique']", "128");
  await page.fill("input[name='tensionDiastolique']", "78");
  await page.fill("input[name='note']", "[test UI] mesure Playwright");
  await page.click("button:has-text('Enregistrer la mesure')");
  await page.waitForSelector("text=[test UI] mesure Playwright");
  await shot("03-fiche-constantes");
});

await check("suivi — marquer un RDV fait (Server Action)", async () => {
  await page.getByRole("tab", { name: /Suivi/ }).click();
  await page.waitForSelector("text=Planifier un suivi");
  const faitButtons = page.locator("button", { hasText: "Fait" });
  const before = await faitButtons.count();
  if (before === 0) throw new Error("aucun RDV planifié à cocher");
  await faitButtons.first().click();
  await page.waitForFunction(
    (prev) =>
      Array.from(document.querySelectorAll("button")).filter(
        (b) => b.textContent?.trim() === "Fait",
      ).length < prev,
    before,
  );
  await page.waitForSelector("text=Effectués");
  await shot("04-fiche-suivi");
});

await check("commentaire (Server Action)", async () => {
  await page.getByRole("tab", { name: /Commentaires/ }).click();
  await page.fill("textarea[name='texte']", "[test UI] transmission Playwright");
  await page.click("button:has-text('Publier')");
  await page.waitForSelector("text=[test UI] transmission Playwright");
  await shot("05-fiche-commentaires");
});

await check("dialog de fusion s'ouvre", async () => {
  await page.click("button:has-text('Fusionner un doublon')");
  await page.waitForSelector("text=Dossier en double à fusionner");
  await shot("06-merge-dialog", { fullPage: false });
  await page.keyboard.press("Escape");
});

await check("fiche médecin", async () => {
  await page.goto(`${BASE}/medecins`);
  await page.locator("a[href^='/medecins/']", { hasText: "Lefèvre" }).click();
  await page.waitForSelector("text=Patients rattachés");
  await shot("07-medecin");
});

await check("assistant — formulaire PERFADOM (S3327)", async () => {
  await page.goto(`${BASE}/`);
  await page.waitForSelector("text=Ordonnances");
  // Cibler le badge PERFADOM (unique à la carte du panneau) — surtout pas un
  // texte ambigu qui pourrait cliquer une suggestion du chat.
  await page.getByText("PERFADOM", { exact: true }).first().click();
  await page.click("button:has-text('Voir le formulaire S3327')");
  await page.waitForSelector("text=perfusion à domicile (ville ou HAD)");
  await shot("08-perfadom-modal", { fullPage: false });
});

await browser.close();
if (failures > 0) {
  console.error(`\n❌ ${failures} échec(s)`);
  process.exit(1);
}
console.log("\n✅ ui-smoke : tous les parcours passent");
