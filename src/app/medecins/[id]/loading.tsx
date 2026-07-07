export default function LoadingMedecin() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-4 py-6">
      <div className="h-3 w-32 rounded bg-slate-100" />
      <div className="mt-3 h-36 rounded-xl border border-slate-200 bg-white" />
      <div className="mt-5 h-4 w-32 rounded bg-slate-100" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="h-16 rounded-lg border border-slate-200 bg-white" />
        <div className="h-16 rounded-lg border border-slate-200 bg-white" />
      </div>
      <div className="mt-5 h-4 w-40 rounded bg-slate-100" />
      <div className="mt-2 h-48 rounded-lg border border-slate-200 bg-white" />
    </main>
  );
}
