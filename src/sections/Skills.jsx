import { useState } from 'react';
import { SKILLS_DATA } from '../data/portfolio';
import { SkillIcon } from '../components/SkillIcon';

export default function Skills({ accentColor = '#f59e0b' }) {
  const [activeCategoryId, setActiveCategoryId] = useState(SKILLS_DATA[0].id);

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      <p className="text-sm text-slate-300">
        Core languages, full-stack frameworks, databases, and systems tooling used across engineering builds and algorithmic work.
      </p>

      {/* Orbital category markers */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Skill categories">
        {SKILLS_DATA.map((group) => {
          const isActive = group.id === activeCategoryId;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategoryId(group.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'border-amber-300/60 bg-amber-400/15 text-amber-100'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {group.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {SKILLS_DATA.map((group) => {
          const isHighlighted = group.id === activeCategoryId;
          return (
            <section
              key={group.id}
              aria-label={group.label}
              className={`rounded-xl border p-3.5 transition ${
                isHighlighted
                  ? 'border-amber-300/35 bg-slate-900/75'
                  : 'border-white/10 bg-slate-950/45'
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: isHighlighted ? accentColor : '#64748b' }}
                    aria-hidden="true"
                  />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    {group.label}
                  </h4>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {group.orbitCode}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {group.items.map((skill) => (
                  <div
                    key={skill.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-amber-300/40 hover:bg-white/[0.08]"
                  >
                    <SkillIcon id={skill.id} />
                    <span>{skill.name}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
