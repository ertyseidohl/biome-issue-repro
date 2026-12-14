// Generates a project whose node_modules contains many directories:
// P fake packages, each with D sub-directories holding one small .d.ts file.
// Usage: node generate.js [P=300] [D=100]
const fs = require('node:fs');

const [P = 300, D = 100] = process.argv.slice(2).map(Number);
const write = (path, text) => fs.writeFileSync(path, text);
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

fs.rmSync('src', { recursive: true, force: true });
fs.rmSync('node_modules', { recursive: true, force: true });
fs.mkdirSync('src');

for (let p = 0; p < P; p++) {
  const dir = `node_modules/dep${p}`;
  fs.mkdirSync(dir, { recursive: true });
  write(`${dir}/package.json`, json({ name: `dep${p}`, version: '1.0.0', types: 'index.d.ts' }));
  write(`${dir}/index.d.ts`, `export declare function dep${p}(id: number): Promise<number>;\n`);
  for (let d = 0; d < D; d++) {
    fs.mkdirSync(`${dir}/d${d}`);
    write(`${dir}/d${d}/index.d.ts`, `export declare const value${d}: number;\n`);
  }
}

write(
  'src/index.ts',
  `import { dep0 } from 'dep0';

export function run() {
  dep0(1);
}
`,
);
console.log(`wrote ${P} packages with ${P * D} sub-directories to node_modules/`);
