"use client";

import { AnimatePresence } from "framer-motion";
import { useCallStore } from "@shared/stores/call-store";
import { IncomingCall, OutgoingCall, ConnectingCall } from "./incoming-call";
import { ActiveCall } from "./active-call";

export function GlobalCallOverlay() {
  const status = useCallStore((s) => s.status);
  const remoteFp = useCallStore((s) => s.remoteFp);
  const remoteName = useCallStore((s) => s.remoteName);
  const isVideo = useCallStore((s) => s.isVideo);
  const incomingMedia = useCallStore((s) => s.incomingMedia);
  const acceptCall = useCallStore((s) => s.acceptCall);
  const rejectCall = useCallStore((s) => s.rejectCall);
  const endCall = useCallStore((s) => s.endCall);

  if (status === "idle") return null;

  const isIncomingConnecting = status === "connecting" && incomingMedia !== null;

  return (
    <AnimatePresence>
      {status === "ringing" && remoteFp && remoteName && (
        <IncomingCall
          fingerprint={remoteFp}
          displayName={remoteName}
          isVideo={isVideo}
          onAccept={acceptCall}
          onDecline={rejectCall}
        />
      )}

      {status === "connecting" && remoteFp && remoteName && isIncomingConnecting && (
        <ConnectingCall
          fingerprint={remoteFp}
          displayName={remoteName}
          isVideo={isVideo}
          onCancel={endCall}
        />
      )}

      {status === "connecting" && remoteFp && remoteName && !isIncomingConnecting && (
        <OutgoingCall
          fingerprint={remoteFp}
          displayName={remoteName}
          isVideo={isVideo}
          onCancel={endCall}
        />
      )}

      {(status === "active" || status === "reconnecting") && (
        <ActiveCall />
      )}
    </AnimatePresence>
  );
}
