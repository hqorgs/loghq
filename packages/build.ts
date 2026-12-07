/**
 * Builds one SDK package the way Stacks builds its own: `transpilePackage`
 * strips types from every `src` module 1:1 into `dist/` and emits each
 * `.d.ts` with dtsx. Run from a package directory: `bun ../build.ts`.
 *
 * Not tsup: its declaration build needs the TypeScript compiler API, which
 * the native TypeScript 7 this app runs on does not have.
 */
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { intro, outro, transpilePackage } from '@stacksjs/build'

const dir = process.cwd()
const pkg = await Bun.file(`${dir}/package.json`).json()
const pkgName: string = pkg.name
// Everything the consumer installs stays a bare import, plus Nuxt's `#app`
// and `#imports`: virtual modules only the consumer's Nuxt build can resolve.
const external = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
  'nitropack/runtime',
  '#*',
]
const { startTime } = await intro({ dir, pkgName })
await rm(`${dir}/dist`, { recursive: true, force: true })
await transpilePackage({ dir, pkgName, external })
await outro({ dir, pkgName, startTime, result: { errors: [], warnings: [] } })
// The build leaves a tsconfig.json in dist/. It is build input, not
// something a consumer should receive, and `files: ["dist"]` would ship it.
await rm(`${dir}/dist/tsconfig.json`, { force: true })

// src/types.ts derives SDK_VERSION from `import { version } from
// '../package.json'` so the reported version cannot drift from the published
// one (0.2.1 shipped calling itself 0.2.0). The old bundled build inlined
// that import; a 1:1 transpile keeps it, and a bare JSON import fails under
// Node's ESM loader. Inline it here, and refuse to ship any other JSON import.
//
// The transpile also keeps relative imports extensionless (`./client`). Bun
// and bundlers resolve those; Node's ESM loader does not, so give each one
// the `.js` (or `/index.js`) it resolves to on disk.
const jsonImport = /import\s*\{\s*version\s*\}\s*from\s*["']\.\.\/package\.json["']\s*;?/g
const relative = /((?:from|import)\s*\(?\s*)(["'])(\.\.?\/[^"']*)\2/g
for (const file of new Bun.Glob('**/*.js').scanSync(`${dir}/dist`)) {
  const path = `${dir}/dist/${file}`
  const here = dirname(path)
  const code = await Bun.file(path).text()
  const inlined = code
    .replace(jsonImport, `const version=${JSON.stringify(pkg.version)};`)
    .replace(relative, (match, lead: string, quote: string, spec: string) => {
      if (/\.(?:m?js|json)$/.test(spec))
        return match
      if (existsSync(resolve(here, `${spec}.js`)))
        return `${lead}${quote}${spec}.js${quote}`
      if (existsSync(resolve(here, spec, 'index.js')))
        return `${lead}${quote}${spec}/index.js${quote}`
      throw new Error(`${pkgName}: dist/${file} imports ${spec}, which is not in dist/`)
    })
  if (/from\s*["'][^"']*\.json["']/.test(inlined))
    throw new Error(`${pkgName}: dist/${file} still imports a JSON file`)
  if (inlined !== code)
    await Bun.write(path, inlined)
}
