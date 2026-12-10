(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }

  add({
    id: "register",
    group: "Account",
    title: "Register",
    summary: "account.create makes the user. It does not sign them in. Create a session immediately after, or the next page will 401. The profile row is inserted by a function on users.*.create, not by this screen.",
    scope: "sessions.write is enough for the admin client that creates the user",
    before: ["[[install|Install]].", "Auth → Settings: email/password method is enabled.", "Password rules from [[policy-passwords|Password policy]] are the ones the API will enforce."],
    steps: [
      "Collect email, password, and an optional name.",
      "Create the user with ID.unique().",
      "Create an email session with the same email and password.",
      "On Next.js, store session.secret in an httpOnly cookie named a_session."
    ],
    blocks: [{
      title: "Create the account, then the session",
      returns: "The user object from create, then a session. user.$id is the id you will use as the profiles row id. The session secret is only present on the server SDK.",
      code: {
        react: [
          "import { ID } from 'appwrite';",
          "import { account } from './lib/appwrite';",
          "",
          "await account.create({",
          "  userId: ID.unique(),",
          "  email, password, name,",
          "});",
          "await account.createEmailPasswordSession({ email, password });"
        ].join("\n"),
        next: [
          "'use server';",
          "import { ID } from 'node-appwrite';",
          "import { cookies } from 'next/headers';",
          "import { createAdminClient } from '@/lib/appwrite';",
          "import { redirect } from 'next/navigation';",
          "",
          "export async function register(formData) {",
          "  const email = String(formData.get('email'));",
          "  const password = String(formData.get('password'));",
          "  const name = String(formData.get('name') || '');",
          "  const { account } = createAdminClient();",
          "  await account.create({ userId: ID.unique(), email, password, name });",
          "  const session = await account.createEmailPasswordSession({ email, password });",
          "  (await cookies()).set('a_session', session.secret, {",
          "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  });",
          "  redirect('/');",
          "}"
        ].join("\n"),
        native: [
          "import { ID } from 'react-native-appwrite';",
          "import { account } from './lib/appwrite';",
          "",
          "await account.create({",
          "  userId: ID.unique(),",
          "  email, password, name,",
          "});",
          "await account.createEmailPasswordSession({ email, password });"
        ].join("\n")
      }
    }],
    breakIt: "Call only account.create and then account.get(). You are not signed in, so get throws 401."
  });

  add({
    id: "login",
    group: "Account",
    title: "Login",
    summary: "Email and password become a session. The Web SDK stores it. Next.js must copy session.secret into a cookie. After this, run the checks in [[cold-start|Cold start]]: verified email, then MFA, then the profile row.",
    scope: "sessions.write on the admin client; the browser SDK does not need a key",
    before: ["A user from [[register|Register]].", "The Web or Apple/Android platform matches the app you are running."],
    steps: [
      "Read email and password from the form.",
      "Call createEmailPasswordSession.",
      "Send the user through the cold-start checks instead of assuming they may open the home screen."
    ],
    blocks: [{
      title: "Email and password",
      returns: "A session object. On node-appwrite it includes secret. On the Web and React Native SDKs the secret is stored for you and is not something you put in your own storage.",
      code: {
        react: [
          "import { account } from './lib/appwrite';",
          "",
          "await account.createEmailPasswordSession({ email, password });",
          "const me = await account.get();"
        ].join("\n"),
        next: [
          "'use server';",
          "import { cookies } from 'next/headers';",
          "import { createAdminClient } from '@/lib/appwrite';",
          "",
          "export async function login(formData) {",
          "  const email = String(formData.get('email'));",
          "  const password = String(formData.get('password'));",
          "  const { account } = createAdminClient();",
          "  const session = await account.createEmailPasswordSession({ email, password });",
          "  (await cookies()).set('a_session', session.secret, {",
          "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  });",
          "}"
        ].join("\n"),
        native: [
          "import { account } from './lib/appwrite';",
          "",
          "await account.createEmailPasswordSession({ email, password });",
          "const me = await account.get();"
        ].join("\n")
      }
    }, {
      title: "A shorter session for a shared computer",
      body: "duration is in seconds. The minimum is 60, and the project's session length in [[policy-sessions|Policies: Sessions]] is the ceiling. Leave it out for the normal length.",
      returns: "A session whose expire is about duration seconds from now. On Next.js, give the cookie the same maxAge so it does not outlive the session.",
      files: [{
        path: { react: "src/lib/login.js", next: "app/actions/login.js", native: "src/lib/login.js" },
        note: "A 'This is a shared computer' checkbox chooses one hour instead of the project default.",
        code: {
          react: [
            "const duration = shared ? 60 * 60 : null;",
            "await account.createEmailPasswordSession({ email, password, duration });"
          ].join("\n"),
          next: [
            "const duration = shared ? 60 * 60 : null;",
            "const { account } = createAdminClient();",
            "const session = await account.createEmailPasswordSession({ email, password, duration });",
            "(await cookies()).set('a_session', session.secret, {",
            "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  expires: new Date(session.expire),",
            "});"
          ].join("\n"),
          native: [
            "const duration = shared ? 60 * 60 : null;",
            "await account.createEmailPasswordSession({ email, password, duration });"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Wrong password several times from one IP. Register and login are rate limited. The exception code is 429, not 401. On Next.js every visitor shares your server's IP unless you forward theirs, so one person's typos lock everyone out. See [[visitor-ip|Visitor IP on the server]]."
  });

  add({
    id: "logout",
    group: "Account",
    title: "Logout",
    summary: "End this device, one other device, or every session. deleteSessions() ends every session, including the current one. deleteSessions({ current: false }) keeps this device signed in and ends all the others, which is the button you want after a password change.",
    scope: "the user's own session",
    before: ["You are signed in.", "Unsubscribe from realtime and delete this device's push target before the session disappears. See [[realtime|Realtime]] and [[messaging|Messaging]]."],
    steps: [
      "This device: deleteSession with sessionId 'current', then drop the user you kept in memory.",
      "Another device: listSessions, then deleteSession with that session's $id.",
      "Every other device: deleteSessions({ current: false }).",
      "Everywhere: deleteSessions(). On Next.js, delete the a_session cookie as well."
    ],
    blocks: [{
      title: "This device",
      returns: "An empty object. The next account.get() is 401.",
      code: {
        react: [
          "import { account } from './lib/appwrite';",
          "",
          "await account.deleteSession({ sessionId: 'current' });"
        ].join("\n"),
        next: [
          "'use server';",
          "import { cookies } from 'next/headers';",
          "import { createSessionClient } from '@/lib/appwrite';",
          "",
          "export async function logout() {",
          "  const { account } = await createSessionClient();",
          "  await account.deleteSession({ sessionId: 'current' });",
          "  (await cookies()).delete('a_session');",
          "}"
        ].join("\n"),
        native: [
          "import { account } from './lib/appwrite';",
          "",
          "await account.deleteSession({ sessionId: 'current' });"
        ].join("\n")
      }
    }, {
      title: "One other device, or all of them",
      returns: "listSessions returns sessions, and one of them has current: true. deleteSessions({ current: false }) leaves only that one. deleteSessions() removes the list, including this browser or phone.",
      code: {
        react: [
          "const list = await account.listSessions();",
          "const other = list.sessions.find((item) => !item.current);",
          "if (other) await account.deleteSession({ sessionId: other.$id });",
          "",
          "// Signs out every other device. This one stays signed in.",
          "await account.deleteSessions({ current: false });",
          "",
          "// Ends every session, including this one.",
          "await account.deleteSessions();"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "const list = await account.listSessions();",
          "const other = list.sessions.find((item) => !item.current);",
          "if (other) await account.deleteSession({ sessionId: other.$id });",
          "",
          "// The cookie's session survives. Every other one ends.",
          "await account.deleteSessions({ current: false });"
        ].join("\n"),
        native: [
          "const list = await account.listSessions();",
          "const other = list.sessions.find((item) => !item.current);",
          "if (other) await account.deleteSession({ sessionId: other.$id });",
          "await account.deleteSessions({ current: false });",
          "await account.deleteSessions();"
        ].join("\n")
      }
    }],
    breakIt: "Delete the cookie in Next.js and forget deleteSession. The session stays valid until it expires. Anyone who copied the cookie is still signed in."
  });

  add({
    id: "session",
    group: "Account",
    title: "Session",
    summary: "account.get() is the signed-in user. listSessions() is the device list. getSession reads one. updateSession refreshes the current session's expiry.",
    scope: "current session",
    before: ["[[login|Login]] succeeded."],
    steps: [
      "On every launch, call get(). 401 means the auth screens.",
      "A device screen calls listSessions and marks the row where current is true.",
      "A 'stay signed in' control calls updateSession for the current id."
    ],
    blocks: [{
      title: "Read and refresh",
      returns: "User from get: $id, email, name, emailVerification, phoneVerification, prefs, labels. Session from getSession: $id, provider, expire, current, device.",
      code: {
        react: [
          "const me = await account.get();",
          "const sessions = await account.listSessions();",
          "const current = await account.getSession({ sessionId: 'current' });",
          "await account.updateSession({ sessionId: 'current' });"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "const me = await account.get();",
          "const sessions = await account.listSessions();",
          "const current = await account.getSession({ sessionId: 'current' });",
          "await account.updateSession({ sessionId: 'current' });"
        ].join("\n"),
        native: [
          "const me = await account.get();",
          "const sessions = await account.listSessions();",
          "const current = await account.getSession({ sessionId: 'current' });",
          "await account.updateSession({ sessionId: 'current' });"
        ].join("\n")
      }
    }],
    breakIt: "Trust a cookie that merely exists. In Next.js middleware, a present cookie is not proof. Call account.get() in the layout."
  });

  add({
    id: "otp",
    group: "Account",
    title: "OTP",
    summary: "Email OTP sign-in is createEmailToken, then createSession with the token's $id as tokenId and the code as secret. Phone is createPhoneToken, then the same createSession. This is a login, not the MFA challenge and not email verification.",
    scope: "no key; Auth must have the email OTP or phone method enabled",
    before: ["SMTP for email codes, or an SMS provider for phone. [[settings|Settings]].", "[[mfa|MFA]] and [[verification|Verification]] are different codes. Do not mix the screens.", "The finished screen, with resend timer, phrase, and error messages: [[auth-otp|Email code sign-in]]."],
    steps: [
      "Ask for the email. createEmailToken sends a code and returns a token. Keep token.$id.",
      "Ask for the code. createSession({ tokenId: token.$id, secret: code }) signs them in.",
      "Phone uses the same two steps with createPhoneToken. updatePhoneSession is deprecated. Use createSession.",
      "Since server 2.8 the response looks the same whether or not the address has an account. A wrong code, or a code for an address that never signed up, is 401 user_invalid_token. Say 'That code did not work', not 'No such account'.",
      "Pass phrase: true and show token.phrase on screen. The same words are in the mail, so the person can tell the mail is from your request."
    ],
    blocks: [{
      title: "Email code",
      returns: "A token from the first call. token.$id is the id you pass back. Since 2.8, token.userId holds the token id as well, not the account, so nothing in the response says whether the address already had an account. The code itself is only in the mail. A session from the second call, and session.userId is the account.",
      code: {
        react: [
          "const token = await account.createEmailToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  phrase: true,",
          "});",
          "showPhrase(token.phrase);",
          "await account.createSession({ tokenId: token.$id, secret: code });"
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "const token = await account.createEmailToken({ userId: ID.unique(), email });",
          "// Keep token.$id between the two requests, in a short-lived httpOnly cookie or the form.",
          "const session = await account.createSession({",
          "  tokenId: token.$id,",
          "  secret: code,",
          "});",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});"
        ].join("\n"),
        native: [
          "const token = await account.createEmailToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  phrase: true,",
          "});",
          "showPhrase(token.phrase);",
          "await account.createSession({ tokenId: token.$id, secret: code });"
        ].join("\n")
      }
    }, {
      title: "Phone code",
      returns: "A session after createSession. phone is E.164, such as +14155552671.",
      code: {
        react: [
          "const token = await account.createPhoneToken({ userId: ID.unique(), phone });",
          "await account.createSession({ tokenId: token.$id, secret: code });"
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "const token = await account.createPhoneToken({ userId: ID.unique(), phone });",
          "const session = await account.createSession({",
          "  tokenId: token.$id,",
          "  secret: code,",
          "});",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});"
        ].join("\n"),
        native: [
          "const token = await account.createPhoneToken({ userId: ID.unique(), phone });",
          "await account.createSession({ tokenId: token.$id, secret: code });"
        ].join("\n")
      }
    }],
    breakIt: "Pass userId: token.userId the way older guides did. The 2.8 SDKs only accept tokenId, so the call fails before it reaches the server. Then submit the code to updateMFAChallenge. That endpoint is for [[mfa|MFA]] after a password login, and this code will not match."
  });

  add({
    id: "magic-link",
    group: "Account",
    title: "Magic link",
    summary: "createMagicURLToken emails a link. The link returns to your url with tokenId and secret in the query. createSession exchanges those for a session. React Native uses a deep link instead of a website route.",
    scope: "no key",
    before: ["SMTP works. The template link must point at a URL you control. See [[templates|Templates]].", "The url you pass is allowed by your platform hostname."],
    steps: [
      "Send the token with a url your app can open.",
      "On that page, read tokenId and secret from the query string. Older guides read userId. createSession takes tokenId now.",
      "Call createSession. Then run [[cold-start|Cold start]].",
      "Remove the secret from the address bar with history.replaceState once the session exists, so it is not left in the browser history.",
      "Ask for one click before createSession. Mail security systems open every link to check it, and the secret works once. A page that signs in on load, or a GET route, lets the scanner use it up and the person gets an expired link. [[auth-magic|Magic link setup]] has the full page.",
      "An expired or reused link answers 401 user_invalid_token. Offer to send a new one."
    ],
    blocks: [{
      title: "Send and finish",
      returns: "A token when the mail is queued. A session after createSession. The email itself contains the secret. Your first response does not.",
      code: {
        react: [
          "await account.createMagicURLToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  url: 'https://<APP_HOST>/magic',",
          "});",
          "",
          "// On /magic, after the redirect:",
          "const params = new URLSearchParams(location.search);",
          "await account.createSession({",
          "  tokenId: params.get('tokenId'),",
          "  secret: params.get('secret'),",
          "});",
          "history.replaceState(null, '', location.pathname);"
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "await account.createMagicURLToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  url: 'https://<APP_HOST>/magic',",
          "});",
          "",
          "// app/magic/page.js renders a Sign in button with tokenId and secret in",
          "// hidden fields. Mail link checkers open links with GET and never press it.",
          "// The server action behind the button:",
          "export async function finishMagic(formData) {",
          "  const { account } = createAdminClient();",
          "  const session = await account.createSession({",
          "    tokenId: formData.get('tokenId'),",
          "    secret: formData.get('secret'),",
          "  });",
          "  (await cookies()).set('a_session', session.secret, {",
          "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  });",
          "  redirect('/');",
          "}"
        ].join("\n"),
        native: [
          "import * as Linking from 'expo-linking';",
          "import * as WebBrowser from 'expo-web-browser';",
          "",
          "const redirect = Linking.createURL('magic');",
          "await account.createMagicURLToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  url: redirect,",
          "});",
          "",
          "// When the app opens from the link:",
          "const parsed = Linking.parse(url);",
          "await account.createSession({",
          "  tokenId: parsed.queryParams.tokenId,",
          "  secret: parsed.queryParams.secret,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Use http://127.0.0.1 as the redirect while the platform is registered as localhost. They are different hosts."
  });

  add({
    id: "recovery",
    group: "Account",
    title: "Forgot password",
    summary: "Two ways in, neither needs a session. A link: createRecovery emails it, and the page at that link calls updateRecovery with userId, secret, and the new password. A code: createRecoveryOTP emails six digits, and updateRecoveryOTP takes the token's $id, the code, and the new password. The code suits a phone or desktop app that has no reset page.",
    scope: "no key",
    before: ["SMTP and the recovery template. [[templates|Templates]].", "The new password still has to pass [[policy-passwords|Password policy]]. A rejected password leaves the old one in place and the token still usable, so let them try again."],
    steps: [
      "Link: ask for the email and the url of your reset page. On that page, read userId and secret from the query.",
      "Code: ask for the email, call createRecoveryOTP, keep token.$id, then ask for the code and the new password together.",
      "Submit the new password once. Then send them to [[login|Login]].",
      "Say 'If that address has an account, we sent a message' whatever happens. Do not confirm or deny the account."
    ],
    blocks: [{
      title: "Request and set",
      returns: "A token when the mail is queued. updateRecovery returns a token and does not create a session.",
      code: {
        react: [
          "await account.createRecovery({",
          "  email,",
          "  url: 'https://<APP_HOST>/reset',",
          "});",
          "",
          "const params = new URLSearchParams(location.search);",
          "await account.updateRecovery({",
          "  userId: params.get('userId'),",
          "  secret: params.get('secret'),",
          "  password,",
          "});"
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "await account.createRecovery({ email, url: 'https://<APP_HOST>/reset' });",
          "",
          "await account.updateRecovery({ userId, secret, password });"
        ].join("\n"),
        native: [
          "import * as Linking from 'expo-linking';",
          "",
          "await account.createRecovery({",
          "  email,",
          "  url: Linking.createURL('reset'),",
          "});",
          "",
          "const parsed = Linking.parse(url);",
          "await account.updateRecovery({",
          "  userId: parsed.queryParams.userId,",
          "  secret: parsed.queryParams.secret,",
          "  password,",
          "});"
        ].join("\n")
      }
    }, {
      title: "Reset with a six-digit code",
      body: "No redirect URL and no reset page. The code is valid for 15 minutes.",
      returns: "A token from createRecoveryOTP. Keep token.$id. With phrase: true it also carries token.phrase, the words printed in the mail. updateRecoveryOTP returns a token and does not sign them in.",
      files: [{
        path: { react: "src/lib/resetCode.js", next: "app/actions/resetCode.js", native: "src/lib/resetCode.js" },
        note: "Step one sends the code. Step two sends the code and the new password together.",
        code: {
          react: [
            "export async function sendCode(email) {",
            "  const token = await account.createRecoveryOTP({ email, phrase: true });",
            "  return { tokenId: token.$id, phrase: token.phrase };",
            "}",
            "",
            "export async function resetWithCode(tokenId, code, password) {",
            "  await account.updateRecoveryOTP({ tokenId, secret: code, password });",
            "}"
          ].join("\n"),
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { createAdminClient } from '@/lib/appwrite';",
            "",
            "export async function sendCode(email) {",
            "  const { account } = createAdminClient();",
            "  const token = await account.createRecoveryOTP({ email });",
            "  (await cookies()).set('a_reset', token.$id, {",
            "    path: '/reset', httpOnly: true, sameSite: 'strict', secure: true, maxAge: 15 * 60,",
            "  });",
            "}",
            "",
            "export async function resetWithCode(code, password) {",
            "  const tokenId = (await cookies()).get('a_reset')?.value;",
            "  const { account } = createAdminClient();",
            "  await account.updateRecoveryOTP({ tokenId, secret: code, password });",
            "  (await cookies()).delete('a_reset');",
            "}"
          ].join("\n"),
          native: [
            "export async function sendCode(email) {",
            "  const token = await account.createRecoveryOTP({ email, phrase: true });",
            "  return { tokenId: token.$id, phrase: token.phrase };",
            "}",
            "",
            "export async function resetWithCode(tokenId, code, password) {",
            "  await account.updateRecoveryOTP({ tokenId, secret: code, password });",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Call updatePassword here. That method needs the current session and the old password. The person asking for a reset has neither."
  });

  add({
    id: "verification",
    group: "Account",
    title: "Verification",
    summary: "A link verifies email when you have a page to land on. A 6-digit code verifies email on a phone, with no redirect. Phone verification is a third pair, used after you change the phone number.",
    scope: "current session",
    before: ["The user is signed in. Verification does not log someone in.", "SMTP or SMS is configured."],
    steps: [
      "If emailVerification is false and your policy requires it, stay on this screen. See [[cold-start|Cold start]].",
      "Web: createEmailVerification with your confirm url, then updateEmailVerification with the query params.",
      "Mobile: createEmailVerificationOTP, then updateEmailVerificationOTP with the code.",
      "After updatePhone, call createPhoneVerification and updatePhoneVerification."
    ],
    blocks: [{
      title: "Email link and email code",
      returns: "A token when the message is sent. After the update call, account.get().emailVerification is true.",
      code: {
        react: [
          "await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "const params = new URLSearchParams(location.search);",
          "await account.updateEmailVerification({",
          "  userId: params.get('userId'),",
          "  secret: params.get('secret'),",
          "});"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "await account.updateEmailVerification({ userId, secret });"
        ].join("\n"),
        native: [
          "const sent = await account.createEmailVerificationOTP();",
          "await account.updateEmailVerificationOTP({",
          "  userId: sent.userId,",
          "  secret: code,",
          "});"
        ].join("\n")
      }
    }, {
      title: "Phone, after the number changed",
      returns: "phoneVerification becomes true on the user.",
      code: {
        react: [
          "await account.createPhoneVerification();",
          "await account.updatePhoneVerification({ userId: me.$id, secret: code });"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "await account.createPhoneVerification();",
          "await account.updatePhoneVerification({ userId, secret: code });"
        ].join("\n"),
        native: [
          "await account.createPhoneVerification();",
          "await account.updatePhoneVerification({ userId: me.$id, secret: code });"
        ].join("\n")
      }
    }],
    breakIt: "Hide unverified users only in the React tree and still call listRows. The API does not know about your if statement. Enforce it with permissions or a check you refuse to skip."
  });

  add({
    id: "delete-account",
    group: "Account",
    title: "Delete account",
    summary: "updateStatus() blocks the user and ends their sessions. It does not remove the row. Permanent delete is users.delete from Next.js or a function with users.write. Pair it with users.*.delete so the profile row and avatar file go too.",
    scope: "current session for updateStatus; users.write for users.delete",
    before: ["Say which button is which. Block and delete are different.", "The delete function is in [[functions|Functions]]."],
    steps: [
      "Confirm with the current password by calling account.get() or a fresh login first.",
      "Block: updateStatus, then clear local user state.",
      "Delete: only the server SDK, then the event function removes profiles and the avatar file."
    ],
    blocks: [{
      title: "Block from the app, delete from the server",
      returns: "updateStatus returns the user with status blocked. users.delete returns an empty object. The profile row is gone only if your function ran.",
      code: {
        react: [
          "await account.updateStatus();"
        ].join("\n"),
        next: [
          "// Signed-in user blocks themselves:",
          "const { account } = await createSessionClient();",
          "await account.updateStatus();",
          "(await cookies()).delete('a_session');",
          "",
          "// Permanent delete, admin only:",
          "import { Users } from 'node-appwrite';",
          "const users = new Users(adminClient);",
          "await users.delete({ userId });"
        ].join("\n"),
        native: [
          "await account.updateStatus();"
        ].join("\n")
      }
    }],
    breakIt: "Call users.delete from React Native. That service is not on the client SDK, and it would be the wrong place for a key even if it were."
  });

  add({
    id: "social",
    group: "Account",
    title: "Social providers",
    summary: "Enable the provider in the Console first. createOAuth2Session sends the browser to that provider. If a session already exists, the same call links the provider onto the current account. createIdTokenSession turns an Apple or Google ID token you already hold into a session, with no redirect. Server 2.8 added about twenty providers, so check the OAuthProvider list before you reach for a generic OIDC setup.",
    scope: "no key",
    before: ["Auth → Social: provider enabled, app id and secret saved.", "Success and failure URLs are on a registered platform. React Native success URL is a deep link."],
    steps: [
      "Web: createOAuth2Session redirects the window. You do not get a secret back in JS.",
      "If you need the secret (Next.js cookie, or a hand-off page), use createOAuth2Token. The success URL receives tokenId and secret. Pass both to createSession.",
      "Pass state: a random value you also keep in a cookie. Appwrite returns it unchanged on the success and failure URLs. If it does not match the cookie, this sign-in was not started by this browser, so refuse it. Printable ASCII, at most 256 characters.",
      "Native sign-in, or Google One Tap on the web: createIdTokenSession with provider apple or google. Apple needs the raw nonce you used when you asked for the token."
    ],
    blocks: [{
      title: "Browser OAuth",
      returns: "The browser lands on the success URL already signed in when you used createOAuth2Session. createOAuth2Token lands with tokenId and secret, and you still call createSession. On node-appwrite, createOAuth2Token returns a promise of the URL, so await it.",
      code: {
        react: [
          "import { OAuthProvider } from 'appwrite';",
          "",
          "account.createOAuth2Session({",
          "  provider: OAuthProvider.Google,",
          "  success: 'https://<APP_HOST>/auth/done',",
          "  failure: 'https://<APP_HOST>/auth/failed',",
          "});"
        ].join("\n"),
        next: [
          "import { OAuthProvider } from 'node-appwrite';",
          "",
          "const state = crypto.randomUUID();",
          "(await cookies()).set('a_oauth_state', state, {",
          "  path: '/auth', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 600,",
          "});",
          "const url = await account.createOAuth2Token({",
          "  provider: OAuthProvider.Google,",
          "  success: 'https://<APP_HOST>/auth/done',",
          "  failure: 'https://<APP_HOST>/auth/failed',",
          "  state,",
          "});",
          "redirect(url);",
          "",
          "// app/auth/done/route.js:",
          "const params = request.nextUrl.searchParams;",
          "const jar = await cookies();",
          "if (params.get('state') !== jar.get('a_oauth_state')?.value) redirect('/login');",
          "jar.delete('a_oauth_state');",
          "const session = await account.createSession({",
          "  tokenId: params.get('tokenId'),",
          "  secret: params.get('secret'),",
          "});",
          "jar.set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});",
          "redirect('/');"
        ].join("\n"),
        native: [
          "import { OAuthProvider } from 'react-native-appwrite';",
          "import * as Linking from 'expo-linking';",
          "import * as WebBrowser from 'expo-web-browser';",
          "",
          "const success = Linking.createURL('auth');",
          "const url = account.createOAuth2Token({",
          "  provider: OAuthProvider.Google,",
          "  success,",
          "  failure: Linking.createURL('auth-failed'),",
          "});",
          "const result = await WebBrowser.openAuthSessionAsync(url.toString(), success);",
          "if (result.type !== 'success') return;",
          "",
          "const parsed = Linking.parse(result.url);",
          "await account.createSession({",
          "  tokenId: parsed.queryParams.tokenId,",
          "  secret: parsed.queryParams.secret,",
          "});"
        ].join("\n")
      }
    }, {
      title: "Apple or Google ID token",
      body: "The phone gets the token from Sign in with Apple or Google Credential Manager. The web gets it from Google Identity Services, the One Tap prompt. Either way Appwrite checks the token and creates or finds the user by its verified email.",
      returns: "A session. Appwrite does not refresh the provider token later. A user may hold 10 sessions by default.",
      code: {
        react: [
          "import { IdTokenProvider } from 'appwrite';",
          "",
          "// Google Identity Services calls this with response.credential.",
          "async function onGoogleCredential(response) {",
          "  await account.createIdTokenSession({",
          "    provider: IdTokenProvider.Google,",
          "    idToken: response.credential,",
          "  });",
          "}"
        ].join("\n"),
        next: [
          "'use server';",
          "import { IdTokenProvider } from 'node-appwrite';",
          "import { cookies } from 'next/headers';",
          "",
          "export async function signInWithGoogle(idToken) {",
          "  const { account } = createAdminClient();",
          "  const session = await account.createIdTokenSession({",
          "    provider: IdTokenProvider.Google,",
          "    idToken,",
          "  });",
          "  (await cookies()).set('a_session', session.secret, {",
          "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  });",
          "}"
        ].join("\n"),
        native: [
          "import { IdTokenProvider } from 'react-native-appwrite';",
          "",
          "await account.createIdTokenSession({",
          "  provider: IdTokenProvider.Apple,",
          "  idToken,",
          "  nonce: rawNonce, // the unhashed value you passed to Apple",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Enable Google in the Console and forget the authorized redirect URI on Google's side. Appwrite is ready. Google sends the user back with an error."
  });

  add({
    id: "identities",
    group: "Account",
    title: "Identities",
    summary: "Each linked social provider is an identity on the current user. listIdentities shows them. deleteIdentity unlinks one. Linking is [[social|createOAuth2Session]] while already signed in.",
    scope: "current session",
    before: ["At least one provider was used while this user had a session, or the emails matched and Appwrite attached the identity."],
    steps: [
      "Load the list on the account screen.",
      "Unlink with the identity $id, not the provider name."
    ],
    blocks: [{
      title: "List and unlink",
      returns: "identities: $id, provider, providerUid, providerEmail. After delete, that provider can be linked again.",
      code: {
        react: [
          "const list = await account.listIdentities();",
          "await account.deleteIdentity({ identityId: list.identities[0].$id });"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "const list = await account.listIdentities();",
          "await account.deleteIdentity({ identityId });"
        ].join("\n"),
        native: [
          "const list = await account.listIdentities();",
          "await account.deleteIdentity({ identityId: list.identities[0].$id });"
        ].join("\n")
      }
    }],
    breakIt: "Delete the last way this person can sign in (only identity, and no password). They cannot get back in until you set a password from the server Users API."
  });

  add({
    id: "anonymous",
    group: "Account",
    title: "Anonymous",
    summary: "createAnonymousSession gives you a user and a session in one call. updateEmail, while that session is current, turns it into an email account. Useful for a cart before the person is ready to register.",
    scope: "no key",
    before: ["Auth allows anonymous sessions.", "You still run [[cold-start|Cold start]] afterwards. An anonymous user has no verified email."],
    steps: [
      "Create the anonymous session when the shopper needs a server-side cart.",
      "Later, collect email and password and call updateEmail."
    ],
    blocks: [{
      title: "Start anonymous, then attach an email",
      returns: "A session, then a user that now has an email. Create a normal session if updateEmail does not leave you signed in the way your screen expects, and check with account.get().",
      code: {
        react: [
          "await account.createAnonymousSession();",
          "await account.updateEmail({ email, password });"
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "const session = await account.createAnonymousSession();",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});",
          "",
          "const sessionAccount = (await createSessionClient()).account;",
          "await sessionAccount.updateEmail({ email, password });"
        ].join("\n"),
        native: [
          "await account.createAnonymousSession();",
          "await account.updateEmail({ email, password });"
        ].join("\n")
      }
    }],
    breakIt: "Use one anonymous session for a shared kiosk. The cart and the profile belong to whoever stood there last."
  });

  add({
    id: "mfa",
    group: "Account",
    title: "MFA",
    summary: "After email and password, a user with a factor still owes a challenge. Create the authenticator once, confirm it with updateMFAAuthenticator, turn MFA on, and from then on createMFAChallenge plus updateMFAChallenge finish the login. Recovery codes are the spare path. The lowercase createMfa… names still work but are deprecated.",
    scope: "current session; the password login must have happened first",
    before: ["Auth has MFA available in your project settings.", "Do not confuse this code with [[otp|email OTP login]] or [[verification|verification]].", "[[passkeys|Passkeys]] count as a second factor too. A passkey sign-in satisfies MFA."],
    steps: [
      "Enrol: createMFAAuthenticator({ type: totp }), show factor.uri as a QR code, then updateMFAAuthenticator with a code from the app. Then updateMFA({ mfa: true }).",
      "createMFARecoveryCodes once, show them, and accept one of those codes as the challenge otp later.",
      "On a later login, account.get() answers 401 user_more_factors_required. That error, not user.mfa, is your cue: createMFAChallenge and updateMFAChallenge, then load the home screen. listMFAFactors says which factors the person can use: totp, email, phone, recoveryCode. Full flows: [[auth-mfa|Authenticator and Google]] and [[auth-2fa|Two-step sign-in]].",
      "Server 2.8 is stricter. The last verified factor cannot be removed while MFA is on. Reading or regenerating recovery codes, and turning MFA off, need a challenge from the last few minutes. Only a confirmed authenticator can answer a challenge."
    ],
    blocks: [{
      title: "Enrol, then challenge",
      returns: "createMFAAuthenticator returns secret and uri. updateMFAAuthenticator returns the user once the first code matches. updateMFAChallenge completes the session. listMFAFactors says which factors are on.",
      code: {
        react: [
          "import { AuthenticatorType, AuthenticationFactor } from 'appwrite';",
          "",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "// Show factor.uri as a QR code, then confirm with the first code:",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "await account.updateMFA({ mfa: true });",
          "const recovery = await account.createMFARecoveryCodes();",
          "// recovery.recoveryCodes is the list you show once.",
          "",
          "// At a later login:",
          "const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "await account.updateMFAChallenge({ challengeId: challenge.$id, otp });"
        ].join("\n"),
        next: [
          "import { AuthenticatorType, AuthenticationFactor } from 'node-appwrite';",
          "const { account } = await createSessionClient();",
          "",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "await account.updateMFA({ mfa: true });",
          "",
          "const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "await account.updateMFAChallenge({ challengeId: challenge.$id, otp });"
        ].join("\n"),
        native: [
          "import { AuthenticatorType, AuthenticationFactor } from 'react-native-appwrite';",
          "",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "await account.updateMFA({ mfa: true });",
          "",
          "const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "await account.updateMFAChallenge({ challengeId: challenge.$id, otp });"
        ].join("\n")
      }
    }],
    breakIt: "Treat the password session as finished and open the home screen before updateMFAChallenge. The user document may load while the factor is still unproved. Gate the home screen on a successful challenge. Then try deleteMFAAuthenticator on the only factor with MFA still on. Server 2.8 refuses it."
  });

  add({
    id: "jwt",
    group: "Account",
    title: "JWT",
    summary: "createJWT makes a short-lived token for the current user. A server or a function uses it when it must act as that person for a few minutes. It does not replace the session cookie, and it does not belong in localStorage as your login.",
    scope: "current session",
    before: ["You already have a session.", "The receiver verifies the JWT with Appwrite. You do not decode it yourself and trust the payload."],
    steps: [
      "Call createJWT from the signed-in client.",
      "Send it to your function or Next.js route over HTTPS.",
      "That server creates a client and setJWT(token), then makes one call."
    ],
    blocks: [{
      title: "Mint and hand off",
      returns: "jwt.jwt is the token string. It expires. After that, setJWT fails until you mint another.",
      code: {
        react: [
          "const jwt = await account.createJWT();",
          "await fetch('/api/mine', {",
          "  method: 'POST',",
          "  headers: { Authorization: 'Bearer ' + jwt.jwt },",
          "});"
        ].join("\n"),
        next: [
          "// Route handler, after reading the bearer token:",
          "const client = new Client()",
          "  .setEndpoint(process.env.APPWRITE_ENDPOINT)",
          "  .setProject(process.env.APPWRITE_PROJECT_ID)",
          "  .setJWT(token);",
          "const me = await new Account(client).get();"
        ].join("\n"),
        native: [
          "const jwt = await account.createJWT();",
          "await fetch('https://<APP_HOST>/api/mine', {",
          "  method: 'POST',",
          "  headers: { Authorization: 'Bearer ' + jwt.jwt },",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Store the JWT as the only credential and skip the session. When it expires, every screen 401s and you have no refresh path except login."
  });
})();
