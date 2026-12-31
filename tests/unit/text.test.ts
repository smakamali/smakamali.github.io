import { expect, it } from 'vitest';
import { bold, esc } from '../../src/lib/text';

it('escapes markup and turns ** into strong', () => {
  expect(esc('<b>&"')).toBe('&lt;b&gt;&amp;&quot;');
  expect(bold('a **b & c** <i>')).toBe('a <strong>b &amp; c</strong> &lt;i&gt;');
});
