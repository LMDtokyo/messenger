"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Button } from "@shared/ui/button";
import { X, ScanLine, Keyboard } from "lucide-react";

interface QrScannerProps {
  open: boolean;
  onClose: () => void;
  onScan: (fingerprint: string) => void;
  onManualInput: () => void;
}

export function QrScanner({ open, onClose, onManualInput }: QrScannerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg-primary)]/98"
        >
          <header className="h-14 px-4 flex items-center justify-between shrink-0">
            <span className="text-sm font-medium text-text-primary">
              QR Scanner
            </span>
            <button
              onClick={onClose}
              className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
            >
              <Icon icon={X} size={16} className="text-text-secondary" />
            </button>
          </header>

          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <div className="relative w-64 h-64 mb-8">
              <div className="absolute inset-0 border-2 border-[var(--accent-color)]/30 rounded-xl" />

              <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-[var(--accent-color)] rounded-tl-xl" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-[var(--accent-color)] rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-[var(--accent-color)] rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-[var(--accent-color)] rounded-br-xl" />

              <motion.div
                className="absolute left-4 right-4 h-0.5 bg-[var(--accent-color)]/60 rounded"
                initial={{ top: "10%" }}
                animate={{ top: ["10%", "90%", "10%"] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              />

              <div className="absolute inset-0 flex items-center justify-center">
                <Icon icon={ScanLine} size={48} className="text-[var(--accent-color)]/20" />
              </div>
            </div>

            <p className="text-sm text-text-secondary text-center mb-2">
              Наведите камеру на QR-код контакта
            </p>
            <p className="text-xs text-text-disabled text-center mb-8">
              QR-код содержит зашифрованный fingerprint
            </p>

            <Button
              variant="secondary"
              onClick={() => {
                onManualInput();
                onClose();
              }}
              className="text-xs flex items-center gap-2"
            >
              <Icon icon={Keyboard} size={14} />
              Ввести вручную
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
