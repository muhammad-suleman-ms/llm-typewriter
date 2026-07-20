<div align="center">

# ⌨️ llm-typewriter

**Beautiful LLM streaming experiences for React — in one hook.**

Stream tokens from OpenAI, Anthropic, Groq, Gemini or your own backend, animate them like ChatGPT/Claude, count tokens, estimate cost, and template prompts. Zero dependencies. Fully typed. Tree-shakable.

[![npm version](https://img.shields.io/npm/v/@muhammad-suleman-ms/llm-typewriter.svg?color=%230a7cff)](https://www.npmjs.com/package/@muhammad-suleman-ms/llm-typewriter)
[![npm downloads](https://img.shields.io/npm/dm/@muhammad-suleman-ms/llm-typewriter.svg?color=%230a7cff)](https://www.npmjs.com/package/@muhammad-suleman-ms/llm-typewriter)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@muhammad-suleman-ms/llm-typewriter?color=%2300b894)](https://bundlephobia.com/package/@muhammad-suleman-ms/llm-typewriter)
[![license](https://img.shields.io/npm/l/@muhammad-suleman-ms/llm-typewriter.svg?color=%236c5ce7)](./LICENSE)
[![stars](https://img.shields.io/github/stars/muhammad-suleman-ms/llm-typewriter?style=social)](https://github.com/muhammad-suleman-ms/llm-typewriter)

[**Live Demo**](https://llm-typewriter.dev) · [**API Docs**](#-api-reference) · [**Examples**](./examples)

</div>

---

## ✨ Why llm-typewriter?

Building a polished streaming chat UI usually means hand-rolling `fetch` + SSE parsing, an `AbortController`, a typing animation, and a token/cost meter — for every provider. `llm-typewriter` gives you all of it as small, composable hooks.

- 🚀 **`useLLMStream`** — stream from any endpoint (SSE or `ReadableStream`), with built-in OpenAI / Anthropic / Gemini parsers and full abort support.
- ⌨️ **`useTypewriter`** — buttery, frame-timed character animation with a blinking cursor, click-to-skip, and `prefers-reduced-motion` support.
- 🔢 **`useTokenCounter`** — instant token counts and USD cost estimates for 15+ models — no WASM, no network.
- 🧩 **`usePromptTemplate`** — `{{variable}}` templating with system prompts, few-shot examples, ready-made presets, and optional Zod validation.
- 🪶 **Tiny & tree-shakable** — zero runtime dependencies, `< 15kb` gzipped, ships ESM + CJS + types.
- ⚛️ **React 18 & 19**, **Next.js App Router**, and RSC-friendly Client Components.

## 📦 Installation

```bash
npm install @muhammad-suleman-ms/llm-typewriter
# or
pnpm add @muhammad-suleman-ms/llm-typewriter
# or
yarn add @muhammad-suleman-ms/llm-typewriter
```

React 18 or 19 is the only required peer dependency. `zod` is an **optional** peer dependency, used only if you pass a schema to `usePromptTemplate`.

## ⚡ Quick Start

A complete streaming chat, animated like ChatGPT, with a live cost meter:

```tsx
'use client';

import { useLLMStream, useTypewriter, useTokenCounter } from '@muhammad-suleman-ms/llm-typewriter';

export function Chat() {
  const { streamedText, isStreaming, startStream, abortStream } = useLLMStream({
    url: '/api/chat',            // your Next.js route handler (see below)
    provider: 'openai',          // 'openai' | 'anthropic' | 'google' | 'auto' | 'text'
    body: { messages: [{ role: 'user', content: 'Explain black holes.' }] },
  });

  const { displayedText, cursor, skip } = useTypewriter(streamedText, {
    speed: 16,
    cursor: true,
  });

  const { totalTokens, estimatedCost } = useTokenCounter({
    model: 'gpt-4o',
    completion: streamedText,
  });

  return (
    <div>
      <button onClick={() => startStream()} disabled={isStreaming}>Send</button>
      <button onClick={abortStream} disabled={!isStreaming}>Stop</button>

      <p onClick={skip}>{displayedText}{cursor}</p>

      <small>~{totalTokens} tokens · ${estimatedCost.toFixed(5)}</small>
    </div>
  );
}
```

The backend route handler (App Router — `app/api/chat/route.ts`) just proxies the provider's SSE stream:

```ts
export async function POST(req: Request) {
  const { messages } = await req.json();
  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model: 'gpt-4o-mini', stream: true, messages }),
  });
  return new Response(upstream.body, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}
```

> 💡 **Never call provider APIs directly from the browser** — proxy through a route handler so your API key stays on the server. The full example lives in [`examples/`](./examples).

---

## 📚 API Reference

### `useLLMStream(options)`

Stream text from any LLM endpoint. Handles SSE framing (`data: {...}`), incremental decoding, provider parsing, cancellation, and the full lifecycle.

**Options**

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `url` | `string` | — | Endpoint to stream from (relative URLs OK). |
| `method` | `'GET' \| 'POST' \| 'PUT' \| 'PATCH'` | `'POST'` | HTTP method. |
| `headers` | `Record<string,string>` | — | Extra headers (`Content-Type: application/json` added for object bodies). |
| `body` | `TBody` | — | Request body. Objects are auto-JSON-stringified. |
| `provider` | `'openai' \| 'anthropic' \| 'google' \| 'auto' \| 'text'` | `'auto'` | Selects a built-in parser. |
| `parser` | `(data: string) => string \| null` | — | Custom parser (overrides `provider`). |
| `autoStart` | `boolean` | `false` | Start streaming on mount. |
| `onToken` | `(token, accumulated) => void` | — | Fires per token. |
| `onComplete` | `(fullResponse) => void` | — | Fires on clean completion. |
| `onError` | `(error) => void` | — | Fires on failure. |
| `onAbort` | `(partial) => void` | — | Fires when aborted. |
| `timeoutMs` | `number` | `0` | Inactivity timeout (0 = off). |

**Returns**

```ts
{
  streamedText: string;      // live-updating text
  isStreaming: boolean;
  error: Error | null;
  isComplete: boolean;
  fullResponse: string;      // final text at completion
  startStream: () => Promise<void>;
  abortStream: () => void;
  reset: () => void;
}
```

**Custom parsers** — for any non-standard payload:

```tsx
useLLMStream({
  url: '/api/chat',
  parser: (data) => {
    if (data === '[DONE]') return null;
    return JSON.parse(data).myField ?? null; // return text, or null to skip
  },
});
```

The named parsers are exported too: `openaiParser`, `anthropicParser`, `googleParser`, `autoParser`, `textParser`.

---

### `useTypewriter(text, options)`

Animate any (streaming or static) string character-by-character. Driven by `requestAnimationFrame`, so it's smooth and frame-rate independent even at high speeds.

**Options**

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `speed` | `number` | `20` | ms per character (0 = instant). |
| `delay` | `number` | `0` | ms before typing starts. |
| `cursor` | `boolean \| string \| ReactNode` | `false` | `true` → `▋`, or supply your own. |
| `cursorBlinkRate` | `number` | `530` | ms per blink (0 = solid). |
| `skipOnComplete` | `boolean` | `true` | Allow `skip()` to reveal instantly. |
| `enabled` | `boolean` | `true` | Pause/resume without losing position. |
| `respectReducedMotion` | `boolean` | `true` | Reveal instantly for reduced-motion users. |
| `onComplete` | `() => void` | — | Fires once fully revealed. |

**Returns**

```ts
{
  displayedText: string;
  isTyping: boolean;
  isComplete: boolean;
  cursor: ReactNode;         // blink-aware, render directly
  cursorVisible: boolean;
  skip: () => void;
  restart: () => void;
  progress: number;          // 0 → 1
}
```

**Custom cursor** — pass any node:

```tsx
const { displayedText, cursor } = useTypewriter(text, {
  cursor: <span className="animate-pulse text-blue-500">●</span>,
});
```

---

### `useTokenCounter(options)`

Approximate token counts and USD cost — memoized, instant, dependency-free. Great for a live meter next to a chat input.

```tsx
const { promptTokens, completionTokens, totalTokens, estimatedCost, pricing } =
  useTokenCounter({ model: 'claude-3.5-sonnet', prompt, completion });
```

**Built-in pricing** (USD per 1M tokens) covers `gpt-4o`, `gpt-4o-mini`, `gpt-4-turbo`, `gpt-3.5-turbo`, `o1`, `o1-mini`, `claude-3.5-sonnet`, `claude-3.5-haiku`, `claude-3-opus`, `claude-3-haiku`, `gemini-1.5-pro`, `gemini-1.5-flash`, `gemini-2.0-flash`, `llama-3.1-70b`, `llama-3.1-8b`, `mixtral-8x7b`, and more. Override any model with `pricing: { input, output }`.

> Counts are heuristic approximations (no tokenizer download). Use for previews, not billing.

---

### `usePromptTemplate(options)`

`{{variable}}` templating with system prompts, few-shot examples, presets, and optional Zod validation.

```tsx
const { messages, prompt, setVariables, variableNames } = usePromptTemplate({
  template: 'summarization',            // or an inline definition
  variables: { text: article, length: 'three bullet points' },
});
// messages → ready to POST to any chat completions API
```

**Built-in templates:** `chat`, `summarization`, `json-mode`, `code-review`, `translation`, `extraction`.

**Inline template + Zod validation:**

```tsx
import { z } from 'zod';

const { messages, error } = usePromptTemplate({
  template: {
    system: 'You are a {{tone}} assistant.',
    examples: [{ input: 'hi', output: 'Hello!' }],
    user: 'Reply to: {{message}}',
  },
  variables: { tone: 'friendly', message: 'How are you?' },
  schema: z.object({ tone: z.string(), message: z.string().min(1) }),
});
```

Helpers `interpolate`, `extractVariables`, `renderTemplate`, `resolveTemplate`, and `BUILT_IN_TEMPLATES` are exported for use outside React.

---

## 🆚 Comparison with Vercel AI SDK

| | **llm-typewriter** | **Vercel AI SDK** |
| --- | --- | --- |
| Focus | Streaming **UI/UX** primitives | Full-stack AI framework |
| Typewriter animation | ✅ Built-in, frame-timed | ❌ Roll your own |
| Token / cost meter | ✅ Built-in | ❌ |
| Prompt templating | ✅ Built-in + presets | Partial |
| Backend / providers | Bring your own endpoint | Rich server SDK + providers |
| Runtime dependencies | **0** | Several |
| Bundle size | `< 15kb` gzipped | Larger |
| Best for | Adding a great streaming UI to an existing backend | Building the whole AI pipeline |

They're complementary — use the AI SDK on the server and `llm-typewriter` for a delightful client experience if you like.

---

## 🧪 Development

```bash
npm install
npm run dev        # tsup watch build
npm run test       # vitest
npm run typecheck  # tsc --noEmit
npm run build      # ESM + CJS + d.ts
```

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork and create a feature branch.
2. Add tests for your change (`npm test`).
3. Ensure `npm run typecheck` and `npm run build` pass.
4. Open a PR with a clear description.

Found a bug or have an idea? [Open an issue](https://github.com/muhammad-suleman-ms/llm-typewriter/issues).

## 📄 License

[MIT](./LICENSE) © llm-typewriter contributors
