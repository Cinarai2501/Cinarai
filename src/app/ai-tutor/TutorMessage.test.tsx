import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TutorMessage, { normalizeTutorMath } from './[id]/TutorMessage';

function renderMessage(content: string): string {
  return renderToStaticMarkup(createElement(TutorMessage, { content }));
}

test('renders inline and display LaTeX as KaTeX', () => {
  const inline = renderMessage(String.raw`Rumus luas segitiga adalah \( L = \frac{1}{2} \times alas \times tinggi \).`);
  const display = renderMessage(String.raw`\[
    L = \frac{1}{2} \times 6 \times 4 = 12\text{ cm}^2
  \]`);
  const dollarDisplay = renderMessage(String.raw`$$ L = \frac{1}{2} \times 6 \times 4 = 12\text{ cm}^2 $$`);

  assert.match(inline, /class="katex"/);
  assert.match(inline, /<mfrac>/);
  assert.match(display, /class="katex-display"/);
  assert.match(display, /<mfrac>/);
  assert.match(display, /<msup>/);
  assert.match(display, /cm/);
  assert.match(dollarDisplay, /class="katex-display"/);
  assert.match(dollarDisplay, /<mfrac>/);
  assert.match(dollarDisplay, /<msup>/);
});

test('renders the reported inline formulas and mixed Indonesian and English text', () => {
  const markup = renderMessage([
    String.raw`Luas segitiga: \( \text{Luas} = \frac{1}{2} \times \text{alas} \times \text{tinggi} \).`,
    String.raw`The area is \( \frac{1}{2} \times 4 \times 3 = 6 \text{ cm}^2 \).`,
  ].join('\n'));
  const visibleMarkup = markup.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');

  assert.equal((markup.match(/class="katex"/g) ?? []).length, 2);
  assert.match(markup, /<mfrac>/);
  assert.match(markup, /<msup>/);
  assert.doesNotMatch(visibleMarkup, /\\text\{|\\frac/);
  assert.match(markup, /Luas segitiga:/);
  assert.match(markup, /The area is/);
});

test('preserves ordinary text and re-renders completed streamed or stored messages', () => {
  const plainText = renderMessage('Jawaban biasa tanpa rumus.');
  const streamedAnswer = renderMessage(String.raw`Hitung: \( \sqrt{16} = 4 \).`);
  const storedAnswer = renderMessage(String.raw`Hasilnya adalah $$x_1 + x_2 = 10$$.`);

  assert.match(plainText, /Jawaban biasa tanpa rumus\./);
  assert.doesNotMatch(plainText, /class="katex/);
  assert.match(streamedAnswer, /class="katex"/);
  assert.match(streamedAnswer, /<msqrt>/);
  assert.match(storedAnswer, /class="katex-display"/);
  assert.match(storedAnswer, /<msub>/);
  assert.doesNotMatch(storedAnswer, /\$\$/);
});

test('supports dollar math, escaped delimiters, newlines, and regular Markdown', () => {
  const escaped = String.raw`Langkah pertama:\\nGunakan \\( \sqrt{16} = 4 \\).`;
  const markup = renderMessage(`**Rumus:** ${String.raw`$a^2 + b^2$`}\n\n- Pecahan\n- Perkalian\n\n${escaped}`);

  assert.match(markup, /<strong>Rumus:<\/strong>/);
  assert.match(markup, /<ul class="my-2 list-disc/);
  assert.equal((markup.match(/class="katex"/g) ?? []).length, 2);
  assert.match(markup, /Langkah pertama:/);
  assert.match(markup, /<msqrt>/);
  assert.doesNotMatch(markup, /\\\\n/);
  assert.match(normalizeTutorMath(String.raw`baris satu\\nbaris dua`), /baris satu\nbaris dua/);
});

test('keeps invalid math from breaking the message', () => {
  const markup = renderMessage(String.raw`Rumus: \( \invalidcommand{x} \)`);

  assert.match(markup, /class="katex"/);
  assert.match(markup, /mathcolor="#cc0000"/);
});
