"use client";

import { Search, UserPlus, Users, Bookmark, Bot, Contact, User, Settings, AlertTriangle } from "lucide-react";
import type { MockChat, Theme } from "../mock-data";
import { MOCK_CHATS } from "../mock-data";

function Avatar({ chat, size = 48 }: { chat: MockChat; size?: number }) {
  return (
    <div
      className="rounded flex items-center justify-center text-white font-semibold shrink-0"
      style={{
        width: size, height: size,
        background: `linear-gradient(135deg, ${chat.color}88, ${chat.color})`,
        borderRadius: 4, fontSize: size * 0.3,
      }}
    >
      {chat.initials}
    </div>
  );
}

export function SidebarCyberMuted({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const activeId = "1";

  const bg = dark ? "#0A0E1A" : "#F1F5F9";
  const surface = dark ? "#111827" : "#E2E8F0";
  const surfaceHover = dark ? "rgba(17,24,39,0.7)" : "rgba(226,232,240,0.7)";
  const text = dark ? "#E2E8F0" : "#0F172A";
  const secondary = dark ? "#64748B" : "#64748B";
  const border = dark ? "#1E293B" : "#CBD5E1";
  const cyan = "#00F0FF";
  const emerald = "#10B981";

  return (
    <div
      className="flex flex-col h-[600px] overflow-hidden"
      style={{
        background: bg,
        borderRight: `1px solid ${border}`,
        fontFamily: "var(--font-inter), system-ui, sans-serif",
      }}
    >
      <div className="h-14 px-4 flex items-center gap-3 shrink-0" style={{ borderBottom: `1px solid ${border}` }}>
        <div className="w-8 h-8 rounded flex items-center justify-center" style={{ background: `${cyan}15` }}>
          <span style={{ color: cyan, fontSize: 10, fontWeight: 800, letterSpacing: "0.15em" }}>N</span>
        </div>
        <div className="flex-1 min-w-0">
          <span style={{ color: text, fontSize: 12, fontWeight: 600 }} className="truncate block">nova_user</span>
          <span style={{ color: secondary, fontSize: 10 }}>Level 3</span>
        </div>
        <button className="p-1.5 rounded transition-colors" style={{ color: secondary }}>
          <UserPlus size={16} strokeWidth={1.5} />
        </button>
        <button className="p-1.5 rounded transition-colors" style={{ color: secondary }}>
          <Users size={16} strokeWidth={1.5} />
        </button>
      </div>

      <div className="px-3 py-2">
        <div className="relative">
          <Search size={14} style={{ color: secondary }} className="absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            readOnly
            placeholder="Поиск... (Ctrl+K)"
            className="w-full rounded py-1.5 pl-8 pr-3 text-sm outline-none"
            style={{
              background: surface,
              color: text,
              border: `1px solid ${border}`,
            }}
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto">
        {[
          { icon: Bookmark, label: "Избранное", color: cyan, bg: `${cyan}15` },
          { icon: Bot, label: "NovaFather", color: cyan, bg: `${cyan}15` },
          { icon: Contact, label: "Контакты", color: emerald, bg: `${emerald}15` },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-3 px-4 py-2 cursor-pointer transition-colors"
            style={{ background: "transparent" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = surfaceHover; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: item.bg }}>
              <item.icon size={18} color={item.color} strokeWidth={1.5} />
            </span>
            <span style={{ color: text, fontSize: 13, fontWeight: 500 }}>{item.label}</span>
          </div>
        ))}

        <div className="h-px mx-4 my-1" style={{ background: border }} />

        {MOCK_CHATS.map((chat) => {
          const active = chat.id === activeId;
          return (
            <div
              key={chat.id}
              className="flex items-center gap-3 px-3 py-2.5 relative cursor-pointer transition-colors"
              style={{ background: active ? `${cyan}10` : "transparent" }}
            >
              {active && (
                <div className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full" style={{ background: cyan }} />
              )}
              <div className="relative">
                <Avatar chat={chat} />
                {chat.isBot && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center" style={{ background: `${cyan}30`, border: `2px solid ${bg}` }}>
                    <Bot size={10} color={cyan} />
                  </span>
                )}
                {!chat.isBot && chat.online && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full" style={{ background: emerald, border: `2px solid ${bg}` }} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline">
                  <span style={{ color: text, fontSize: 13, fontWeight: 500, letterSpacing: "-0.01em" }} className="truncate">{chat.name}</span>
                  <span style={{ color: secondary, fontSize: 11 }} className="shrink-0 ml-2">{chat.time}</span>
                </div>
                <div className="flex justify-between items-center mt-0.5">
                  <span style={{ color: secondary, fontSize: 12 }} className="truncate">{chat.message}</span>
                  {chat.unread > 0 && (
                    <span
                      className="shrink-0 ml-2 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-semibold flex items-center justify-center text-white"
                      style={{ background: `linear-gradient(135deg, ${cyan}, color-mix(in srgb, ${cyan} 70%, #8B5CF6))` }}
                    >
                      {chat.unread > 99 ? "99+" : chat.unread}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-2 flex flex-col gap-0.5" style={{ borderTop: `1px solid ${border}` }}>
        {[
          { icon: User, label: "Профиль", danger: false },
          { icon: Settings, label: "Настройки", danger: false },
          { icon: AlertTriangle, label: "Экстренный выход", danger: true },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-2 px-3 py-2 rounded cursor-pointer transition-colors"
            style={{ color: item.danger ? "#EF4444" : secondary }}
          >
            <item.icon size={16} strokeWidth={1.5} />
            <span style={{ fontSize: 13 }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
