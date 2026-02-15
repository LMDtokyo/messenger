import { Icon } from "@shared/ui/icon";
import { MessageSquare } from "lucide-react";

export default function ChatEmptyPage() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
        style={{ background: "var(--bg-secondary)" }}
      >
        <Icon icon={MessageSquare} size={28} className="text-text-disabled" />
      </div>
      <h2 className="text-lg font-medium text-text-primary mb-1">
        Выберите чат
      </h2>
      <p className="text-sm text-text-secondary max-w-xs">
        Выберите диалог из списка или начните новую зашифрованную беседу.
      </p>
    </div>
  );
}
