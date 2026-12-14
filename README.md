# small-repro

Minimal reproduction of a Biome language server slowdown introduced in 2.6.9.

With a type-aware rule enabled (`noFloatingPromises`, `noMisusedPromises`), the
language server's initial project scan takes time that grows with the square of
the number of directories under `node_modules`. Version 2.6.8 is not affected,
and neither is the CLI on any version.

## Setup

Requires Node.js. Nothing is installed from the registry.

```sh
node generate.js            # 300 fake packages x 100 sub-directories each
```

`generate.js` deletes and rewrites `node_modules/` and `src/`. **Do not run
`npm install` here**: `dep0` in `package.json` refers to the generated fake
package.

## Reproduce

`lsp-time.mjs` starts `biome lsp-proxy`, opens `src/index.ts`, and prints how
long the server takes to report the `noFloatingPromises` error in that file.
Pass a version (fetched with `npx`) or a path to a `biome` binary.

```sh
node lsp-time.mjs 2.6.8
node lsp-time.mjs 2.6.10
```

Results on an Apple Silicon Mac, with the default 30,000 sub-directories:

| Biome version | Time to the diagnostic |
| ------------- | ---------------------- |
| 2.6.8         | 0.6 s                  |
| 2.6.9         | 101 s                  |
| 2.6.10        | 50 s                   |
| 2.6.11        | 52 s                   |

Close any editor that has this folder open first, so the script does not attach
to a Biome daemon that has already finished scanning.

## Scaling

The directory count is `packages x sub-directories`, set by the two arguments
to `generate.js`:

```sh
node generate.js 100 100    # 10,000 sub-directories
```

| Sub-directories | 2.6.8 | 2.6.10 |
| --------------- | ----- | ------ |
| 10,000          | 0.2 s | 5.9 s  |
| 30,000          | 0.6 s | 50 s   |

Three times the directories costs about eight times the time on 2.6.10. Larger
trees get slow quickly: by this trend, 100,000 sub-directories would take
roughly ten minutes (not measured).

The fake packages are never imported, apart from `dep0`. They only need to
exist on disk.

## The CLI is not affected

```sh
npx @biomejs/biome@2.6.10 lint .
```

This finishes in about half a second and reports the same single
`noFloatingPromises` error in `src/index.ts`, which confirms that Biome resolves
types from the generated `node_modules/dep0`.

## AI Disclosure

Much of the code in this repo was created by Claude (Fable 5.2). It was all human-reviewed. 
