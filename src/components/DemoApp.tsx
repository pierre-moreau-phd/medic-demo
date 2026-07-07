"use client";

import { useState } from "react";
import { PanelRightOpen } from "lucide-react";
import { Chat } from "./Chat";
import { SidePanel } from "./SidePanel";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./ui/sheet";
import { Button } from "./ui/button";

export function DemoApp({ initialInput }: { initialInput?: string } = {}) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleChatComplete = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 h-full min-h-0">
      <Chat
        onChatComplete={handleChatComplete}
        initialInput={initialInput}
        rightSlot={
          <div className="lg:hidden">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm">
                  <PanelRightOpen className="h-4 w-4" />
                  Données live
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md p-0 gap-0">
                <SheetHeader>
                  <SheetTitle>Données live</SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-hidden p-3">
                  <SidePanel refreshKey={refreshKey} />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        }
      />
      <div className="hidden lg:block min-h-0">
        <SidePanel refreshKey={refreshKey} />
      </div>
    </div>
  );
}
