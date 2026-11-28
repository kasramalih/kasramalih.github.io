// Kramdown and Pandoc put the fenced language on different elements.
const equations = document.querySelectorAll(
  '.post-body code.language-math, .post-body .language-math code, .post-body pre.math > code'
);
for (const code of equations) {
  const block = code.closest('.highlighter-rouge') || code.closest('pre');
  if (!block) continue;

  const equation = document.createElement('div');
  equation.className = 'post-equation';
  try {
    katex.render(code.textContent.trim(), equation, { displayMode: true, output: 'mathml' });
    block.replaceWith(equation);
  } catch (error) {
    console.error('Could not typeset equation', error);
  }
}
