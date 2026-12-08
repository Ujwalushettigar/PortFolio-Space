import { useEffect, useRef } from 'react';
import { PROJECTS_DATA, isTodoValue } from '../data/portfolio';

export default function Projects({
  accentColor = '#fb7185',
  onDiveProject,
  restoreFocusIndex = -1,
  onClearRestoreFocus,
}) {
  const rowButtonRefs = useRef([]);

  useEffect(() => {
    if (restoreFocusIndex >= 0 && rowButtonRefs.current[restoreFocusIndex]) {
      const targetBtn = rowButtonRefs.current[restoreFocusIndex];
      const rafId = window.requestAnimationFrame(() => {
        targetBtn?.focus({ preventScroll: true });
        onClearRestoreFocus?.();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
    return undefined;
  }, [restoreFocusIndex, onClearRestoreFocus]);

  const totalLabel = String(PROJECTS_DATA.length).padStart(2, '0');

  return (
    <div className="text-sm leading-relaxed text-slate-200">
      <div className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-slate-400">
        MISSION FILE 03 / {totalLabel}
      </div>

      <ul
        className="divide-y divide-white/10 border-y border-white/10"
        aria-label="Engineering projects"
      >
        {PROJECTS_DATA.map((project, idx) => {
          const indexLabel = String(idx + 1).padStart(2, '0');
          const hasDescription = !isTodoValue(project.description);

          return (
            <li key={project.id} className="relative">
              <button
                ref={(el) => {
                  rowButtonRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => onDiveProject?.(idx)}
                className="group relative flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <div className="min-w-0 flex-1 transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none">
                  <div className="flex items-baseline gap-3">
                    <span className="shrink-0 font-mono text-xs text-slate-500 transition-colors group-hover:text-slate-300">
                      {indexLabel}
                    </span>
                    <h4 className="truncate text-base font-medium tracking-tight text-white transition-colors group-hover:text-rose-200 group-focus-visible:text-rose-200 sm:text-lg">
                      {project.title}
                    </h4>
                  </div>

                  {hasDescription && (
                    <p className="mt-1 truncate pl-7 text-xs text-slate-400 sm:text-sm">
                      {project.description}
                    </p>
                  )}
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors group-hover:text-white group-focus-visible:text-white">
                  <span>Dive deep</span>
                  <span
                    className="inline-block transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none"
                    style={{ color: accentColor }}
                    aria-hidden="true"
                  >
                    →
                  </span>
                </span>

                {/* Thin accent hairline draws in from left on hover/focus */}
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
                  style={{ backgroundColor: accentColor }}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
