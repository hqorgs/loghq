# LogHQ packages

[`@loghq/stacks`](./stacks) sends a Stacks app's logs to
[LogHQ](https://loghq.org). It lives here, as a workspace of the LogHQ app, and
publishes from this repository. It used to be the separate `loghq-stacks`
repository; 0.3.0 is the first release from here, with the same name and API.

The Laravel and PHP clients are their own repositories:
[`laravel-loghq`](https://github.com/hqorgs/laravel-loghq) and
[`php-loghq`](https://github.com/hqorgs/php-loghq).

## Develop

From the app root:

```sh
bun install
bun run packages:build       # build dist/
bun run packages:test        # build, then run the package's tests
bun run packages:typecheck
```

The package builds with `@stacksjs/build`'s `transpilePackage`, the same way
the framework builds its own packages (`packages/build.ts`). That script also
inlines the package version and adds `.js` to relative imports, so the output
loads under Node as well as Bun.

The framework's own `@stacksjs/logging` depends on the published
`@loghq/stacks`, not on this workspace. `tests/unit/loghq-stacks-workspace.test.ts`
fails if a framework bump ever makes it load this copy, whose `dist/` is not
built in production.

## Release

Set the version in `stacks/package.json`, merge, then push a tag:

```sh
git tag sdk-v0.3.0 && git push origin sdk-v0.3.0
```

`.github/workflows/sdk-release.yml` checks the tag against the package,
builds, tests, publishes to npm and confirms the registry serves it. The app's
own `v*` tags publish nothing.

## License

MIT
