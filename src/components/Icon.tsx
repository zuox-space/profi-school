export type IconName =
  | "home"
  | "heart"
  | "check"
  | "gift"
  | "trophy"
  | "user"
  | "shield"
  | "chart"
  | "logout"
  | "plus"
  | "clock"
  | "coin"
  | "users"
  | "clipboard"
  | "bell"
  | "eye"
  | "chat";

const paths: Record<IconName, string> = {
  home: "M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5",
  bell: "M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9ZM10 18.5a2.2 2.2 0 0 0 4 0",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  chat: "M4 5h16v11H9l-5 4V5Z",
  heart: "M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20Z",
  check: "M4 12.5 9 17.5 20 6.5",
  gift: "M4 10h16v10H4V10Zm8 0v10M4 10l2-4h12l2 4M12 6v4M9 3.5c1.5 0 3 1 3 2.5 0-1.5 1.5-2.5 3-2.5",
  trophy: "M8 4h8v4a4 4 0 0 1-8 0V4Zm0 1H5v2a3 3 0 0 0 3 3m8-5h3v2a3 3 0 0 1-3 3m-4 4v4m-3 2h6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  shield: "M12 3l8 3v6c0 5-3.6 8.4-8 9.5C7.6 20.4 4 17 4 12V6l8-3Z",
  chart: "M4 20h16M7 16v-5m5 5V7m5 9v-7",
  logout: "M15 12H4m4-4-4 4 4 4m4-11h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6",
  plus: "M12 5v14M5 12h14",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3-9h6m-3-3v6",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-7 9a7 7 0 0 1 14 0m3-9a3 3 0 1 0 0-6m2 15a6 6 0 0 0-3-5.2",
  clipboard: "M9 4h6v3H9V4Zm-2 1H5v15h14V5h-2M9 12h6M9 16h4",
};

export function Icon({
  name,
  className = "h-5 w-5",
  strokeWidth = 1.8,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Coin({ size = 34, label = true }: { size?: number; label?: boolean }) {
  const h = Math.max(16, Math.round(size * 0.62));
  const font = Math.max(10, Math.round(size * 0.28));
  const icon = font + 4;

  if (!label) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-50 text-accent-700 ring-1 ring-accent-200"
        style={{ height: h, width: h }}
        role="img" aria-label="курпоинт"
      >
        <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9.5 9.5h2.8M12.3 9.5v5.5M10 12.2h3.4" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-accent-50 font-bold text-accent-700 ring-1 ring-accent-200"
      style={{ height: h, paddingLeft: Math.round(h * 0.28), paddingRight: Math.round(h * 0.32), fontSize: font }}
    >
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.5 9.5h2.8M12.3 9.5v5.5M10 12.2h3.4" />
      </svg>
      КП
    </span>
  );
}
