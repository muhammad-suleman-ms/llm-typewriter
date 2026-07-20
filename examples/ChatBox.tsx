/**
 * Example: a minimal streaming chat box wired to a Next.js App Router route
 * handler (or any SSE endpoint). Drop this into a Client Component.
 *
 * ```tsx
 * 'use client';
 * import { ChatBox } from 'llm-typewriter/examples/ChatBox';
 * ```
 *
 * This file is illustrative and is NOT part of the published bundle.
 */

'use client';

import { useState } from 'react';
import {
  useLLMStream,
  useTypewriter,
  useTokenCounter,
} from '../src';

export function ChatBox() {
  const [input, setInput] = useState('Explain quantum entanglement simply.');

  // 1. Stream raw tokens from your backend.
  const { streamedText, isStreaming, error, startStream, abortStream, reset } =
    useLLMStream({
      url: '/api/chat',
      provider: 'openai',
      body: { messages: [{ role: 'user', content: input }] },
    });

  // 2. Animate the streamed text with a blinking cursor.
  const { displayedText, cursor, skip, isComplete } = useTypewriter(
    streamedText,
    { speed: 16, cursor: true },
  );

  // 3. Show a live cost estimate.
  const { totalTokens, estimatedCost } = useTokenCounter({
    model: 'gpt-4o',
    prompt: input,
    completion: streamedText,
  });

  return (
    <div style={{ maxWidth: 640, margin: '2rem auto', fontFamily: 'system-ui' }}>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={3}
        style={{ width: '100%', padding: 12, borderRadius: 8 }}
      />

      <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
        <button onClick={() => startStream()} disabled={isStreaming}>
          {isStreaming ? 'Streaming…' : 'Send'}
        </button>
        <button onClick={abortStream} disabled={!isStreaming}>
          Stop
        </button>
        <button onClick={reset}>Reset</button>
      </div>

      <p
        onClick={skip}
        style={{
          minHeight: 80,
          padding: 16,
          background: '#0b0b0f',
          color: '#e6e6e6',
          borderRadius: 8,
          whiteSpace: 'pre-wrap',
          cursor: isComplete ? 'default' : 'pointer',
        }}
        title={isComplete ? undefined : 'Click to reveal instantly'}
      >
        {displayedText}
        {cursor}
      </p>

      {error && <p style={{ color: 'crimson' }}>Error: {error.message}</p>}

      <small style={{ color: '#888' }}>
        ~{totalTokens} tokens · est. ${estimatedCost.toFixed(5)}
      </small>
    </div>
  );
}
