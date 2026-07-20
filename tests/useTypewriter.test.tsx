import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTypewriter } from '../src/hooks/useTypewriter';

describe('useTypewriter', () => {
  it('reveals the full text instantly when speed is 0', () => {
    const { result } = renderHook(() =>
      useTypewriter('Hello there', { speed: 0 }),
    );
    expect(result.current.displayedText).toBe('Hello there');
    expect(result.current.isComplete).toBe(true);
    expect(result.current.progress).toBe(1);
  });

  it('starts empty for a non-zero speed', () => {
    const { result } = renderHook(() =>
      useTypewriter('Streaming…', { speed: 30 }),
    );
    expect(result.current.displayedText).toBe('');
    expect(result.current.isComplete).toBe(false);
  });

  it('skip() reveals everything when skipOnComplete is enabled', () => {
    const { result } = renderHook(() =>
      useTypewriter('Reveal me', { speed: 50, skipOnComplete: true }),
    );
    act(() => result.current.skip());
    expect(result.current.displayedText).toBe('Reveal me');
    expect(result.current.isComplete).toBe(true);
  });

  it('skip() is a no-op when skipOnComplete is disabled', () => {
    const { result } = renderHook(() =>
      useTypewriter('Keep typing', { speed: 50, skipOnComplete: false }),
    );
    act(() => result.current.skip());
    expect(result.current.displayedText).toBe('');
  });

  it('renders the default cursor node when cursor: true', () => {
    const { result } = renderHook(() =>
      useTypewriter('x', { speed: 0, cursor: true, cursorBlinkRate: 0 }),
    );
    expect(result.current.cursor).toBe('▋');
  });

  it('exposes no cursor when disabled', () => {
    const { result } = renderHook(() =>
      useTypewriter('x', { speed: 0, cursor: false }),
    );
    expect(result.current.cursor).toBeNull();
  });
});
