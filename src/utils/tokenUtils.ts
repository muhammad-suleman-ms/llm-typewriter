/**
 * Token estimation and pricing utilities.
 *
 * These are *approximations*. For exact counts you'd run the provider's
 * tokenizer (e.g. `tiktoke n` / the Anthropic tokenizer), but those pull in
 * heavy WASM/data payloads. This module trades a few percent of accuracy for
 * zero dependencies and a tiny footprint — ideal for live cost previews.
 *
 * @packageDocumentation
 */

import type { ModelName, ModelPricing } from '../types';

/**
 * Built-in pricing table, in USD per 1 million tokens.
 *
 * Figures are list prices as published by each provider and are intended as a
 * convenience default — always confirm against the provider's current pricing
 * for billing-critical use. Override per call via the `pricing` option.
 */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  // OpenAI
  'gpt-4o': { input: 2.5, output: 10 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4-turbo': { input: 10, output: 30 },
  'gpt-3.5-turbo': { input: 0.5, output: 1.5 },
  o1: { input: 15, output: 60 },
  'o1-mini': { input: 3, output: 12 },

  // Anthropic
  'claude-3.5-sonnet': { input: 3, output: 15 },
  'claude-3.5-haiku': { input: 0.8, output: 4 },
  'claude-3-opus': { input: 15, output: 75 },
  'claude-3-haiku': { input: 0.25, output: 1.25 },

  // Google
  'gemini-1.5-pro': { input: 1.25, output: 5 },
  'gemini-1.5-flash': { input: 0.075, output: 0.3 },
  'gemini-2.0-flash': { input: 0.1, output: 0.4 },

  // Groq (Llama / Mixtral)
  'llama-3.1-70b': { input: 0.59, output: 0.79 },
  'llama-3.1-8b': { input: 0.05, output: 0.08 },
  'mixtral-8x7b': { input: 0.24, output: 0.24 },
};

/** Fallback pricing when a model isn't in {@link MODEL_PRICING}. */
export const DEFAULT_PRICING: ModelPricing = { input: 0.5, output: 1.5 };

/**
 * Resolve pricing for a model name, falling back to {@link DEFAULT_PRICING}.
 *
 * @param model - A known {@link ModelName} or arbitrary string.
 * @returns The matching {@link ModelPricing}.
 */
export function getModelPricing(model: ModelName): ModelPricing {
  return MODEL_PRICING[model] ?? DEFAULT_PRICING;
}

/**
 * Estimate the number of tokens in a piece of text.
 *
 * Uses a hybrid heuristic that blends character count (~4 chars/token for
 * English) with word count, which tracks real BPE tokenizers meaningfully
 * better than a naive `length / 4` across mixed content, code, and CJK text.
 *
 * @param text - The text to estimate.
 * @returns A non-negative integer token estimate.
 *
 * @example
 * ```ts
 * estimateTokens('Hello, world!'); // ~4
 * ```
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;

  const charCount = text.length;
  // Words (whitespace-delimited runs) approximate BPE merges of common words.
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  // CJK characters are roughly one token each — count them explicitly since
  // they defeat the whitespace heuristic.
  const cjkCount = (text.match(/[　-鿿가-힯]/g) ?? []).length;

  // Blend the char-based (chars / 4) and word-based (~1.3 tokens/word)
  // estimates, then add CJK characters which the blend under-counts.
  const charEstimate = charCount / 4;
  const wordEstimate = wordCount * 1.3;
  const blended = (charEstimate + wordEstimate) / 2 + cjkCount * 0.7;

  return Math.max(1, Math.round(blended));
}

/**
 * Compute the estimated USD cost of a prompt/completion pair.
 *
 * @param promptTokens - Estimated input tokens.
 * @param completionTokens - Estimated output tokens.
 * @param pricing - Pricing in USD per 1M tokens.
 * @returns Estimated cost in USD.
 */
export function estimateCost(
  promptTokens: number,
  completionTokens: number,
  pricing: ModelPricing,
): number {
  const inputCost = (promptTokens / 1_000_000) * pricing.input;
  const outputCost = (completionTokens / 1_000_000) * pricing.output;
  return inputCost + outputCost;
}
