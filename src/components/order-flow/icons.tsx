import type { SVGProps } from "react";

export type IconName =
  | "dashboard"
  | "orders"
  | "kitchen"
  | "bar"
  | "manager"
  | "menu"
  | "areas"
  | "staff"
  | "history"
  | "settings"
  | "search"
  | "mic"
  | "plus"
  | "minus"
  | "trash"
  | "print"
  | "receipt"
  | "moon"
  | "sun"
  | "check"
  | "alert"
  | "send"
  | "split";

const paths: Record<IconName, string[]> = {
  dashboard: ["M4 13h7V4H4v9Z", "M13 20h7V4h-7v16Z", "M4 20h7v-5H4v5Z"],
  orders: ["M6 4h12v16H6V4Z", "M9 8h6", "M9 12h6", "M9 16h4"],
  kitchen: ["M5 4v7a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4V4", "M8 20h8", "M10 15v5", "M14 15v5"],
  bar: ["M6 4h12l-1 7a5 5 0 0 1-10 0L6 4Z", "M12 16v4", "M9 20h6"],
  manager: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 20a8 8 0 0 1 16 0"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  areas: ["M4 5h7v7H4V5Z", "M13 5h7v7h-7V5Z", "M4 14h7v5H4v-5Z", "M13 14h7v5h-7v-5Z"],
  staff: ["M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M3 20a5 5 0 0 1 10 0", "M11 20a5 5 0 0 1 10 0"],
  history: ["M4 12a8 8 0 1 0 2.34-5.66", "M4 4v6h6", "M12 8v5l3 2"],
  settings: ["M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z", "M19 12h2", "M3 12h2", "M12 3v2", "M12 19v2", "M17 5.6l-1.4 1.4", "M8.4 17l-1.4 1.4", "M7 7 5.6 5.6", "M18.4 18.4 17 17"],
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z", "M20 20l-4-4"],
  mic: ["M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z", "M5 11a7 7 0 0 0 14 0", "M12 18v3", "M9 21h6"],
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  trash: ["M5 7h14", "M10 11v6", "M14 11v6", "M8 7l1-3h6l1 3", "M7 7l1 13h8l1-13"],
  print: ["M7 9V4h10v5", "M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2", "M7 14h10v6H7v-6Z"],
  receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2V3Z", "M9 8h6", "M9 12h6", "M9 16h4"],
  moon: ["M20 15.5A8 8 0 0 1 8.5 4 7 7 0 1 0 20 15.5Z"],
  sun: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M12 2v2", "M12 20v2", "M4.93 4.93l1.41 1.41", "M17.66 17.66l1.41 1.41", "M2 12h2", "M20 12h2", "M4.93 19.07l1.41-1.41", "M17.66 6.34l1.41-1.41"],
  check: ["M20 6 9 17l-5-5"],
  alert: ["M12 9v4", "M12 17h.01", "M10.3 4.3 2.9 18a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"],
  send: ["M21 3 10 14", "M21 3l-7 18-4-7-7-4 18-7Z"],
  split: ["M4 7h7", "M4 17h7", "M13 7h7", "M13 17h7", "M11 7c3 0 3 10 6 10"],
};

export function Icon({ name, className, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      {...props}
    >
      {paths[name].map((path) => (
        <path d={path} key={path} />
      ))}
    </svg>
  );
}
