/**
 * Test Setup
 *
 * Runs before every test file. Sets environment variables that must
 * be present before any @stacksjs/* packages are evaluated, then
 * initialises the test environment.
 */

// Env vars that config reads at module-evaluation time
if (!Bun.env.STRIPE_SECRET_KEY)
  Bun.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_testing'

// The framework's two-factor sign-in signs its challenge with APP_KEY and
// refuses to run without one. A developer machine has it in .env; CI has no
// .env, so the suite brings a fixed test key of its own.
if (!Bun.env.APP_KEY)
  Bun.env.APP_KEY = 'base64:dGVzdC1rZXktZm9yLWxvZ2hxLXRlc3RzLW9ubHktMzI='

import { applyRuntimeDirectoryEnv } from '@stacksjs/path'
import { bootTestEnvironment } from '@stacksjs/testing'

// The suite does not go through the preloader, so point stx and ts-cloud at
// `storage/` here too. Without it a test that renders a template or touches a
// cloud helper would write to `.stx` / `.ts-cloud` in the project root.
applyRuntimeDirectoryEnv()

// Test env plus the server's auto-imports, so app code written without
// imports (`new Action(...)`, `route.get(...)`, `User.find(...)`) loads here
// exactly as it does in the running app.
await bootTestEnvironment()
