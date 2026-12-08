import { useEffect, useState } from 'react';
import { DESTINATION_PLANETS } from '../config/worldLayout';
import { EXPEDITION_META } from '../data/portfolio';
import { JOURNEY_STATES } from '../hooks/useJourney';

function DevTelemetry({ shipStateRef, controlsRef, debugInputRef, perfRef, isDevMode }) {
  const [readout, setReadout] = useState({
    mult: '1.00',
    lat: '+0.00',
    speed: '0.0',
    keys: 'none',
    lastCode: 'none',
    ignored: 'none',
    fps: '0',
    ms: '0.0',
    calls: 0,
    tris: 0,
    geos: 0,
    tex: 0,
  });

  useEffect(() => {
    if (!isDevMode || !shipStateRef) return undefined;
    const id = window.setInterval(() => {
      const s = shipStateRef.current;
      const c = controlsRef?.current;
      const d = debugInputRef?.current;
      const p = perfRef?.current;
      if (!s) return;
      const activeKeys = c
        ? Object.entries(c)
            .filter(([, v]) => Boolean(v))
            .map(([k]) => k)
            .join(',') || 'none'
        : 'none';
      const latSign = s.lateralOffset >= 0 ? '+' : '';
      const avgMs = p?.avgFrameMs || 0;
      const fps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;
      setReadout({
        mult: (s.boostMultiplier ?? 1).toFixed(2),
        lat: `${latSign}${(s.lateralOffset ?? 0).toFixed(2)}`,
        speed: Math.abs(s.speed ?? 0).toFixed(1),
        keys: activeKeys,
        lastCode: d ? `${d.lastCode}(${d.keydownCount})` : 'none',
        ignored: d?.ignoredReason || 'none',
        fps: String(fps),
        ms: avgMs.toFixed(1),
        calls: p?.calls ?? 0,
        tris: p?.triangles ?? 0,
        geos: p?.geometries ?? 0,
        tex: p?.textures ?? 0,
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [isDevMode, shipStateRef, controlsRef, debugInputRef, perfRef]);

  return (
    <span className="text-slate-300" data-testid="dev-telemetry">
      MULT <strong className="text-cyan-300">{readout.mult}x</strong> · LAT{' '}
      <strong className="text-violet-300">{readout.lat}</strong> · SPD{' '}
      <strong className="text-slate-100">{readout.speed}</strong> · KEYS{' '}
      <strong className="text-emerald-300">{readout.keys}</strong> · LAST{' '}
      <strong className="text-amber-200">{readout.lastCode}</strong> ({readout.ignored}) ·{' '}
      <strong className="text-cyan-200">{readout.fps} FPS</strong> ({readout.ms}ms) · DC{' '}
      <strong>{readout.calls}</strong> · TRIS <strong>{readout.tris}</strong> · GEO{' '}
      <strong>{readout.geos}</strong> · TEX <strong>{readout.tex}</strong>
    </span>
  );
}

function TouchControlButton({ label, controlKey, onTouchControl, variant = 'default' }) {
  const handleDown = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onTouchControl(controlKey, true);
  };

  const handleUp = (event) => {
    event.preventDefault();
    onTouchControl(controlKey, false);
  };

  const styles =
    variant === 'boost'
      ? 'border-cyan-400/70 bg-cyan-500/25 text-cyan-100 active:bg-cyan-400/45'
      : variant === 'brake'
        ? 'border-amber-400/50 bg-amber-500/15 text-amber-100 active:bg-amber-400/35'
        : 'border-slate-500/70 bg-slate-900/75 text-slate-100 active:bg-slate-700/80';

  return (
    <button
      type="button"
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none flex h-12 min-w-14 items-center justify-center rounded-xl border px-3.5 font-mono text-xs font-semibold tracking-wider uppercase backdrop-blur-md transition-colors ${styles}`}
    >
      {label}
    </button>
  );
}

const SHORT_SECTION_NAMES = {
  earth: 'About',
  mercury: 'Skills',
  mars: 'Projects',
  jupiter: 'DSA',
  saturn: 'Education',
  neptune: 'Contact',
};

export function HUD({
  journey,
  actions,
  shipStateRef,
  controlsRef,
  debugInputRef,
  perfRef,
  devToggles,
  onToggleDevFeature,
  isCoarsePointer,
  onTouchControl,
  devOrbitEnabled,
  onToggleDevOrbit,
  isDevMode = false,
  isPanelHidden = false,
  onTogglePanel,
  showToggleButtonRef,
}) {
  const [devDrawerOpen, setDevDrawerOpen] = useState(false);
  const [controlsHintDone, setControlsHintDone] = useState(false);

  const isIntro = journey.state === JOURNEY_STATES.INTRO;
  const isTravelling = journey.state === JOURNEY_STATES.TRAVELLING;
  const isComplete = journey.state === JOURNEY_STATES.MISSION_COMPLETE;
  const isDiveState =
    journey.state === JOURNEY_STATES.DIVING_IN ||
    journey.state === JOURNEY_STATES.DIVE_VIEW ||
    journey.state === JOURNEY_STATES.DIVING_OUT;
  const canContinue = journey.state === JOURNEY_STATES.WAITING_FOR_USER;

  const isPanelState =
    journey.state === JOURNEY_STATES.DISPLAYING_INFORMATION ||
    journey.state === JOURNEY_STATES.WAITING_FOR_USER ||
    isComplete;

  const activeIdx = journey.activeIndex;
  const targetIdx = journey.targetIndex;
  const activePlanet = activeIdx >= 0 ? DESTINATION_PLANETS[activeIdx] : null;
  const targetPlanet = targetIdx >= 0 ? DESTINATION_PLANETS[targetIdx] : null;

  const progressIndex = isComplete
    ? DESTINATION_PLANETS.length
    : activeIdx >= 0
      ? activeIdx + 1
      : 0;
  const progressPercent = (progressIndex / DESTINATION_PLANETS.length) * 100;

  // Auto-fade keyboard flight hint 5.5s after first flight begins
  useEffect(() => {
    if (!isTravelling || controlsHintDone || isCoarsePointer) return undefined;
    const timer = window.setTimeout(() => {
      setControlsHintDone(true);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [isTravelling, controlsHintDone, isCoarsePointer]);

  const statusText = isIntro
    ? 'LAUNCH STANDBY'
    : isComplete
      ? 'MISSION COMPLETE'
      : isDiveState && activePlanet
        ? `ORBITAL DIVE · ${activePlanet.celestialName}`
        : isTravelling && targetPlanet
          ? `TRANSIT → ${targetPlanet.celestialName}`
          : activePlanet
            ? `ORBITING · ${activePlanet.celestialName}`
            : journey.state;

  const blurAndRun = (fn) => (event) => {
    event.currentTarget.blur();
    fn();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 md:p-5">
      {/* TOP BAR */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Mission Identity & Status */}
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/12 bg-slate-950/68 px-3.5 py-2 backdrop-blur-md">
            <div>
              <div className="text-xs font-semibold tracking-wider text-white">
                {EXPEDITION_META.title}
              </div>
              <div className="mt-0.5 font-mono text-xs text-cyan-300">
                {statusText}
              </div>
            </div>

            {isDevMode && (
              <button
                type="button"
                onClick={blurAndRun(() => setDevDrawerOpen((prev) => !prev))}
                className={`rounded-lg border px-2 py-1 font-mono text-xs transition ${
                  devDrawerOpen
                    ? 'border-amber-300/60 bg-amber-400/20 text-amber-100'
                    : 'border-white/15 bg-white/[0.05] text-slate-300 hover:text-white'
                }`}
              >
                DEV
              </button>
            )}
          </div>

          {/* Destination Navigation Pills */}
          <nav
            aria-label="Expedition destinations"
            className="pointer-events-auto order-3 flex w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-white/12 bg-slate-950/65 px-2.5 py-1.5 backdrop-blur-md lg:order-2 lg:w-auto"
          >
            {DESTINATION_PLANETS.map((planet, idx) => {
              const isActive =
                activeIdx === idx ||
                (isTravelling && targetIdx === idx);
              return (
                <button
                  key={planet.id}
                  type="button"
                  onClick={blurAndRun(() => actions.jumpTo(idx))}
                  aria-current={activeIdx === idx ? 'step' : undefined}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    isActive
                      ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-50'
                      : 'border-transparent text-slate-300 hover:border-white/15 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="font-mono text-slate-400">{idx + 1}</span>{' '}
                  <span>{planet.celestialName[0] + planet.celestialName.slice(1).toLowerCase()}</span>
                  <span className="hidden text-slate-400 sm:inline">
                    {' '}
                    · {SHORT_SECTION_NAMES[planet.id]}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Progress Counter & Panel Toggle */}
          <div className="pointer-events-auto order-2 flex items-center gap-2.5 rounded-xl border border-white/12 bg-slate-950/68 px-3.5 py-2 backdrop-blur-md lg:order-3">
            <div className="min-w-20">
              <div className="flex items-center justify-between gap-2 font-mono text-xs text-slate-300">
                <span>PROGRESS</span>
                <span className="font-semibold text-white">
                  {progressIndex} of {DESTINATION_PLANETS.length}
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={DESTINATION_PLANETS.length}
                aria-valuenow={progressIndex}
                aria-label="Mission destination progress"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {isPanelState && (
              <button
                ref={showToggleButtonRef}
                type="button"
                onClick={blurAndRun(onTogglePanel)}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-cyan-300/50 hover:bg-cyan-400/15"
              >
                {isPanelHidden ? 'Show Panel' : 'Hide Panel'}
              </button>
            )}
          </div>
        </div>

        {/* Gated DEV Diagnostics Drawer */}
        {isDevMode && devDrawerOpen && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-slate-950/85 px-3 py-2 font-mono text-xs backdrop-blur-md">
            <DevTelemetry
              shipStateRef={shipStateRef}
              controlsRef={controlsRef}
              debugInputRef={debugInputRef}
              perfRef={perfRef}
              isDevMode={isDevMode}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={blurAndRun(onToggleDevOrbit)}
                className={`rounded border px-2 py-1 text-xs ${
                  devOrbitEnabled
                    ? 'border-amber-300/70 bg-amber-400/20 text-amber-100'
                    : 'border-white/15 text-slate-300'
                }`}
              >
                Orbit (O)
              </button>
              {devToggles &&
                [
                  ['flames', 'Flames'],
                  ['particles', 'Particles'],
                  ['streaks', 'Streaks'],
                  ['camBoostFx', 'CamFX'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={blurAndRun(() => onToggleDevFeature(key))}
                    className={`rounded border px-2 py-1 text-xs ${
                      devToggles[key]
                        ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100'
                        : 'border-white/15 text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* TRANSIENT KEYBOARD HINT DURING FLIGHT */}
      {isTravelling && !isCoarsePointer && !controlsHintDone && (
        <div className="pointer-events-none mx-auto rounded-full border border-white/12 bg-slate-950/75 px-4 py-1.5 text-xs text-slate-200 backdrop-blur-md">
          Controls: ↑ Accelerate · ↓ Decelerate · ←/→ Steer · Space Max Boost
        </div>
      )}

      {/* TOUCH CONTROLS + BOTTOM MISSION BAR */}
      <div className="flex flex-col gap-2.5">
        {isCoarsePointer && isTravelling && (
          <div className="flex items-end justify-between px-1">
            <div className="pointer-events-auto flex items-center gap-2">
              <TouchControlButton
                label="◀ Left"
                controlKey="steerLeft"
                onTouchControl={onTouchControl}
              />
              <TouchControlButton
                label="Right ▶"
                controlKey="steerRight"
                onTouchControl={onTouchControl}
              />
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <TouchControlButton
                label="Brake"
                controlKey="decelerate"
                variant="brake"
                onTouchControl={onTouchControl}
              />
              <TouchControlButton
                label="Boost"
                controlKey="accelerate"
                onTouchControl={onTouchControl}
              />
              <TouchControlButton
                label="Max"
                controlKey="maxBoost"
                variant="boost"
                onTouchControl={onTouchControl}
              />
            </div>
          </div>
        )}

        {/* Bottom Mission Navigation Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/12 bg-slate-950/72 px-3.5 py-2.5 backdrop-blur-md md:px-4">
          {isIntro ? (
            <>
              <div className="text-xs text-slate-300 md:text-sm">
                Explore six celestial destinations covering projects, engineering skills, DSA, education, and contact.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={blurAndRun(actions.start)}
                  className="rounded-lg border border-cyan-300/60 bg-cyan-400/20 px-4 py-2 text-xs font-semibold tracking-wide text-cyan-50 transition hover:bg-cyan-400/30"
                >
                  Launch Expedition
                </button>
                <button
                  type="button"
                  onClick={blurAndRun(() => actions.jumpTo(0))}
                  className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1]"
                >
                  Skip Intro
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeIdx <= 0 || isComplete}
                  onClick={blurAndRun(actions.previous)}
                  className="rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Previous
                </button>

                <button
                  type="button"
                  onClick={blurAndRun(actions.resetToIntro)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
                >
                  Intro
                </button>
              </div>

              <div className="flex items-center gap-2">
                {isComplete ? (
                  <button
                    type="button"
                    onClick={blurAndRun(actions.resetToIntro)}
                    className="rounded-lg border border-cyan-300/60 bg-cyan-400/20 px-4 py-2 text-xs font-semibold text-cyan-50 transition hover:bg-cyan-400/30"
                  >
                    Replay Expedition
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canContinue}
                    onClick={blurAndRun(actions.continueMission)}
                    className="rounded-lg border border-cyan-300/60 bg-cyan-400/20 px-4 py-2 text-xs font-semibold tracking-wide text-cyan-50 transition hover:bg-cyan-400/30 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.04] disabled:text-slate-400"
                  >
                    {activeIdx === DESTINATION_PLANETS.length - 1
                      ? 'Complete Mission →'
                      : 'Continue Mission →'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
