/**
 * Lightweight inline SVG and monogram badges for skills/technologies.
 * Zero external icon CDNs or runtime network dependencies.
 */

const ICON_BADGES = {
  cpp: { code: 'C++', color: '#60a5fa' },
  javascript: { code: 'JS', color: '#facc15' },
  react: { code: 'Re', color: '#22d3ee', svg: 'atom' },
  nextjs: { code: 'Nx', color: '#e2e8f0' },
  tailwind: { code: 'Tw', color: '#38bdf8', svg: 'wave' },
  nodejs: { code: 'No', color: '#4ade80', svg: 'hex' },
  expressjs: { code: 'Ex', color: '#cbd5e1' },
  supabase: { code: 'Sb', color: '#34d399', svg: 'bolt' },
  firebase: { code: 'Fb', color: '#fbbf24', svg: 'flame' },
  sql: { code: 'DB', color: '#60a5fa', svg: 'db' },
  git: { code: 'Gt', color: '#fb923c', svg: 'branch' },
  github: { code: 'GH', color: '#e2e8f0' },
  linux: { code: 'Lx', color: '#cbd5e1', svg: 'terminal' },
  dsa: { code: 'DS', color: '#a78bfa' },
  oop: { code: 'OO', color: '#c084fc' },
  stl: { code: 'ST', color: '#818cf8' },
  opengl: { code: 'GL', color: '#38bdf8', svg: 'cube' },
};

function renderVectorMark(type, color) {
  switch (type) {
    case 'atom':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="12" rx="9" ry="3.8" stroke={color} strokeWidth="1.5" />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(60 12 12)"
            stroke={color}
            strokeWidth="1.5"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(120 12 12)"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="12" cy="12" r="1.6" fill={color} />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M4 11c1.8-3 4.2-3.5 6.5-1.5 1.8 1.5 3.6 1.5 5.5-1M8 15.5c1.8-3 4.2-3.5 6.5-1.5 1.8 1.5 3.6 1.5 5.5-1"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'hex':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <polygon
            points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5"
            stroke={color}
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="2.2" fill={color} />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M13 3L6 13h5l-1 8 8-10h-5l0-8z"
            stroke={color}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M12 3c2.5 3 4.5 5.5 4.5 9a4.5 4.5 0 11-9 0c0-2.1 1-4.1 2.2-5.7l1.1 2.2L12 3z"
            stroke={color}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'db':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="6.5" rx="7" ry="2.5" stroke={color} strokeWidth="1.6" />
          <path
            d="M5 6.5v11c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-11"
            stroke={color}
            strokeWidth="1.6"
          />
          <path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" stroke={color} strokeWidth="1.4" />
        </svg>
      );
    case 'branch':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <circle cx="7" cy="6" r="2" stroke={color} strokeWidth="1.6" />
          <circle cx="17" cy="8" r="2" stroke={color} strokeWidth="1.6" />
          <circle cx="7" cy="18" r="2" stroke={color} strokeWidth="1.6" />
          <path d="M7 8v8M17 10c0 4-4 4-10 4" stroke={color} strokeWidth="1.6" />
        </svg>
      );
    case 'terminal':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke={color} strokeWidth="1.5" />
          <path
            d="M7.5 10l3 2.5-3 2.5M12.5 15h4"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cube':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <polygon points="12 3 20 7.5 12 12 4 7.5" stroke={color} strokeWidth="1.5" />
          <path d="M4 7.5v9L12 21l8-4.5v-9M12 12v9" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    default:
      return null;
  }
}

export function SkillIcon({ id }) {
  const badge = ICON_BADGES[id] || { code: '•', color: '#94a3b8' };
  const svg = badge.svg ? renderVectorMark(badge.svg, badge.color) : null;

  return (
    <span
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950/80 text-xs font-semibold tracking-tight"
      style={{ color: badge.color }}
      aria-hidden="true"
    >
      {svg || badge.code}
    </span>
  );
}
