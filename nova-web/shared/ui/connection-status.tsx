"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./icon";
import { Wifi, WifiOff, Activity } from "lucide-react";

type ConnectionState = "connected" | "reconnecting" | "disconnected";

export function SystemStatusIndicator() {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-nova-emerald/10 border border-nova-emerald/20">
      <div className="relative flex items-center justify-center">
        <div className="w-1.5 h-1.5 rounded-full bg-nova-emerald" />
        <div className="absolute w-1.5 h-1.5 rounded-full bg-nova-emerald animate-ping" />
      </div>
      <Icon icon={Activity} size={12} className="text-nova-emerald" />
      <span className="text-xs text-nova-emerald font-medium">
        System Status: Healthy
      </span>
    </div>
  );
}

export function ConnectionStatusBanner() {
  const [state, setState] = useState<ConnectionState>("connected");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const { novaWs } = require("@shared/lib/ws") as typeof import("@shared/lib/ws");
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    const unsub = novaWs.on("state", (wsState) => {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }

      if (wsState === "connected") {
        setState("connected");
        hideTimer = setTimeout(() => setVisible(false), 1500);
      } else if (wsState === "connecting" || wsState === "authenticating") {
        setState("reconnecting");
        setVisible(true);
      } else {
        setState("disconnected");
        setVisible(true);
      }
    });

    return () => {
      unsub();
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  const config = {
    connected: {
      bg: "bg-nova-cyan/10 border-nova-cyan/30",
      text: "text-nova-cyan",
      icon: Wifi,
      label: "Connected — QUIC active",
    },
    reconnecting: {
      bg: "bg-nova-amber/10 border-nova-amber/30",
      text: "text-nova-amber",
      icon: Wifi,
      label: "Reconnecting...",
    },
    disconnected: {
      bg: "bg-nova-red/10 border-nova-red/30",
      text: "text-nova-red",
      icon: WifiOff,
      label: "No connection",
    },
  }[state];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="overflow-hidden shrink-0"
        >
          <div className={`flex items-center justify-center gap-2 px-4 py-1.5 border-b text-xs ${config.bg}`}>
            <motion.div
              animate={state === "reconnecting" ? { opacity: [1, 0.3, 1] } : {}}
              transition={{ repeat: Infinity, duration: 1.2 }}
            >
              <Icon icon={config.icon} size={12} className={config.text} />
            </motion.div>
            <span className={config.text}>{config.label}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
