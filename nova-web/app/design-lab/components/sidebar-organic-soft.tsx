"use client";

import { Search, SquarePen, Bot, User, Settings, Heart } from "lucide-react";
import type { MockChat, Theme } from "../mock-data";
import { MOCK_CHATS } from "../mock-data";

const PASTEL = {
  dark: {
    bg: "#1A1822", surface: "#242131", surfaceAlt: "#2D2840",
    text: "#E0DCE8", secondary: "#9B93A8", muted: "#6B6380",
    lavender: "#9B8BB4", mint: "#5BA88F", rose: "#C4898F",
    border: "rgba(255,255,255,0.05)", activeBg: "rgba(155,139,180,0.12)",
  },
  light: {
    bg: "#FAF7F5", surface: "#F0EBF4", surfaceAlt: "#E8E1EE",
    text: "#2D2B3A", secondary: "#7B7490", muted: "#A89CB8",
    lavender: "#B8A9C9", mint: "#A8D8C8", rose: "#E8B4B8",
    border: "rgba(0,0,0,0.04)", activeBg: "rgba(184,169,201,0.15)",
  },
};

function Avatar({ chat, size = 44 }: { chat: MockChat; size?: number }) {
  return (
    <div
      className="flex items-center justify-center text-white font-semibold shrink-0"
      style={{
        width: size, height: size, borderRadius: size * 0.35,
        background: `linear-gradient(145deg, ${chat.color}99, ${chat.color}DD)`,
        fontSize: size * 0.3,
      }}
    >
      {chat.initials}
    </div>
  );
}

export function SidebarOrganicSoft({ theme }: { theme: Theme }) {
  const p = PASTEL[theme];
  const activeId = "1";

  return (
    <div
      className="flex flex-col h-[600px] overflow-hidden"
      style={{
        background: p.bg,
        borderRadius: 12,
        border: `1px solid ${p.border}`,
        fontFamily: "'SF Pro Rounded', -apple-system, system-ui, sans-serif",
      }}
    >
      <div className="px-4 pt-5 pb-2">
        <div className="flex items-center justify-between mb-4">
          <span style={{ color: p.text, fontSize: 20, fontWeight: 700, letterSpacing: "-0.01em" }}>
            Сообщения
          </span>
          <button
            className="w-9 h-9 flex items-center justify-center transition-transform active:scale-90"
            style={{ borderRadius: 12, background: p.lavender }}
          >
            <SquarePen size={16} color="#fff" strokeWidth={2} />
          </button>
        </div>
        <div
          className="flex items-center gap-2.5 px-3.5 py-2.5"
          style={{ background: p.surface, borderRadius: 12 }}
        >
          <Search size={16} color={p.muted} strokeWidth={1.5} />
          <span style={{ color: p.muted, fontSize: 14 }}>Найти...</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-1">
        {MOCK_CHATS.map((chat) => {
          const active = chat.id === activeId;
          return (
            <div
              key={chat.id}
              className="flex items-center gap-3 px-3 py-3 mb-1 cursor-pointer transition-all"
              style={{
                background: active ? p.activeBg : "transparent",
                borderRadius: 12,
              }}
            >
              <div className="relative">
                <Avatar chat={chat} />
                {chat.online && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3"
                    style={{
                      borderRadius: 6,
                      background: p.mint,
                      border: `2.5px solid ${p.bg}`,
                    }}
                  />
                )}
                {chat.isBot && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-4 h-4 flex items-center justify-center"
                    style={{ borderRadius: 7, background: p.lavender, border: `2px solid ${p.bg}` }}
                  >
                    <Bot size={9} color="#fff" />
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline">
                  <span style={{ color: p.text, fontSize: 14, fontWeight: 600 }} className="truncate">
                    {chat.name}
                  </span>
                  <span style={{ color: p.muted, fontSize: 12 }} className="shrink-0 ml-2">
                    {chat.time}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span style={{ color: p.secondary, fontSize: 13 }} className="truncate">
                    {chat.message}
                  </span>
                  {chat.unread > 0 && (
                    <span
                      className="shrink-0 ml-2 min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-white font-semibold"
                      style={{
                        borderRadius: 11,
                        background: `linear-gradient(135deg, ${p.lavender}, ${p.rose})`,
                        fontSize: 11,
                      }}
                    >
                      {chat.unread}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-3 pb-4 pt-2">
        <div
          className="flex items-center justify-around py-2"
          style={{ background: p.surface, borderRadius: 12 }}
        >
          {[
            { icon: Heart, label: "Избранное", active: false, color: p.rose },
            { icon: User, label: "Профиль", active: false, color: p.muted },
            { icon: Settings, label: "Настройки", active: false, color: p.muted },
          ].map((tab) => (
            <div key={tab.label} className="flex flex-col items-center gap-0.5 cursor-pointer">
              <tab.icon size={20} color={tab.color} strokeWidth={1.5} />
              <span style={{ color: tab.color, fontSize: 10 }}>{tab.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
