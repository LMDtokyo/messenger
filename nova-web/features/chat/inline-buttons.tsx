"use client";

import type { InlineButton } from "@entities/message/types";

interface InlineButtonsProps {
  buttons: InlineButton[];
  onCallback: (data: string) => void;
}

export function InlineButtons({ buttons, onCallback }: InlineButtonsProps) {
  const rows = groupIntoRows(buttons);

  return (
    <div className="flex flex-col gap-1 mt-2 -mx-1">
      {rows.map((row, ri) => (
        <div key={ri} className="flex gap-1">
          {row.map((btn) => (
            <button
              key={btn.callbackData}
              onClick={() => onCallback(btn.callbackData)}
              className="flex-1 px-3 py-2 rounded-md text-[13px] font-medium text-[var(--accent-color)]
                border border-[var(--accent-color)]/25 bg-transparent
                hover:bg-[var(--accent-color)]/10 hover:border-[var(--accent-color)]/50
                active:scale-[0.98] transition-all cursor-pointer text-center
                leading-tight"
            >
              {btn.text}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function groupIntoRows(buttons: InlineButton[]): InlineButton[][] {
  if (buttons.length <= 3) return [buttons];
  const rows: InlineButton[][] = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }
  return rows;
}
