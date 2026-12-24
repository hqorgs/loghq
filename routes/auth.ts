import { route } from '@stacksjs/router'

/**
 * Auth, two-factor enrollment, password reset, social sign-in, and Stripe billing.
 * Mounted at the root in `app/Routes.ts`.
 *
 * Login, register, the two-factor step and logout are the framework's own
 * actions: nothing under app/Actions/Auth carries those names, so each string
 * resolves to the default in @stacksjs/defaults. They issue and clear the
 * session cookie that config/auth.ts describes (`browserSession`, `cookie`).
 *
 * What is this app's own stays on the route: the paths, the per-minute limits
 * and the `honeypot:strict` trap in front of register. `skipCsrf()` stays on
 * every route: the pages send no CSRF token, and the cookie is SameSite=Lax,
 * which is what keeps a cross-site post from riding a session.
 */
route.post('/api/auth/login', 'Actions/Auth/LoginAction').skipCsrf().rateLimit(5, 'minute')
route.post('/api/auth/register', 'Actions/Auth/RegisterAction').middleware('honeypot:strict').skipCsrf().rateLimit(5, 'minute')
route.post('/api/auth/verify-two-factor-login', 'Actions/Auth/VerifyTwoFactorLoginAction').skipCsrf().rateLimit(10, 'minute')
route.post('/logout', 'Actions/Auth/LogoutAction').skipCsrf()
route.get('/api/me', 'Actions/MeAction').skipCsrf()

// Profile photo. Upload and remove are cookie mutations, so each action checks
// the Origin and the upload insists on a JSON body; the photo itself is served
// to its owner only. The bytes are the 256x256 crop the account page makes in
// the browser (app/Support/avatars.ts).
route.post('/api/me/avatar', 'Actions/Account/UploadAvatarAction').middleware('auth').skipCsrf().rateLimit(20, 'minute')
route.delete('/api/me/avatar', 'Actions/Account/DeleteAvatarAction').middleware('auth').skipCsrf().rateLimit(20, 'minute')
route.get('/api/avatars/{userId}', 'Actions/Account/ShowAvatarAction').middleware('auth').skipCsrf()
// The Rex theme picker on the account page posts here (hqorgs/loghq#67). A
// display preference in a cookie, so no session is needed; the action checks
// the origin itself.
route.post('/api/theme', 'Actions/Account/SaveThemeAction').skipCsrf().rateLimit(30, 'minute')

route.post('/api/auth/generate-two-factor-secret', 'Actions/Auth/GenerateTwoFactorSecretAction').middleware('auth').skipCsrf().rateLimit(10, 'minute')
route.post('/api/auth/enable-two-factor', 'Actions/Auth/EnableTwoFactorAction').middleware('auth').skipCsrf().rateLimit(10, 'minute')
route.post('/api/auth/disable-two-factor', 'Actions/Auth/DisableTwoFactorAction').middleware('auth').skipCsrf().rateLimit(10, 'minute')

route.post('/password/forgot', 'Actions/Auth/ForgotPasswordAction').skipCsrf().rateLimit(3, 'minute')
route.post('/password/reset', 'Actions/Password/PasswordResetAction').skipCsrf().rateLimit(5, 'minute')

route.get('/api/auth/{provider}/redirect', 'Actions/Auth/SocialRedirectAction').skipCsrf()
route.get('/api/auth/{provider}/callback', 'Actions/Auth/SocialCallbackAction').skipCsrf()

route.post('/payments/checkout', 'Actions/Payment/CreateCheckoutAction').middleware('auth').skipCsrf()
route.post('/webhooks/stripe', 'Actions/StripeWebhook').skipCsrf()
