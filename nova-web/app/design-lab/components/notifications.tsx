"use client";

import { motion } from "framer-motion";
import {
  MessageSquare, Bot, Shield, Users, X, Bell, Lock, AlertTriangle,
} from "lucide-react";
import type { Theme } from "../mock-data";

interface NotifStyle {
  bg: string; text: string; secondary: string; accent: string;
  border: string; surface: string; radius: number;
}

const STYLES: Record<Theme, NotifStyle> = {
  dark: { bg: "#111827", text: "#E2E8F0", secondary: "#64748B", accent: "#00F0FF", border: "#1E293B", surface: "#1E293B", radius: 12 },
  light: { bg: "#F1F5F9", text: "#0F172A", secondary: "#64748B", accent: "#0891B2", border: "#E2E8F0", surface: "#FFFFFF", radius: 12 },
};

function ToastNotification({ s }: { s: NotifStyle }) {
  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Toast уведомления
      </span>
      <div className="space-y-2">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: s.surface, border: `1px solid ${s.border}`, boxShadow: "0 8px 32px rgba(0,0,0,0.3)" }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "#10B98118" }}>
            <Shield size={16} color="#10B981" />
          </div>
          <div className="flex-1 min-w-0">
            <span style={{ color: s.text, fontSize: 12, fontWeight: 600 }} className="block">Ключи обновлены</span>
            <span style={{ color: s.secondary, fontSize: 11 }}>Double Ratchet выполнен</span>
          </div>
          <X size={14} color={s.secondary} className="cursor-pointer shrink-0" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: "#EF444415", border: "1px solid #EF444430" }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "#EF444420" }}>
            <AlertTriangle size={16} color="#EF4444" />
          </div>
          <div className="flex-1 min-w-0">
            <span style={{ color: "#EF4444", fontSize: 12, fontWeight: 600 }} className="block">Safety Number изменился</span>
            <span style={{ color: s.secondary, fontSize: 11 }}>Alice — проверьте отпечаток</span>
          </div>
          <X size={14} color={s.secondary} className="cursor-pointer shrink-0" />
        </motion.div>
      </div>
    </div>
  );
}

function PushCards({ s }: { s: NotifStyle }) {
  const items = [
    {
      avatar: { initials: "AL", color: "#6366F1" },
      title: "Alice", text: "Привет! Как дела? Жду ответа на...",
      time: "сейчас", icon: MessageSquare, iconColor: "#6366F1",
    },
    {
      avatar: { initials: "NF", color: "#00F0FF" },
      title: "NovaFather", text: "Бот @CryptoAlert создан успешно",
      time: "2м", icon: Bot, iconColor: "#00F0FF", badge: "BOT",
    },
    {
      avatar: { initials: "CG", color: "#F59E0B" },
      title: "Crypto Group", text: "Bob: Новый протокол MLS работает!",
      time: "5м", icon: Users, iconColor: "#F59E0B", count: 3,
    },
  ];

  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Push-уведомления
      </span>
      <div className="space-y-2">
        {items.map((item, i) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08 }}
            className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
            style={{ background: s.surface, border: `1px solid ${s.border}` }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-semibold text-xs shrink-0"
              style={{ background: `linear-gradient(145deg, ${item.avatar.color}99, ${item.avatar.color}DD)` }}
            >
              {item.avatar.initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span style={{ color: s.text, fontSize: 13, fontWeight: 600 }} className="truncate">{item.title}</span>
                {item.badge && (
                  <span className="px-1 py-0.5 rounded text-[8px] font-bold" style={{ background: `${item.iconColor}20`, color: item.iconColor }}>
                    {item.badge}
                  </span>
                )}
                <span style={{ color: s.secondary, fontSize: 10 }} className="shrink-0 ml-auto">{item.time}</span>
              </div>
              <span style={{ color: s.secondary, fontSize: 12 }} className="block truncate">{item.text}</span>
            </div>
            {item.count && (
              <span
                className="min-w-[20px] h-[20px] px-1 flex items-center justify-center rounded-full text-white text-[10px] font-bold shrink-0"
                style={{ background: s.accent }}
              >
                {item.count}
              </span>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function InlineAlerts({ s }: { s: NotifStyle }) {
  const alerts = [
    { icon: Lock, color: "#10B981", bg: "#10B98110", border: "#10B98125", text: "Сквозное шифрование включено. Только вы и получатель видите сообщения." },
    { icon: Bell, color: "#F59E0B", bg: "#F59E0B10", border: "#F59E0B25", text: "Уведомления отключены для этого чата на 8 часов." },
    { icon: AlertTriangle, color: "#EF4444", bg: "#EF444410", border: "#EF444425", text: "Соединение нестабильно. Сообщения будут отправлены при восстановлении." },
    { icon: Shield, color: "#3B82F6", bg: "#3B82F610", border: "#3B82F625", text: "Этот контакт подтвердил свой отпечаток через QR-код." },
  ];

  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Inline-уведомления
      </span>
      <div className="space-y-2">
        {alerts.map((alert, i) => (
          <div
            key={i}
            className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl"
            style={{ background: alert.bg, border: `1px solid ${alert.border}` }}
          >
            <alert.icon size={14} color={alert.color} className="shrink-0 mt-0.5" />
            <span style={{ color: alert.color, fontSize: 12, lineHeight: 1.5 }}>{alert.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Notifications({ theme }: { theme: Theme }) {
  const s = STYLES[theme];

  return (
    <div
      className="p-6 space-y-6"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
    >
      <ToastNotification s={s} />
      <PushCards s={s} />
      <InlineAlerts s={s} />
    </div>
  );
}
