import { readFile, writeFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8');
for (const size of [192, 512]) {
  const output = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render();
  if (output.width !== size || output.height !== size) throw new Error('Icon dimension mismatch');
  await writeFile(new URL('../public/icon-' + size + '.png', import.meta.url), output.asPng());
  console.log('Generated ' + size + ' × ' + size + ' app icon from approved SVG direction');
}
