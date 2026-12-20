export function NexoraLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="#0c1522"
        stroke="#06b6d4"
        strokeWidth="1.5"
      />
      <path
        d="M9 22V10L23 22V10"
        stroke="#22d3ee"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="10" r="2.2" fill="#22d3ee" />
    </svg>
  );
}
