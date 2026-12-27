const paths = {
  refresh: <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />,
  logout: <><path d="M9 4H4v16h5M10 12h11m-4-4 4 4-4 4"/></>,
  user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5"/></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 9h16M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01"/></>,
  tooth: <path d="M7.2 3.8C5 4.7 4 7 4.5 9.4c.5 2.5 1.8 4.4 2.2 7.4.3 2.2.8 4.2 2.3 4.2 1.4 0 1.4-3.8 3-3.8s1.6 3.8 3 3.8c1.5 0 2-2 2.3-4.2.4-3 1.7-4.9 2.2-7.4.5-2.4-.5-4.7-2.7-5.6-1.9-.8-3.1.6-4.8.6s-2.9-1.4-4.8-.6Z"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  clipboard: <><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M8 10h8M8 14h5"/></>,
  kit: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M12 10v7M8.5 13.5h7"/></>,
  wallet: <><path d="M4 6h14a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6.5A2.5 2.5 0 0 1 4.5 4H17"/><path d="M15 10h7v5h-7a2.5 2.5 0 0 1 0-5Z"/><circle cx="16" cy="12.5" r=".6"/></>,
  home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v11h14V10M9 21v-7h6v7"/></>,
  card: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h5"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  chevron: <path d="m9 6 6 6-6 6"/>, arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
}
export default function Icon({ name, size = 24 }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
