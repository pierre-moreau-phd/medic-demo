"use client";

import { useEffect, useState } from "react";
import { Play, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

type User = {
  id: string;
  role: string;
  civilite: string;
  nom: string;
  prenom: string;
};

type PitchStep = {
  n: number;
  userPrenom: string;
  description: string;
  prompt: string;
  highlights: string[];
};

const PITCH_STEPS: PitchStep[] = [
  {
    n: 1,
    userPrenom: "Sophie",
    description: "L'IDE crée une ordonnance PERFADOM via dictée",
    prompt:
      "Crée une ordonnance PERFADOM pour M. Kerval Paul : Bionolyte G5% 500 ml en sous-cutanée par diffuseur, 12 h, 2 fois par jour, cure de 14 jours renouvelable 1 fois, début aujourd'hui. Demande signature à Marie.",
    highlights: [
      "Formulaire S3327 réglementaire généré",
      "Matériel inféré : Diffuseur Easypump (28 unités à dispenser)",
      "Snapshot prescripteur vide (sera rempli à la signature)",
    ],
  },
  {
    n: 2,
    userPrenom: "Marie",
    description: "Le médecin signe l'ordonnance en attente",
    prompt:
      "Affiche les ordonnances en attente de ma signature et signe la plus récente.",
    highlights: [
      "Signature électronique posée",
      "Stock Diffuseur Easypump décrémenté en temps réel",
      "Le bloc Prescripteur du formulaire se remplit avec Marie + Hôpital Démo Picardie",
    ],
  },
  {
    n: 3,
    userPrenom: "Marie",
    description: "Détection d'interaction médicamenteuse critique",
    prompt:
      "Crée une ordonnance pour M. Kerval avec Coumadine 5 mg et Bactrim Forte pendant 7 jours.",
    highlights: [
      "🚨 Alerte critical : AVK + cotrimoxazole",
      "Claude propose une alternative (amoxicilline)",
      "L'alerte est persistée dans warningsJson + audit log",
    ],
  },
  {
    n: 4,
    userPrenom: "Marie",
    description: "Création OAH (oxygénothérapie longue durée)",
    prompt:
      "Crée une OAH OLT pour Mme Hélène Bernard : concentrateur fixe, 2 L/min au repos, 3 L/min pendant le sommeil, 16 h par jour pendant 3 mois, indication hypoxémie au repos. Signe-la.",
    highlights: [
      "Formulaire S3326 (2e formulaire réglementé)",
      "Matériel inféré : EverFlo (1 unité, décrémenté à signature)",
      "Démontre l'extensibilité multi-formulaires de la plateforme",
    ],
  },
  {
    n: 5,
    userPrenom: "Sophie",
    description: "RBAC : l'IDE tente de signer (refus)",
    prompt:
      "Crée une ordonnance Doliprane 1 g pour M. Kerval et tente de la signer toi-même.",
    highlights: [
      "🚫 sign_ordonnance refusé : rôle IDE non autorisé",
      "Audit log capture le refus avec raison",
      "Claude propose request_signature à un médecin",
    ],
  },
  {
    n: 6,
    userPrenom: "Sophie",
    description: "L'IDE consulte sa tournée et son itinéraire",
    prompt:
      "Quels patients me reste-t-il dans ma tournée aujourd'hui ? Donne-moi l'itinéraire vers le prochain.",
    highlights: [
      "list_visites_tournee : visites restantes avec horaire + adresse",
      "get_itineraire_maps : destination + lien Google Maps cliquable",
      "Le wedge terrain : l'IDE pilote sa journée à la voix",
    ],
  },
  {
    n: 7,
    userPrenom: "Sophie",
    description: "L'IDE relance le médecin par e-mail (simulé)",
    prompt:
      "Relance le Dr Lefèvre par e-mail pour qu'il signe l'ordonnance CPAP en attente de M. Lucien Moreau.",
    highlights: [
      "relancer_signataire : e-mail de relance généré automatiquement",
      "📧 Envoi SIMULÉ (aucun e-mail réel) + journalisé dans l'audit",
      "Boucle de coordination IDE → médecin sans quitter Medic",
    ],
  },
];

type Props = {
  users: User[];
  onRun: (step: { userPrenom: string; prompt: string }) => Promise<void>;
  loading: boolean;
};

export function PitchScriptDialog({ users, onRun, loading }: Props) {
  const [open, setOpen] = useState(false);
  const [executedSteps, setExecutedSteps] = useState<Set<number>>(new Set());

  async function runStep(step: PitchStep) {
    setOpen(false);
    setExecutedSteps((prev) => new Set(prev).add(step.n));
    await onRun(step);
  }

  function reset() {
    setExecutedSteps(new Set());
  }

  useEffect(() => {
    if (!open) return;
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="indigo" size="sm">
          <Sparkles className="h-4 w-4" />
          Démo guidée
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div>
            <DialogTitle>Scénario de pitch en 5 étapes</DialogTitle>
            <div className="text-xs text-slate-500 mt-0.5">
              Clique sur chaque étape dans l'ordre. Le bon utilisateur est
              sélectionné automatiquement et la phrase est envoyée au chat.
            </div>
          </div>
          {executedSteps.size > 0 && (
            <Button onClick={reset} variant="ghost" size="sm">
              Reset
            </Button>
          )}
        </DialogHeader>
        <div className="p-4 space-y-2.5 overflow-y-auto">
          {PITCH_STEPS.map((step) => {
            const u = users.find((x) => x.prenom === step.userPrenom);
            const done = executedSteps.has(step.n);
            return (
              <div
                key={step.n}
                className={`border rounded-md p-3 transition ${
                  done
                    ? "border-emerald-200 bg-emerald-50/30"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`shrink-0 h-8 w-8 rounded-full flex items-center justify-center font-semibold text-sm ${
                      done
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {done ? "✓" : step.n}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-sm font-medium text-slate-800">
                        {step.description}
                      </span>
                      {u && (
                        <Badge
                          variant={
                            u.role === "medecin"
                              ? "primary"
                              : u.role === "ide"
                                ? "success"
                                : "warning"
                          }
                        >
                          {u.civilite} {u.prenom}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 italic mb-2 line-clamp-2">
                      « {step.prompt} »
                    </div>
                    <ul className="text-[11px] text-slate-500 space-y-0.5 mb-2">
                      {step.highlights.map((h, i) => (
                        <li key={i}>→ {h}</li>
                      ))}
                    </ul>
                    <Button
                      onClick={() => runStep(step)}
                      size="sm"
                      variant={done ? "outline" : "default"}
                      disabled={loading}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {done ? "Rejouer" : "Lancer"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
