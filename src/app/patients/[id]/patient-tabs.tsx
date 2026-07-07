"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Props = {
  counts: {
    ordonnances: number;
    constantes: number;
    suivi: number;
    commentaires: number;
  };
  alertes: number;
  ordonnances: ReactNode;
  constantes: ReactNode;
  suivi: ReactNode;
  commentaires: ReactNode;
};

export function PatientTabs({
  counts,
  alertes,
  ordonnances,
  constantes,
  suivi,
  commentaires,
}: Props) {
  return (
    <Tabs defaultValue="ordonnances" className="mt-5">
      <TabsList className="w-full overflow-x-auto">
        <TabsTrigger
          value="ordonnances"
          className="flex-none whitespace-nowrap px-4"
        >
          Ordonnances ({counts.ordonnances})
        </TabsTrigger>
        <TabsTrigger
          value="constantes"
          className="flex-none whitespace-nowrap px-4"
        >
          Constantes ({counts.constantes})
        </TabsTrigger>
        <TabsTrigger value="suivi" className="flex-none whitespace-nowrap px-4">
          <span className="flex items-center gap-1.5">
            Suivi ({counts.suivi})
            {alertes > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {alertes}
              </span>
            )}
          </span>
        </TabsTrigger>
        <TabsTrigger
          value="commentaires"
          className="flex-none whitespace-nowrap px-4"
        >
          Commentaires ({counts.commentaires})
        </TabsTrigger>
      </TabsList>
      <TabsContent value="ordonnances" className="pt-4">
        {ordonnances}
      </TabsContent>
      <TabsContent value="constantes" className="pt-4">
        {constantes}
      </TabsContent>
      <TabsContent value="suivi" className="pt-4">
        {suivi}
      </TabsContent>
      <TabsContent value="commentaires" className="pt-4">
        {commentaires}
      </TabsContent>
    </Tabs>
  );
}
