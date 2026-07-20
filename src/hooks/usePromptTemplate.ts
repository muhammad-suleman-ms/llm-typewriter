/**
 * {@link usePromptTemplate} — a small but capable prompt templating hook with
 * `{{variables}}`, system prompts, few-shot examples, built-in templates, and
 * optional Zod validation.
 *
 * @packageDocumentation
 */

import { useCallback, useMemo, useState } from 'react';
import type {
  PromptMessage,
  TemplateVariables,
  UsePromptTemplateOptions,
  UsePromptTemplateReturn,
} from '../types';
import {
  extractVariables,
  renderTemplate,
  resolveTemplate,
} from '../utils/promptUtils';

/**
 * Build chat messages from a template and a set of variables.
 *
 * Accepts either a built-in template name (e.g. `'summarization'`) or an
 * inline definition. Tracks variable state so a form can drive the prompt,
 * and re-renders `messages` reactively as variables change.
 *
 * @param options - See {@link UsePromptTemplateOptions}.
 * @returns Rendered messages plus variable state and controls.
 *
 * @example
 * ```tsx
 * const { messages, setVariables } = usePromptTemplate({
 *   template: 'translation',
 *   variables: { targetLanguage: 'French', text: 'Hello' },
 * });
 * // messages → [{ role: 'system', ... }, { role: 'user', content: 'Translate ...' }]
 * ```
 */
export function usePromptTemplate(
  options: UsePromptTemplateOptions,
): UsePromptTemplateReturn {
  const { template, variables: initialVariables = {}, schema, strict = true } =
    options;

  const [variables, setVariablesState] =
    useState<TemplateVariables>(initialVariables);
  const [error, setError] = useState<Error | null>(null);

  // Resolve the definition once per template identity.
  const definition = useMemo(() => {
    try {
      return resolveTemplate(template);
    } catch (err) {
      // Surface resolution errors but keep the hook functional.
      const normalized = err instanceof Error ? err : new Error(String(err));
      setError(normalized);
      return { user: '' };
    }
  }, [template]);

  const variableNames = useMemo(() => {
    const names = new Set<string>();
    if (definition.system) extractVariables(definition.system).forEach((n) => names.add(n));
    extractVariables(definition.user).forEach((n) => names.add(n));
    for (const example of definition.examples ?? []) {
      extractVariables(example.input).forEach((n) => names.add(n));
      extractVariables(example.output).forEach((n) => names.add(n));
    }
    return [...names];
  }, [definition]);

  /**
   * Render with a specific variable set. Runs optional Zod validation first
   * and records any error rather than throwing during render.
   */
  const render = useCallback(
    (override?: TemplateVariables): PromptMessage[] => {
      const values = override ? { ...variables, ...override } : variables;
      try {
        if (schema) schema.parse(values);
        const messages = renderTemplate(definition, values, strict);
        setError(null);
        return messages;
      } catch (err) {
        const normalized = err instanceof Error ? err : new Error(String(err));
        setError(normalized);
        return [];
      }
    },
    [definition, schema, strict, variables],
  );

  const messages = useMemo(() => render(), [render]);

  const prompt = useMemo(() => {
    const userMessage = [...messages].reverse().find((m) => m.role === 'user');
    return userMessage?.content ?? '';
  }, [messages]);

  const setVariables = useCallback((next: Partial<TemplateVariables>) => {
    setVariablesState((prev) => ({ ...prev, ...next }) as TemplateVariables);
  }, []);

  return {
    messages,
    prompt,
    variableNames,
    variables,
    setVariables,
    render,
    error,
  };
}
