"use client";

// « Connexion » de démo : l'utilisateur actif est choisi dans le menu compte
// de la barre de navigation (pas de vraie auth — l'accès est protégé par le
// Basic Auth nginx en frontal). L'état est global et persisté en
// localStorage : le chat ET les formulaires des fiches suivent.

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type DemoUser = {
  id: string;
  role: string;
  civilite: string;
  nom: string;
  prenom: string;
  specialite?: string | null;
};

type Ctx = {
  users: DemoUser[];
  currentUser: DemoUser | null;
  setCurrentUserId: (id: string) => void;
};

const CurrentUserContext = createContext<Ctx>({
  users: [],
  currentUser: null,
  setCurrentUserId: () => {},
});

const STORAGE_KEY = "medic-demo:userId";

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [currentUserId, setCurrentUserIdState] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((d: { users: DemoUser[] }) => {
        setUsers(d.users);
        const saved =
          typeof window !== "undefined"
            ? window.localStorage.getItem(STORAGE_KEY)
            : null;
        const valid = d.users.find((u) => u.id === saved);
        setCurrentUserIdState(valid?.id ?? d.users[0]?.id ?? null);
      })
      .catch(() => {});
  }, []);

  const setCurrentUserId = (id: string) => {
    setCurrentUserIdState(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {}
  };

  const currentUser = users.find((u) => u.id === currentUserId) ?? null;

  return (
    <CurrentUserContext.Provider value={{ users, currentUser, setCurrentUserId }}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser() {
  return useContext(CurrentUserContext);
}
