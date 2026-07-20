/**
 * Prompt templating primitives and the built-in template library.
 *
 * @packageDocumentation
 */

import type {
  BuiltInTemplateName,
  PromptMessage,
  PromptTemplateDefinition,
  TemplateVariables,
} from '../types';

/** Matches `{{ variableName }}` placeholders (whitespace tolerant). */
const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_$.]+)\s*\}\}/g;

/**
 * Extract the unique variable names referenced by a template string.
 *
 * @param template - A string that may contain `{{variable}}` placeholders.
 * @returns Unique variable names in first-seen order.
 *
 * @example
 * ```ts
 * extractVariables('Hi {{name}}, meet {{name}} and {{friend}}');
 * // → ['name', 'friend']
 * ```
 */
export function extractVariables(template: string): string[] {
  const names = new Set<string>();
  for (const match of template.matchAll(VARIABLE_PATTERN)) {
    if (match[1]) names.add(match[1]);
  }
  return [...names];
}

/**
 * Interpolate `{{variables}}` in a template string.
 *
 * @param template - The template containing `{{placeholders}}`.
 * @param variables - Values to substitute. Coerced to strings.
 * @param strict - When `true`, throws on a missing variable; otherwise
 *   missing variables render as an empty string.
 * @returns The interpolated string.
 * @throws {Error} When `strict` is `true` and a referenced variable is absent.
 */
export function interpolate(
  template: string,
  variables: TemplateVariables,
  strict = true,
): string {
  return template.replace(VARIABLE_PATTERN, (_full, rawName: string) => {
    const name = rawName.trim();
    if (name in variables) {
      return String(variables[name]);
    }
    if (strict) {
      throw new Error(
        `[llm-typewriter] Missing template variable "${name}". ` +
          `Provide it via \`variables\`, or set \`strict: false\` to allow blanks.`,
      );
    }
    return '';
  });
}

/**
 * Render a {@link PromptTemplateDefinition} into an array of chat messages.
 *
 * The output order is: system → few-shot examples (as user/assistant pairs)
 * → the final interpolated user message.
 *
 * @param definition - The template to render.
 * @param variables - Values for the template's `{{variables}}`.
 * @param strict - Forwarded to {@link interpolate}.
 * @returns Ordered chat messages.
 */
export function renderTemplate(
  definition: PromptTemplateDefinition,
  variables: TemplateVariables,
  strict = true,
): PromptMessage[] {
  const messages: PromptMessage[] = [];

  if (definition.system) {
    messages.push({
      role: 'system',
      content: interpolate(definition.system, variables, strict),
    });
  }

  for (const example of definition.examples ?? []) {
    messages.push({ role: 'user', content: interpolate(example.input, variables, strict) });
    messages.push({ role: 'assistant', content: interpolate(example.output, variables, strict) });
  }

  messages.push({
    role: 'user',
    content: interpolate(definition.user, variables, strict),
  });

  return messages;
}

/**
 * A curated set of ready-to-use templates covering the most common LLM tasks.
 * Reference them by name from {@link usePromptTemplate}.
 */
export const BUILT_IN_TEMPLATES: Record<
  BuiltInTemplateName,
  PromptTemplateDefinition
> = {
  chat: {
    system:
      'You are a helpful, concise assistant. Answer clearly and only ask for ' +
      'clarification when strictly necessary.',
    user: '{{message}}',
  },

  summarization: {
    system:
      'You are an expert editor. Summarize the user\'s text faithfully, ' +
      'preserving key facts and intent. Do not add information.',
    user:
      'Summarize the following text in {{length}}:\n\n"""\n{{text}}\n"""',
  },

  'json-mode': {
    system:
      'You are a data extraction engine. Respond with valid JSON only — no ' +
      'prose, no markdown code fences. If a field is unknown, use null.',
    user:
      'Extract data from the input below to match this schema:\n' +
      '{{schema}}\n\nInput:\n"""\n{{input}}\n"""',
  },

  'code-review': {
    system:
      'You are a senior software engineer performing a rigorous but ' +
      'constructive code review. Focus on correctness, security, and ' +
      'readability. Cite line numbers where possible.',
    user:
      'Review this {{language}} code and list concrete, actionable ' +
      'improvements:\n\n```{{language}}\n{{code}}\n```',
  },

  translation: {
    system:
      'You are a professional translator. Preserve tone, formatting, and ' +
      'meaning. Output only the translation.',
    user: 'Translate the following text to {{targetLanguage}}:\n\n{{text}}',
  },

  extraction: {
    system:
      'You extract structured entities from unstructured text with high ' +
      'precision. Only extract what is explicitly stated.',
    user:
      'From the text below, extract all {{entityType}}. Return one per ' +
      'line.\n\n"""\n{{text}}\n"""',
  },
};

/**
 * Resolve a template that may be referenced by name or supplied inline.
 *
 * @param template - A built-in template name or an inline definition.
 * @returns The resolved {@link PromptTemplateDefinition}.
 * @throws {Error} When a named template does not exist.
 */
export function resolveTemplate(
  template: BuiltInTemplateName | PromptTemplateDefinition,
): PromptTemplateDefinition {
  if (typeof template === 'string') {
    const found = BUILT_IN_TEMPLATES[template];
    if (!found) {
      const available = Object.keys(BUILT_IN_TEMPLATES).join(', ');
      throw new Error(
        `[llm-typewriter] Unknown built-in template "${template}". ` +
          `Available: ${available}.`,
      );
    }
    return found;
  }
  return template;
}
