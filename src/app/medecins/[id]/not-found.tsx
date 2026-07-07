import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MedecinNotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <FileQuestion className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-xl font-semibold">
        Fiche médecin introuvable
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Cette fiche n'existe pas (ou plus) — les données de démonstration ont
        peut-être été réinitialisées depuis que ce lien a été créé.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Button asChild size="sm">
          <Link href="/medecins">Tous les médecins</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/">Ouvrir l'assistant</Link>
        </Button>
      </div>
    </main>
  );
}
