import { DemoApp } from "@/components/DemoApp";

export default function HomePage() {
  return (
    <main className="h-full flex flex-col">
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-base font-semibold tracking-tight">
            Medic Demo
          </h1>
          <p className="text-[11px] text-slate-500 truncate">
            Démo MCP Ordonnance · données fictives · 15 tools MCP · panneau live
          </p>
        </div>
      </header>
      <div className="flex-1 min-h-0 overflow-hidden p-4">
        <DemoApp />
      </div>
    </main>
  );
}
