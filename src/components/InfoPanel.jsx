import { Suspense, lazy, useEffect, useRef } from 'react';
import { DESTINATION_PLANETS } from '../config/worldLayout';
import { CONTACT_DATA } from '../data/portfolio';
import { JOURNEY_STATES } from '../hooks/useJourney';

const AboutSection = lazy(() => import('../sections/About'));
const SkillsSection = lazy(() => import('../sections/Skills'));
const ProjectsSection = lazy(() => import('../sections/Projects'));
const ProblemSolvingSection = lazy(() => import('../sections/ProblemSolving'));
const EducationSection = lazy(() => import('../sections/Education'));
const ContactSection = lazy(() => import('../sections/Contact'));

const SECTION_COMPONENTS = {
  earth: AboutSection,
  mercury: SkillsSection,
  mars: ProjectsSection,
  jupiter: ProblemSolvingSection,
  saturn: EducationSection,
  neptune: ContactSection,
};

function PanelFallback() {
  return (
    <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading section">
      <div className="h-5 w-40 animate-pulse rounded bg-white/10" />
      <div className="h-20 w-full animate-pulse rounded-xl bg-white/[0.06]" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-white/[0.05]" />
    </div>
  );
}

function MissionCompleteContent({ actions, reducedMotion }) {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-slate-200">
      <div className="rounded-xl border border-cyan-300/30 bg-gradient-to-br from-cyan-500/15 via-slate-900/80 to-violet-500/15 p-4">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-cyan-300">
          <span
            className={`h-2 w-2 rounded-full bg-cyan-300 ${reducedMotion ? '' : 'motion-safe:animate-pulse'}`}
            aria-hidden="true"
          />
          Mission Complete
        </div>
        <h3 className="mt-2 text-xl font-semibold tracking-tight text-white">
          All Six Destinations Explored
        </h3>
        <p className="mt-2 text-sm text-slate-300">
          Thank you for flying through Earth, Mercury, Mars, Jupiter, Saturn, and Neptune in “The Ujwal Expedition”.
        </p>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Connect &amp; Profiles
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CONTACT_DATA.links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/65 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/[0.07]"
            >
              <span>{link.label}</span>
              <span className="text-slate-400">↗</span>
            </a>
          ))}
        </div>
        <a
          href={`mailto:${CONTACT_DATA.email}`}
          className="mt-2 flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/65 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:border-cyan-300/45 hover:bg-white/[0.07]"
        >
          <span className="font-mono">{CONTACT_DATA.email}</span>
          <span className="text-slate-400">Email ↗</span>
        </a>
      </div>

      <div className="flex flex-wrap gap-2.5 pt-1">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            actions.resetToIntro();
          }}
          className="flex-1 rounded-xl border border-cyan-300/60 bg-cyan-400/20 px-4 py-2.5 text-xs font-semibold tracking-wide text-cyan-50 transition hover:bg-cyan-400/30"
        >
          Replay Expedition
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            actions.jumpTo(0);
          }}
          className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1]"
        >
          Revisit Earth
        </button>
      </div>
    </div>
  );
}

export function InfoPanel({
  journey,
  actions,
  isHidden,
  onHidePanel,
  showToggleButtonRef,
  onDiveProject,
  restoreFocusIndex = -1,
  onClearRestoreFocus,
  reducedMotion = false,
}) {
  const panelRef = useRef(null);
  const scrollBodyRef = useRef(null);
  const wasOpenRef = useRef(false);

  const isMissionComplete = journey.state === JOURNEY_STATES.MISSION_COMPLETE;
  const isPanelState =
    journey.state === JOURNEY_STATES.DISPLAYING_INFORMATION ||
    journey.state === JOURNEY_STATES.WAITING_FOR_USER ||
    isMissionComplete;

  const isOpen = isPanelState && !isHidden;

  const activePlanet =
    journey.activeIndex >= 0 ? DESTINATION_PLANETS[journey.activeIndex] : null;
  const ActiveSection = activePlanet ? SECTION_COMPONENTS[activePlanet.id] : null;

  // Move focus into panel on open (unless returning focus to a specific project row)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      if (restoreFocusIndex >= 0) return undefined;
      const rafId = window.requestAnimationFrame(() => {
        (scrollBodyRef.current || panelRef.current)?.focus({
          preventScroll: true,
        });
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const activeEl = document.activeElement;
      const focusWasInside =
        activeEl && panelRef.current && panelRef.current.contains(activeEl);

      if (focusWasInside) {
        if (isPanelState && isHidden) {
          showToggleButtonRef?.current?.focus({ preventScroll: true });
        } else {
          activeEl.blur();
        }
      }
    }
    return undefined;
  }, [isOpen, isPanelState, isHidden, showToggleButtonRef, restoreFocusIndex]);

  // Reset panel scroll only when switching destination or entering Mission Complete
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [journey.activeIndex, isMissionComplete]);

  // Escape key closes/hides panel while open
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onHidePanel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onHidePanel]);

  if (!isPanelState) {
    return null;
  }

  const accentColor = isMissionComplete
    ? '#22d3ee'
    : activePlanet?.accentColor || '#22d3ee';
  const headingTitle = isMissionComplete
    ? 'Expedition Summary'
    : activePlanet?.sectionTitle || '';
  const headerCode = isMissionComplete
    ? 'LOG-06 / COMPLETE'
    : `${activePlanet?.code || ''} · ${activePlanet?.celestialName || ''}`;

  return (
    <aside
      ref={panelRef}
      role="region"
      aria-label={headingTitle || 'Destination information'}
      tabIndex={-1}
      data-testid="info-panel"
      style={{
        borderColor: isOpen ? `${accentColor}44` : 'transparent',
      }}
      className={`pointer-events-auto fixed z-20 flex flex-col overflow-hidden rounded-2xl border bg-slate-950/75 shadow-[0_24px_80px_rgba(2,6,23,0.78)] backdrop-blur-xl focus:outline-none ${
        reducedMotion
          ? ''
          : 'transition-all duration-300 ease-out motion-reduce:transition-none'
      } inset-x-3 bottom-20 max-h-[60dvh] md:inset-x-auto md:bottom-24 md:right-6 md:top-20 md:max-h-none md:w-[min(460px,42vw)] ${
        isOpen
          ? 'translate-y-0 opacity-100 md:translate-x-0'
          : 'pointer-events-none translate-y-4 opacity-0 md:translate-x-6 md:translate-y-0'
      }`}
    >
      {/* Top accent line */}
      <div
        className="h-0.5 w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, ${accentColor}, rgba(167,139,250,0.45), transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Sticky Panel Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5 md:px-5">
        <div className="min-w-0">
          <div
            className="font-mono text-xs font-medium uppercase tracking-widest"
            style={{ color: accentColor }}
          >
            {headerCode}
          </div>
          <h2 className="mt-0.5 truncate text-lg font-semibold tracking-tight text-white md:text-xl">
            {headingTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onHidePanel}
          aria-label="Hide information panel"
          className="shrink-0 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
        >
          Hide <span className="hidden sm:inline">(Esc)</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollBodyRef}
        tabIndex={0}
        aria-label={`${headingTitle || 'Panel'} details`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 focus:outline-none md:px-5 md:py-5"
      >
        {isMissionComplete ? (
          <MissionCompleteContent
            actions={actions}
            reducedMotion={reducedMotion}
          />
        ) : ActiveSection ? (
          <Suspense fallback={<PanelFallback />}>
            <ActiveSection
              accentColor={accentColor}
              reducedMotion={reducedMotion}
              onDiveProject={onDiveProject}
              restoreFocusIndex={restoreFocusIndex}
              onClearRestoreFocus={onClearRestoreFocus}
            />
          </Suspense>
        ) : null}
      </div>
    </aside>
  );
}
