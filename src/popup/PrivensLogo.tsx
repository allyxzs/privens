export function PrivensMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 3.5 42 10.2v12.1c0 11.7-7.4 19.1-18 22.2C13.4 41.4 6 34 6 22.3V10.2L24 3.5Z"
        fill="currentColor"
      />
      <path
        d="M15.2 13.5h10.9c7.1 0 11.3 4 11.3 10.2s-4.2 10.3-11.3 10.3h-4.7v7.1h-6.2V13.5Zm6.2 5.8v8.9h4.3c3.1 0 4.8-1.5 4.8-4.4 0-3-1.7-4.5-4.8-4.5h-4.3Z"
        fill="var(--card)"
      />
      <path d="M29.5 15.5a8.2 8.2 0 0 1 5.3 5.1" stroke="var(--logo-accent)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28.2" cy="20.2" r="2.2" fill="var(--logo-accent)" />
    </svg>
  );
}

export function PrivensLogo() {
  return (
    <div className="logo" aria-label="Privens">
      <div className="logo-mark"><PrivensMark /></div>
      <span className="logo-name">Privens</span>
    </div>
  );
}
