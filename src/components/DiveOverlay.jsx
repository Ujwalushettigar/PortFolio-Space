import { useEffect, useRef } from 'react';
import { PROJECTS_DATA, isTodoValue } from '../data/portfolio';

export function DiveOverlay({
  projectIndex,
  accentColor = '#fb7185',
  onSelectProject,
  onBack,
  reducedMotion = false,
}) {
  const overlayRef = useRef(null);
  const scrollBodyRef = useRef(null);

  const total = PROJECTS_DATA.length;
  const safeIndex = projectIndex >= 0 && projectIndex < total ? projectIndex : 0;
  const project = PROJECTS_DATA[safeIndex];

  const hasSubtitle = !isTodoValue(project.subtitle);
  const hasSummary = !isTodoValue(project.description);
  const hasRole = !isTodoValue(project.role);
  const hasFeatures = Array.isArray(project.features) && project.features.length > 0;
  const hasTechStack = Array.isArray(project.techStack) && project.techStack.length > 0;
  const hasGithub = !isTodoValue(project.githubUrl);
  const hasLive = !isTodoValue(project.liveUrl);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      (scrollBodyRef.current || overlayRef.current)?.focus({
        preventScroll: true,
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [safeIndex]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  const prevIndex = (safeIndex - 1 + total) % total;
  const nextIndex = (safeIndex + 1) % total;

  return (
    <aside
      ref={overlayRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${project.title} close-up details`}
      data-testid="dive-overlay"
      className={`pointer-events-auto fixed z-20 flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/76 shadow-[0_24px_80px_rgba(2,6,23,0.82)] backdrop-blur-xl ${
        reducedMotion
          ? ''
          : 'transition-all duration-300 ease-out motion-reduce:transition-none'
      } inset-x-3 bottom-20 max-h-[52dvh] md:inset-x-auto md:bottom-24 md:right-6 md:top-20 md:max-h-none md:w-[min(420px,38vw)]`}
    >
      <div
        className="h-0.5 w-full shrink-0"
        style={{ backgroundColor: accentColor }}
        aria-hidden="true"
      />

      {/* Sticky Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5 md:px-5">
        <div className="min-w-0">
          <div
            className="font-mono text-xs font-medium uppercase tracking-widest"
            style={{ color: accentColor }}
          >
            SECTOR {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </div>
          <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white md:text-xl">
            {project.title}
          </h2>
          {hasSubtitle && (
            <p className="mt-0.5 text-xs text-slate-400">{project.subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onBack}
          aria-label="Back to projects list"
          className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/[0.12] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
        >
          Back <span className="hidden sm:inline">(Esc)</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollBodyRef}
        tabIndex={0}
        aria-label={`${project.title} specification`}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 text-sm leading-relaxed text-slate-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/25 md:px-5"
      >
        {hasSummary && <p className="text-sm text-slate-200">{project.description}</p>}

        {hasRole && (
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              My Role
            </div>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">{project.role}</p>
          </div>
        )}

        {hasFeatures && (
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Key Features
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300 sm:text-sm">
              {project.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor }}
                    aria-hidden="true"
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasTechStack && (
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Tech Stack
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {project.techStack.join(' · ')}
            </p>
          </div>
        )}

        {(hasGithub || hasLive) && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {hasGithub && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white transition hover:border-rose-300/60 hover:bg-rose-400/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
              >
                GitHub ↗
              </a>
            )}
            {hasLive && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/45 bg-rose-400/15 px-3.5 py-2 text-xs font-medium text-rose-50 transition hover:bg-rose-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
              >
                Live Demo ↗
              </a>
            )}
          </div>
        )}
      </div>

      {/* Sticky Footer: Project Switcher & Back */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 px-4 py-3 md:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectProject(prevIndex)}
            className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
          >
            ← Previous project
          </button>
          <button
            type="button"
            onClick={() => onSelectProject(nextIndex)}
            className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
          >
            Next project →
          </button>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-rose-300/40 bg-rose-400/15 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
        >
          Back
        </button>
      </div>
    </aside>
  );
}
