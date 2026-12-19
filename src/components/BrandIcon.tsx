export function BrandIcon({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className="shrink-0 rounded-[10px] shadow-sm"
    >
      <rect width="128" height="128" rx="30" fill="#181b18" />
      <path
        d="M36 92C36 74 52 70 64 64C76 58 92 54 92 36"
        stroke="#b9f833"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <circle cx="36" cy="92" r="9.5" fill="#b9f833" />
      <circle cx="92" cy="36" r="9.5" fill="#f7f8f7" />
    </svg>
  );
}
