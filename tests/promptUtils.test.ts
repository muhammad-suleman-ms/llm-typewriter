import { describe, it, expect } from 'vitest';
import {
  interpolate,
  extractVariables,
  renderTemplate,
  resolveTemplate,
  BUILT_IN_TEMPLATES,
} from '../src/utils/promptUtils';

describe('extractVariables', () => {
  it('finds unique variables in first-seen order', () => {
    expect(extractVariables('Hi {{name}}, meet {{name}} and {{friend}}')).toEqual([
      'name',
      'friend',
    ]);
  });

  it('tolerates whitespace inside braces', () => {
    expect(extractVariables('{{  spaced  }}')).toEqual(['spaced']);
  });
});

describe('interpolate', () => {
  it('substitutes provided variables', () => {
    expect(interpolate('Hello {{name}}', { name: 'Ada' })).toBe('Hello Ada');
  });

  it('coerces non-string values', () => {
    expect(interpolate('{{count}} items', { count: 3 })).toBe('3 items');
  });

  it('throws on missing variables in strict mode', () => {
    expect(() => interpolate('Hi {{name}}', {}, true)).toThrow(/Missing template variable/);
  });

  it('renders blanks for missing variables when not strict', () => {
    expect(interpolate('Hi {{name}}!', {}, false)).toBe('Hi !');
  });
});

describe('renderTemplate', () => {
  it('orders system, examples, then user', () => {
    const messages = renderTemplate(
      {
        system: 'You are {{persona}}.',
        examples: [{ input: 'ping', output: 'pong' }],
        user: 'Say {{word}}',
      },
      { persona: 'a bot', word: 'hi' },
    );
    expect(messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(messages[0]?.content).toBe('You are a bot.');
    expect(messages[3]?.content).toBe('Say hi');
  });
});

describe('resolveTemplate', () => {
  it('resolves built-in templates by name', () => {
    expect(resolveTemplate('translation')).toBe(BUILT_IN_TEMPLATES.translation);
  });

  it('passes inline definitions through', () => {
    const inline = { user: '{{x}}' };
    expect(resolveTemplate(inline)).toBe(inline);
  });

  it('throws a helpful error for unknown names', () => {
    // @ts-expect-error — intentionally invalid name
    expect(() => resolveTemplate('nope')).toThrow(/Unknown built-in template/);
  });
});
