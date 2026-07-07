import Link from "next/link";
import {
  Activity,
  CalendarClock,
  FileText,
  MessageSquareText,
  Mic,
  Package,
  Route,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Guide — Medic Demo",
};

type Exemple = { texte: string; note?: string };
type Section = {
  icone: React.ComponentType<{ className?: string }>;
  titre: string;
  description: string;
  exemples: Exemple[];
  liens?: Array<{ label: string; href: string }>;
  points?: string[];
};

const SECTIONS: Section[] = [
  {
    icone: Users,
    titre: "Dossiers patients",
    description:
      "Liste, recherche, fiche complète (ordonnances, constantes, suivi, commentaires), création et mise à jour — par l'interface ou par l'assistant.",
    exemples: [
      { texte: "Résume le dossier de M. Moreau" },
      { texte: "Crée un dossier pour Mme Claire Dupont, née le 12/04/1958" },
      { texte: "Mets à jour le téléphone de M. Kerval : 06 12 34 56 78" },
      {
        texte: "Il y a deux fiches pour M. Moreau, fusionne-les",
        note: "fusion de doublons — l'assistant demande confirmation",
      },
    ],
    liens: [{ label: "Ouvrir la liste des patients", href: "/patients" }],
  },
  {
    icone: Activity,
    titre: "Constantes vitales",
    description:
      "Poids, taille, température, tension, fréquence cardiaque, SpO₂ — saisie dans l'onglet Constantes de la fiche, ou dictée à l'assistant qui convertit et historise.",
    exemples: [
      { texte: "M. Moreau : tension 12/7, poids 70,2 kg, SpO₂ 96" },
      { texte: "Quelles sont les dernières constantes de Mme Bernard ?" },
    ],
    liens: [
      { label: "Exemple : constantes de M. Moreau", href: "/patients/pat-moreau" },
    ],
  },
  {
    icone: CalendarClock,
    titre: "Suivi & calendrier",
    description:
      "RDV de suivi planifiés par patient, alertes visibles quand un contrôle est en retard, vue « cette semaine » pour organiser sa tournée.",
    exemples: [
      { texte: "Planifie un contrôle observance PPC dans 10 jours pour M. Moreau" },
      { texte: "Qu'est-ce qui m'attend cette semaine ?" },
      { texte: "Le contrôle O₂ de Mme Bernard est fait" },
    ],
    liens: [
      { label: "Patients avec suivi en retard", href: "/patients?retard=1" },
    ],
  },
  {
    icone: MessageSquareText,
    titre: "Commentaires & transmissions",
    description:
      "Un fil de transmissions par patient, horodaté et signé (IDE, médecin, secrétariat) — consultable et alimentable depuis la fiche ou l'assistant.",
    exemples: [
      {
        texte:
          "Ajoute un commentaire pour M. Kerval : apyrétique depuis 48 h, pansement refait",
      },
      { texte: "Quelles sont les dernières transmissions sur M. Moreau ?" },
    ],
  },
  {
    icone: FileText,
    titre: "Ordonnances",
    description:
      "Brouillon → demande de signature → signature (réservée au médecin) ou rejet. Formulaires réglementaires PERFADOM (S3327) et OAH (S3326) fidèles à l'officiel, imprimables et exportables en PDF. Contrôle automatique des interactions médicamenteuses à la création.",
    exemples: [
      {
        texte:
          "Prépare une ordonnance Doliprane 1 g pour M. Kerval et demande la signature au Dr Lefèvre",
      },
      {
        texte:
          "Prescris une perfusion à domicile par diffuseur sur PICC, 2 par jour pendant 14 jours, pour M. Kerval",
        note: "l'assistant propose forfaits LPP + matériel, puis remplit le S3327",
      },
      { texte: "Quelles ordonnances attendent ma signature ?" },
      {
        texte: "Relance le Dr Lefèvre pour l'ordonnance en attente",
        note: "e-mail simulé, composé automatiquement",
      },
    ],
    liens: [
      {
        label: "Exemple : PERFADOM signée de M. Kerval",
        href: "/patients/pat-kerval",
      },
    ],
  },
  {
    icone: Route,
    titre: "Tournée IDE",
    description:
      "La tournée du jour de l'infirmier : visites restantes, motifs, itinéraires Google Maps, pointage des visites effectuées.",
    exemples: [
      { texte: "Quels patients me reste-t-il dans ma tournée aujourd'hui ?" },
      { texte: "Donne-moi l'itinéraire vers mon prochain patient" },
      { texte: "La visite de Mme Bernard est faite" },
    ],
  },
  {
    icone: Stethoscope,
    titre: "Médecins & secrétariat",
    description:
      "Fiche par praticien : coordonnées, adresse d'exercice, secrétariat rattaché, patients suivis et ordonnances en attente de sa signature.",
    exemples: [
      { texte: "Qui est la secrétaire du Dr Petit ?" },
      { texte: "Quels sont les patients du Dr Lefèvre ?" },
    ],
    liens: [{ label: "Ouvrir la liste des médecins", href: "/medecins" }],
  },
  {
    icone: Package,
    titre: "Stock matériel",
    description:
      "Catalogue du matériel (CPAP, oxygène, perfusion…) avec stock en temps réel dans le panneau de l'assistant. Ajustements réservés à l'admin PSAD.",
    exemples: [
      { texte: "Combien de masques nasaux taille M en stock ?" },
      { texte: "Ajoute 10 unités sur le concentrateur Inogen" },
    ],
  },
];

const ROLES: Array<{ role: string; droits: string }> = [
  {
    role: "Médecin",
    droits: "prescrit, signe et rejette les ordonnances ; tout le dossier patient",
  },
  {
    role: "IDE",
    droits:
      "tournée, constantes, transmissions, suivi ; prépare les ordonnances et relance le signataire — ne signe pas",
  },
  {
    role: "Secrétariat",
    droits: "consulte les dossiers, transmissions et suivi ; relance les signataires",
  },
  {
    role: "Admin PSAD",
    droits: "gère les stocks de matériel ; consulte le journal d'audit",
  },
];

export default function GuidePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      {/* Hero */}
      <div className="rise-in text-center">
        <p className="text-[11px] font-bold uppercase tracking-widest text-brand-700">
          Guide de la démo
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          Tout ce que sait faire Medic
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
          Une plateforme de coordination patient · médecin · IDE pour le
          matériel et les soins à domicile, pilotable en langage naturel.{" "}
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Mic className="h-3.5 w-3.5 text-brand-700" /> À l'écrit ou à la
            voix.
          </span>
        </p>
        <p className="mt-3 text-xs text-slate-400">
          Chaque phrase d'exemple est cliquable : elle s'ouvre pré-remplie dans
          l'assistant.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button asChild size="sm" className="bg-brand-700 hover:bg-brand-800">
            <Link href="/">
              <Sparkles className="h-3.5 w-3.5" />
              Ouvrir l'assistant
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/patients">Voir les patients</Link>
          </Button>
        </div>
      </div>

      {/* Capacités */}
      <div className="rise-stagger mt-8 grid gap-4 md:grid-cols-2">
        {SECTIONS.map((s) => (
          <section
            key={s.titre}
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                <s.icone className="h-4.5 w-4.5" />
              </span>
              <h2 className="font-display text-[15px] font-semibold">
                {s.titre}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {s.description}
            </p>
            <div className="mt-3 space-y-1.5">
              {s.exemples.map((e) => (
                <Link
                  key={e.texte}
                  href={`/?q=${encodeURIComponent(e.texte)}`}
                  className="group block rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 transition hover:border-brand-600/60 hover:bg-brand-50/40"
                >
                  <span className="text-brand-700">«&nbsp;</span>
                  {e.texte}
                  <span className="text-brand-700">&nbsp;»</span>
                  {e.note && (
                    <span className="block pt-0.5 text-[10px] text-slate-400">
                      {e.note}
                    </span>
                  )}
                </Link>
              ))}
            </div>
            {s.liens && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5">
                {s.liens.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="text-xs font-medium text-brand-800 underline decoration-brand-100 underline-offset-2 hover:decoration-brand-700"
                  >
                    {l.label} →
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}

        {/* Confiance & traçabilité */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <h2 className="font-display text-[15px] font-semibold">
              Confiance & traçabilité
            </h2>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs leading-relaxed text-slate-600">
                L'assistant agit avec les <b>droits de l'utilisateur connecté</b>{" "}
                (menu en haut à droite) — une IDE ne peut pas signer une
                ordonnance, un refus est tracé. Chaque action de l'IA est
                visible en clair dans le fil (étapes dépliables) et journalisée
                dans l'onglet <b>Audit</b> du panneau. Les e-mails sont{" "}
                <b>simulés</b> et toutes les données sont <b>fictives</b>.
              </p>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              {ROLES.map((r) => (
                <div
                  key={r.role}
                  className="flex gap-3 border-t border-slate-100 px-3 py-2 text-xs first:border-t-0"
                >
                  <span className="w-24 shrink-0 font-semibold text-brand-800">
                    {r.role}
                  </span>
                  <span className="text-slate-600">{r.droits}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
