const shapes = {
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M7 3v4m10-4v4M3 10h18m-14 4h2m4 0h2" />
    </>
  ),
  habit: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 6-7" />
    </>
  ),
  check: (
    <>
      <path d="m5 12 4 4L19 6" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  left: (
    <>
      <path d="m14 6-6 6 6 6" />
    </>
  ),
  right: (
    <>
      <path d="m10 6 6 6-6 6" />
    </>
  ),
  arrow: (
    <>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </>
  ),
  external: (
    <>
      <path d="M7 17 18 6M8 6h10v10" />
    </>
  ),
  drop: (
    <>
      <path d="M12 3c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13Z" />
      <path d="M8 15c0 2 1 3 3 4" />
    </>
  ),
  book: (
    <>
      <path d="M12 6C8 3 5 4 2 5v14c3-1 6-2 10 1 4-3 7-2 10-1V5c-3-1-6-2-10 1Zm0 0v14" />
    </>
  ),
  leaf: (
    <>
      <path d="M20 3C10 2 3 7 5 15c1 4 7 6 11 2s4-10 4-14ZM3 21 15 9" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8m0 3C5 16 3 12 3 8c5 0 9 2 9 8Zm0-3c0-6 4-9 10-9 0 6-4 9-10 9Z" />
    </>
  ),
  star: (
    <>
      <path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z" />
    </>
  ),
  stars: (
    <>
      <path d="m9 4 1.8 5.2L16 11l-5.2 1.8L9 18l-1.8-5.2L2 11l5.2-1.8ZM18 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1Zm0 13 1 2.5 2.5 1L19 20l-1 2-1-2-2-1.5 2-1Z" />
    </>
  ),
  cards: (
    <>
      <rect x="7" y="3" width="13" height="18" rx="2" />
      <path d="m5 6-3 1 3 14m8.5-15 1.3 3.8 3.2 1.2-3.2 1.3-1.3 3.7-1.3-3.7L9 11l3.2-1.2Z" />
    </>
  ),
  dice: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M8 8h.02M12 12h.02M16 16h.02" strokeWidth="3.2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  paper: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 8h4v4H7zm7 0h3m-3 4h3M7 16h10" />
    </>
  ),
  bars: (
    <>
      <path d="M4 20h17M6 17v-5m6 5V4m6 13V8" />
    </>
  ),
  history: (
    <>
      <path d="M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v6l3 2" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M18 6 6 18" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v7l4 2" />
    </>
  ),
  like: (
    <>
      <path d="M7 10v11H3V10zm0 0c3-2 4-5 5-8 3 0 4 2 3 7h4c2 0 3 1 2 4l-2 7H7" />
    </>
  ),
  refresh: (
    <>
      <path d="M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6m6 4a9 9 0 0 1-16 5l-2-3m0 6v-6h6" />
    </>
  ),
  sliders: (
    <>
      <path d="M3 7h8m5 0h5M3 17h3m5 0h10" />
      <circle cx="13.5" cy="7" r="2.5" />
      <circle cx="8.5" cy="17" r="2.5" />
    </>
  ),
};
export type IconName = keyof typeof shapes;
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  );
}
