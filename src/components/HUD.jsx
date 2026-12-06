import { useEffect, useState } from 'react';
import { DESTINATION_PLANETS } from '../config/worldLayout';
import { JOURNEY_STATES } from '../hooks/useJourney';

function DevTelemetry({ shipStateRef, controlsRef, debugInputRef, perfRef }) {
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
    if (!import.meta.env.DEV || !shipStateRef) return undefined;
    const id = setInterval(() => {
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
    return () => clearInterval(id);
  }, [shipStateRef, controlsRef, debugInputRef, perfRef]);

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
      className={`touch-none select-none flex h-14 min-w-16 items-center justify-center rounded-xl border px-4 font-mono text-xs font-semibold tracking-wider uppercase backdrop-blur-md transition-colors ${styles}`}
    >
      {label}
    </button>
  );
}

/**
 * Temporary HUD with mission controls, DEV telemetry readout, and coarse-pointer
 * mobile touch controls (visible only while TRAVELLING on touch devices).
 */
export default function HUD({
  journey,
  actions,
  shipStateRef,
  controlsRef,
  debugInputRef,
  perfRef,
  devToggles,
  onToggleDevFeature,
  isCoarsePointer = false,
  onTouchControl,
  devOrbitEnabled = false,
  onToggleDevOrbit,
}) {
  const { state, activeIndex, targetIndex } = journey;
  const currentDest =
    DESTINATION_PLANETS[activeIndex] || DESTINATION_PLANETS[0];
  const targetDest =
    DESTINATION_PLANETS[targetIndex] || DESTINATION_PLANETS[0];

  const isIntro = state === JOURNEY_STATES.INTRO;
  const isTravelling = state === JOURNEY_STATES.TRAVELLING;
  const canContinue = state === JOURNEY_STATES.WAITING_FOR_USER;
  const canPrevious =
    state !== JOURNEY_STATES.INTRO &&
    (activeIndex > 0 || state === JOURNEY_STATES.MISSION_COMPLETE);
  const showPlaceholderPanel =
    state === JOURNEY_STATES.DISPLAYING_INFORMATION ||
    state === JOURNEY_STATES.WAITING_FOR_USER ||
    state === JOURNEY_STATES.MISSION_COMPLETE;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top status bar + 6 destination jump buttons */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700/70 bg-slate-950/75 px-4 py-2.5 font-mono text-xs text-slate-200 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-cyan-300">STATE: {state}</span>
          <span className="text-slate-600">|</span>
          <span>
            DEST {String(currentDest.index).padStart(2, '0')}/
            {String(DESTINATION_PLANETS.length).padStart(2, '0')}:{' '}
            <strong className="text-slate-100">
              {isTravelling
                ? `-> ${targetDest.celestialName}`
                : currentDest.celestialName}
            </strong>{' '}
            <span className="text-slate-400">({currentDest.sectionTitle})</span>
          </span>
          {import.meta.env.DEV && (
            <>
              <span className="text-slate-600">|</span>
              <DevTelemetry
                shipStateRef={shipStateRef}
                controlsRef={controlsRef}
                debugInputRef={debugInputRef}
                perfRef={perfRef}
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DESTINATION_PLANETS.map((dest, idx) => {
            const isActive =
              state !== JOURNEY_STATES.INTRO && targetIndex === idx;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  actions.jumpTo(idx);
                }}
                className={`cursor-pointer rounded border px-2 py-1 text-[11px] transition-colors ${
                  isActive
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                {dest.index}. {dest.celestialName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right-side placeholder panel to verify negative space */}
      {showPlaceholderPanel && (
        <aside className="pointer-events-auto my-auto ml-auto w-full max-w-sm rounded-xl border border-cyan-400/25 bg-slate-950/75 p-5 text-slate-200 shadow-2xl backdrop-blur-md">
          <p className="font-mono text-[11px] tracking-widest text-cyan-300/80 uppercase">
            {currentDest.code} · {currentDest.celestialName}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-100">
            {state === JOURNEY_STATES.MISSION_COMPLETE
              ? 'Mission Complete'
              : currentDest.sectionTitle}
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            [Placeholder panel — real portfolio content &amp; styled HUD panels
            will be built in Phase 6.]
          </p>
        </aside>
      )}

      {/* Mobile touch controls: coarse-pointer devices during TRAVELLING only */}
      {isCoarsePointer && isTravelling && onTouchControl && (
        <div className="pointer-events-auto mb-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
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
          <div className="flex items-center gap-2.5">
            <TouchControlButton
              label="Brake"
              controlKey="decelerate"
              onTouchControl={onTouchControl}
              variant="brake"
            />
            <TouchControlButton
              label="Boost"
              controlKey="maxBoost"
              onTouchControl={onTouchControl}
              variant="boost"
            />
          </div>
        </div>
      )}

      {/* Bottom mission controls + keyboard / DEV hints */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/75 px-3 py-2 font-mono text-xs backdrop-blur-md">
          {isIntro ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                actions.start();
              }}
              className="cursor-pointer rounded border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Skip Intro / Launch
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                actions.resetToIntro();
              }}
              className="cursor-pointer rounded border border-slate-600 bg-slate-800/80 px-2.5 py-1.5 text-slate-300 hover:border-slate-400"
            >
              Intro
            </button>
          )}

          <button
            type="button"
            disabled={!canPrevious}
            onClick={(e) => {
              e.currentTarget.blur();
              actions.previous();
            }}
            className="cursor-pointer rounded border border-slate-600 bg-slate-800/80 px-3 py-1.5 text-slate-200 hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          <button
            type="button"
            disabled={!canContinue}
            onClick={(e) => {
              e.currentTarget.blur();
              actions.continueMission();
            }}
            className="cursor-pointer rounded border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {activeIndex >= DESTINATION_PLANETS.length - 1
              ? 'Finish Mission'
              : 'Continue Mission'}
          </button>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/75 px-3 py-2 font-mono text-[11px] text-slate-400 backdrop-blur-md">
          {!isCoarsePointer && (
            <span>
              <kbd className="rounded border border-slate-600 bg-slate-800 px-1 text-cyan-200">
                ↑↓←→
              </kbd>{' '}
              fly/steer ·{' '}
              <kbd className="rounded border border-slate-600 bg-slate-800 px-1 text-cyan-200">
                Space
              </kbd>{' '}
              max boost
            </span>
          )}
          {import.meta.env.DEV && (
            <>
              <span className="text-slate-600">|</span>
              {devToggles && onToggleDevFeature && (
                <div className="flex items-center gap-1">
                  {['flames', 'particles', 'streaks', 'camBoostFx'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleDevFeature(key);
                      }}
                      className={`cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${
                        devToggles[key]
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              )}
              <span className="text-slate-600">|</span>
              <span>
                <kbd className="rounded border border-slate-600 bg-slate-800 px-1 text-cyan-200">
                  1–6
                </kbd>{' '}
                fly ·{' '}
                <kbd className="rounded border border-slate-600 bg-slate-800 px-1 text-cyan-200">
                  0
                </kbd>{' '}
                intro ·{' '}
                <kbd className="rounded border border-slate-600 bg-slate-800 px-1 text-cyan-200">
                  D
                </kbd>{' '}
                debug
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDevOrbit?.();
                }}
                className={`cursor-pointer rounded border px-2 py-0.5 ${
                  devOrbitEnabled
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-600 bg-slate-800 text-slate-300'
                }`}
              >
                O: Orbit {devOrbitEnabled ? 'ON' : 'OFF'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
