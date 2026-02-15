import { Icon } from "./icon";
import type { LucideIcon } from "lucide-react";

interface SectionHeadingProps {
  title: string;
  icon: LucideIcon;
}

export function SectionHeading({ title, icon: SectionIcon }: SectionHeadingProps) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon icon={SectionIcon} size={14} className="text-text-secondary" />
      <span className="text-xs font-medium text-text-secondary">{title}</span>
    </div>
  );
}
