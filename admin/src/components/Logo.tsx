// The Quickett "Q Tag" mark (same drawing as the app's LogoMark): a ring whose tail is a price tag.
export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden focusable="false">
      <circle cx="52" cy="52" r="33" fill="none" stroke="var(--primary)" strokeWidth="15" />
      <g transform="rotate(45 78 78)">
        <path d="M72 66H98L110 78L98 90H72Z" fill="var(--accent)" />
        <circle cx="76" cy="78" r="3.6" fill="var(--surface)" />
      </g>
    </svg>
  );
}

export const BRAND = 'Quickett Rentals';
