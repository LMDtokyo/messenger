"use client";

import { useState } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { Search, X, SquarePen, UserPlus, Users } from "lucide-react";
import type { Theme } from "../mock-data";
import { LIQUID_GLASS, NEO_ETHEREAL, HAPTIC_SPRING, FLOAT_BEZIER } from "../themes/future-styles";

function SmartHeaderLiquid({ theme }: { theme: Theme }) {
  const t = LIQUID_GLASS[theme];
  const [focused, setFocused] = useState(false);

  return (
    <div
      className="p-4 overflow-hidden"
      style={{
        background: t.bg, borderRadius: t.radius,
        border: `1px solid ${t.border}`,
        backdropFilter: t.blur,
      }}
    >
      <LayoutGroup>
        <div className="flex items-center gap-2.5">
          <motion.div layout className="flex-1" transition={{ type: "spring", stiffness: 300, damping: 30 }}>
            <motion.div
              layout
              className="flex items-center gap-2.5 px-3.5 cursor-text"
              style={{
                background: t.surface, borderRadius: 12,
                border: `1px solid ${focused ? t.accent + "40" : t.border}`,
                height: 40,
                boxShadow: focused ? `0 0 0 3px ${t.accent}10` : "none",
              }}
              onClick={() => setFocused(true)}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <Search size={15} color={focused ? t.accent : t.muted} strokeWidth={1.5} />
              <motion.span layout="position" style={{ color: t.muted, fontSize: 13 }}>
                {focused ? "Поиск по контактам..." : "Поиск..."}
              </motion.span>
              <AnimatePresence>
                {focused && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    onClick={(e) => { e.stopPropagation(); setFocused(false); }}
                    className="ml-auto p-1 rounded-full"
                    style={{ background: `${t.accent}15` }}
                  >
                    <X size={12} color={t.accent} />
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>

          <AnimatePresence>
            {!focused && (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.8, width: 0 }}
                animate={{ opacity: 1, scale: 1, width: "auto" }}
                exit={{ opacity: 0, scale: 0.8, width: 0 }}
                className="flex gap-1.5 overflow-hidden"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                {[UserPlus, Users, SquarePen].map((Icon, i) => (
                  <motion.button
                    key={i}
                    whileTap={{ scale: 0.9 }}
                    transition={HAPTIC_SPRING}
                    className="w-9 h-9 flex items-center justify-center shrink-0"
                    style={{
                      borderRadius: 12,
                      background: `linear-gradient(135deg, ${t.accent}12, ${t.accent2}12)`,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    <Icon size={15} color={t.secondary} strokeWidth={1.5} />
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
      <p className="mt-3 text-center" style={{ color: t.muted, fontSize: 10 }}>
        Liquid Glass — кликните на поиск для layout-анимации
      </p>
    </div>
  );
}

function SmartHeaderEthereal({ theme }: { theme: Theme }) {
  const t = NEO_ETHEREAL[theme];
  const [focused, setFocused] = useState(false);

  return (
    <div className="p-4" style={{ background: t.bg, borderRadius: t.radius, boxShadow: t.shadow }}>
      <LayoutGroup>
        <div className="flex items-center gap-2.5">
          <motion.div layout className="flex-1" transition={{ ease: FLOAT_BEZIER, duration: 0.4 }}>
            <motion.div
              layout
              className="flex items-center gap-2.5 px-4 cursor-text"
              style={{
                background: t.surface, borderRadius: 12,
                height: 42,
                boxShadow: focused ? t.shadowHover : `inset 0 2px 8px ${t.accent}06`,
              }}
              onClick={() => setFocused(true)}
              transition={{ ease: FLOAT_BEZIER, duration: 0.4 }}
            >
              <Search size={15} color={focused ? t.accent : t.muted} strokeWidth={1.5} />
              <motion.span layout="position" style={{ color: t.muted, fontSize: 13 }}>
                {focused ? "Имя, отпечаток, сообщение..." : "Поиск..."}
              </motion.span>
              <AnimatePresence>
                {focused && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    onClick={(e) => { e.stopPropagation(); setFocused(false); }}
                    className="ml-auto p-1 rounded-full"
                    style={{ background: `${t.accent}15` }}
                  >
                    <X size={12} color={t.accent} />
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>

          <AnimatePresence>
            {!focused && (
              <motion.div
                layout
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="flex gap-1.5 overflow-hidden"
                transition={{ ease: FLOAT_BEZIER, duration: 0.4 }}
              >
                {[UserPlus, Users, SquarePen].map((Icon, i) => (
                  <motion.button
                    key={i}
                    whileTap={{ scale: 0.9 }}
                    whileHover={{ y: -1, boxShadow: t.shadowHover }}
                    transition={{ ease: FLOAT_BEZIER, duration: 0.25 }}
                    className="w-9 h-9 flex items-center justify-center shrink-0"
                    style={{
                      borderRadius: 12, background: t.surface,
                      boxShadow: `0 2px 12px ${t.accent}08`,
                    }}
                  >
                    <Icon size={15} color={t.secondary} strokeWidth={1.5} />
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
      <p className="mt-3 text-center" style={{ color: t.muted, fontSize: 10 }}>
        Neo-Ethereal — кликните на поиск для layout-анимации
      </p>
    </div>
  );
}

export function SmartSidebarHeaders({ theme }: { theme: Theme }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SmartHeaderLiquid theme={theme} />
      <SmartHeaderEthereal theme={theme} />
    </div>
  );
}
