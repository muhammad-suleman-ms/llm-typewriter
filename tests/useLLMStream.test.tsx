import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useLLMStream, openaiParser, anthropicParser } from '../src/hooks/useLLMStream';

/** Build a Response whose body streams the given SSE lines. */
function sseResponse(lines: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(line));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

const OPENAI_LINES = [
  'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n',
  'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n',
  'data: [DONE]\n\n',
];

describe('provider parsers', () => {
  it('openaiParser extracts delta content and skips [DONE]', () => {
    expect(openaiParser('{"choices":[{"delta":{"content":"hi"}}]}')).toBe('hi');
    expect(openaiParser('[DONE]')).toBeNull();
    expect(openaiParser('not json')).toBeNull();
  });

  it('anthropicParser extracts content_block_delta text', () => {
    expect(
      anthropicParser('{"type":"content_block_delta","delta":{"text":"yo"}}'),
    ).toBe('yo');
    expect(anthropicParser('{"type":"message_start"}')).toBeNull();
  });
});

describe('useLLMStream', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('accumulates streamed tokens and fires onComplete', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(sseResponse(OPENAI_LINES)),
    );
    const onComplete = vi.fn();

    const { result } = renderHook(() =>
      useLLMStream({ url: '/api/chat', provider: 'openai', onComplete }),
    );

    await act(async () => {
      await result.current.startStream();
    });

    expect(result.current.streamedText).toBe('Hello');
    expect(result.current.fullResponse).toBe('Hello');
    expect(result.current.isComplete).toBe(true);
    expect(result.current.isStreaming).toBe(false);
    expect(onComplete).toHaveBeenCalledWith('Hello');
  });

  it('surfaces HTTP errors via error + onError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('nope', { status: 500, statusText: 'Server Error' }),
      ),
    );
    const onError = vi.fn();

    const { result } = renderHook(() =>
      useLLMStream({ url: '/api/chat', onError }),
    );

    await act(async () => {
      await result.current.startStream();
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.message).toMatch(/500/);
    expect(onError).toHaveBeenCalled();
  });

  it('reset() clears accumulated state', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(sseResponse(OPENAI_LINES)),
    );
    const { result } = renderHook(() =>
      useLLMStream({ url: '/api/chat', provider: 'openai' }),
    );

    await act(async () => {
      await result.current.startStream();
    });
    expect(result.current.streamedText).toBe('Hello');

    act(() => result.current.reset());
    expect(result.current.streamedText).toBe('');
    expect(result.current.isComplete).toBe(false);
  });
});
