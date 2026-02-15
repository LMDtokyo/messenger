"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { shuffleArray, getWordSuggestions } from "@shared/lib/crypto";
import {
  VIRTUAL_KEYBOARD_ROWS,
  VIRTUAL_KEYBOARD_MASK_DELAY_MS,
} from "@shared/lib/constants";

interface VirtualKeyboardProps {
  onWordComplete: (word: string) => void;
  disabled?: boolean;
}

export function VirtualKeyboard({ onWordComplete, disabled }: VirtualKeyboardProps) {
  const [input, setInput] = useState("");
  const [maskedInput, setMaskedInput] = useState("");
  const [layout, setLayout] = useState<string[][]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const maskTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    randomizeLayout();
  }, []);

  useEffect(() => {
    if (input.length >= 2) {
      getWordSuggestions(input).then(setSuggestions);
    } else {
      setSuggestions([]);
    }
  }, [input]);

  function randomizeLayout() {
    const rows = VIRTUAL_KEYBOARD_ROWS.map((row) =>
      shuffleArray(row.split(""))
    );
    setLayout(rows);
  }

  const applyMask = useCallback((value: string) => {
    if (value.length === 0) {
      setMaskedInput("");
      return;
    }
    const lastChar = value[value.length - 1];
    setMaskedInput("●".repeat(value.length - 1) + lastChar);
    clearTimeout(maskTimerRef.current);
    maskTimerRef.current = setTimeout(() => {
      setMaskedInput("●".repeat(value.length));
    }, VIRTUAL_KEYBOARD_MASK_DELAY_MS);
  }, []);

  const handleKeyPress = useCallback(
    (char: string) => {
      if (disabled) return;
      const next = input + char;
      setInput(next);
      applyMask(next);
    },
    [input, disabled, applyMask]
  );

  const handleBackspace = useCallback(() => {
    if (input.length === 0) return;
    const next = input.slice(0, -1);
    setInput(next);
    setMaskedInput("●".repeat(next.length));
    clearTimeout(maskTimerRef.current);
  }, [input]);

  const handleSelectSuggestion = useCallback(
    (word: string) => {
      onWordComplete(word);
      setInput("");
      setMaskedInput("");
      setSuggestions([]);
      randomizeLayout();
    },
    [onWordComplete]
  );

  const handleConfirm = useCallback(() => {
    if (suggestions.length > 0) {
      handleSelectSuggestion(suggestions[0]);
    }
  }, [suggestions, handleSelectSuggestion]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (disabled) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;

      const key = e.key.toLowerCase();
      if (key.length === 1 && key >= "a" && key <= "z") {
        e.preventDefault();
        handleKeyPress(key);
      } else if (key === "backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (key === "enter") {
        e.preventDefault();
        handleConfirm();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disabled, handleKeyPress, handleBackspace, handleConfirm]);

  if (layout.length === 0) return null;

  return (
    <div className="select-none">
      <div className="surface px-4 py-3 mb-3 font-mono text-base min-h-[44px] flex items-center">
        <span className="text-text-primary">
          {maskedInput || (
            <span className="text-text-disabled">Type a word...</span>
          )}
        </span>
      </div>

      {suggestions.length > 0 && (
        <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
          {suggestions.map((word) => (
            <button
              key={word}
              onClick={() => handleSelectSuggestion(word)}
              className="surface-elevated px-3 py-1.5 text-sm font-mono text-[var(--accent-color)]
                         hover:bg-[var(--accent-color)]/10 transition-colors whitespace-nowrap"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <div className="surface p-3 flex flex-col gap-2">
        {layout.map((row, rowIdx) => (
          <div key={rowIdx} className="flex justify-center gap-1.5">
            {row.map((char) => (
              <button
                key={`${rowIdx}-${char}`}
                onClick={() => handleKeyPress(char)}
                disabled={disabled}
                className="w-9 h-10 rounded bg-[var(--bg-tertiary)] text-text-primary text-sm font-mono
                           hover:bg-nova-smoke active:scale-95 transition-all duration-75
                           disabled:opacity-30"
              >
                {char}
              </button>
            ))}
            {rowIdx === 2 && (
              <button
                onClick={handleBackspace}
                className="w-12 h-10 rounded bg-[var(--bg-tertiary)] text-text-secondary text-xs
                           hover:bg-nova-smoke active:scale-95 transition-all duration-75"
              >
                ⌫
              </button>
            )}
          </div>
        ))}

        <div className="flex justify-center gap-1.5 mt-1">
          <button
            onClick={handleConfirm}
            className="flex-1 max-w-[200px] h-10 rounded bg-[var(--bg-tertiary)] text-text-secondary text-xs
                       hover:bg-nova-smoke active:scale-95 transition-all duration-75"
          >
            confirm word
          </button>
        </div>
      </div>
    </div>
  );
}
