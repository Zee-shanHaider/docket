interface LogoProps {
  className?: string;
  height?: number | string;
  iconOnly?: boolean;
  accentColor?: string;
}

export function Logo({
  className = "",
  height = 36,
  iconOnly = false,
  accentColor = "var(--color-accent)",
}: LogoProps) {
  const numericHeight = typeof height === "number" ? height : 36;

  return (
    <span
      className={`inline-flex select-none items-center gap-2 ${className}`}
      style={{ height }}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-colors duration-300"
        style={{ height: "100%", width: "auto" }}
      >
        <rect
          x="5"
          y="3"
          width="22"
          height="26"
          rx="5"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <circle cx="16" cy="9.5" r="1.6" fill="currentColor" />
        <line
          x1="10"
          y1="15.5"
          x2="22"
          y2="15.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="10"
          y1="20.5"
          x2="22"
          y2="20.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="10"
          y1="25"
          x2="17.5"
          y2="25"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      {!iconOnly && (
        <span
          className="font-display font-semibold tracking-[-0.02em]"
          style={{ fontSize: numericHeight * 0.5 }}
        >
          Docket
        </span>
      )}
    </span>
  );
}
