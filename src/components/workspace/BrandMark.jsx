export default function BrandMark({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.4 18.4c3.7 0 3.1-6.1 6.6-6.1 3.1 0 2.8 4 5.5 4 1.9 0 2.9-1.4 3.6-2.7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2.4 2.6"
      />
      <circle cx="4.2" cy="18.4" r="2" fill="currentColor" />
      <circle cx="20" cy="13.6" r="2" fill="currentColor" />
    </svg>
  );
}