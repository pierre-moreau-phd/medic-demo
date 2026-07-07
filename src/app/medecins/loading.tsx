export default function LoadingMedecins() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-4 py-6">
      <div className="h-7 w-40 rounded bg-slate-200" />
      <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </main>
  );
}
