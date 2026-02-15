import type { ReactNode } from "react";
import { Suspense } from "react";
import { privateMetadata } from "@shared/config/metadata";
import { ChatListSkeleton } from "@shared/ui/skeleton";
import { ConnectionStatusBanner } from "@shared/ui/connection-status";
import { WsProvider } from "@shared/providers/ws-provider";
import { ProfileInit } from "@features/profile/profile-init";
import { GlobalCallOverlay } from "@features/calls/global-call-overlay";
import { GroupCallOverlay } from "@features/calls/group-call-overlay";
import { Sidebar } from "./sidebar";
import { AppShell } from "./app-shell";

export const metadata = privateMetadata;

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <WsProvider>
      <ProfileInit />
      <div className="h-screen flex flex-col overflow-hidden bg-nova-black">
        <ConnectionStatusBanner />
        <AppShell
          sidebar={
            <Suspense fallback={<ChatListSkeleton />}>
              <Sidebar />
            </Suspense>
          }
        >
          {children}
        </AppShell>
      </div>
      <GlobalCallOverlay />
      <GroupCallOverlay />
    </WsProvider>
  );
}
