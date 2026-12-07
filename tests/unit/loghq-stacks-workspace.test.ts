import { describe, expect, it } from 'bun:test'
import { dirname, relative } from 'node:path'

// @loghq/stacks lives in this repo as the packages/stacks workspace, and the
// framework's @stacksjs/logging depends on the published @loghq/stacks too.
// Today their versions differ, so the framework keeps its own nested copy
// from npm. If a framework bump ever asks for a range the workspace version
// satisfies, bun dedupes the framework onto packages/stacks, whose dist/ is
// gitignored and never built on the box: the logging transport would fail to
// load in production. This catches that bump in CI instead.
describe('@loghq/stacks workspace', () => {
  it('is not what the framework logger loads', () => {
    const logging = dirname(Bun.resolveSync('@stacksjs/logging/package.json', process.cwd()))
    const loaded = Bun.resolveSync('@loghq/stacks/package.json', logging)
    expect(relative(process.cwd(), loaded)).not.toMatch(/^packages\//)
  })
})
