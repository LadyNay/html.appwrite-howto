(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "upgrade",
    group: "Start",
    title: "Upgrade to 2.8",
    summary: "Moving an app from server 2.6.1 and appwrite@27, node-appwrite@29, react-native-appwrite@1 to server 2.8.0 and appwrite@30, node-appwrite@33, react-native-appwrite@4. Most code keeps working. Passwordless sign-in, web origins, and MFA changed, and those break quietly if you skip them.",
    scope: "the Console of the project you are upgrading; your app's code",
    before: [
      "The server is already on 2.8.0. curl https://<APPWRITE_HOST>/v1/health/version says so.",
      "Upgrade the SDK and the server together. An old SDK against 2.8 still signs in, but a 2.8 SDK against 2.6.1 fails on tokenId.",
      "Every method already takes one object of named parameters. If your code still passes positional arguments, change those first. They are deprecated."
    ],
    steps: [
      "Sign-in with a code or a link: createSession takes tokenId, the token's $id, not userId. Magic links and OAuth tokens return tokenId in the URL. updatePhoneSession and updateMagicURLSession are deprecated. Use createSession. See [[otp|OTP]], [[magic-link|Magic link]], and [[social|Social providers]].",
      "Passwordless responses no longer say whether an account exists. token.userId holds the token id, and an unknown address gets 401 user_invalid_token instead of 404. Remove any 'No account with that email' message.",
      "Web origins: a project created on 2.8 trusts only localhost. A project from before keeps its * web platform. Replace * with your real hostnames in Settings → Platforms. A native bundle id is no longer accepted as a web origin.",
      "With _APP_OPTIONS_FORCE_HTTPS on, http:// origins and redirects are refused, localhost aside. Realtime refuses them too.",
      "MFA: the last factor cannot be removed while MFA is on, recovery codes need a recent challenge, and only a confirmed authenticator answers a challenge. See [[mfa|MFA]].",
      "Functions created on 2.8 start with logging off. Turn it on per function if you rely on Executions logs.",
      "Functions should read their key from the x-appwrite-key header. APPWRITE_FUNCTION_API_KEY is only set during the build. See [[functions|Functions]].",
      "Image previews of very large images fail with storage_image_resolution_exceeded.",
      "Next.js: rate limits on login, OTP, and recovery now count calls made with an API key too. Forward the visitor's IP or one person's typos lock out everyone. See [[visitor-ip|Visitor IP on the server]].",
      "React Native 4.0 needs Expo SDK 52 or later, expo-file-system as a peer, react-native-url-polyfill, and a development build. It does not run in Expo Go.",
      "Removed from the web SDK: account.listLogs and client.setDevKey.",
      "Then try what is new: [[passkeys|Passkeys]], [[devices|Account switching]], [[totals|aggregates in Totals]], [[avatars|avatars.updatePhoto]], deleteSessions({ current: false }) in [[logout|Logout]], recovery by code in [[recovery|Forgot password]], and [[webhooks|Signed webhooks]].",
      "Need everyone signed out after the upgrade? Auth → Settings has a card that ends every session in the project at once (since 2.7)."
    ],
    blocks: [{
      title: "1. Bump the packages",
      returns: "New entries in package.json. The app will not build until the tokenId changes below are in.",
      files: [{
        path: "terminal",
        note: "Run in each app. React Native also needs a fresh development build afterwards.",
        code: {
          react: "npm install appwrite@30.0.0",
          next: "npm install node-appwrite@33.0.0",
          native: [
            "npx expo install react-native-appwrite@4.0.0 expo-file-system react-native-url-polyfill",
            "npx expo run:android   # or: npx expo run:ios"
          ].join("\n")
        }
      }, {
        path: "terminal",
        note: "Find every call that still passes userId to createSession, and every deprecated passwordless call.",
        code: same([
          "grep -rnE \"createSession\\(\\{ *userId|updatePhoneSession|updateMagicURLSession|queryParams.userId|get\\('userId'\\)\" src app lib"
        ].join("\n"))
      }]
    }, {
      title: "2. The one change every passwordless flow needs",
      body: "Same for the email code, the phone code, the magic link, and the OAuth token. Recovery by link, email verification, and team invites still use userId.",
      returns: "A session, exactly as before. Only the name and the value of the first argument changed.",
      files: [{
        path: { react: "src/lib/emailCode.js", next: "app/actions/emailCode.js", native: "src/lib/emailCode.js" },
        note: "Before and after. A link reads tokenId from the URL instead of token.$id.",
        code: {
          react: [
            "const token = await account.createEmailToken({ userId: ID.unique(), email });",
            "",
            "// Before, on appwrite@27:",
            "// await account.createSession({ userId: token.userId, secret: code });",
            "",
            "// After, on appwrite@30:",
            "await account.createSession({ tokenId: token.$id, secret: code });",
            "",
            "// Magic link page, after:",
            "const params = new URLSearchParams(location.search);",
            "await account.createSession({ tokenId: params.get('tokenId'), secret: params.get('secret') });"
          ].join("\n"),
          next: [
            "const { account } = createAdminClient();",
            "const token = await account.createEmailToken({ userId: ID.unique(), email });",
            "",
            "// Before, on node-appwrite@29:",
            "// await account.createSession({ userId: token.userId, secret: code });",
            "",
            "// After, on node-appwrite@33:",
            "const session = await account.createSession({ tokenId: token.$id, secret: code });"
          ].join("\n"),
          native: [
            "const token = await account.createPhoneToken({ userId: ID.unique(), phone });",
            "",
            "// Before, on react-native-appwrite@1:",
            "// await account.updatePhoneSession({ userId: token.userId, secret: code });",
            "",
            "// After, on react-native-appwrite@4:",
            "await account.createSession({ tokenId: token.$id, secret: code });"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Upgrade the SDK and leave a magic-link page that reads params.get('userId'). The link opens, createSession throws for a missing tokenId, and nobody can sign in by mail. Then leave the * web platform in place after the upgrade. Any website can still make signed-in requests to your project."
  });

  add({
    id: "visitor-ip",
    group: "Start",
    title: "Visitor IP on the server",
    summary: "When Next.js signs someone in with the admin client, Appwrite sees your server's address and user agent, not the visitor's. Sessions then list your server as the device, and rate limits count every visitor as one. setRequest and setForwardedIP pass the real values. They only work on a client with an API key, created for each request.",
    scope: "an API key on the server; nothing in the browser or the phone",
    before: ["[[install|Install]] gave you createAdminClient in lib/appwrite.js.", "Know which header your host puts the visitor's IP in. Behind Traefik or Coolify it is x-real-ip or the first entry of x-forwarded-for. On Vercel it is x-forwarded-for. Appwrite Functions and Sites set x-appwrite-client-ip, which setRequest reads on its own."],
    steps: [
      "Add a helper that builds the admin client and calls setRequest with the incoming headers. That passes the user agent.",
      "Read the visitor's IP from the header your proxy sets, and pass it to setForwardedIP.",
      "Use the helper for every admin call made on a visitor's behalf: register, login, email code, magic link, recovery.",
      "Only trust a forwarded header your own proxy overwrites. Anyone can send x-forwarded-for from a laptop."
    ],
    blocks: [{
      title: "An admin client that names the visitor",
      returns: "The same admin client. Sessions it creates show the visitor's browser and country, and rate limits apply per visitor.",
      files: [{
        path: { next: "lib/appwrite.js" },
        note: "Add below createAdminClient. A new client per request, never a shared one.",
        code: {
          next: [
            "import { headers } from 'next/headers';",
            "",
            "export async function createVisitorAdminClient() {",
            "  const admin = createAdminClient();",
            "  const incoming = await headers();",
            "  admin.client.setRequest(incoming);",
            "  const ip = incoming.get('x-real-ip')",
            "    ?? incoming.get('x-forwarded-for')?.split(',')[0]?.trim();",
            "  if (ip) admin.client.setForwardedIP(ip);",
            "  return admin;",
            "}"
          ].join("\n")
        }
      }, {
        path: { next: "app/actions/login.js" },
        note: "Login is the same as before, with the new helper.",
        code: {
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { createVisitorAdminClient } from '@/lib/appwrite';",
            "",
            "export async function login(formData) {",
            "  const { account } = await createVisitorAdminClient();",
            "  const session = await account.createEmailPasswordSession({",
            "    email: String(formData.get('email')),",
            "    password: String(formData.get('password')),",
            "  });",
            "  (await cookies()).set('a_session', session.secret, {",
            "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  });",
            "}"
          ].join("\n")
        }
      }, {
        path: { react: "nothing to add", native: "nothing to add" },
        note: "The browser and the phone talk to Appwrite directly, so Appwrite already sees their address.",
        code: {
          react: "// Nothing to do. The request comes from the visitor's own browser.",
          native: "// Nothing to do. The request comes from the phone itself."
        }
      }]
    }],
    breakIt: "Call setForwardedIP on the session client. It has no API key, so Appwrite ignores the value and the session still shows your server. Then create one admin client at module level and reuse it. The first visitor's IP sticks to every later request."
  });

  add({
    id: "passkeys",
    group: "Account",
    title: "Passkeys",
    summary: "A passkey signs in with the fingerprint, face, or PIN the device already uses, with no password to steal. Registering is createPasskey, the device signs the challenge, then updatePasskeyVerification. Signing in is createPasskeyToken, the device signs, updatePasskeyToken, then createSession. A passkey sign-in also satisfies MFA.",
    scope: "a fresh session to register; no session to sign in",
    before: [
      "[[policy-passkeys|Policies: Passkeys]] is on, with the relying party id set to your real domain.",
      "Registering needs a session that signed in or passed an MFA challenge in the last 10 minutes. Ask for the password again first if it has been longer.",
      "Each challenge expires after 5 minutes.",
      "React Native uses the react-native-passkey package for the device prompt, and needs a development build. The app's associated domain must match the relying party id."
    ],
    steps: [
      "Register: createPasskey({ name }) returns publicKey options. Turn them into browser options with PublicKeyCredential.parseCreationOptionsFromJSON, call navigator.credentials.create, then send credential.toJSON() to updatePasskeyVerification.",
      "Sign in: createPasskeyToken() needs no email. navigator.credentials.get lets the person pick a passkey. updatePasskeyToken returns a token with userId and secret. createSession({ tokenId: token.$id, secret: token.secret }) signs them in.",
      "Manage: listPasskeys shows name and accessedAt. deletePasskey removes one. Keep a second way in, such as a password or a second passkey."
    ],
    blocks: [{
      title: "Register a passkey",
      returns: "A Passkey with $id, name, and accessedAt, which stays empty until the first sign-in. A passkey that was never verified stays pending and cannot sign in.",
      files: [{
        path: { react: "src/lib/passkeys.js", next: "app/components/AddPasskey.jsx", native: "src/lib/passkeys.js" },
        note: "The browser does the signing, so on Next.js this runs in a client component with the web SDK. The phone uses react-native-passkey.",
        code: {
          react: [
            "import { account } from './appwrite';",
            "",
            "export async function addPasskey(name) {",
            "  const challenge = await account.createPasskey({ name });",
            "  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(challenge.publicKey);",
            "  const credential = await navigator.credentials.create({ publicKey });",
            "  return account.updatePasskeyVerification({",
            "    passkeyId: challenge.passkeyId,",
            "    credential: credential.toJSON(),",
            "  });",
            "}"
          ].join("\n"),
          next: [
            "'use client';",
            "import { Account, Client } from 'appwrite';",
            "",
            "// The browser needs its own Appwrite session for this, on a hostname",
            "// the Appwrite cookie is sent to. A server cookie alone cannot sign a passkey.",
            "const client = new Client()",
            "  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)",
            "  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID);",
            "const account = new Account(client);",
            "",
            "export async function addPasskey(name) {",
            "  const challenge = await account.createPasskey({ name });",
            "  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(challenge.publicKey);",
            "  const credential = await navigator.credentials.create({ publicKey });",
            "  return account.updatePasskeyVerification({",
            "    passkeyId: challenge.passkeyId,",
            "    credential: credential.toJSON(),",
            "  });",
            "}"
          ].join("\n"),
          native: [
            "import { Passkey } from 'react-native-passkey';",
            "import { account } from './appwrite';",
            "",
            "export async function addPasskey(name) {",
            "  const challenge = await account.createPasskey({ name });",
            "  const credential = await Passkey.create(challenge.publicKey);",
            "  return account.updatePasskeyVerification({",
            "    passkeyId: challenge.passkeyId,",
            "    credential,",
            "  });",
            "}"
          ].join("\n")
        }
      }]
    }, {
      title: "Sign in with a passkey",
      returns: "updatePasskeyToken returns a token: $id, userId, secret, expire. createSession turns it into a session, and that session counts as two factors.",
      files: [{
        path: { react: "src/lib/passkeyLogin.js", next: "app/components/PasskeyLogin.jsx", native: "src/lib/passkeyLogin.js" },
        note: "No email field. The device shows the passkeys it holds for this site. Next.js signs in the browser, then hands the token to a server action that writes the cookie.",
        code: {
          react: [
            "import { account } from './appwrite';",
            "",
            "export async function signInWithPasskey() {",
            "  const challenge = await account.createPasskeyToken();",
            "  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(challenge.publicKey);",
            "  const credential = await navigator.credentials.get({ publicKey });",
            "  const token = await account.updatePasskeyToken({",
            "    challengeId: challenge.$id,",
            "    credential: credential.toJSON(),",
            "  });",
            "  await account.createSession({ tokenId: token.$id, secret: token.secret });",
            "  return account.get();",
            "}"
          ].join("\n"),
          next: [
            "'use client';",
            "import { Account, Client } from 'appwrite';",
            "import { finishPasskeyLogin } from '@/app/actions/passkey';",
            "",
            "const account = new Account(new Client()",
            "  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)",
            "  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID));",
            "",
            "export async function signInWithPasskey() {",
            "  const challenge = await account.createPasskeyToken();",
            "  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(challenge.publicKey);",
            "  const credential = await navigator.credentials.get({ publicKey });",
            "  const token = await account.updatePasskeyToken({",
            "    challengeId: challenge.$id,",
            "    credential: credential.toJSON(),",
            "  });",
            "  await finishPasskeyLogin(token.$id, token.secret);",
            "}"
          ].join("\n"),
          native: [
            "import { Passkey } from 'react-native-passkey';",
            "import { account } from './appwrite';",
            "",
            "export async function signInWithPasskey() {",
            "  const challenge = await account.createPasskeyToken();",
            "  const credential = await Passkey.get(challenge.publicKey);",
            "  const token = await account.updatePasskeyToken({",
            "    challengeId: challenge.$id,",
            "    credential,",
            "  });",
            "  await account.createSession({ tokenId: token.$id, secret: token.secret });",
            "  return account.get();",
            "}"
          ].join("\n")
        }
      }, {
        path: { next: "app/actions/passkey.js" },
        note: "Next.js only. The token from the browser becomes the server's session cookie. The secret is single-use and short-lived.",
        code: {
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { createVisitorAdminClient } from '@/lib/appwrite';",
            "",
            "export async function finishPasskeyLogin(tokenId, secret) {",
            "  const { account } = await createVisitorAdminClient();",
            "  const session = await account.createSession({ tokenId, secret });",
            "  (await cookies()).set('a_session', session.secret, {",
            "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  });",
            "}"
          ].join("\n")
        }
      }, {
        path: { react: "src/lib/myPasskeys.js", next: "app/actions/myPasskeys.js", native: "src/lib/myPasskeys.js" },
        note: "The account screen lists passkeys and removes one.",
        code: {
          react: [
            "const { passkeys } = await account.listPasskeys();",
            "// Show name and accessedAt. Then:",
            "await account.deletePasskey({ passkeyId });"
          ].join("\n"),
          next: [
            "const { account } = await createSessionClient();",
            "const { passkeys } = await account.listPasskeys();",
            "await account.deletePasskey({ passkeyId });"
          ].join("\n"),
          native: [
            "const { passkeys } = await account.listPasskeys();",
            "await account.deletePasskey({ passkeyId });"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Call createPasskey from a session that signed in an hour ago. Appwrite refuses it until the person signs in again or passes an MFA challenge. Then pass the raw PublicKeyCredential instead of credential.toJSON(). The binary fields do not survive JSON, and verification fails."
  });

  add({
    id: "devices",
    group: "Account",
    title: "Account switching",
    summary: "A device holds several signed-in accounts in one browser or app install and remembers which one is active, like a mail app with a work and a home account. createDevice once on start, sign in as usual for each account, then updateDeviceSession switches. Server 2.8 and the 2.8 SDKs.",
    scope: "no key; each account signs in normally",
    before: [
      "[[login|Login]] works. Every sign-in method attaches its session to the device on its own once the device exists.",
      "A device holds one session per user. Signing in again as the same person replaces that person's session."
    ],
    steps: [
      "On app start, call createDevice. If the browser already has one, the same device comes back, so it is always safe to call.",
      "To add an account, sign in with any method. The new session joins the device and becomes active.",
      "getDevice({ deviceId: 'current' }) lists the sessions it holds, each with userName, and activeSessionId.",
      "updateDeviceSession({ deviceId: 'current', sessionId }) makes another account active. Reload user data after, because every request now acts as that account.",
      "Signing out one account is deleteSession for that session. deleteDevice signs out every account on the device at once.",
      "Switching rotates the chosen session's secret, so do not copy one session to two places."
    ],
    blocks: [{
      title: "Start, list, switch",
      returns: "A Device with $id, expire, activeSessionId, and sessions, where each session has userId and userName. updateDeviceSession returns the session that is now active.",
      files: [{
        path: { react: "src/lib/accounts.js", next: "app/actions/accounts.js", native: "src/lib/accounts.js" },
        note: "Call startDevice() before the first sign-in. The switcher reads listAccounts() and calls switchTo().",
        code: {
          react: [
            "import { account } from './appwrite';",
            "",
            "export const startDevice = () => account.createDevice();",
            "",
            "export async function listAccounts() {",
            "  const device = await account.getDevice({ deviceId: 'current' });",
            "  return device.sessions.map((s) => ({",
            "    sessionId: s.$id,",
            "    name: s.userName,",
            "    active: s.$id === device.activeSessionId,",
            "  }));",
            "}",
            "",
            "export async function switchTo(sessionId) {",
            "  await account.updateDeviceSession({ deviceId: 'current', sessionId });",
            "  return account.get();",
            "}",
            "",
            "export const signOutEveryone = () => account.deleteDevice({ deviceId: 'current' });"
          ].join("\n"),
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "// The device lives in an Appwrite cookie on the browser, which a server",
            "// action does not hold. On Next.js, keep one httpOnly cookie per account",
            "// yourself and choose which secret becomes a_session.",
            "export async function rememberAccount(userId, secret) {",
            "  (await cookies()).set('a_session_' + userId, secret, {",
            "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  });",
            "}",
            "",
            "export async function switchTo(userId) {",
            "  const jar = await cookies();",
            "  const secret = jar.get('a_session_' + userId)?.value;",
            "  if (!secret) return { message: 'Sign in to that account again.' };",
            "  jar.set('a_session', secret, { path: '/', httpOnly: true, sameSite: 'strict', secure: true });",
            "  const { account } = await createSessionClient();",
            "  return account.get();",
            "}"
          ].join("\n"),
          native: [
            "import { account } from './appwrite';",
            "",
            "export const startDevice = () => account.createDevice();",
            "",
            "export async function listAccounts() {",
            "  const device = await account.getDevice({ deviceId: 'current' });",
            "  return device.sessions.map((s) => ({",
            "    sessionId: s.$id,",
            "    name: s.userName,",
            "    active: s.$id === device.activeSessionId,",
            "  }));",
            "}",
            "",
            "export async function switchTo(sessionId) {",
            "  await account.updateDeviceSession({ deviceId: 'current', sessionId });",
            "  return account.get();",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Switch accounts and keep the old user's rows on screen. The next save goes out as the new account and is either 403 or lands in the wrong person's data. Clear and reload after every switch."
  });

  add({
    id: "webhooks",
    group: "Integration",
    title: "Signed webhooks",
    summary: "A webhook POSTs every event you pick, such as a new user or a changed row, to a URL you own. Since 2.8 each delivery is signed with a timestamped SHA-256 HMAC that covers the delivery id, so your receiver can prove the request came from Appwrite and refuse a replay.",
    scope: "webhooks.read and webhooks.write on the API key that creates the webhook; nothing on the receiver",
    before: [
      "A public HTTPS URL. A laptop-only Docker install needs a tunnel, and Appwrite refuses private addresses unless _APP_ALLOWED_INTERNAL_ADDRESSES lists them.",
      "Prefer a [[functions|function]] when the work stays inside Appwrite. Use a webhook when another system must hear about it."
    ],
    steps: [
      "Create the webhook in the Console under Settings → Webhooks, or with the Webhooks service. Copy the secret. It is shown only on creation and on rotation.",
      "On every request, read X-Appwrite-Webhook-Delivery-Id, X-Appwrite-Webhook-Timestamp, and X-Appwrite-Webhook-Signature-256.",
      "Compute HMAC-SHA256 with the secret over deliveryId + '.' + timestamp + '.' + rawBody, as hex, and compare it with the header after 'sha256=' using timingSafeEqual.",
      "Refuse a timestamp more than 300 seconds from now.",
      "Use the delivery id as an idempotency key. Record it only after the work succeeds, so a retry after a crash still runs.",
      "Other headers, such as X-Appwrite-Webhook-Events, are not signed. Read the event from the body you just verified. The older X-Appwrite-Webhook-Signature header (base64 HMAC-SHA1) is still sent but deprecated."
    ],
    blocks: [{
      title: "Verify, then act",
      returns: "200 for a delivery you accepted or had already handled. 401 for a bad signature or a stale timestamp. The webhook's attempts counter in the Console climbs with each failed delivery, and repeated failures disable it.",
      files: [{
        path: { next: "app/api/appwrite-webhook/route.js", react: "server/appwrite-webhook.js", native: "server/appwrite-webhook.js" },
        note: "Read the body as text. Parsing JSON first and re-serialising it changes the bytes and breaks the signature. React and React Native apps have no server, so the same handler goes in whatever backend receives the POST.",
        code: same([
          "import crypto from 'node:crypto';",
          "",
          "const SECRET = process.env.APPWRITE_WEBHOOK_SECRET;",
          "",
          "function verify(headers, rawBody) {",
          "  const id = headers.get('x-appwrite-webhook-delivery-id');",
          "  const timestamp = headers.get('x-appwrite-webhook-timestamp');",
          "  const signature = headers.get('x-appwrite-webhook-signature-256') ?? '';",
          "  if (!id || !timestamp || !signature.startsWith('sha256=')) return null;",
          "  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return null;",
          "",
          "  const expected = crypto.createHmac('sha256', SECRET)",
          "    .update(id + '.' + timestamp + '.' + rawBody)",
          "    .digest('hex');",
          "  const given = signature.slice('sha256='.length);",
          "  if (given.length !== expected.length) return null;",
          "  const ok = crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));",
          "  return ok ? id : null;",
          "}",
          "",
          "export async function POST(request) {",
          "  const rawBody = await request.text();",
          "  const deliveryId = verify(request.headers, rawBody);",
          "  if (!deliveryId) return new Response('bad signature', { status: 401 });",
          "",
          "  if (await alreadyHandled(deliveryId)) return new Response('ok');",
          "  const event = JSON.parse(rawBody);",
          "  await handle(event);",
          "  await markHandled(deliveryId);",
          "  return new Response('ok');",
          "}"
        ].join("\n"))
      }]
    }, {
      title: "Create and rotate from code",
      body: "Optional. The Console does the same. The secret comes back only in these two responses, so store it straight into your receiver's env.",
      returns: "A Webhook with $id, url, events, enabled, and secret. On later reads secret is empty.",
      files: [{
        path: "scripts/webhooks.mjs",
        note: "A Node script, the same whichever app you build. Run it once with node --env-file=.env.local and an API key that has webhooks.write. Never from a browser or a phone.",
        code: same([
            "import { Client, Webhooks, ID } from 'node-appwrite';",
            "",
            "const client = new Client()",
            "  .setEndpoint(process.env.APPWRITE_ENDPOINT)",
            "  .setProject(process.env.APPWRITE_PROJECT_ID)",
            "  .setKey(process.env.APPWRITE_API_KEY);",
            "const webhooks = new Webhooks(client);",
            "",
            "const hook = await webhooks.create({",
            "  webhookId: ID.unique(),",
            "  name: 'CRM sync',",
            "  url: 'https://<APP_HOST>/api/appwrite-webhook',",
            "  events: ['users.*.create', 'databases.*.tables.deals.rows.*.update'],",
            "});",
            "console.log('Put this in APPWRITE_WEBHOOK_SECRET:', hook.secret);",
            "",
            "// Later, to rotate. Deploy the new secret to the receiver straight after.",
            "const rotated = await webhooks.updateSecret({ webhookId: hook.$id });"
          ].join("\n"))
      }]
    }],
    breakIt: "Parse the body with request.json() and sign JSON.stringify(body). Key order or spacing changes and every delivery fails verification. Then drop the timestamp check and replay a captured request an hour later. Without the check it is accepted."
  });
})();
