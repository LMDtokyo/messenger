"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Icon } from "@shared/ui/icon";
import { ORGANIC_SPRING } from "@shared/config/motion";
import type { BotCommand } from "@shared/config/bot-commands";

interface CommandMenuProps {
  open: boolean;
  onToggle: () => void;
  commands: BotCommand[];
  filter: string;
  onSelect: (command: string) => void;
}

export function CommandMenu({ open, onToggle, commands, filter, onSelect }: CommandMenuProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const filtered = filter.startsWith("/")
    ? commands.filter((c) => c.command.startsWith(filter.split(" ")[0].toLowerCase()))
    : commands;

  if (filtered.length === 0) return null;

  return (
    <>
      <button
        onClick={onToggle}
        className="p-2 rounded-lg transition-colors shrink-0 self-center"
        style={{
          color: open ? "var(--accent-color)" : "var(--text-secondary)",
          background: open ? "var(--accent-color-10)" : "transparent",
        }}
      >
        <Icon icon={open ? X : Menu} size={18} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={ORGANIC_SPRING}
            className="absolute bottom-full left-0 right-0 mb-2 overflow-hidden z-20"
            style={{
              background: "var(--bg-secondary)",
              borderRadius: 12,
              border: "1px solid var(--border-primary)",
            }}
          >
            <div className="px-4 pt-3 pb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
                Команды
              </span>
            </div>
            <div className="max-h-[240px] overflow-y-auto pb-1">
              {filtered.map((cmd, i) => (
                <motion.div
                  key={cmd.command}
                  onHoverStart={() => setHoveredIdx(i)}
                  onHoverEnd={() => setHoveredIdx(null)}
                  onClick={() => onSelect(cmd.command)}
                  className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
                  style={{ background: hoveredIdx === i ? "rgba(155,139,180,0.1)" : "transparent" }}
                >
                  {cmd.icon && (
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: "rgba(155,139,180,0.12)" }}
                    >
                      <span className="text-base leading-none">{cmd.icon}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="block truncate" style={{ color: "var(--accent-color)", fontSize: 13, fontWeight: 500 }}>
                      {cmd.command}
                    </span>
                    <span className="block truncate" style={{ color: "var(--text-secondary)", fontSize: 11 }}>
                      {cmd.description}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
