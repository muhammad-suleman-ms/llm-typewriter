/**
 * Example: a Next.js App Router route handler that proxies OpenAI's streaming
 * chat completions to the browser. Place at `app/api/chat/route.ts`.
 *
 * The client's `useLLMStream({ url: '/api/chat', provider: 'openai' })` consumes
 * the SSE stream this returns verbatim.
 *
 * This file is illustrative and is NOT part of the published bundle.
 */

// export const runtime = 'edge'; // optional: run on the Edge runtime

export async function POST(request: Request): Promise<Response> {
  const { messages } = (await request.json()) as {
    messages: Array<{ role: string; content: string }>;
  };

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      stream: true,
      messages,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    return new Response('Upstream error', { status: 502 });
  }

  // Pipe the raw SSE stream straight through to the client.
  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
