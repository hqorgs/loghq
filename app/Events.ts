import type { Events } from '@stacksjs/types'

/**
 * **Events Configuration**
 *
 * This configuration defines all of your events. Because Stacks is fully-typed, you may
 * hover any of the options below and the definitions will be provided. In case you
 * have any questions, feel free to reach out via Discord or GitHub Discussions.
 */
export default {
  // eventName: ['Listener1', 'Listener2'] -> listeners default to ./app/actions/*
  //
  // 'user:registered' is deliberately not listed. The framework's
  // RegisterAction dispatches it, and this file used to map it to
  // SendWelcomeEmail, but the app's own RegisterAction never dispatched
  // anything, so no welcome email has ever gone out. Now that registering is
  // the framework's action the mapping would start one, and
  // app/Actions/SendWelcomeEmail.ts is the scaffold's: it reads a request where
  // the event hands it a payload (so it throws), and its subject is "Welcome
  // to Stacks!". Sending a welcome email is a product decision with its own
  // copy. To make it: delete that file so the framework's SendWelcomeEmail is
  // the one that resolves, then add `'user:registered': ['SendWelcomeEmail']`
  // here.
  'user:created': ['NotifyUser'],
} satisfies Events
