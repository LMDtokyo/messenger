"use client";

import { AnimatePresence } from "framer-motion";
import { useGroupCallStore } from "@shared/stores/group-call-store";
import { GroupCallConnecting } from "./group-call-connecting";
import { GroupCallActive } from "./group-call-active";

export function GroupCallOverlay() {
  const status = useGroupCallStore((s) => s.status);
  const groupName = useGroupCallStore((s) => s.groupName);
  const leaveCall = useGroupCallStore((s) => s.leaveCall);

  return (
    <AnimatePresence>
      {status === "joining" && (
        <GroupCallConnecting
          groupName={groupName ?? "Group Call"}
          onCancel={leaveCall}
        />
      )}

      {(status === "active" || status === "reconnecting") && (
        <GroupCallActive />
      )}
    </AnimatePresence>
  );
}

export { useGroupCallStore } from "@shared/stores/group-call-store";
