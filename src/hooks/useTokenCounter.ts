/**
 * {@link useTokenCounter} — live, dependency-free token & cost estimation for
 * prompts and completions across popular models.
 *
 * @packageDocumentation
 */

import { useMemo } from 'react';
import type {
  TokenCountResult,
  UseTokenCounterOptions,
} from '../types';
import {
  estimateCost,
  estimateTokens,
  getModelPricing,
} from '../utils/tokenUtils';

/**
 * Estimate token counts and USD cost for a prompt/completion pair.
 *
 * The result is memoized on its inputs, so it's cheap to call on every render
 * (e.g. to show a live cost preview beside a chat input). Counts are
 * approximate — see {@link estimateTokens}.
 *
 * @param options - See {@link UseTokenCounterOptions}.
 * @returns Token counts, resolved pricing, and estimated cost.
 *
 * @example
 * ```tsx
 * const { totalTokens, estimatedCost } = useTokenCounter({
 *   model: 'gpt-4o',
 *   prompt: userInput,
 *   completion: assistantReply,
 * });
 * return <span>{totalTokens} tokens · ${estimatedCost.toFixed(4)}</span>;
 * ```
 */
export function useTokenCounter(
  options: UseTokenCounterOptions = {},
): TokenCountResult {
  const {
    model = 'gpt-4o-mini',
    prompt = '',
    completion = '',
    pricing,
  } = options;

  return useMemo<TokenCountResult>(() => {
    const resolvedPricing = pricing ?? getModelPricing(model);
    const promptTokens = estimateTokens(prompt);
    const completionTokens = estimateTokens(completion);
    const totalTokens = promptTokens + completionTokens;
    const cost = estimateCost(promptTokens, completionTokens, resolvedPricing);

    return {
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCost: cost,
      pricing: resolvedPricing,
    };
  }, [model, prompt, completion, pricing]);
}
