"use client";

import { useState } from "react";
import { Chat } from "./Chat";
import { SidePanel } from "./SidePanel";

export function DemoApp() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
      <Chat onChatComplete={() => setRefreshKey((k) => k + 1)} />
      <SidePanel refreshKey={refreshKey} />
    </div>
  );
}
