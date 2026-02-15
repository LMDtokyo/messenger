"use client";

import { Search, MessageSquare, Phone, Settings, User, Bot } from "lucide-react";
import type { MockChat, Theme } from "../mock-data";
import { MOCK_CHATS } from "../mock-data";

function Avatar({ chat, size = 44 }: { chat: MockChat; size?: number }) {
  return (
    <div
      className="rounded-full flex items-center justify-center text-white font-semibold shrink-0"
      style={{ width: size, height: size, backgroundColor: chat.color, fontSize: size * 0.32 }}
    >
      {chat.initials}
    </div>
  );
}

export function SidebarIosGlass({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const activeId = "1";

  const bg = dark ? "rgba(28, 28, 30, 0.72)" : "rgba(255, 255, 255, 0.72)";
  const surface = dark ? "rgba(44, 44, 46, 0.5)" : "rgba(240, 240, 243, 0.6)";
  const text = dark ? "#F5F5F7" : "#1C1C1E";
  const secondary = "#8E8E93";
  const border = dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const accent = dark ? "#0A84FF" : "#007AFF";
  const activeBg = dark ? "rgba(10,132,255,0.12)" : "rgba(0,122,255,0.08)";

  return (
    <div
      className="flex flex-col h-[600px] rounded-2xl overflow-hidden"
      style={{
        background: bg,
        backdropFilter: "blur(40px)",
        WebkitBackdropFilter: "blur(40px)",
        border: `0.5px solid ${border}`,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, sans-serif",
      }}
    >
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <span style={{ color: text, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>Чаты</span>
          <button
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
            style={{ background: accent }}
          >
            <MessageSquare size={14} color="#fff" strokeWidth={2} />
          </button>
        </div>
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl"
          style={{ background: surface }}
        >
          <Search size={14} color={secondary} strokeWidth={1.5} />
          <span style={{ color: secondary, fontSize: 15 }}>Поиск</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {MOCK_CHATS.map((chat) => {
          const active = chat.id === activeId;
          return (
            <div
              key={chat.id}
              className="flex items-center gap-3 px-4 py-2.5 transition-colors cursor-pointer"
              style={{ background: active ? activeBg : "transparent" }}
            >
              <div className="relative">
                <Avatar chat={chat} />
                {chat.online && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full"
                    style={{ background: "#34C759", border: `2.5px solid ${dark ? "#1C1C1E" : "#fff"}` }}
                  />
                )}
                {chat.isBot && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center"
                    style={{ background: accent, border: `2px solid ${dark ? "#1C1C1E" : "#fff"}` }}
                  >
                    <Bot size={8} color="#fff" />
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0" style={{ borderBottom: `0.5px solid ${border}`, paddingBottom: 10 }}>
                <div className="flex justify-between items-baseline">
                  <span style={{ color: text, fontSize: 15, fontWeight: 600 }} className="truncate">
                    {chat.name}
                  </span>
                  <span style={{ color: secondary, fontSize: 13 }} className="shrink-0 ml-2">
                    {chat.time}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-0.5">
                  <span style={{ color: secondary, fontSize: 14 }} className="truncate">
                    {chat.message}
                  </span>
                  {chat.unread > 0 && (
                    <span
                      className="shrink-0 ml-2 min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center text-white"
                      style={{ background: accent }}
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

      <div
        className="flex items-center justify-around py-2 px-2"
        style={{ borderTop: `0.5px solid ${border}`, background: bg }}
      >
        {[
          { icon: MessageSquare, label: "Чаты", active: true },
          { icon: Search, label: "Поиск", active: false },
          { icon: Phone, label: "Звонки", active: false },
          { icon: Settings, label: "Настройки", active: false },
          { icon: User, label: "Профиль", active: false },
        ].map((tab) => (
          <div key={tab.label} className="flex flex-col items-center gap-0.5 min-w-[44px]">
            <tab.icon size={22} color={tab.active ? accent : secondary} strokeWidth={tab.active ? 2 : 1.5} />
            <span style={{ color: tab.active ? accent : secondary, fontSize: 10 }}>{tab.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
