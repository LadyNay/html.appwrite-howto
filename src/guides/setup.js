(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "map",
    group: "Start",
    title: "Map",
    summary: "This is a workbook. You type the snippets, change the ids, and break one thing on purpose so you can read the error. Rename the records table to companies, leave requests, posts, or products. Nothing here scaffolds an app for you.",
    before: [
      "Self-hosted Appwrite 2.8.0. Endpoint looks like https://<APPWRITE_HOST>/v1. Check yours at https://<APPWRITE_HOST>/v1/health/version.",
      "SDKs for that server: appwrite@30.0.0 in the browser, node-appwrite@33.0.0 on Next.js, react-native-appwrite@4.0.0 in Expo. Coming from 2.6.1 and the older SDKs? Read [[upgrade|Upgrade to 2.8]] first.",
      "Mail or SMS configured before magic link, OTP, recovery, or verification. See [[settings|Settings]]."
    ],
    steps: [
      "Do [[install|Install]] and [[session-key|Session and API key]], then [[cold-start|Cold start]]. Next.js also does [[visitor-ip|Visitor IP on the server]].",
      "Account lessons: [[register|Register]], [[login|Login]], [[logout|Logout]], [[session|Session]], [[otp|OTP]], [[magic-link|Magic link]], [[recovery|Forgot password]], [[verification|Verification]], [[delete-account|Delete account]], [[social|Social providers]], [[identities|Identities]], [[anonymous|Anonymous]], [[mfa|MFA]], [[jwt|JWT]], [[passkeys|Passkeys]], [[devices|Account switching]].",
      "Then [[profile|Profile]], [[avatars|Avatars]], [[permissions|Permissions]], [[functions|Functions]], [[db-linking|Database]], [[search|Search and filters]].",
      "CRM: tables companies, contacts, deals, activities, attachments. A sales rep reads and updates owned deals. Managers read the team. Reassignment is [[reassign|Reassignment]]. Pipeline filter is an enum plus Query.equal. Lessons: [[relationships|Relationships]], [[permissions|Permissions]], [[teams|Teams]], [[audit|Audit]].",
      "HRM: employees row id is the user id, plus leaveRequests, salaries, and a private contracts bucket. The employee creates leave and reads their own. Only the HR team sets status to approved. Salary is a second table. Departments are teams. Lessons: [[sensitive|Sensitive columns]], [[teams|Teams]].",
      "CMS: posts, comments, media bucket. Author reads drafts. Publish flips guest read. Slug is unique. Tags use Query.contains. The public site does not embed an API key. Lessons: [[publish|Draft and publish]], [[comments|Comments]], [[sites|Sites]], then the worked examples [[blog|Blog]], [[blog-filters|Categories and tags]], and [[blog-comments|Comments and approval]].",
      "Reports: [[totals|Totals]] counts, sums, and groups rows on the server with Query.count, Query.sum, and Query.groupBy.",
      "Outside systems: [[webhooks|Signed webhooks]] verifies that a POST really came from Appwrite.",
      "Editors: [[mcp|How MCP works]], then [[mcp-cursor|Cursor]], [[mcp-claude|Claude]], and [[mcp-opencode|OpenCode]]. The local server uses an API key against this instance. https://mcp.appwrite.io/ signs in to Appwrite Cloud.",
      "Worked examples: [[auth-email|Email and password setup]], [[auth-mfa|Authenticator and Google]], [[auth-magic|Magic link setup]], [[profile-crud|Profile CRUD]], [[password-change|Password change]], [[verify-account|Email and password verification]], [[form-checks|Form validation]], [[contact|Contact form]], [[photo-upload|Image upload]], [[newsletter|Newsletter]], [[invoices|Recurring invoices]], [[todos|Todos]], [[kanban|Kanban]], [[calendar|Calendar]], [[invites|Invites]], and [[bookings|Book a slot]].",
      "More sign-in: [[auth-2fa|Two-step sign-in (2FA)]] and [[auth-otp|Email code sign-in]]. Building blocks: [[bread|Full CRUD (BREAD)]] and [[roles|Roles and permissions]].",
      "Live and together: [[collab-doc|Live doc, like Google Docs]], [[collab-sheet|Live sheet, like Google Sheets]], [[whatsapp|Chat, like WhatsApp]], [[polls|Live polls and voting]], and [[mentions|@mentions]].",
      "Shop: categories, products, variants, cartItems, orders, orderItems, reviews, coupons, public productImages bucket. Price is integer cents. Guests read active products only. Checkout is a function. Card charging is [[payment|Payment]], which calls the gateway from a function, with complete [[payment-yoco|Yoco]] and [[payment-paypal|PayPal]] versions. Lessons: [[search|Search]], [[checkout|Checkout]], [[stock|Stock]]."
    ],
    blocks: [{
      title: "Order for a first afternoon",
      body: "Same list in every language. Stop when a call returns 401 or 403 and read that lesson before continuing.",
      returns: "Nothing from Appwrite. This is the path, not a request.",
      code: same([
        "1. Install the SDK for server 2.8.0 and register a platform",
        "2. Register, then login, then account.get() on launch",
        "3. Create the profiles table and the users.*.create function",
        "4. Create one records table with an enum status and a key index",
        "5. list, create, get, update, delete",
        "6. Add a relationship, then a pivot table that holds qty",
        "7. Search by name and filter by two params",
        "8. Subscribe to one row, then a chat room, then a shared note"
      ].join("\n"))
    }],
    breakIt: "Skip platform registration and call account.get() from a hostname you did not add. The browser request fails before auth matters."
  });

  add({
    id: "install",
    group: "Start",
    title: "Install and setup",
    summary: "Pin the SDK that matches server 2.8.0, put the endpoint and project id in env, and register the platform in the Console. A Web platform is the hostname. Android is the package name. Apple is the bundle id. Every SDK method takes one object of named parameters.",
    scope: "none for init; the project id is public",
    before: [
      "Console → your project → Settings, copy the project id and the API endpoint.",
      "Settings → Platforms: add the exact origin you open in the browser, including port. Add the Expo package or bundle id for the phone app.",
      "A project created on 2.8 trusts only localhost as a web origin. Add your real hostname before you deploy. A project from an older server may still have a * web platform. Replace it with the real hostnames.",
      "If the server runs with _APP_OPTIONS_FORCE_HTTPS, an http:// origin other than localhost is refused."
    ],
    steps: [
      "Install the package named on your language tab. Upgrade the SDK and the server together, never one alone.",
      "Create one client module and import it everywhere else. Do not call setKey in React or React Native.",
      "React Native 4.0 ships native code. It does not run in Expo Go. Build a development client with npx expo run:android or npx expo run:ios, or with EAS.",
      "Restart the dev server after changing env files."
    ],
    blocks: [{
      title: "1. Install the SDK",
      body: "Run the line for your tab in the project folder. These versions match server 2.8.0.",
      returns: "A package.json entry. Nothing has called Appwrite yet.",
      files: [{
        path: "terminal",
        note: "One command. Stay on this version while the server is 2.8.0. On the phone, npx expo install picks the expo-file-system that matches your Expo SDK, which must be 52 or later.",
        code: {
          react: "npm install appwrite@30.0.0",
          next: "npm install node-appwrite@33.0.0",
          native: [
            "npx expo install react-native-appwrite@4.0.0 expo-file-system react-native-url-polyfill",
            "",
            "# Not an Expo project yet? Add Expo modules first:",
            "npx install-expo-modules@latest",
            "",
            "# Expo Go cannot load the native code. Build a dev client:",
            "npx expo run:android   # or: npx expo run:ios"
          ].join("\n")
        }
      }, {
        path: "terminal",
        note: "Check that the server is the version these lessons assume. The answer is JSON with a version field.",
        code: same("curl https://<APPWRITE_HOST>/v1/health/version")
      }]
    }, {
      title: "2. Add the env file",
      body: "The project id is public. The API key is a secret and appears on the Next.js tab only.",
      returns: "Values your client module reads. Restart the dev server after you save.",
      files: [{
        path: { react: ".env", next: ".env.local", native: ".env" },
        note: "Replace the placeholders from Console, Settings.",
        code: {
          react: [
            "VITE_APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
            "VITE_APPWRITE_PROJECT_ID=<PROJECT_ID>",
            "VITE_APPWRITE_DATABASE_ID=<DATABASE_ID>"
          ].join("\n"),
          next: [
            "APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
            "APPWRITE_PROJECT_ID=<PROJECT_ID>",
            "APPWRITE_DATABASE_ID=<DATABASE_ID>",
            "APPWRITE_API_KEY=<API_KEY>"
          ].join("\n"),
          native: [
            "EXPO_PUBLIC_APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
            "EXPO_PUBLIC_APPWRITE_PROJECT_ID=<PROJECT_ID>",
            "EXPO_PUBLIC_APPWRITE_DATABASE_ID=<DATABASE_ID>",
            "EXPO_PUBLIC_APPWRITE_PLATFORM=com.example.howto"
          ].join("\n")
        }
      }, {
        path: "app.json",
        note: "Expo only. The scheme is the deep link that magic links and OAuth return to. The ids must match the platform you added in the Console.",
        code: {
          native: [
            "{",
            "  \"expo\": {",
            "    \"name\": \"howto\",",
            "    \"slug\": \"howto\",",
            "    \"scheme\": \"howto\",",
            "    \"ios\": { \"bundleIdentifier\": \"com.example.howto\" },",
            "    \"android\": { \"package\": \"com.example.howto\" }",
            "  }",
            "}"
          ].join("\n")
        }
      }]
    }, {
      title: "3. Create the client",
      body: "One module, imported everywhere. React Native calls setPlatform with the id you registered.",
      returns: "A client that has not made a request yet. The first real call is [[login|Login]] or [[cold-start|account.get]].",
      files: [{
        path: { react: "src/lib/appwrite.js", next: "lib/appwrite.js", native: "src/lib/appwrite.js" },
        note: "The browser and the phone hold a session. Next.js builds a fresh client per request, one with the API key and one with the visitor's cookie. The admin client signs people in from your server's address, so also do [[visitor-ip|Visitor IP on the server]].",
        code: {
          react: [
            "import { Client, Account, TablesDB } from 'appwrite';",
            "",
            "export const client = new Client()",
            "  .setEndpoint(import.meta.env.VITE_APPWRITE_ENDPOINT)",
            "  .setProject(import.meta.env.VITE_APPWRITE_PROJECT_ID);",
            "",
            "export const account = new Account(client);",
            "export const tables = new TablesDB(client);",
            "export const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID;"
          ].join("\n"),
          next: [
            "import { Client, Account, TablesDB } from 'node-appwrite';",
            "import { cookies } from 'next/headers';",
            "",
            "export function createAdminClient() {",
            "  const client = new Client()",
            "    .setEndpoint(process.env.APPWRITE_ENDPOINT)",
            "    .setProject(process.env.APPWRITE_PROJECT_ID)",
            "    .setKey(process.env.APPWRITE_API_KEY);",
            "  return { client, account: new Account(client), tables: new TablesDB(client) };",
            "}",
            "",
            "export async function createSessionClient() {",
            "  const client = new Client()",
            "    .setEndpoint(process.env.APPWRITE_ENDPOINT)",
            "    .setProject(process.env.APPWRITE_PROJECT_ID);",
            "  const session = (await cookies()).get('a_session')?.value;",
            "  if (session) client.setSession(session);",
            "  return { client, account: new Account(client), tables: new TablesDB(client) };",
            "}"
          ].join("\n"),
          native: [
            "// The SDK needs URL. Load the polyfill before any SDK code, here or in your entry file.",
            "import 'react-native-url-polyfill/auto';",
            "import { Client, Account, TablesDB } from 'react-native-appwrite';",
            "",
            "export const client = new Client()",
            "  .setEndpoint(process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT)",
            "  .setProject(process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID)",
            "  .setPlatform(process.env.EXPO_PUBLIC_APPWRITE_PLATFORM);",
            "",
            "export const account = new Account(client);",
            "export const tables = new TablesDB(client);",
            "export const DATABASE_ID = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;"
          ].join("\n")
        }
      }, {
        path: { react: "src/lib/auth.js", next: "lib/auth.js", native: "src/lib/auth.js" },
        note: "getUser() returns the signed-in user, or null when nobody is signed in. Every screen can call it.",
        code: {
          react: [
            "import { AppwriteException } from 'appwrite';",
            "import { account } from './appwrite';",
            "",
            "export async function getUser() {",
            "  try {",
            "    return await account.get();",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.code === 401) return null;",
            "    throw error;",
            "  }",
            "}"
          ].join("\n"),
          next: [
            "import { AppwriteException } from 'node-appwrite';",
            "import { createSessionClient } from './appwrite';",
            "",
            "export async function getUser() {",
            "  const { account } = await createSessionClient();",
            "  try {",
            "    return await account.get();",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.code === 401) return null;",
            "    throw error;",
            "  }",
            "}"
          ].join("\n"),
          native: [
            "import { AppwriteException } from 'react-native-appwrite';",
            "import { account } from './appwrite';",
            "",
            "export async function getUser() {",
            "  try {",
            "    return await account.get();",
            "  } catch (error) {",
            "    if (error instanceof AppwriteException && error.code === 401) return null;",
            "    throw error;",
            "  }",
            "}"
          ].join("\n")
        }
      }, {
        path: "app/actions/auth.js",
        note: "Next.js only. Login stores the session secret in an httpOnly cookie. Logout deletes the session and the cookie.",
        code: {
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { redirect } from 'next/navigation';",
            "import { createAdminClient, createSessionClient } from '@/lib/appwrite';",
            "",
            "export async function login(email, password) {",
            "  const { account } = createAdminClient();",
            "  const session = await account.createEmailPasswordSession({ email, password });",
            "  (await cookies()).set('a_session', session.secret, {",
            "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  });",
            "  redirect('/app');",
            "}",
            "",
            "export async function logout() {",
            "  const { account } = await createSessionClient();",
            "  await account.deleteSession({ sessionId: 'current' });",
            "  (await cookies()).delete('a_session');",
            "  redirect('/login');",
            "}"
          ].join("\n")
        }
      }, {
        path: "middleware.js",
        note: "Next.js only. This sends a visitor without the cookie to the login page. A cookie that exists is not proof, so the layout still calls getUser().",
        code: {
          next: [
            "import { NextResponse } from 'next/server';",
            "",
            "export function middleware(request) {",
            "  if (!request.cookies.has('a_session')) {",
            "    return NextResponse.redirect(new URL('/login', request.url));",
            "  }",
            "  return NextResponse.next();",
            "}",
            "",
            "export const config = { matcher: ['/app/:path*'] };"
          ].join("\n")
        }
      }]
    }, {
      title: "4. Prove it works",
      body: "Create a table named records in the Console and give your user read access. Then run this once.",
      returns: "A row count, which can be 0. A 401 means the cookie or session is missing. A 404 means the database id or table id is wrong.",
      files: [{
        path: { react: "src/lib/check.js", next: "app/check/page.js", native: "src/lib/check.js" },
        note: "Call checkSetup() from a button, or open /check in Next.js.",
        code: {
          react: [
            "import { tables, DATABASE_ID } from './appwrite';",
            "",
            "export async function checkSetup() {",
            "  const page = await tables.listRows({",
            "    databaseId: DATABASE_ID,",
            "    tableId: 'records',",
            "  });",
            "  console.log('rows:', page.total);",
            "}"
          ].join("\n"),
          next: [
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "export default async function Check() {",
            "  const { tables } = await createSessionClient();",
            "  const page = await tables.listRows({",
            "    databaseId: process.env.APPWRITE_DATABASE_ID,",
            "    tableId: 'records',",
            "  });",
            "  return <p>rows: {page.total}</p>;",
            "}"
          ].join("\n"),
          native: [
            "import { tables, DATABASE_ID } from './appwrite';",
            "",
            "export async function checkSetup() {",
            "  const page = await tables.listRows({",
            "    databaseId: DATABASE_ID,",
            "    tableId: 'records',",
            "  });",
            "  console.log('rows:', page.total);",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Point the endpoint at https://cloud.appwrite.io while your data is on your own Docker host. The project id will not exist there."
  });

  add({
    id: "session-key",
    group: "Start",
    title: "Session and API key",
    summary: "A session is the signed-in person. An API key is the project, and it skips permission checks. The phone and the browser hold a session. The key lives in Next.js env or in a function variable, never in a bundle.",
    scope: "the key's scopes, chosen on the API keys page",
    before: ["[[install|Install]] is done.", "You can name a person (session) and a back office (key) without mixing them."],
    steps: [
      "User actions (read my profile, create my row, logout) use the session client.",
      "Actions the user must not be able to forge (set a label, delete a user, mark an order paid, send mail) use the admin client or a function.",
      "Create a new Node client on every request. A shared client would reuse someone else's session."
    ],
    blocks: [{
      title: "Which client",
      returns: "The admin client can create a session for a user. The session client acts as the cookie's user. A missing cookie makes account.get() throw 401.",
      files: [{
        path: { react: "src/whoami.js", native: "src/whoami.js" },
        note: "The browser and the phone use the session only. There is no setKey here.",
        code: {
          react: [
            "import { account } from './lib/appwrite';",
            "",
            "export const whoAmI = () => account.get();"
          ].join("\n"),
          native: [
            "import { account } from './lib/appwrite';",
            "",
            "// The SDK keeps the session across restarts.",
            "// Still call get() on launch. A stored secret can be expired.",
            "export const whoAmI = () => account.get();"
          ].join("\n")
        }
      }, {
        path: "app/actions/whoami.js",
        note: "Next.js. A user action uses the session client.",
        code: {
          next: [
            "'use server';",
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "export async function whoAmI() {",
            "  const { account } = await createSessionClient();",
            "  return account.get();",
            "}"
          ].join("\n")
        }
      }, {
        path: "app/actions/register.js",
        note: "Next.js. Creating an account is a back-office action, so it uses the admin client. Import createAdminClient from server actions only.",
        code: {
          next: [
            "'use server';",
            "import { ID } from 'node-appwrite';",
            "import { createAdminClient } from '@/lib/appwrite';",
            "",
            "export async function register(email, password, name) {",
            "  const { account } = createAdminClient();",
            "  await account.create({ userId: ID.unique(), email, password, name });",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Put APPWRITE_API_KEY in a NEXT_PUBLIC_ or EXPO_PUBLIC_ variable and open the built JS. The key is in the file."
  });
})();
