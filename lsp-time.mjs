// Times how long the Biome language server takes to report the expected
// noFloatingPromises diagnostic for src/index.ts.
// Usage: node lsp-time.mjs <version | path/to/biome>   e.g. node lsp-time.mjs 2.6.10
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const target = process.argv[2];
if (!target) {
  console.error('usage: node lsp-time.mjs <version | path/to/biome>');
  process.exit(1);
}
const [command, args] = target.includes('/')
  ? [target, []]
  : ['npx', ['--yes', `@biomejs/biome@${target}`]];
const server = spawn(command, [...args, 'lsp-proxy', '--stdio'], {
  stdio: ['pipe', 'pipe', 'inherit'],
});
server.on('exit', (code) => {
  console.error(`language server exited early (code ${code})`);
  process.exit(1);
});

const send = (message) => {
  const body = JSON.stringify({ jsonrpc: '2.0', ...message });
  server.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};

const root = pathToFileURL(process.cwd()).href;
const file = resolve('src/index.ts');
const fileUri = pathToFileURL(file).href;
let opened = 0;

function onMessage(message) {
  if (message.id === 1 && !message.method) {
    send({ method: 'initialized', params: {} });
    send({
      method: 'textDocument/didOpen',
      params: {
        textDocument: { uri: fileUri, languageId: 'typescript', version: 1, text: readFileSync(file, 'utf8') },
      },
    });
    opened = Date.now();
  } else if (message.id !== undefined && message.method) {
    const result = message.method === 'workspace/configuration' ? message.params.items.map(() => null) : null;
    send({ id: message.id, result });
  } else if (message.method === 'textDocument/publishDiagnostics' && message.params.diagnostics.length > 0) {
    const seconds = ((Date.now() - opened) / 1000).toFixed(1);
    console.log(`${target}: ${message.params.diagnostics[0].code} reported after ${seconds}s`);
    server.removeAllListeners('exit');
    send({ id: 2, method: 'shutdown', params: null });
  } else if (message.id === 2) {
    send({ method: 'exit' });
    setTimeout(() => process.exit(0), 500);
  }
}

let buffer = Buffer.alloc(0);
server.stdout.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd < 0) return;
    const length = Number(/Content-Length: (\d+)/.exec(buffer.subarray(0, headerEnd).toString())[1]);
    if (buffer.length < headerEnd + 4 + length) return;
    onMessage(JSON.parse(buffer.subarray(headerEnd + 4, headerEnd + 4 + length).toString()));
    buffer = buffer.subarray(headerEnd + 4 + length);
  }
});

send({
  id: 1,
  method: 'initialize',
  params: {
    processId: process.pid,
    rootUri: root,
    workspaceFolders: [{ uri: root, name: 'small-repro' }],
    capabilities: { workspace: { configuration: true, workspaceFolders: true } },
  },
});
