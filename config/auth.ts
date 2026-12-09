import type { AuthConfig } from '@stacksjs/types'
import process from 'node:process'
import { env } from '@stacksjs/env'

/**
 * **Authentication Configuration**
 *
 * This configuration defines all of your authentication options. Because Stacks is fully-typed,
 * you may hover any of the options below and the definitions will be provided. In case
 * you have any questions, feel free to reach out via Discord or GitHub Discussions.
 */
export default {
  enabled: true,

  /**
   * The authentication guard to use for your application.
   */
  default: 'api',

  /**
   * The authentication guards available for your application.
   */
  guards: {
    api: {
      driver: 'token',
      provider: 'users',
    },
  },

  /**
   * The authentication providers available for your application.
   */
  providers: {
    users: {
      driver: 'database',
      table: 'users',
    },
  },

  /**
   * The username field used for authentication.
   */
  username: env.AUTH_USERNAME_FIELD || 'email',

  /**
   * The password field used for authentication.
   */
  password: env.AUTH_PASSWORD_FIELD || 'password',

  /**
   * Access-token expiry in milliseconds (default: 7 days).
   *
   * The lifetime of a token issued WITHOUT the browser session policy below:
   * a read token with no expiry of its own, a magic link, anything the
   * framework mints on a path that has no "keep me signed in" choice to read.
   * Browser sign-in (login, register, the two-factor step) takes its lifetime
   * from `browserSession`, which stamps the `oauth_access_tokens.expires_at`
   * row and the cookie's Max-Age from one number. Nothing extends either
   * afterwards (`getUserFromToken` bumps `updated_at` on every request but
   * leaves `expires_at` alone, then deletes the row once it passes), so a
   * signed-in operator is signed out exactly that long after sign-in
   * regardless of activity.
   */
  tokenExpiry: env.AUTH_TOKEN_EXPIRY || 7 * 24 * 60 * 60 * 1000,

  /**
   * Browser session policy, in milliseconds.
   *
   * The framework's own LoginAction, RegisterAction and
   * VerifyTwoFactorLoginAction issue the session from these two lifetimes:
   * `resolveBrowserSessionPolicy(remember)` picks `rememberedLifetime` when the
   * sign-in form's "Keep me signed in for 30 days" box is checked and
   * `baselineLifetime` otherwise. Registering and social sign-in have no such
   * box, so they land on the baseline week.
   *
   * `rememberedLifetime` is written out because it DEFAULTS TO
   * `baselineLifetime` when omitted: leaving it out would silently turn the
   * 30 days the checkbox promises into 7, with no error and nothing else
   * failing. tests/unit/browser-session.test.ts fails if that ever regresses.
   */
  browserSession: {
    baselineLifetime: 7 * 24 * 60 * 60 * 1000,
    rememberedLifetime: 30 * 24 * 60 * 60 * 1000,

    // No refresh token. This app never handed one to the browser: the cookie
    // is the session, and it ends when its lifetime does. Left at the
    // framework default (true), every sign-in would put a 30 day refresh token
    // in the response body for a session the 7 day baseline was meant to end.
    withRefreshToken: false,

    // Where a plain form post to /logout lands: a full-page navigation that
    // was answered with JSON would show the raw body. Only a request that
    // prefers HTML is redirected. The session store signs out with a fetch
    // (resources/stores/session.ts), which still gets JSON and moves the page
    // itself.
    logoutRedirect: '/login',
  },

  /**
   * The session cookie's attributes.
   *
   * `secure` is computed here instead of being left to the framework's
   * inference, which reads `config.app.url`: an APP_URL that was absent or
   * failed to decrypt would fall back to a `.localhost` host and drop Secure
   * from a 7 to 30 day session cookie with nothing to notice. This is the
   * predicate the app's own cookie helper always used: Secure everywhere
   * except a local environment.
   *
   * It reads `process.env`, not the typed `env`, and that is the point. When
   * an encrypted APP_ENV cannot be decrypted, `env.APP_ENV` answers with its
   * default, which is a local name, and the cookie would lose Secure in
   * exactly the broken deployment nobody is watching. `process.env` still
   * holds the undecrypted text there, which is not a local name, so the
   * predicate fails towards Secure.
   */
  cookie: {
    name: 'auth-token',
    path: '/',
    sameSite: 'Lax',
    secure: !['', 'local', 'development', 'dev', 'test', 'testing']
      .includes(String(process.env.APP_ENV ?? process.env.NODE_ENV ?? '').toLowerCase()),
  },

  /**
   * Refresh-token expiry in milliseconds (default: 30 days).
   *
   * Unused by browser sign-in, which issues no refresh token (see
   * `browserSession.withRefreshToken`). It bounds the refresh token of any
   * other path that asks for one.
   */
  refreshTokenExpiry: env.AUTH_REFRESH_TOKEN_EXPIRY || 30 * 24 * 60 * 60 * 1000,

  /**
   * The token rotation time in hours (default: 24 hours).
   */
  tokenRotation: env.AUTH_TOKEN_ROTATION || 24,

  /**
   * The token abilities that are granted by default.
   */
  defaultAbilities: ['*'],

  /**
   * The token name used when creating new tokens. The session cookie's name
   * is `cookie.name` above, not this.
   */
  defaultTokenName: 'auth-token',

  /**
   * Password reset configuration.
   */
  passwordReset: {
    /**
     * Where the emailed reset link points. `{token}` and `{email}` are
     * filled in by the framework's password-reset sender.
     *
     * TEMPORARY: absolute local URL for the local-dev phase; switch to the
     * path template '/reset-password?token={token}&email={email}' at launch
     * so it resolves against the deployed app URL.
     *
     * Two fixes here, both previously invisible because `config/` was outside
     * tsconfig's `include`:
     *   - `env.*` is typed `string | number | true`, so the raw value did not
     *     satisfy `string | undefined`. Coerced explicitly.
     *   - the local fallback was hardcoded to :3100, a hundred off the port the
     *     views server actually binds (config/ports.ts `frontend: env.PORT ??
     *     3000`). Every emailed reset link in local dev pointed at a port
     *     nothing listens on. Derived from the same env var now, matching
     *     app/Support/urls.ts `appUrl()`.
     */
    url: String(env.AUTH_PASSWORD_RESET_URL || '')
      || `${/^https?:\/\//.test(String(env.APP_URL || '')) ? String(env.APP_URL).replace(/\/$/, '') : `http://localhost:${env.PORT ?? 3000}`}/reset-password?token={token}&email={email}`,

    /**
     * Token expiration time in minutes.
     * After this time, the reset link becomes invalid.
     *
     * @default 60
     */
    expire: env.AUTH_PASSWORD_RESET_EXPIRE ||60,

    /**
     * Throttle time in seconds between password reset requests.
     * Users must wait this long before requesting another reset email.
     *
     * @default 60
     */
    throttle: env.AUTH_PASSWORD_RESET_THROTTLE ||60,
  },
} satisfies AuthConfig
