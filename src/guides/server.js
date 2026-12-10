(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "reviews",
    group: "Shop",
    title: "Reviews",
    summary: "One row per user per product. Anyone can read. Only the author updates. Use a row id of userId plus product id so a second create returns 409.",
    scope: "rows.read for guests, rows.create for users",
    before: ["[[publish|Draft and publish]] so only active products are reviewed, if that is your rule.", "[[comments|Comments]] is the same shape with a looser id."],
    steps: [
      "Row id: userId + '_' + productId, trimmed to 36 characters if you need to. Or a unique index on the pair.",
      "Permissions: read any, update and delete the author.",
      "The paid function sends the order mail. That is [[messaging|Messaging]], not this table."
    ],
    blocks: [{
      title: "One review",
      returns: "The review row. A second submit for the same pair is 409.",
      code: {
        react: [
          "const rowId = (me.$id + productId).slice(0, 36);",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'reviews', rowId,",
          "  data: { productId, userId: me.$id, rating, body },",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "const rowId = (user.$id + productId).slice(0, 36);",
          "await tables.createRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'reviews', rowId,",
          "  data: { productId, userId: user.$id, rating, body },",
          "  permissions: [Permission.read(Role.any()), Permission.update(Role.user(user.$id))],",
          "});"
        ].join("\n"),
        native: [
          "const rowId = (me.$id + productId).slice(0, 36);",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'reviews', rowId,",
          "  data: { productId, userId: me.$id, rating, body },",
          "  permissions: [Permission.read(Role.any()), Permission.update(Role.user(me.$id))],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Use ID.unique() for every submit. The same person files five reviews. The 409 never happens."
  });

  add({
    id: "policies",
    group: "Console",
    title: "Policies",
    summary: "Auth → Policies is where the project decides session length, who may sign up, which emails are rejected, who can see a team, how strong a password is, and whether passkeys are on. The SDK does not override these. A call that breaks a policy fails before your permission check.",
    scope: "Console",
    before: ["You can open the project as an admin of that project."],
    steps: [
      "Read [[policy-sessions|Sessions]], [[policy-users|Users]], [[policy-emails|Emails]], [[policy-memberships|Memberships]], [[policy-passwords|Passwords]], and [[policy-passkeys|Passkeys]] before you copy a sample into an app.",
      "Change one policy, retry the call, and write down the error. That is the lesson."
    ],
    blocks: [{
      title: "Where to click",
      returns: "No SDK response. The next account.create or createEmailPasswordSession either succeeds or returns the policy error.",
      code: same("Console → Auth → Policies\nThen open the matching lesson and retry the call it names.")
    }],
    breakIt: "Turn on a stricter password rule and keep a register form that still says 'at least 8 characters'. The form and the API disagree. The API wins."
  });

  add({
    id: "policy-sessions",
    group: "Console",
    title: "Policies: Sessions",
    summary: "Session duration and the limit on how many sessions one user may hold. A long duration is not a substitute for updateSession. When the limit is hit, the next login fails until one session is deleted.",
    scope: "Console; the app only observes it",
    before: ["[[session|Session]] and [[logout|Logout]]."],
    steps: [
      "Set a duration you can stand in development, such as one day, so expiry is visible.",
      "Set a low session limit and sign in on two browsers.",
      "On Next.js, the cookie can outlive the Appwrite session if you set a longer maxAge. get() will 401 while the cookie is still there. Delete the cookie on 401."
    ],
    blocks: [{
      title: "Cookie lifetime follows the policy",
      returns: "A session whose expire matches the policy. The (limit + 1)th login fails.",
      code: {
        react: [
          "const session = await account.getSession({ sessionId: 'current' });",
          "session.expire // compare with the duration you set"
        ].join("\n"),
        next: [
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  // Match Auth → Policies → Sessions, in seconds.",
          "  maxAge: 60 * 60 * 24,",
          "});"
        ].join("\n"),
        native: [
          "const list = await account.listSessions();",
          "list.sessions.length // grows until the policy says stop"
        ].join("\n")
      }
    }],
    breakIt: "Set the limit to 1 and never call deleteSession on logout. The next login on the phone fails because the laptop session is still alive."
  });

  add({
    id: "policy-users",
    group: "Console",
    title: "Policies: Users",
    summary: "User policies cover whether new people may register, and related limits on the user collection. When sign-up is closed, account.create fails even if your form is perfect.",
    scope: "Console",
    before: ["[[register|Register]]."],
    steps: [
      "Leave sign-up on while you are learning.",
      "Turn it off and call account.create again.",
      "If you create users only from the admin client, you are bypassing the public sign-up switch. Know which path your app uses."
    ],
    blocks: [{
      title: "Public create versus admin create",
      returns: "A user, or an error that names the policy rather than the password.",
      code: {
        react: "await account.create({ userId: ID.unique(), email, password });",
        next: [
          "// Admin client can still create a user when public sign-up is off.",
          "// That is a back-office action, not a loophole to hide in the marketing page.",
          "const { account } = createAdminClient();",
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n"),
        native: "await account.create({ userId: ID.unique(), email, password });"
      }
    }],
    breakIt: "Disable sign-up, then ship the register screen anyway. The first real user is the one who finds the error."
  });

  add({
    id: "policy-emails",
    group: "Console",
    title: "Policies: Emails",
    summary: "Email policies can block disposable addresses, aliased addresses, or free providers. account.create and the email OTP path fail before a session exists. This does not replace verification.",
    scope: "Console",
    before: ["[[register|Register]] and [[verification|Verification]]."],
    steps: [
      "Turn on the block you want to understand.",
      "Register with an address that should fail, and one that should pass.",
      "Keep verification as a separate step. A policy that allows the domain does not prove the inbox."
    ],
    blocks: [{
      title: "Try two addresses",
      returns: "The allowed address becomes a user. The blocked one throws. message tells you it was rejected. It does not always say which tick.",
      code: {
        react: [
          "await account.create({ userId: ID.unique(), email: 'you@your-domain.com', password });",
          "// Then repeat with an address your policy rejects."
        ].join("\n"),
        next: [
          "const { account } = createAdminClient();",
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n"),
        native: [
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n")
      }
    }],
    breakIt: "Block free providers and use your own gmail to test. You will think register is broken."
  });

  add({
    id: "policy-memberships",
    group: "Console",
    title: "Policies: Memberships",
    summary: "Membership privacy decides whether a member can list the other people on a team. Role.team still grants row access either way. The list of names is the part this policy hides.",
    scope: "Console; teams.read for the list call",
    before: ["[[teams|Teams]]."],
    steps: [
      "Create a team with two members.",
      "As a non-owner, call the membership list.",
      "Toggle the privacy policy and call it again."
    ],
    blocks: [{
      title: "List memberships",
      returns: "Either every membership, or only yours, depending on the policy. Row permissions are unchanged.",
      code: {
        react: "const members = await teams.listMemberships({ teamId });",
        next: "const members = await new Teams(sessionClient).listMemberships({ teamId });",
        native: "const members = await teams.listMemberships({ teamId });"
      }
    }],
    breakIt: "Hide the member list in the UI and leave the policy open. The network response still contains the emails."
  });

  add({
    id: "policy-passwords",
    group: "Console",
    title: "Policies: Passwords",
    summary: "Minimum length, character rules, history, and personal-data checks are enforced by account.create, updatePassword, and updateRecovery. The form can warn early. The API is the check that counts.",
    scope: "Console",
    before: ["[[register|Register]] and [[recovery|Forgot password]]."],
    steps: [
      "Read the current rule in Auth → Policies → Passwords.",
      "Put the same minimum on the form so people are not surprised.",
      "Submit a password that fails the rule anyway, so you have seen the error."
    ],
    blocks: [{
      title: "Warn, then let the API decide",
      returns: "A user when the password passes. An AppwriteException when it does not. History rules fail on updatePassword and updateRecovery even when the string looks strong.",
      code: {
        react: [
          "if (password.length < 12) { setError('Use at least 12 characters.'); return; }",
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n"),
        next: [
          "if (password.length < 12) return { message: 'Use at least 12 characters.' };",
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n"),
        native: [
          "if (password.length < 12) { setError('Use at least 12 characters.'); return; }",
          "await account.create({ userId: ID.unique(), email, password });"
        ].join("\n")
      }
    }],
    breakIt: "Reuse the last password after you enable history. The string matches your form's length check and still fails."
  });

  add({
    id: "policy-passkeys",
    group: "Console",
    title: "Policies: Passkeys",
    summary: "Auth → Policies → Passkeys turns passkeys on and shows the relying party id and the origins taken from your platforms. The code that registers and uses a passkey is in [[passkeys|Passkeys]]. This page is the Console side.",
    scope: "Console",
    before: ["Set the production relying party id before you create a passkey on localhost. A localhost passkey counts, and the id will not change until that passkey is deleted.", "Use localhost, not 127.0.0.1."],
    steps: [
      "Turn passkeys on.",
      "Read the origin list. A platform you forgot will not be offered a passkey. Since 2.8, a native app id is not accepted as a web origin, so the web and the phone each need their own platform.",
      "Then follow [[passkeys|Passkeys]]: createPasskey, sign it, updatePasskeyVerification. Sign-in is createPasskeyToken, sign it, updatePasskeyToken, then createSession."
    ],
    blocks: [{
      title: "Checklist before the first passkey",
      returns: "No SDK response. A wrong relying party id shows up later as a browser error during navigator.credentials.create.",
      code: same([
        "Console → Auth → Policies → Passkeys",
        "  [x] Passkeys on",
        "  Relying party id: <APP_HOST>   (your real domain, not localhost)",
        "  Origins: every web platform you added, with port",
        "",
        "Console → Settings → Platforms",
        "  Web: https://<APP_HOST>",
        "  Web: http://localhost:5173      (development)",
        "  Android / Apple: the bundle id the phone app uses"
      ].join("\n"))
    }],
    breakIt: "Register your first passkey on localhost before setting the relying party id. The id is now locked to localhost until that passkey is deleted, and production cannot use it."
  });

  add({
    id: "templates",
    group: "Console",
    title: "Templates",
    summary: "Auth email and SMS templates are the bodies for magic link, OTP, recovery, verification, and team invites. The link in the template must be the url you passed to the SDK, or the query values never reach your page. Since 2.8, magic links and OAuth tokens carry tokenId. Recovery, verification, and team invites still carry userId.",
    scope: "Console, plus SMTP or SMS",
    before: ["[[settings|Settings]] has a working sender.", "[[magic-link|Magic link]], [[recovery|Forgot password]], [[verification|Verification]]."],
    steps: [
      "Open the template for the flow you are testing.",
      "Keep the token or URL variable the template already uses. If you delete it, the message sends and the page cannot finish.",
      "Send one message to yourself and open the link.",
      "Since 2.7, code mails for OTP sign-in, recovery, verification, and the email MFA challenge carry an OTP-Token header bound to the origin that asked. Mail clients and password managers use it to autofill the code on that site only. It is sent for HTTPS origins and localhost, so mails triggered from Next.js server code or a native app look as before."
    ],
    blocks: [{
      title: "What the page must read",
      returns: "A query string. Magic link and OAuth token: tokenId and secret, for createSession. Recovery and verification: userId and secret, for updateRecovery and updateEmailVerification. Team invite: teamId, membershipId, userId, and secret.",
      code: {
        react: [
          "const params = new URLSearchParams(location.search);",
          "const secret = params.get('secret');",
          "// Magic link and OAuth token:",
          "const tokenId = params.get('tokenId');",
          "// Recovery, verification, team invite:",
          "const userId = params.get('userId');"
        ].join("\n"),
        next: [
          "export default async function Page({ searchParams }) {",
          "  const params = await searchParams;",
          "  const secret = params.secret;",
          "  const tokenId = params.tokenId; // magic link, OAuth token",
          "  const userId = params.userId;   // recovery, verification, invite",
          "}"
        ].join("\n"),
        native: [
          "const parsed = Linking.parse(url);",
          "const secret = parsed.queryParams.secret;",
          "const tokenId = parsed.queryParams.tokenId; // magic link, OAuth token",
          "const userId = parsed.queryParams.userId;   // recovery, verification, invite"
        ].join("\n")
      }
    }],
    breakIt: "Rewrite the template link to your marketing homepage and drop the query string. The mail arrives. The secret is gone."
  });

  add({
    id: "settings",
    group: "Console",
    title: "Settings",
    summary: "Project id, API endpoint, custom domain, platforms, SMTP, and SMS. Magic link, OTP, recovery, and verification do nothing useful until mail or SMS is configured. Every client uses https://<APPWRITE_HOST>/v1, not a Cloud region URL.",
    scope: "Console",
    before: ["[[install|Install]]."],
    steps: [
      "Copy the project id and the endpoint into the env files from Install.",
      "Add a Web platform for each origin, including the port.",
      "Add the Android package and the Apple bundle id you pass to setPlatform.",
      "Set SMTP and send a recovery email to yourself before you debug the reset page."
    ],
    blocks: [{
      title: "Env that matches this screen",
      returns: "The first account.get() either reaches your server or fails on DNS, TLS, or an unknown platform.",
      code: {
        react: [
          "VITE_APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
          "VITE_APPWRITE_PROJECT_ID=<PROJECT_ID>"
        ].join("\n"),
        next: [
          "APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
          "APPWRITE_PROJECT_ID=<PROJECT_ID>",
          "APPWRITE_API_KEY=<API_KEY_SECRET>",
          "NEXT_PUBLIC_APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
          "NEXT_PUBLIC_APPWRITE_PROJECT_ID=<PROJECT_ID>"
        ].join("\n"),
        native: [
          "EXPO_PUBLIC_APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
          "EXPO_PUBLIC_APPWRITE_PROJECT_ID=<PROJECT_ID>",
          "EXPO_PUBLIC_APPWRITE_PLATFORM=<BUNDLE_OR_PACKAGE_ID>"
        ].join("\n")
      }
    }],
    breakIt: "Register the platform as localhost and open the app at 127.0.0.1. They are different origins."
  });

  add({
    id: "errors",
    group: "Console",
    title: "Errors",
    summary: "AppwriteException has code, type, and message. 401 is a missing or dead session. 403 is permissions. 404 is a missing row. 409 is a duplicate id. 429 is a rate limit, common on register and login. Show message. Branch on code.",
    scope: "whatever call you just made",
    before: ["[[form|Form]] already catches this. Use the same shape everywhere."],
    steps: [
      "401: send them to login and delete a stale Next.js cookie.",
      "403: stop. Do not retry in a loop. Fix the permission.",
      "404: the id is wrong, or the profile function has not created the row yet.",
      "409: the id or the unique index collided. Offer update instead of create.",
      "429: wait. Do not hammer login. On Next.js, check that you forward the visitor's IP. See [[visitor-ip|Visitor IP on the server]].",
      "Branch on type when the code is shared. 401 user_more_factors_required is a signed-in user who owes an [[mfa|MFA]] challenge. 401 user_invalid_token is a wrong or expired code or link, and since 2.8 also a passwordless sign-in for an address with no account."
    ],
    blocks: [{
      title: "Branch",
      returns: "One of those codes. type is a string such as user_unauthorized. message is safe to show. The response body is not always safe to log in full if it echoed a secret you sent.",
      code: {
        react: [
          "import { AppwriteException } from 'appwrite';",
          "try {",
          "  await account.get();",
          "} catch (error) {",
          "  if (!(error instanceof AppwriteException)) throw error;",
          "  if (error.type === 'user_more_factors_required') location.hash = '#/mfa';",
          "  else if (error.code === 401) location.hash = '#/login';",
          "  else if (error.code === 403) setError('You cannot open this.');",
          "  else if (error.code === 404) setError('That record is gone.');",
          "  else if (error.code === 409) setError('That id already exists.');",
          "  else if (error.code === 429) setError('Wait a minute and try again.');",
          "  else setError(error.message);",
          "}"
        ].join("\n"),
        next: [
          "import { AppwriteException } from 'node-appwrite';",
          "try {",
          "  await account.get();",
          "} catch (error) {",
          "  if (error instanceof AppwriteException && error.code === 401) {",
          "    (await cookies()).delete('a_session');",
          "    redirect('/login');",
          "  }",
          "  throw error;",
          "}"
        ].join("\n"),
        native: [
          "import { AppwriteException } from 'react-native-appwrite';",
          "try {",
          "  await account.get();",
          "} catch (error) {",
          "  if (error instanceof AppwriteException && error.code === 401) {",
          "    navigation.navigate('Login');",
          "  }",
          "}"
        ].join("\n")
      }
    }],
    breakIt: "Show error.response or the whole object in an alert. You will paste a stack and a payload into a screenshot. Show message, and log code and type."
  });
})();
