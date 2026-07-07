"use client";

import { Check, ChevronDown } from "lucide-react";
import { useCurrentUser, type DemoUser } from "./current-user";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { cn } from "@/lib/utils";

const ROLE_LABEL: Record<string, string> = {
  medecin: "Médecin",
  ide: "IDE",
  psad_admin: "Admin PSAD",
  secretaire: "Secrétariat",
};
const ROLE_ORDER = ["medecin", "ide", "secretaire", "psad_admin"];

const initiales = (u: DemoUser) =>
  `${u.prenom[0] ?? ""}${u.nom[0] ?? ""}`.toUpperCase();

export function UserMenu() {
  const { users, currentUser, setCurrentUserId } = useCurrentUser();

  if (!currentUser) {
    return (
      <span className="flex items-center gap-2 text-xs text-slate-400">
        <span className="h-7 w-7 animate-pulse rounded-full bg-slate-100" />
        <span className="hidden sm:inline">Connexion…</span>
      </span>
    );
  }

  const grouped = ROLE_ORDER.map((role) => ({
    role,
    users: users.filter((u) => u.role === role),
  })).filter((g) => g.users.length > 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/50"
          aria-label="Changer d'utilisateur connecté"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">
            {initiales(currentUser)}
          </span>
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block max-w-[160px] truncate text-xs font-semibold leading-tight">
              {currentUser.civilite} {currentUser.prenom} {currentUser.nom}
            </span>
            <span className="block text-[10px] leading-tight text-slate-500">
              {ROLE_LABEL[currentUser.role] ?? currentUser.role}
              {currentUser.specialite ? ` · ${currentUser.specialite}` : ""}
            </span>
          </span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 min-[380px]:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Se connecter en tant que</DropdownMenuLabel>
        {grouped.map((g) => (
          <div key={g.role}>
            <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-brand-700/70">
              {ROLE_LABEL[g.role] ?? g.role}
            </p>
            {g.users.map((u) => {
              const active = u.id === currentUser.id;
              return (
                <DropdownMenuItem
                  key={u.id}
                  onSelect={() => setCurrentUserId(u.id)}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                      active
                        ? "bg-brand-700 text-white"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {initiales(u)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">
                      {u.civilite} {u.prenom} {u.nom}
                    </span>
                    {u.specialite && (
                      <span className="block text-[10px] text-slate-400">
                        {u.specialite}
                      </span>
                    )}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-brand-700" />}
                </DropdownMenuItem>
              );
            })}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
