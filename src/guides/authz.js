(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }

  add({
    id: "permissions",
    group: "Access",
    title: "Permissions",
    summary: "A query filters rows you can already read. It does not grant access. 403 means the permission strings, not a bad Query. Table permissions apply to every row. Row permissions apply only when row security is on, and a person needs just one of the two levels.",
    scope: "whatever the table grants this session",
    before: ["You can create a table. [[db-linking|Database]].", "Role helpers: any, guests, users, user(id), team(id), team(id, role), member(id), label(name).", "Roles are names, not a ladder. team(id, 'editor') does not include admins. [[roles|Roles and permissions]] writes every grant from one table."],
    steps: [
      "Decide who may read and who may write before you insert the first row.",
      "Pass the permission list on createRow. Update it later by passing permissions to updateRow.",
      "Turn on row security if each row has its own readers. Leave it off if the table permission is the whole rule.",
      "An API key skips these checks. That is why the key stays off the client."
    ],
    blocks: [{
      title: "Roles on a row",
      returns: "The created row. Another user without those roles gets 403 from getRow, listRows, and realtime.",
      code: {
        react: [
          "import { ID, Permission, Role } from 'appwrite';",
          "",
          "await tables.createRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'records',",
          "  rowId: ID.unique(),",
          "  data: { title, ownerId: me.$id },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "    Permission.read(Role.team('<TEAM_ID>', 'manager')),",
          "  ],",
          "});",
          "",
          "// Query.equal('ownerId', me.$id) only hides rows inside the set you can already read."
        ].join("\n"),
        next: [
          "import { ID, Permission, Role } from 'node-appwrite';",
          "const { tables, account } = await createSessionClient();",
          "const me = await account.get();",
          "await tables.createRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'records',",
          "  rowId: ID.unique(),",
          "  data: { title, ownerId: me.$id },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.read(Role.label('admin')),",
          "  ],",
          "});"
        ].join("\n"),
        native: [
          "import { ID, Permission, Role } from 'react-native-appwrite';",
          "",
          "await tables.createRow({",
          "  databaseId: '<DATABASE_ID>',",
          "  tableId: 'records',",
          "  rowId: ID.unique(),",
          "  data: { title, ownerId: me.$id },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.read(Role.users()),",
          "  ],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Remove your user from the permission list and call getRow with the id you still know. The id is not a secret. The response is 403."
  });

  add({
    id: "labels",
    group: "Access",
    title: "Labels",
    summary: "A label such as admin or banned is set with the server Users API. The client cannot label itself. Role.label('admin') on a row then lets those people read it. users.write is the scope.",
    scope: "users.read and users.write on the admin client",
    before: ["The API key is only on the server. [[session-key|Session and API key]]."],
    steps: [
      "From a Next.js server action, update the user's labels.",
      "Put Role.label('admin') on tables the admin UI reads.",
      "Do not add a checkbox in the client that writes labels into prefs and treat that as authorization."
    ],
    blocks: [{
      title: "Set labels, list users, delete a user",
      body: "React and React Native do not get a copy of this. They call a server action or a function.",
      returns: "The updated user includes labels. list returns users. delete removes the auth user. Your users.*.delete function should remove the profile.",
      code: {
        react: [
          "// No Users API here.",
          "// Ask a Next.js action or a function to change labels.",
          "await functions.createExecution({",
          "  functionId: '<SET_LABELS_FUNCTION_ID>',",
          "  body: JSON.stringify({ userId, labels: ['admin'] }),",
          "});"
        ].join("\n"),
        next: [
          "import { Users } from 'node-appwrite';",
          "import { createAdminClient } from '@/lib/appwrite';",
          "",
          "const admin = createAdminClient();",
          "const users = new Users(admin.client);",
          "await users.updateLabels({ userId, labels: ['admin'] });",
          "const list = await users.list();",
          "await users.delete({ userId });"
        ].join("\n"),
        native: [
          "await functions.createExecution({",
          "  functionId: '<SET_LABELS_FUNCTION_ID>',",
          "  body: JSON.stringify({ userId, labels: ['admin'] }),",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Let the signed-in user send labels: ['admin'] and apply that array in the function without checking the caller. They just promoted themselves."
  });

  add({
    id: "teams",
    group: "Access",
    title: "Teams",
    summary: "A team is a department, a customer, or a chat room. You create it, invite by email, and the person accepts with updateMembershipStatus. Role.team on a row uses the team id and an optional role. Membership privacy controls whether members can list each other.",
    scope: "teams.read and teams.write for the signed-in member; the table still needs its own permissions",
    before: ["[[policy-memberships|Membership policy]] if members should not see the whole list.", "Execute permission on a function is separate. Being on a team does not let you run every function.", "A whole owner, admin, editor, viewer system built on teams: [[roles|Roles and permissions]]."],
    steps: [
      "Create the team. The creator becomes owner.",
      "createMembership with an email, roles, and a url they can open.",
      "On that url, updateMembershipStatus with the user id, the secret, and the team id.",
      "Grant rows with Role.team(teamId) or Role.team(teamId, 'manager')."
    ],
    blocks: [{
      title: "Invite and accept",
      returns: "Team from create. Membership from createMembership, still unconfirmed until updateMembershipStatus. After that, Role.team matches this user.",
      code: {
        react: [
          "import { ID } from 'appwrite';",
          "import { Teams } from 'appwrite';",
          "const teams = new Teams(client);",
          "",
          "const team = await teams.create({ teamId: ID.unique(), name: 'Northwind' });",
          "await teams.createMembership({",
          "  teamId: team.$id,",
          "  roles: ['manager'],",
          "  email,",
          "  url: 'https://<APP_HOST>/join',",
          "});",
          "",
          "const params = new URLSearchParams(location.search);",
          "await teams.updateMembershipStatus({",
          "  teamId: params.get('teamId'),",
          "  membershipId: params.get('membershipId'),",
          "  userId: params.get('userId'),",
          "  secret: params.get('secret'),",
          "});"
        ].join("\n"),
        next: [
          "import { ID, Teams } from 'node-appwrite';",
          "const teams = new Teams(sessionClient);",
          "const team = await teams.create({ teamId: ID.unique(), name: 'Northwind' });",
          "await teams.createMembership({",
          "  teamId: team.$id, roles: ['hr'], email,",
          "  url: 'https://<APP_HOST>/join',",
          "});",
          "await teams.updateMembershipStatus({ teamId, membershipId, userId, secret });"
        ].join("\n"),
        native: [
          "import { ID, Teams } from 'react-native-appwrite';",
          "import * as Linking from 'expo-linking';",
          "const teams = new Teams(client);",
          "const team = await teams.create({ teamId: ID.unique(), name: 'Northwind' });",
          "await teams.createMembership({",
          "  teamId: team.$id,",
          "  roles: ['manager'],",
          "  email,",
          "  url: Linking.createURL('join'),",
          "});"
        ].join("\n")
      }
    }, {
      title: "My teams, and a team photo",
      body: "account.listMemberships lists every team the signed-in person belongs to in one call, for a workspace switcher. Team photos are set from the server: teams.updatePhoto takes a png, jpg, or webp of at most 5 MB, and teams.getPhoto falls back to the team's initials.",
      returns: "memberships, each with teamId, teamName, roles, and confirm. Filter with Query.equal('confirm', true) to hide invitations not yet accepted. getPhoto on node-appwrite returns image bytes.",
      files: [{
        path: { react: "src/lib/myTeams.js", next: "app/actions/myTeams.js", native: "src/lib/myTeams.js" },
        note: "The switcher reads the account's own memberships. No teamId needed.",
        code: {
          react: [
            "import { Query } from 'appwrite';",
            "import { account } from './appwrite';",
            "",
            "export async function myTeams() {",
            "  const list = await account.listMemberships({ queries: [Query.equal('confirm', true)] });",
            "  return list.memberships.map((m) => ({ id: m.teamId, name: m.teamName, roles: m.roles }));",
            "}"
          ].join("\n"),
          next: [
            "'use server';",
            "import { Query } from 'node-appwrite';",
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "export async function myTeams() {",
            "  const { account } = await createSessionClient();",
            "  const list = await account.listMemberships({ queries: [Query.equal('confirm', true)] });",
            "  return list.memberships.map((m) => ({ id: m.teamId, name: m.teamName, roles: m.roles }));",
            "}"
          ].join("\n"),
          native: [
            "import { Query } from 'react-native-appwrite';",
            "import { account } from './appwrite';",
            "",
            "export async function myTeams() {",
            "  const list = await account.listMemberships({ queries: [Query.equal('confirm', true)] });",
            "  return list.memberships.map((m) => ({ id: m.teamId, name: m.teamName, roles: m.roles }));",
            "}"
          ].join("\n")
        }
      }, {
        path: { next: "app/teams/[teamId]/photo/route.js" },
        note: "Next.js only. Serve the team photo with the visitor's session, so only members can see it.",
        code: {
          next: [
            "import { Teams } from 'node-appwrite';",
            "import { createSessionClient } from '@/lib/appwrite';",
            "",
            "export async function GET(request, { params }) {",
            "  const { teamId } = await params;",
            "  const { client } = await createSessionClient();",
            "  const bytes = await new Teams(client).getPhoto({ teamId, width: 96, height: 96, output: 'webp' });",
            "  return new Response(bytes, { headers: { 'content-type': 'image/webp' } });",
            "}",
            "",
            "// An owner uploads a new one from a server action:",
            "// await new Teams(client).updatePhoto({ teamId, file: formData.get('photo') });"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Change a membership role in the Console and expect old row permissions to follow. Role.team(id, 'manager') is copied onto the row as a string. Rows you already wrote still say the old role until you update them."
  });

  add({
    id: "functions",
    group: "Access",
    title: "Functions",
    summary: "A function runs with its own key and the scopes you granted that key. The app calls createExecution. Events and cron run with no user session. Use a function for the profile row, labels, deleting a user, sending mail, and calling a payment gateway.",
    scope: "execution.write for the caller; the function's own scopes for what it does inside",
    before: [
      "Console: create a function, pick the Node runtime, set the entrypoint, deploy, and set execute permission to users or any.",
      "Do not paste the project API key into the source. Each execution gets a short-lived key in the x-appwrite-key request header, limited to the scopes you ticked under the function's Settings. APPWRITE_FUNCTION_API_KEY exists only while the function builds.",
      "Server 2.8 creates new functions with logging off. Turn logging on in the function's settings while you develop, or log() and error() show nothing in Executions.",
      "When a signed-in user calls the function, the request carries x-appwrite-user-id and x-appwrite-user-jwt headers. Read the caller from there. There is no APPWRITE_FUNCTION_USER_ID variable. A cron run leaves both headers empty.",
      "Read the request body with req.bodyJson for JSON or req.bodyText for the raw string. req.body still works but is deprecated. A webhook signature needs the exact bytes, so verify against req.bodyText."
    ],
    steps: [
      "Deploy a function that reads req.bodyJson and returns res.json.",
      "Call it with createExecution. Read responseStatusCode and responseBody. A non-2xx body is a failure even if the promise resolved.",
      "async: true returns before the work finishes. Poll getExecution.",
      "Add the events users.*.create and users.*.delete on the profile function.",
      "Open Executions in the Console when it fails. log() and error() show up there once logging is on.",
      "Since 2.8, a function's response streams to the caller as it is written, so server-sent events, AI token streams, and large downloads start at once. createExecution still waits for the whole body. Stream by calling the function's own domain with fetch instead. Your server admin can turn streaming off with _APP_COMPUTE_STREAMING=disabled."
    ],
    blocks: [{
      title: "Call the function",
      returns: "An execution. responseStatusCode, responseBody, status, resourceId, and resourceType. errors is the log of thrown failures. duration is how long it took.",
      code: {
        react: [
          "import { Functions } from 'appwrite';",
          "const functions = new Functions(client);",
          "",
          "const run = await functions.createExecution({",
          "  functionId: '<FUNCTION_ID>',",
          "  body: JSON.stringify({ name }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "",
          "const background = await functions.createExecution({",
          "  functionId: '<FUNCTION_ID>',",
          "  async: true,",
          "});",
          "const done = await functions.getExecution({",
          "  functionId: '<FUNCTION_ID>',",
          "  executionId: background.$id,",
          "});"
        ].join("\n"),
        next: [
          "import { Functions } from 'node-appwrite';",
          "const functions = new Functions(sessionClient);",
          "const run = await functions.createExecution({",
          "  functionId: process.env.PROFILE_FUNCTION_ID,",
          "  body: JSON.stringify({ name }),",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);"
        ].join("\n"),
        native: [
          "import { Functions } from 'react-native-appwrite';",
          "const functions = new Functions(client);",
          "const run = await functions.createExecution({",
          "  functionId: '<FUNCTION_ID>',",
          "  body: JSON.stringify({ name }),",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);"
        ].join("\n")
      }
    }, {
      title: "users.*.create and users.*.delete",
      body: "This file is the function, same on every host. Scopes: rows.write, files.write. Events: users.*.create and users.*.delete.",
      returns: "A profiles row whose $id is the new user id, or an empty delete when the user is removed.",
      code: {
        react: [
          "import { Client, TablesDB, Storage, Permission, Role } from 'node-appwrite';",
          "",
          "export default async ({ req, res, log, error }) => {",
          "  const client = new Client()",
          "    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)",
          "    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)",
          "    .setKey(req.headers['x-appwrite-key']);",
          "  const tables = new TablesDB(client);",
          "  const event = req.headers['x-appwrite-event'] || '';",
          "  const userId = req.bodyJson?.$id;",
          "  if (!userId) return res.json({ ok: false }, 400);",
          "",
          "  if (event.includes('delete')) {",
          "    await tables.deleteRow({",
          "      databaseId: process.env.DATABASE_ID,",
          "      tableId: 'profiles',",
          "      rowId: userId,",
          "    }).catch((cause) => error(String(cause)));",
          "    return res.json({ ok: true });",
          "  }",
          "",
          "  await tables.createRow({",
          "    databaseId: process.env.DATABASE_ID,",
          "    tableId: 'profiles',",
          "    rowId: userId,",
          "    data: { displayName: req.bodyJson.name || '', bio: '', avatarFileId: '' },",
          "    permissions: [",
          "      Permission.read(Role.users()),",
          "      Permission.update(Role.user(userId)),",
          "      Permission.delete(Role.user(userId)),",
          "    ],",
          "  });",
          "  log('profile created');",
          "  return res.json({ ok: true });",
          "};"
        ].join("\n"),
        next: "// Same function file. Next.js does not replace it. Deploy it in the Console.",
        native: "// Same function file. The phone only triggers executions. It does not host the function."
      }
    }],
    breakIt: "Grant the function users.write and also let any guest execute it with a body that sets labels. Execute permission any plus a privileged scope is a public admin API."
  });

  add({
    id: "api-keys",
    group: "Access",
    title: "API keys",
    summary: "Console → your project → API keys (or Overview → Integrations → API keys). Create a key, tick only the scopes that job needs, and store the secret in server env. A key skips row permissions.",
    scope: "the scopes you tick on that key",
    before: ["You know which server will hold it: Next.js, a function variable, or the S3 client. Not React. Not React Native."],
    steps: [
      "Create one key per job. A checkout function does not need users.write if it only writes orders.",
      "Name the key after the job so a leak is obvious in the Console.",
      "Rotate by creating a second key, deploying, then deleting the first."
    ],
    blocks: [{
      title: "Where the secret goes",
      returns: "The Console shows the secret once. After that you only see the name.",
      code: {
        react: [
          "// Do not create a key for the browser.",
          "// If a lesson needs users.write, it belongs in Next.js or a function."
        ].join("\n"),
        next: [
          "// .env.local  (no NEXT_PUBLIC_ prefix)",
          "APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1",
          "APPWRITE_PROJECT_ID=<PROJECT_ID>",
          "APPWRITE_API_KEY=<API_KEY_SECRET>"
        ].join("\n"),
        native: [
          "// Do not put the key in app.json or EXPO_PUBLIC_.",
          "// Call a function that already has the key."
        ].join("\n")
      }
    }],
    breakIt: "Reuse one key with every scope for the shop, the admin UI, and S3. One leaked file is the whole project."
  });

  add({
    id: "scopes",
    group: "Access",
    title: "Scopes",
    summary: "Scopes are the ticks on an API key or on a function. They are not row permissions. A session never has scopes. It has roles.",
    scope: "listed per lesson",
    before: ["[[api-keys|API keys]] and [[functions|Functions]]."],
    steps: [
      "Match the key to the lesson you are on.",
      "If a call returns 401 from the server SDK, the key is missing. If it returns 403, the scope is missing or the session is not allowed.",
      "Add a scope only when a lesson names it."
    ],
    blocks: [{
      title: "Scope to lesson",
      returns: "A checklist you tick in the Console. Extra scopes are not a convenience. They are extra damage if the key leaks.",
      code: {
        react: [
          "sessions.write     register and login on the admin client",
          "users.read         list users",
          "users.write        labels, users.delete",
          "rows.read          tables from a key",
          "rows.write         profile function, checkout",
          "tables.read        describe tables from a key",
          "tables.write       create tables from a migration script",
          "files.read         download with a key or S3",
          "files.write        upload with a key or S3",
          "buckets.read      S3 list buckets",
          "buckets.write     S3 create bucket",
          "execution.write    createExecution from a key",
          "functions.read     list functions",
          "messages.write     send email, SMS, or push",
          "teams.read         list teams from a key",
          "teams.write        create teams from a key"
        ].join("\n"),
        next: [
          "sessions.write     register and login on the admin client",
          "users.read         list users",
          "users.write        labels, users.delete",
          "rows.read          tables from a key",
          "rows.write         profile function, checkout",
          "files.read         download with a key or S3",
          "files.write        upload with a key or S3",
          "buckets.read      S3 list buckets",
          "buckets.write     S3 create bucket",
          "execution.write    createExecution from a key",
          "messages.write     send email, SMS, or push",
          "teams.read / teams.write"
        ].join("\n"),
        native: [
          "The app uses a session, not these scopes.",
          "execution.write is what a key needs to call a function.",
          "The function then uses its own rows.write or messages.write."
        ].join("\n")
      }
    }],
    breakIt: "Tick users.write on the key that only renders the public catalog. A bug in that route can delete accounts."
  });
})();
