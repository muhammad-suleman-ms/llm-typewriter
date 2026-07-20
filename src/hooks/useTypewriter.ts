/**
 * {@link useTypewriter} — reveal text character-by-character with a smooth,
 * frame-timed animation, optional blinking cursor, skip-to-end, and
 * `prefers-reduced-motion` support.
 *
 * @packageDocumentation
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { UseTypewriterOptions, UseTypewriterReturn } from '../types';

/** Default cursor glyph when `cursor: true` is passed. */
const DEFAULT_CURSOR = '▋';

/** Detect the user's reduced-motion preference (SSR-safe). */
function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Animate `text` as if it were being typed.
 *
 * The reveal is driven by `requestAnimationFrame` and paced by elapsed time,
 * so it stays smooth and frame-rate independent — even at very high speeds
 * where multiple characters are revealed per frame. Falls back to `setTimeout`
 * timing semantics via `speed` (ms per character).
 *
 * @param text - The full text to reveal. Changing it restarts the animation.
 * @param options - See {@link UseTypewriterOptions}.
 * @returns Animation state and controls — see {@link UseTypewriterReturn}.
 *
 * @example
 * ```tsx
 * const { displayedText, cursor, isTyping } = useTypewriter(streamedText, {
 *   speed: 18,
 *   cursor: true,
 * });
 * return <p>{displayedText}{cursor}</p>;
 * ```
 */
export function useTypewriter(
  text: string,
  options: UseTypewriterOptions = {},
): UseTypewriterReturn {
  const {
    speed = 20,
    delay = 0,
    cursor = false,
    cursorBlinkRate = 530,
    skipOnComplete = true,
    enabled = true,
    respectReducedMotion = true,
    onComplete,
  } = options;

  const [index, setIndex] = useState(0);
  const [cursorVisible, setCursorVisible] = useState(true);

  // Refs keep the rAF loop free of stale closures and re-subscriptions.
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const accumulatorRef = useRef(0);
  const delayRemainingRef = useRef(delay);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const length = text.length;
  const isComplete = index >= length;
  const isTyping = enabled && !isComplete;

  const reducedMotion = respectReducedMotion && prefersReducedMotion();

  const cancelRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
  }, []);

  /** Reveal everything immediately (used by skip + reduced motion). */
  const finish = useCallback(() => {
    cancelRaf();
    setIndex(length);
  }, [cancelRaf, length]);

  // Restart whenever the source text changes.
  useEffect(() => {
    accumulatorRef.current = 0;
    delayRemainingRef.current = delay;
    setIndex(0);
    // `delay` is intentionally read from the latest render, not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  // The main animation effect.
  useEffect(() => {
    // Nothing to do, paused, or already done.
    if (!enabled || length === 0) {
      cancelRaf();
      return;
    }
    if (index >= length) {
      cancelRaf();
      return;
    }

    // Honour reduced-motion / instant speed by revealing everything at once.
    if (reducedMotion || speed <= 0) {
      finish();
      return;
    }

    const step = (now: number) => {
      if (lastTimeRef.current == null) {
        lastTimeRef.current = now;
      }
      const elapsed = now - lastTimeRef.current;
      lastTimeRef.current = now;

      // Burn down the initial delay before revealing any characters.
      if (delayRemainingRef.current > 0) {
        delayRemainingRef.current -= elapsed;
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      accumulatorRef.current += elapsed;
      let revealed = 0;
      while (accumulatorRef.current >= speed) {
        accumulatorRef.current -= speed;
        revealed += 1;
      }

      if (revealed > 0) {
        setIndex((prev) => Math.min(prev + revealed, length));
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return cancelRaf;
    // `index` is intentionally excluded — the loop reads it via setIndex's
    // updater and re-subscribes only on the inputs that change pacing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, length, speed, reducedMotion, cancelRaf, finish, text]);

  // Fire onComplete exactly once when we reach the end.
  const completedRef = useRef(false);
  useEffect(() => {
    if (isComplete && length > 0 && !completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current?.();
    }
    if (!isComplete) completedRef.current = false;
  }, [isComplete, length]);

  // Cursor blink — driven by a lightweight interval, paused when solid.
  useEffect(() => {
    if (cursor === false || cursorBlinkRate <= 0) {
      setCursorVisible(true);
      return;
    }
    const id = setInterval(() => {
      setCursorVisible((v) => !v);
    }, cursorBlinkRate);
    return () => clearInterval(id);
  }, [cursor, cursorBlinkRate]);

  const skip = useCallback(() => {
    if (!skipOnComplete) return;
    finish();
  }, [finish, skipOnComplete]);

  const restart = useCallback(() => {
    cancelRaf();
    accumulatorRef.current = 0;
    delayRemainingRef.current = delay;
    completedRef.current = false;
    setIndex(0);
  }, [cancelRaf, delay]);

  // Resolve the cursor node, factoring in blink visibility.
  const cursorNode = useMemo<ReactNode>(() => {
    if (cursor === false) return null;
    const node: ReactNode = cursor === true ? DEFAULT_CURSOR : cursor;
    return cursorVisible ? node : null;
  }, [cursor, cursorVisible]);

  return {
    displayedText: text.slice(0, index),
    isTyping,
    isComplete,
    cursor: cursorNode,
    cursorVisible,
    skip,
    restart,
    progress: length === 0 ? 1 : index / length,
  };
}
