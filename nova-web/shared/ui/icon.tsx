import type { LucideProps } from "lucide-react";
import type { ComponentType } from "react";
import { clsx } from "clsx";

interface IconProps extends Omit<LucideProps, "ref"> {
  icon: ComponentType<LucideProps>;
  className?: string;
}

export function Icon({ icon: LucideIcon, className, ...props }: IconProps) {
  return (
    <LucideIcon
      className={clsx("shrink-0", className)}
      strokeWidth={1.5}
      {...props}
    />
  );
}
