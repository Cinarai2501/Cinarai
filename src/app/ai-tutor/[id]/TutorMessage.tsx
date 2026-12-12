'use client';

import { createElement, type ReactElement } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';

export function normalizeTutorMath(content: string): string {
  const normalizedEscapes = content
    .replace(/\\{2,}n/g, '\n')
    .replace(/(\\+)(\(|\)|\[|\])/g, (_match, _slashes: string, delimiter: string) => `\\${delimiter}`);

  return normalizedEscapes
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, expression: string) => `$$\n${expression.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, expression: string) => `$${expression}$`)
    .replace(/\$\$([\s\S]*?)\$\$/g, (_match, expression: string) => `\n\n$$\n${expression.trim()}\n$$\n\n`);
}

interface TutorMessageProps {
  content: string;
  compact?: boolean;
}

export default function TutorMessage({ content, compact = false }: TutorMessageProps): ReactElement {
  return createElement(
    ReactMarkdown,
    {
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { throwOnError: false, strict: 'ignore' }]],
      components: {
        p: ({ children }) => createElement('p', { className: compact ? 'm-0' : 'my-2 first:mt-0 last:mb-0' }, children),
        ul: ({ children }) => createElement('ul', { className: 'my-2 list-disc space-y-1 pl-5' }, children),
        ol: ({ children }) => createElement('ol', { className: 'my-2 list-decimal space-y-1 pl-5' }, children),
      },
    },
    normalizeTutorMath(content),
  );
}
