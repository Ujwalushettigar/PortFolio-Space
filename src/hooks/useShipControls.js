import { useCallback, useEffect, useRef } from 'react';

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(target.isContentEditable)
  );
}

const CODE_TO_CONTROL = {
  ArrowUp: 'accelerate',
  ArrowDown: 'decelerate',
  ArrowLeft: 'steerLeft',
  ArrowRight: 'steerRight',
  Space: 'maxBoost',
};

/**
 * Ref-only ship input layer using event.code (ArrowUp/Down/Left/Right, Space).
 * Ignores editable targets only (never HUD buttons), prevents scroll/button Space activation,
 * and clears held states on blur or tab hide so keys never stick.
 */
export function useShipControls() {
  const keyStateRef = useRef({
    accelerate: false,
    decelerate: false,
    steerLeft: false,
    steerRight: false,
    maxBoost: false,
  });

  const touchStateRef = useRef({
    accelerate: false,
    decelerate: false,
    steerLeft: false,
    steerRight: false,
    maxBoost: false,
  });

  const controlsRef = useRef({
    accelerate: false,
    decelerate: false,
    steerLeft: false,
    steerRight: false,
    maxBoost: false,
  });

  const controlsEnabledRef = useRef(false);

  const debugInputRef = useRef({
    keydownCount: 0,
    lastCode: 'none',
    lastTarget: 'none',
    ignoredReason: 'none',
  });

  const syncMerged = useCallback(() => {
    const k = keyStateRef.current;
    const t = touchStateRef.current;
    const out = controlsRef.current;
    out.accelerate = k.accelerate || t.accelerate;
    out.decelerate = k.decelerate || t.decelerate;
    out.steerLeft = k.steerLeft || t.steerLeft;
    out.steerRight = k.steerRight || t.steerRight;
    out.maxBoost = k.maxBoost || t.maxBoost;
  }, []);

  const resetAllControls = useCallback(() => {
    const k = keyStateRef.current;
    const t = touchStateRef.current;
    k.accelerate = k.decelerate = k.steerLeft = k.steerRight = k.maxBoost = false;
    t.accelerate = t.decelerate = t.steerLeft = t.steerRight = t.maxBoost = false;
    syncMerged();
  }, [syncMerged]);

  const setControlsEnabled = useCallback(
    (enabled) => {
      const next = Boolean(enabled);
      controlsEnabledRef.current = next;
      if (!next) {
        resetAllControls();
      }
    },
    [resetAllControls]
  );

  const setTouchControl = useCallback(
    (name, active) => {
      if (!(name in touchStateRef.current)) return;
      touchStateRef.current[name] = Boolean(active);
      syncMerged();
    },
    [syncMerged]
  );

  useEffect(() => {
    const handleKeyDown = (event) => {
      const d = debugInputRef.current;
      d.keydownCount += 1;
      d.lastCode = event.code || 'unknown';
      d.lastTarget = event.target?.tagName || 'unknown';

      if (isEditableTarget(event.target)) {
        d.ignoredReason = `editable:${d.lastTarget}`;
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        d.ignoredReason = 'modifier';
        return;
      }

      if (!controlsEnabledRef.current) {
        d.ignoredReason = 'not-travelling';
        return;
      }

      const controlKey = CODE_TO_CONTROL[event.code];
      if (!controlKey) {
        d.ignoredReason = `unmapped:${event.code}`;
        return;
      }

      d.ignoredReason = 'none';
      event.preventDefault();
      if (!keyStateRef.current[controlKey]) {
        keyStateRef.current[controlKey] = true;
        syncMerged();
      }
    };

    const handleKeyUp = (event) => {
      if (isEditableTarget(event.target)) return;
      if (!controlsEnabledRef.current) return;
      const controlKey = CODE_TO_CONTROL[event.code];
      if (!controlKey) return;

      event.preventDefault();
      if (keyStateRef.current[controlKey]) {
        keyStateRef.current[controlKey] = false;
        syncMerged();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        resetAllControls();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    window.addEventListener('blur', resetAllControls);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetAllControls);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [resetAllControls, syncMerged]);

  return {
    controlsRef,
    debugInputRef,
    setTouchControl,
    resetAllControls,
    setControlsEnabled,
  };
}
