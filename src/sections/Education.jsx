import { EDUCATION_DATA } from '../data/portfolio';

export default function Education({
  accentColor = '#fde68a',
  reducedMotion = false,
}) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      {/* Primary Degree Card */}
      <div className="rounded-xl border border-amber-200/25 bg-slate-950/65 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Undergraduate Program
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              {EDUCATION_DATA.degree}
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              {EDUCATION_DATA.institution}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {EDUCATION_DATA.location}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200/30 bg-amber-300/10 px-3 py-2 text-right">
            <div className="font-mono text-xs uppercase tracking-wider text-amber-200/80">
              CGPA
            </div>
            <div
              className="font-mono text-xl font-semibold"
              style={{ color: accentColor }}
            >
              {EDUCATION_DATA.cgpa}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span>{EDUCATION_DATA.duration}</span>
        </div>
      </div>

      {/* Ring-Arc Coursework Orbital Track */}
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-slate-950/55 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Orbital Ring Coursework
          </h4>
          <span className="font-mono text-xs text-slate-400">
            {EDUCATION_DATA.coursework.length} TRACKS
          </span>
        </div>

        {/* Subtle Saturn Ring SVG Backdrop */}
        <svg
          viewBox="0 0 360 52"
          className="mb-3 w-full"
          aria-hidden="true"
        >
          <ellipse
            cx="180"
            cy="26"
            rx="168"
            ry="16"
            fill="none"
            stroke="rgba(253, 230, 138, 0.28)"
            strokeWidth="1.2"
          />
          <ellipse
            cx="180"
            cy="26"
            rx="132"
            ry="11"
            fill="none"
            stroke="rgba(148, 163, 184, 0.22)"
            strokeDasharray="4 6"
            strokeWidth="1"
          />
          <circle
            cx="180"
            cy="26"
            r="9"
            fill="rgba(253, 230, 138, 0.2)"
            stroke={accentColor}
            strokeWidth="1.4"
          />
          <circle
            cx="54"
            cy="21"
            r="3"
            fill={accentColor}
            className={reducedMotion ? '' : 'motion-safe:animate-pulse'}
          />
          <circle cx="304" cy="31" r="3" fill="#e2e8f0" />
        </svg>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {EDUCATION_DATA.coursework.map((course, idx) => (
            <div
              key={course}
              className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-200/35 bg-amber-300/10 font-mono text-xs font-semibold"
                style={{ color: accentColor }}
                aria-hidden="true"
              >
                {idx + 1}
              </span>
              <span className="text-xs font-medium text-slate-100">{course}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
