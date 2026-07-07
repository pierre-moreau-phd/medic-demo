import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PatientNotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <FileQuestion className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-xl font-semibold">
        Dossier patient introuvable
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Ce dossier a peut-être été archivé (fusion de doublons) ou les données
        de démonstration ont été réinitialisées depuis que ce lien a été créé.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Button asChild size="sm">
          <Link href="/patients">Tous les patients</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/">Ouvrir l'assistant</Link>
        </Button>
      </div>
    </main>
  );
}
