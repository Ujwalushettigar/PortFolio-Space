import { useState } from 'react';
import { DSA_DATA } from '../data/portfolio';

export default function ProblemSolving({
  accentColor = '#fb923c',
  reducedMotion = false,
}) {
  const [selectedPatternId, setSelectedPatternId] = useState(
    DSA_DATA.patterns[0].id
  );
  const activePattern =
    DSA_DATA.patterns.find((p) => p.id === selectedPatternId) ||
    DSA_DATA.patterns[0];

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      {/* Telemetry Station Header */}
      <div className="relative overflow-hidden rounded-xl border border-orange-300/25 bg-slate-950/75 p-4">
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 opacity-30"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 120 120"
            className={`h-full w-full ${reducedMotion ? '' : 'motion-safe:animate-spin'}`}
            style={{ animationDuration: '28s' }}
          >
            <circle
              cx="60"
              cy="60"
              r="48"
              fill="none"
              stroke={accentColor}
              strokeDasharray="6 8"
              strokeWidth="1.2"
            />
            <circle
              cx="60"
              cy="60"
              r="32"
              fill="none"
              stroke="#94a3b8"
              strokeDasharray="2 6"
              strokeWidth="1"
            />
            <circle cx="60" cy="12" r="3.2" fill={accentColor} />
            <circle cx="92" cy="60" r="2.4" fill="#e2e8f0" />
          </svg>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-3">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Solved Volume
            </div>
            <div
              className="mt-1 font-mono text-3xl font-semibold tracking-tight"
              style={{ color: accentColor }}
            >
              {DSA_DATA.headlineStat.value}
            </div>
            <div className="mt-0.5 text-xs text-slate-300">
              {DSA_DATA.headlineStat.label}
            </div>
          </div>

          <div className="border-l border-white/10 pl-3.5">
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Primary Runtime
            </div>
            <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-white">
              {DSA_DATA.primaryLanguage}
            </div>
            <div className="mt-0.5 text-xs text-slate-300">
              {DSA_DATA.headlineStat.note}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Pattern Selector */}
      <div className="rounded-xl border border-white/10 bg-slate-950/55 p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Algorithmic Pattern Array
          </h4>
          <span className="font-mono text-xs text-slate-400">
            {DSA_DATA.patterns.length} MODULES
          </span>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Algorithmic patterns">
          {DSA_DATA.patterns.map((pattern) => {
            const isSelected = pattern.id === activePattern.id;
            return (
              <button
                key={pattern.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedPatternId(pattern.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? 'border-orange-300/60 bg-orange-400/15 text-orange-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {pattern.name}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white">
              {activePattern.name}
            </span>
            <span className="font-mono text-xs text-orange-300">
              {activePattern.category}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-300">{activePattern.focus}</p>
        </div>
      </div>

      {/* Coding Platforms */}
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Platform Telemetry Links
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DSA_DATA.platforms.map((platform) => (
            <a
              key={platform.id}
              href={platform.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-3 transition hover:border-orange-300/45 hover:bg-white/[0.06]"
            >
              <div>
                <div className="text-sm font-semibold text-white">
                  {platform.name}
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-400">
                  @{platform.handle}
                </div>
              </div>
              <div className="text-right">
                {platform.stat ? (
                  <div className="font-mono text-xs font-medium text-orange-300">
                    {platform.stat}
                  </div>
                ) : (
                  <div className="font-mono text-xs text-slate-400">Profile</div>
                )}
                <div className="mt-0.5 text-xs text-slate-400 group-hover:text-white">
                  Open ↗
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
