import { DemoApp } from "@/components/DemoApp";

export default function HomePage() {
  return (
    <main className="min-h-screen mx-auto max-w-7xl px-4 pb-8">
      <header className="pt-6 pb-4 border-b border-slate-200 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Medic Demo</h1>
        <p className="text-sm text-slate-600 mt-1">
          Démo MCP Ordonnance — données fictives · chat IA + 11 tools MCP +
          panneau live
        </p>
      </header>
      <DemoApp />
    </main>
  );
}
