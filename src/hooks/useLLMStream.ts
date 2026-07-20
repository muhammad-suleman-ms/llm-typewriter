/**
 * {@link useLLMStream} — stream text from any LLM endpoint over
 * fetch + Server-Sent Events / ReadableStream, with abort, provider parsing,
 * and lifecycle callbacks.
 *
 * @packageDocumentation
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  StreamParser,
  StreamProvider,
  UseLLMStreamOptions,
  UseLLMStreamReturn,
} from '../types';

/* -------------------------------------------------------------------------- */
/*                           Built-in provider parsers                        */
/* -------------------------------------------------------------------------- */

/** OpenAI / Groq / Together / OpenAI-compatible: `choices[0].delta.content`. */
export const openaiParser: StreamParser = (data) => {
  if (data === '[DONE]') return null;
  try {
    const json = JSON.parse(data) as {
      choices?: Array<{ delta?: { content?: string }; text?: string }>;
    };
    return json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.text ?? null;
  } catch {
    return null;
  }
};

/** Anthropic Messages API: `content_block_delta` → `delta.text`. */
export const anthropicParser: StreamParser = (data) => {
  try {
    const json = JSON.parse(data) as {
      type?: string;
      delta?: { text?: string; type?: string };
    };
    if (json.type === 'content_block_delta') {
      return json.delta?.text ?? null;
    }
    return null;
  } catch {
    return null;
  }
};

/** Google Gemini streaming: `candidates[0].content.parts[0].text`. */
export const googleParser: StreamParser = (data) => {
  try {
    const json = JSON.parse(data) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return json.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch {
    return null;
  }
};

/** Best-effort parser that tries every known shape. */
export const autoParser: StreamParser = (data) => {
  if (data === '[DONE]') return null;
  return (
    openaiParser(data) ??
    anthropicParser(data) ??
    googleParser(data) ??
    null
  );
};

/** Treats each payload as raw text (no JSON). */
export const textParser: StreamParser = (data) =>
  data === '[DONE]' ? null : data;

const PARSERS: Record<StreamProvider, StreamParser> = {
  openai: openaiParser,
  anthropic: anthropicParser,
  google: googleParser,
  auto: autoParser,
  text: textParser,
};

/* -------------------------------------------------------------------------- */
/*                                   Hook                                     */
/* -------------------------------------------------------------------------- */

/**
 * Stream tokens from an LLM endpoint into React state.
 *
 * Handles the fetch, SSE framing (`data: {...}` lines), incremental decoding,
 * provider-specific token extraction, cancellation via `AbortController`, and
 * the full streaming lifecycle. Works with any endpoint that returns a
 * chunked/SSE response — including Next.js App Router route handlers.
 *
 * @typeParam TBody - Shape of the request body.
 * @param options - See {@link UseLLMStreamOptions}.
 * @returns Streaming state and controls — see {@link UseLLMStreamReturn}.
 *
 * @example
 * ```tsx
 * const { streamedText, isStreaming, startStream, abortStream } = useLLMStream({
 *   url: '/api/chat',
 *   body: { messages: [{ role: 'user', content: 'Hello!' }] },
 *   provider: 'openai',
 *   onComplete: (text) => console.log('done:', text),
 * });
 * ```
 */
export function useLLMStream<TBody = unknown>(
  options: UseLLMStreamOptions<TBody>,
): UseLLMStreamReturn {
  const {
    url,
    method = 'POST',
    headers,
    body,
    provider = 'auto',
    parser,
    autoStart = false,
    onToken,
    onComplete,
    onError,
    onAbort,
    timeoutMs = 0,
  } = options;

  const [streamedText, setStreamedText] = useState('');
  const [fullResponse, setFullResponse] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // A ref-backed controller so `abortStream`/unmount can cancel the fetch.
  const controllerRef = useRef<AbortController | null>(null);
  // Latest options captured in a ref so the streaming loop never goes stale
  // while remaining referentially stable for consumers.
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const resolveParser = useCallback((): StreamParser => {
    const current = optionsRef.current;
    if (current.parser) return current.parser;
    return PARSERS[current.provider ?? 'auto'];
  }, []);

  const abortStream = useCallback(() => {
    const controller = controllerRef.current;
    if (controller) {
      controller.abort();
      controllerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    abortStream();
    setStreamedText('');
    setFullResponse('');
    setIsStreaming(false);
    setIsComplete(false);
    setError(null);
  }, [abortStream]);

  const startStream = useCallback(async (): Promise<void> => {
    // Cancel any in-flight request before starting a new one.
    abortStream();

    const opts = optionsRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;

    // Optional inactivity timeout — reset on every chunk.
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const armTimeout = () => {
      if (!opts.timeoutMs) return;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        controller.abort(
          new DOMException('Stream timed out', 'TimeoutError'),
        );
      }, opts.timeoutMs);
    };

    setStreamedText('');
    setFullResponse('');
    setIsComplete(false);
    setError(null);
    setIsStreaming(true);

    const parse = resolveParser();
    let accumulated = '';

    try {
      const isPlainObject =
        opts.body != null &&
        typeof opts.body === 'object' &&
        !(opts.body instanceof FormData) &&
        !(opts.body instanceof ReadableStream);

      const response = await fetch(opts.url, {
        method: opts.method ?? 'POST',
        signal: controller.signal,
        headers: {
          ...(isPlainObject ? { 'Content-Type': 'application/json' } : {}),
          ...opts.headers,
        },
        body:
          opts.body == null
            ? undefined
            : isPlainObject
              ? JSON.stringify(opts.body)
              : (opts.body as BodyInit),
      });

      if (!response.ok) {
        const detail = await safeReadText(response);
        throw new Error(
          `[llm-typewriter] Request failed with ${response.status} ${response.statusText}` +
            (detail ? `: ${detail}` : ''),
        );
      }
      if (!response.body) {
        throw new Error(
          '[llm-typewriter] Response has no readable body — the endpoint may not support streaming.',
        );
      }

      armTimeout();

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      // Read the stream chunk by chunk, framing on newlines.
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        armTimeout();

        buffer += decoder.decode(value, { stream: true });

        // Process every complete line; keep the trailing partial in `buffer`.
        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newlineIndex).trimEnd();
          buffer = buffer.slice(newlineIndex + 1);
          const token = handleLine(line, parse);
          if (token) {
            accumulated += token;
            setStreamedText(accumulated);
            opts.onToken?.(token, accumulated);
          }
        }
      }

      // Flush any trailing line without a newline terminator.
      const tail = buffer.trim();
      if (tail) {
        const token = handleLine(tail, parse);
        if (token) {
          accumulated += token;
          setStreamedText(accumulated);
          opts.onToken?.(token, accumulated);
        }
      }

      setFullResponse(accumulated);
      setIsComplete(true);
      opts.onComplete?.(accumulated);
    } catch (err) {
      const isAbort =
        err instanceof DOMException && err.name === 'AbortError';
      if (isAbort) {
        // Intentional cancellation — surface via onAbort, not onError.
        opts.onAbort?.(accumulated);
      } else {
        const normalized =
          err instanceof Error ? err : new Error(String(err));
        setError(normalized);
        opts.onError?.(normalized);
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
      setIsStreaming(false);
    }
  }, [abortStream, resolveParser]);

  // Optional auto-start on mount; always abort on unmount to avoid leaks.
  useEffect(() => {
    if (autoStart) void startStream();
    return () => abortStream();
    // Intentionally run once — `startStream`/`abortStream` are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    streamedText,
    isStreaming,
    error,
    isComplete,
    fullResponse,
    startStream,
    abortStream,
    reset,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                    */
/* -------------------------------------------------------------------------- */

/**
 * Turn one framed line into a token (or `null`). Strips the SSE `data:`
 * prefix when present; ignores comments (`:` keep-alives) and `event:` lines.
 */
function handleLine(line: string, parse: StreamParser): string | null {
  if (!line) return null;
  // SSE comment / keep-alive.
  if (line.startsWith(':')) return null;
  // SSE field lines we don't care about (event:, id:, retry:).
  if (
    line.startsWith('event:') ||
    line.startsWith('id:') ||
    line.startsWith('retry:')
  ) {
    return null;
  }

  const payload = line.startsWith('data:')
    ? line.slice(5).trimStart()
    : line;

  if (!payload || payload === '[DONE]') return null;
  return parse(payload) ?? null;
}

/** Read a response body as text without throwing (used for error detail). */
async function safeReadText(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 500);
  } catch {
    return '';
  }
}
