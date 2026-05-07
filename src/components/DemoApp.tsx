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

export function DemoApp() {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleChatComplete = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4">
      {/* Mobile / tablet : Sheet trigger button (hidden on lg+) */}
      <div className="lg:hidden flex justify-end">
        <Sheet>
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

      {/* Chat : full-width on mobile, left column on desktop */}
      <Chat onChatComplete={handleChatComplete} />

      {/* Desktop side panel (hidden on small) */}
      <div className="hidden lg:block">
        <SidePanel refreshKey={refreshKey} />
      </div>
    </div>
  );
}
