"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cross } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

const LINKS = [
  { href: "/", label: "Assistant" },
  { href: "/patients", label: "Patients" },
  { href: "/medecins", label: "Médecins" },
  { href: "/guide", label: "Guide" },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav className="sticky top-0 z-40 flex h-12 shrink-0 flex-nowrap items-center gap-1.5 border-b border-slate-200/80 bg-white/90 px-2 backdrop-blur sm:gap-5 sm:px-4">
      <Link href="/" className="flex shrink-0 items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand-700 text-white shadow-sm">
          <Cross className="h-3.5 w-3.5" strokeWidth={2.5} />
        </span>
        <span className="hidden font-display text-[17px] font-semibold tracking-tight min-[420px]:inline">
          Medic
        </span>
      </Link>
      <div className="flex h-full shrink-0 items-center gap-0.5 sm:gap-1">
        {LINKS.map((l) => {
          const active =
            l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "relative flex h-full items-center whitespace-nowrap px-1.5 text-[13px] transition-colors min-[420px]:px-2 sm:px-3 sm:text-sm",
                active
                  ? "font-semibold text-brand-800 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-700"
                  : "text-slate-500 hover:text-slate-900",
              )}
            >
              {l.label}
            </Link>
          );
        })}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="hidden rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-800 lg:inline">
          Démo · données fictives
        </span>
        <UserMenu />
      </div>
    </nav>
  );
}
