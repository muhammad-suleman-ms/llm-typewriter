import { describe, it, expect } from 'vitest';
import {
  estimateTokens,
  estimateCost,
  getModelPricing,
  MODEL_PRICING,
  DEFAULT_PRICING,
} from '../src/utils/tokenUtils';

describe('estimateTokens', () => {
  it('returns 0 for empty input', () => {
    expect(estimateTokens('')).toBe(0);
  });

  it('scales roughly with text length', () => {
    const short = estimateTokens('Hello world');
    const long = estimateTokens('Hello world '.repeat(50));
    expect(long).toBeGreaterThan(short);
  });

  it('estimates a short sentence within a sensible range', () => {
    const tokens = estimateTokens('The quick brown fox jumps over the lazy dog.');
    expect(tokens).toBeGreaterThan(5);
    expect(tokens).toBeLessThan(20);
  });
});

describe('getModelPricing', () => {
  it('returns known pricing for a listed model', () => {
    expect(getModelPricing('gpt-4o')).toEqual(MODEL_PRICING['gpt-4o']);
  });

  it('falls back to default pricing for unknown models', () => {
    expect(getModelPricing('some-future-model')).toEqual(DEFAULT_PRICING);
  });
});

describe('estimateCost', () => {
  it('prices input and output tokens separately', () => {
    const cost = estimateCost(1_000_000, 1_000_000, { input: 2, output: 8 });
    expect(cost).toBeCloseTo(10, 6);
  });

  it('returns 0 for zero tokens', () => {
    expect(estimateCost(0, 0, getModelPricing('gpt-4o'))).toBe(0);
  });
});
