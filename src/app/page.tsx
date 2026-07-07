import { DemoApp } from "@/components/DemoApp";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return (
    <main className="h-[calc(100dvh-3rem)] flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 overflow-hidden p-4">
        <DemoApp initialInput={q} />
      </div>
    </main>
  );
}
