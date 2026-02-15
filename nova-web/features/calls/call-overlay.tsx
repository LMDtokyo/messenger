"use client";

import { useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { useCallStore, handleIncomingCall } from "@shared/stores/call-store";
import { IncomingCall, OutgoingCall } from "./incoming-call";
import { ActiveCall } from "./active-call";
import type { CallStatus } from "@shared/stores/call-store";

interface CallOverlayProps {
  chatId: string;
  fingerprint: string;
  displayName: string;
}

export function CallOverlay({ chatId, fingerprint, displayName }: CallOverlayProps) {
  const status = useCallStore((s) => s.status);
  const callChatId = useCallStore((s) => s.chatId);
  const isVideo = useCallStore((s) => s.isVideo);
  const startCall = useCallStore((s) => s.startCall);
  const acceptCall = useCallStore((s) => s.acceptCall);
  const rejectCall = useCallStore((s) => s.rejectCall);
  const endCall = useCallStore((s) => s.endCall);

  const isThisChat = callChatId === chatId;

  return (
    <>
      <CallTriggers
        onVoice={() => startCall(chatId, fingerprint, displayName, false)}
        onVideo={() => startCall(chatId, fingerprint, displayName, true)}
      />

      <AnimatePresence>
        {isThisChat && status === "ringing" && (
          <IncomingCall
            fingerprint={fingerprint}
            displayName={displayName}
            isVideo={isVideo}
            onAccept={acceptCall}
            onDecline={rejectCall}
          />
        )}

        {isThisChat && status === "connecting" && (
          <OutgoingCall
            fingerprint={fingerprint}
            displayName={displayName}
            isVideo={isVideo}
            onCancel={endCall}
          />
        )}

        {(status === "active" || status === "reconnecting") && (
          <ActiveCall />
        )}
      </AnimatePresence>
    </>
  );
}

function CallTriggers({
  onVoice,
  onVideo,
}: {
  onVoice: () => void;
  onVideo: () => void;
}) {
  return null;
}

export { type CallStatus };
export { handleIncomingCall };

export function useCallActions(chatId: string, fingerprint: string, displayName: string) {
  const status = useCallStore((s) => s.status);
  const isVideo = useCallStore((s) => s.isVideo);
  const startCall = useCallStore((s) => s.startCall);
  const acceptCall = useCallStore((s) => s.acceptCall);
  const rejectCall = useCallStore((s) => s.rejectCall);
  const endCall = useCallStore((s) => s.endCall);

  const startVoice = useCallback(() => {
    startCall(chatId, fingerprint, displayName, false);
  }, [chatId, fingerprint, displayName, startCall]);

  const startVideo = useCallback(() => {
    startCall(chatId, fingerprint, displayName, true);
  }, [chatId, fingerprint, displayName, startCall]);

  return { status, isVideo, startVoice, startVideo, accept: acceptCall, reject: rejectCall, end: endCall };
}
