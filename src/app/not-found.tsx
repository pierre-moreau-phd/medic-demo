import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <FileQuestion className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-xl font-semibold">
        Page introuvable
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Cette page n'existe pas — le lien est peut-être périmé.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Button asChild size="sm">
          <Link href="/">Assistant</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/patients">Patients</Link>
        </Button>
      </div>
    </main>
  );
}
