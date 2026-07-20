/**
 * llm-typewriter
 * ==============
 * Beautiful LLM streaming experiences for React.
 *
 * - {@link useLLMStream}     — stream tokens from any LLM endpoint (SSE / ReadableStream)
 * - {@link useTypewriter}    — smooth character-by-character animation with a cursor
 * - {@link useTokenCounter}  — approximate token counts + USD cost estimates
 * - {@link usePromptTemplate}— `{{variable}}` templating with built-in presets
 *
 * Every export is tree-shakable — import only what you use.
 *
 * @packageDocumentation
 */

/* ------------------------------- Hooks ------------------------------------ */
export { useLLMStream } from './hooks/useLLMStream';
export { useTypewriter } from './hooks/useTypewriter';
export { useTokenCounter } from './hooks/useTokenCounter';
export { usePromptTemplate } from './hooks/usePromptTemplate';

/* --------------------------- Provider parsers ----------------------------- */
export {
  openaiParser,
  anthropicParser,
  googleParser,
  autoParser,
  textParser,
} from './hooks/useLLMStream';

/* ------------------------------ Utilities --------------------------------- */
export {
  estimateTokens,
  estimateCost,
  getModelPricing,
  MODEL_PRICING,
  DEFAULT_PRICING,
} from './utils/tokenUtils';

export {
  interpolate,
  extractVariables,
  renderTemplate,
  resolveTemplate,
  BUILT_IN_TEMPLATES,
} from './utils/promptUtils';

/* -------------------------------- Types ----------------------------------- */
export type {
  // useLLMStream
  StreamParser,
  StreamProvider,
  UseLLMStreamOptions,
  UseLLMStreamReturn,
  // useTypewriter
  UseTypewriterOptions,
  UseTypewriterReturn,
  // useTokenCounter
  ModelName,
  ModelPricing,
  UseTokenCounterOptions,
  TokenCountResult,
  // usePromptTemplate
  PromptMessage,
  FewShotExample,
  PromptTemplateDefinition,
  TemplateVariables,
  UsePromptTemplateOptions,
  UsePromptTemplateReturn,
  BuiltInTemplateName,
} from './types';
