export default function LoadingPatients() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-4 py-6">
      <div className="h-7 w-40 rounded bg-slate-200" />
      <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0"
          >
            <div className="h-8 w-8 rounded-full bg-slate-100" />
            <div className="h-3 w-48 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </main>
  );
}
