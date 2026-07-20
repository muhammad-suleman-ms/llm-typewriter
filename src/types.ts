/**
 * Shared type definitions for `llm-typewriter`.
 *
 * Everything exported here is public API — types are re-exported from the
 * package root so consumers can `import type { ... } from 'llm-typewriter'`.
 *
 * @packageDocumentation
 */

import type { ReactNode } from 'react';

/* -------------------------------------------------------------------------- */
/*                               useLLMStream                                 */
/* -------------------------------------------------------------------------- */

/**
 * A parser turns a single decoded SSE `data:` payload into the incremental
 * token of text it represents.
 *
 * Return `null` (or `undefined`) to skip a chunk that carries no text
 * (e.g. role deltas, keep-alives, or the terminal `[DONE]` marker).
 *
 * @param data - The raw string that followed `data:` on an SSE line. For
 *   most providers this is a JSON string, but it can be plain text.
 * @returns The text token to append, or `null`/`undefined` to skip.
 *
 * @example
 * ```ts
 * const parser: StreamParser = (data) => {
 *   if (data === '[DONE]') return null;
 *   return JSON.parse(data).choices?.[0]?.delta?.content ?? null;
 * };
 * ```
 */
export type StreamParser = (data: string) => string | null | undefined;

/**
 * Known provider presets for the built-in SSE parsers.
 *
 * - `openai`   — OpenAI / Groq / Together / most OpenAI-compatible APIs.
 * - `anthropic`— Anthropic Messages API (`content_block_delta` events).
 * - `google`   — Google Gemini `generateContent` streaming.
 * - `auto`     — Best-effort detection across the above shapes (default).
 * - `text`     — Treat each `data:` payload as raw text (no JSON parsing).
 */
export type StreamProvider =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'auto'
  | 'text';

/**
 * Configuration for {@link useLLMStream}.
 *
 * @typeParam TBody - Shape of the request body (defaults to `unknown`).
 */
export interface UseLLMStreamOptions<TBody = unknown> {
  /** The endpoint to stream from. May be relative (Next.js route handler). */
  url: string;

  /** HTTP method. Defaults to `'POST'`. */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';

  /** Extra request headers. `Content-Type: application/json` is added by default. */
  headers?: Record<string, string>;

  /**
   * Request body. Objects are JSON-stringified automatically; pass a string,
   * `FormData`, or `ReadableStream` to send it verbatim.
   */
  body?: TBody;

  /**
   * Which provider format the stream uses. Selects a built-in parser.
   * Ignored when {@link UseLLMStreamOptions.parser} is provided.
   * @defaultValue `'auto'`
   */
  provider?: StreamProvider;

  /**
   * Custom parser for non-standard payloads. Takes precedence over
   * {@link UseLLMStreamOptions.provider}.
   */
  parser?: StreamParser;

  /**
   * Start streaming as soon as the component mounts.
   * @defaultValue `false`
   */
  autoStart?: boolean;

  /** Called for every non-empty token as it arrives. */
  onToken?: (token: string, accumulated: string) => void;

  /** Called once when the stream finishes cleanly, with the full text. */
  onComplete?: (fullResponse: string) => void;

  /** Called when the request fails or the stream errors. */
  onError?: (error: Error) => void;

  /**
   * Called when the stream is aborted via `abortStream()`. The partial text
   * accumulated so far is passed in.
   */
  onAbort?: (partial: string) => void;

  /**
   * Optional millisecond timeout. If no chunk arrives within this window the
   * request is aborted with a timeout error. Set to `0` to disable.
   * @defaultValue `0` (disabled)
   */
  timeoutMs?: number;
}

/** Return value of {@link useLLMStream}. */
export interface UseLLMStreamReturn {
  /** Text accumulated so far. Updates live as tokens arrive. */
  streamedText: string;

  /** `true` while a request is in flight. */
  isStreaming: boolean;

  /** The last error, or `null`. Cleared on the next `startStream()`/`reset()`. */
  error: Error | null;

  /** Whether the most recent stream ran to completion. */
  isComplete: boolean;

  /**
   * The final accumulated text once the stream completes. Equal to
   * `streamedText` at completion; retained after `reset()` is *not* called.
   */
  fullResponse: string;

  /** Begin (or restart) streaming. Resolves when the stream settles. */
  startStream: () => Promise<void>;

  /** Abort an in-flight stream. No-op if nothing is streaming. */
  abortStream: () => void;

  /** Clear all state back to its initial values. */
  reset: () => void;
}

/* -------------------------------------------------------------------------- */
/*                              useTypewriter                                 */
/* -------------------------------------------------------------------------- */

/** Configuration for {@link useTypewriter}. */
export interface UseTypewriterOptions {
  /**
   * Milliseconds per character. Lower is faster.
   * @defaultValue `20`
   */
  speed?: number;

  /**
   * Initial delay in milliseconds before typing starts.
   * @defaultValue `0`
   */
  delay?: number;

  /**
   * Cursor to display. `true` renders a default `▋`, a string renders that
   * string, and any `ReactNode` is rendered verbatim. `false` disables it.
   * @defaultValue `false`
   */
  cursor?: boolean | string | ReactNode;

  /**
   * Cursor blink interval in milliseconds. Set to `0` for a solid cursor.
   * @defaultValue `530`
   */
  cursorBlinkRate?: number;

  /**
   * When `true`, calling {@link UseTypewriterReturn.skip} (or clicking, when
   * wired to `skip`) reveals the full text instantly.
   * @defaultValue `true`
   */
  skipOnComplete?: boolean;

  /**
   * Pause/resume typing. When `false`, the animation holds at its current
   * position and resumes where it left off.
   * @defaultValue `true`
   */
  enabled?: boolean;

  /**
   * Honour the user's `prefers-reduced-motion` setting. When they've asked
   * for reduced motion, text appears instantly instead of animating.
   * @defaultValue `true`
   */
  respectReducedMotion?: boolean;

  /** Called once the full text has been revealed. */
  onComplete?: () => void;
}

/** Return value of {@link useTypewriter}. */
export interface UseTypewriterReturn {
  /** The portion of text revealed so far. */
  displayedText: string;

  /** `true` while characters are still being revealed. */
  isTyping: boolean;

  /** `true` once the entire text is visible. */
  isComplete: boolean;

  /**
   * The cursor node to render (or `null` when `cursor` is disabled). Already
   * accounts for the blink state.
   */
  cursor: ReactNode;

  /** Whether the cursor is currently visible this blink cycle. */
  cursorVisible: boolean;

  /** Reveal the full text immediately (respects `skipOnComplete`). */
  skip: () => void;

  /** Restart the animation from the first character. */
  restart: () => void;

  /** Fraction revealed, from `0` to `1`. Handy for progress bars. */
  progress: number;
}

/* -------------------------------------------------------------------------- */
/*                             useTokenCounter                                */
/* -------------------------------------------------------------------------- */

/**
 * Model identifiers with built-in pricing. Any other string is accepted too
 * and falls back to a generic estimate.
 */
export type ModelName =
  | 'gpt-4o'
  | 'gpt-4o-mini'
  | 'gpt-4-turbo'
  | 'gpt-3.5-turbo'
  | 'o1'
  | 'o1-mini'
  | 'claude-3.5-sonnet'
  | 'claude-3.5-haiku'
  | 'claude-3-opus'
  | 'claude-3-haiku'
  | 'gemini-1.5-pro'
  | 'gemini-1.5-flash'
  | 'gemini-2.0-flash'
  | 'llama-3.1-70b'
  | 'llama-3.1-8b'
  | 'mixtral-8x7b'
  | (string & {});

/** Per-model pricing, expressed in USD per 1 million tokens. */
export interface ModelPricing {
  /** USD per 1M input (prompt) tokens. */
  input: number;
  /** USD per 1M output (completion) tokens. */
  output: number;
}

/** Configuration for {@link useTokenCounter}. */
export interface UseTokenCounterOptions {
  /** Model to price against. @defaultValue `'gpt-4o-mini'` */
  model?: ModelName;

  /** The prompt / input text to count. */
  prompt?: string;

  /** The completion / output text to count. */
  completion?: string;

  /**
   * Override the built-in pricing table (e.g. for a custom or self-hosted
   * model). Values are USD per 1M tokens.
   */
  pricing?: ModelPricing;
}

/** Return value of {@link useTokenCounter}. */
export interface TokenCountResult {
  /** Estimated tokens in the prompt. */
  promptTokens: number;
  /** Estimated tokens in the completion. */
  completionTokens: number;
  /** Sum of prompt and completion tokens. */
  totalTokens: number;
  /** Estimated cost in USD (input + output priced separately). */
  estimatedCost: number;
  /** The pricing used for the estimate (resolved from `model` or override). */
  pricing: ModelPricing;
}

/* -------------------------------------------------------------------------- */
/*                            usePromptTemplate                               */
/* -------------------------------------------------------------------------- */

/** A single chat message in a rendered prompt. */
export interface PromptMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** A few-shot example — an input/output pair injected into the prompt. */
export interface FewShotExample {
  input: string;
  output: string;
}

/**
 * A template definition. `{{variable}}` placeholders in `system` / `user`
 * are replaced from the values supplied to `render`.
 */
export interface PromptTemplateDefinition {
  /** Optional system prompt (supports `{{variables}}`). */
  system?: string;
  /** The user message body (supports `{{variables}}`). */
  user: string;
  /** Few-shot examples rendered as alternating user/assistant messages. */
  examples?: FewShotExample[];
}

/**
 * Loosely-typed record of template variables. Values are coerced to strings
 * during rendering.
 */
export type TemplateVariables = Record<string, string | number | boolean>;

/** Configuration for {@link usePromptTemplate}. */
export interface UsePromptTemplateOptions {
  /**
   * Either the name of a built-in template (see {@link BUILT_IN_TEMPLATES})
   * or a full {@link PromptTemplateDefinition}.
   */
  template: BuiltInTemplateName | PromptTemplateDefinition;

  /** Initial variable values. */
  variables?: TemplateVariables;

  /**
   * Optional Zod schema (the `zod` peer dependency) used to validate
   * variables before rendering. Passed through untyped to avoid a hard
   * dependency on zod's types.
   */
  schema?: { parse: (input: unknown) => unknown };

  /**
   * Throw when a `{{variable}}` in the template has no supplied value.
   * When `false`, missing variables render as an empty string.
   * @defaultValue `true`
   */
  strict?: boolean;
}

/** Return value of {@link usePromptTemplate}. */
export interface UsePromptTemplateReturn {
  /** The rendered chat messages, ready to send to a chat completions API. */
  messages: PromptMessage[];

  /** The rendered user prompt as a single string (system + examples excluded). */
  prompt: string;

  /** Names of `{{variables}}` referenced by the template. */
  variableNames: string[];

  /** Current variable values. */
  variables: TemplateVariables;

  /** Merge new variable values into the current set. */
  setVariables: (next: Partial<TemplateVariables>) => void;

  /** Render with a one-off set of variables without mutating state. */
  render: (override?: TemplateVariables) => PromptMessage[];

  /** Any validation/render error, or `null`. */
  error: Error | null;
}

/** Names of the templates shipped in {@link BUILT_IN_TEMPLATES}. */
export type BuiltInTemplateName =
  | 'chat'
  | 'summarization'
  | 'json-mode'
  | 'code-review'
  | 'translation'
  | 'extraction';
