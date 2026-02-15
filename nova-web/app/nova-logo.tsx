import { clsx } from "clsx";

interface NovaLogoProps {
  size?: number;
  className?: string;
  iconOnly?: boolean;
}

export function NovaLogo({ size = 24, className, iconOnly }: NovaLogoProps) {
  return (
    <div className={clsx("flex items-center gap-2 shrink-0", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Koto"
      >
        <defs>
          <linearGradient
            id="nova-logo-g"
            x1="4"
            y1="4"
            x2="28"
            y2="28"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#00F0FF" />
            <stop offset="1" stopColor="#10B981" />
          </linearGradient>
        </defs>

        <circle cx="16" cy="16" r="16" fill="url(#nova-logo-g)" />

        <path
          d="M11 6H21C23.2 6 25 7.8 25 10V17L16 26L7 17V10C7 7.8 8.8 6 11 6Z M16 8L14.5 10.5L12 12L14.5 13.5L16 16L17.5 13.5L20 12L17.5 10.5Z"
          fill="white"
          fillRule="evenodd"
        />
      </svg>

      {!iconOnly && (
        <span
          className="font-bold tracking-[0.2em] text-text-primary"
          style={{ fontSize: size * 0.55 }}
        >
          KOTO
        </span>
      )}
    </div>
  );
}
