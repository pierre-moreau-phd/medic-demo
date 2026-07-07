export default function LoadingPatient() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-4 py-6">
      <div className="h-3 w-32 rounded bg-slate-100" />
      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-full bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-56 rounded bg-slate-200" />
            <div className="h-3 w-72 rounded bg-slate-100" />
            <div className="h-3 w-96 max-w-full rounded bg-slate-100" />
          </div>
        </div>
      </div>
      <div className="mt-5 flex gap-4 border-b border-slate-200 pb-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-4 w-28 rounded bg-slate-100" />
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </main>
  );
}
