(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }

  add({
    id: "db-linking",
    group: "Data",
    title: "Database",
    summary: "In the Console create a database, then a table, then columns and indexes. The exercises use TablesDB (rows). Databases (collections and documents) is the older API and still ships on these SDKs. DocumentsDB and VectorsDB also ship. Vectors need an embedding model, so there is no similarity lesson. Put the database id in env and use the same id in every call.",
    scope: "rows.read and rows.write for the session, via table permissions",
    before: ["[[install|Install]] so you have a client.", "[[permissions|Permissions]] so the first row is not locked to nobody."],
    steps: [
      "Create a database. Copy its id into APPWRITE_DATABASE_ID or a constant you can see.",
      "Create table records with columns title (string, required), status (enum: open, done), ownerId (string).",
      "Add a key index on status and on ownerId before you filter. Add a fulltext index on title before you search.",
      "Turn row security on if each row carries its own permission list."
    ],
    blocks: [{
      title: "Ids the client needs",
      returns: "Nothing until [[db-crud|CRUD]]. A wrong database id is 404.",
      code: {
        react: [
          "import { TablesDB } from 'appwrite';",
          "export const tables = new TablesDB(client);",
          "export const DATABASE_ID = '<DATABASE_ID>';"
        ].join("\n"),
        next: [
          "// createSessionClient already returns tables.",
          "// process.env.APPWRITE_DATABASE_ID"
        ].join("\n"),
        native: [
          "import { TablesDB } from 'react-native-appwrite';",
          "export const tables = new TablesDB(client);",
          "export const DATABASE_ID = '<DATABASE_ID>';"
        ].join("\n")
      }
    }],
    breakIt: "Query.equal('status', 'open') before the key index exists. The API rejects the query. Create the index, wait until it is available, and run the same call again."
  });

  add({
    id: "db-crud",
    group: "Data",
    title: "CRUD",
    summary: "createRow, getRow, listRows, updateRow, and deleteRow on TablesDB. upsertRow when the id is already decided, such as a profile or one attendance row per day. incrementRowColumn and decrementRowColumn change a number in one call. Delete is permanent.",
    scope: "row permissions for each verb: read, create, update, delete",
    before: ["[[db-linking|Database]] table records exists, with indexes.", "You are signed in if the permissions say Role.user.", "A finished browse, read, edit, add, and delete screen set with search, pages, trash, and bulk delete: [[bread|Full CRUD (BREAD)]]."],
    steps: [
      "Create with ID.unique() or with a slug you chose.",
      "Update sends only the fields that changed.",
      "List uses the queries from [[list-screen|List]] and [[search|Search]].",
      "There is no recycle bin. A soft delete is a status, or a function that copies the row to an archive table on delete."
    ],
    blocks: [{
      title: "Create, read, update, delete, upsert, increment",
      returns: "The row, a row list ({ rows, total }), or an empty object on delete. 409 if the id already exists and you used createRow instead of upsertRow.",
      code: {
        react: [
          "import { ID } from 'appwrite';",
          "",
          "const created = await tables.createRow({",
          "  databaseId: DATABASE_ID,",
          "  tableId: 'records',",
          "  rowId: ID.unique(),",
          "  data: { title, status: 'open', ownerId: me.$id },",
          "  permissions: [Permission.read(Role.user(me.$id)), Permission.update(Role.user(me.$id))],",
          "});",
          "const one = await tables.getRow({ databaseId: DATABASE_ID, tableId: 'records', rowId: created.$id });",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'records', rowId: created.$id,",
          "  data: { status: 'done' },",
          "});",
          "await tables.upsertRow({",
          "  databaseId: DATABASE_ID, tableId: 'attendance', rowId: me.$id + ':2026-12-07',",
          "  data: { present: true },",
          "});",
          "await tables.incrementRowColumn({",
          "  databaseId: DATABASE_ID, tableId: 'records', rowId: created.$id,",
          "  column: 'comments', value: 1,",
          "});",
          "await tables.deleteRow({ databaseId: DATABASE_ID, tableId: 'records', rowId: created.$id });"
        ].join("\n"),
        next: [
          "import { ID, Permission, Role } from 'node-appwrite';",
          "const { tables, account } = await createSessionClient();",
          "const me = await account.get();",
          "const created = await tables.createRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'records',",
          "  rowId: ID.unique(),",
          "  data: { title, status: 'open', ownerId: me.$id },",
          "  permissions: [Permission.read(Role.user(me.$id))],",
          "});",
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'records', rowId: created.$id, data: { status: 'done' },",
          "});"
        ].join("\n"),
        native: [
          "import { ID, Permission, Role } from 'react-native-appwrite';",
          "const created = await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'records', rowId: ID.unique(),",
          "  data: { title, status: 'open', ownerId: me.$id },",
          "  permissions: [Permission.read(Role.user(me.$id)), Permission.update(Role.user(me.$id))],",
          "});",
          "await tables.deleteRow({ databaseId: DATABASE_ID, tableId: 'records', rowId: created.$id });"
        ].join("\n")
      }
    }],
    breakIt: "Call the older Databases.createDocument path against a table you built in the new Console UI. The ids will not line up. Stay on TablesDB for these lessons."
  });

  add({
    id: "storage",
    group: "Data",
    title: "Upload and download",
    summary: "Files live in a bucket. createFile uploads. getFileDownload, getFileView, and getFilePreview read. Bucket permissions apply to every file. File security, when enabled, also honors the permission list on each file. Deleting a database row does not delete its files.",
    scope: "files.read and files.create on the bucket for the session",
    before: ["A bucket named avatars or contracts. For contracts, do not grant Role.any().", "[[avatars|Avatars]] uses this for a custom photo."],
    steps: [
      "Upload with a File in the browser, a buffer on the server, or a uri on the phone.",
      "Save the file id on the row that owns it.",
      "Preview images. Download everything else. output: ImageFormat.Auto lets the server pick webp or avif for the browser asking.",
      "Since 2.8, a preview of an image with too many pixels fails with storage_image_resolution_exceeded instead of tying up the server. Resize huge photos on the device before upload, or show the download link for those.",
      "On delete of the parent, a function deletes the file ids. See [[attachments|Attachments]]."
    ],
    blocks: [{
      title: "Upload, preview, download",
      returns: "A file from createFile ($id, name, mimeType, size). Preview and download return bytes or a URL helper. 403 if the bucket does not allow this role.",
      code: {
        react: [
          "import { ID, Storage } from 'appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars', fileId: ID.unique(), file: input.files[0],",
          "});",
          "const preview = storage.getFilePreview('avatars', uploaded.$id, 400, 400);",
          "const download = storage.getFileDownload('avatars', uploaded.$id);",
          "const view = storage.getFileView('avatars', uploaded.$id);"
        ].join("\n"),
        next: [
          "import { ID, InputFile, Storage } from 'node-appwrite';",
          "const storage = new Storage(sessionClient);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'contracts',",
          "  fileId: ID.unique(),",
          "  file: InputFile.fromBuffer(buffer, 'contract.pdf'),",
          "});",
          "const bytes = await storage.getFileDownload({ bucketId: 'contracts', fileId: uploaded.$id });"
        ].join("\n"),
        native: [
          "import { ID, Storage } from 'react-native-appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: { name: asset.fileName, type: asset.mimeType, size: asset.fileSize, uri: asset.uri },",
          "});",
          "const preview = await storage.getFilePreview({",
          "  bucketId: 'avatars', fileId: uploaded.$id, width: 400, height: 400,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Grant Role.any() read on the contracts bucket because previews were 403 in development. Every contract is now public."
  });

  add({
    id: "s3",
    group: "Data",
    title: "S3 linking",
    summary: "Appwrite Storage speaks S3 at /v1/s3. The access key id is the project id. The secret is an API key with buckets and files scopes. Path-style addressing. Region auto. The React and React Native apps do not embed that secret. They use [[storage|the Storage SDK]] and a session.",
    scope: "buckets.read, buckets.write, files.read, files.write on the key, matched to the job",
    before: ["A server you control: Next.js or a function.", "[[api-keys|API key]] created for storage only."],
    steps: [
      "Endpoint is https://<APPWRITE_HOST>/v1/s3.",
      "Access key id is the project id. Secret access key is the API key secret.",
      "Force path-style. Signature version 4. Region auto.",
      "Uploading a key replaces the file that already uses that name. Prefer the Storage SDK when several files may share a name."
    ],
    blocks: [{
      title: "AWS SDK, server only",
      returns: "The S3 client. PutObject and GetObject then talk to your buckets. A bucket created here shows up in the Console.",
      code: {
        react: [
          "// Stop. The API key would ship in the browser bundle.",
          "// Upload with storage.createFile and the user session."
        ].join("\n"),
        next: [
          "import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';",
          "",
          "const s3 = new S3Client({",
          "  region: 'auto',",
          "  endpoint: process.env.APPWRITE_ENDPOINT + '/s3',",
          "  forcePathStyle: true,",
          "  credentials: {",
          "    accessKeyId: process.env.APPWRITE_PROJECT_ID,",
          "    secretAccessKey: process.env.APPWRITE_API_KEY,",
          "  },",
          "});",
          "",
          "await s3.send(new PutObjectCommand({",
          "  Bucket: 'avatars', Key: 'reports/january.pdf', Body: buffer,",
          "}));",
          "await s3.send(new GetObjectCommand({ Bucket: 'avatars', Key: 'reports/january.pdf' }));"
        ].join("\n"),
        native: [
          "// Stop. The API key would ship in the app binary.",
          "// Upload with storage.createFile and the user session."
        ].join("\n")
      }
    }],
    breakIt: "Put the secret in EXPO_PUBLIC_APPWRITE_S3_SECRET so the phone can upload directly. Unpack the binary. The key is in the string table."
  });

  add({
    id: "realtime",
    group: "Data",
    title: "Realtime",
    summary: "client.subscribe receives create, update, and delete events for channels you name. You only receive rows you are allowed to read. Unsubscribe when the screen closes and again on logout.",
    scope: "the same read permission as getRow",
    before: ["A row you can read, such as the profiles row.", "Chat and the shared note build on this. [[chat|Chat]], [[document|Shared document]]."],
    steps: [
      "Subscribe after login, with the channel for that table or that row.",
      "To receive only some rows, pass queries as the third argument, such as [Query.equal('status', 'open')]. The server drops the other events before they reach the phone.",
      "Apply payload to your local state.",
      "Call the unsubscribe function on cleanup.",
      "Since 2.7, one connection holds at most 100 subscriptions, 100 channels, and 100 queries, and one user at most 32 connections per realtime worker. Share one subscription per screen. Do not open one per list item.",
      "Silent connections close after two minutes. The SDK reconnects on its own. Reload what you show when it does, because events sent while it was away are not replayed.",
      "Auth → Policies → Realtime can stop guests subscribing. Public live pages then need a session, even an [[anonymous|anonymous]] one."
    ],
    blocks: [{
      title: "One profile row",
      returns: "A callback with events and payload. payload is the row. The function subscribe returns is the unsubscribe.",
      code: {
        react: [
          "import { Channel } from 'appwrite';",
          "",
          "const channel = Channel.tablesdb(DATABASE_ID).table('profiles').row(me.$id).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setProfile(event.payload);",
          "});",
          "// later, and on logout:",
          "unsubscribe();"
        ].join("\n"),
        next: [
          "'use client';",
          "import { Client, Channel, Account } from 'appwrite';",
          "",
          "const client = new Client()",
          "  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)",
          "  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID);",
          "// The Web SDK on this page needs the session cookie Appwrite set",
          "// for this hostname, or you render updates from the server instead.",
          "const channel = Channel.tablesdb(process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID)",
          "  .table('profiles').row(userId).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setProfile(event.payload);",
          "});"
        ].join("\n"),
        native: [
          "import { Channel } from 'react-native-appwrite';",
          "",
          "const channel = Channel.tablesdb(DATABASE_ID).table('profiles').row(me.$id).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setProfile(event.payload);",
          "});",
          "return () => unsubscribe();"
        ].join("\n")
      }
    }],
    breakIt: "Subscribe to the whole table while logged in as a user who can read only their row, and expect to see every profile. You will see the ones your permissions allow, which is the point of the check. Then subscribe once per row in a 200-row list. The connection passes the 100-subscription limit and the server refuses the rest."
  });

  add({
    id: "messaging",
    group: "Data",
    title: "Messaging",
    summary: "The device registers a push target with createPushTarget. Sending email, SMS, or push is a function or Next.js with messages.write. Logout deletes the target for this device so a signed-out phone does not keep receiving.",
    scope: "current session for the target; messages.write to send",
    before: ["A push provider configured in the Console if you are sending push.", "SMTP from [[settings|Settings]] if you are sending mail."],
    steps: [
      "After login, createPushTarget with a target id you can repeat, the device token, and the provider id.",
      "A function creates the message. The client does not.",
      "On logout, deletePushTarget, then delete the session."
    ],
    blocks: [{
      title: "Target on the device, send on the server",
      returns: "A target from create. A message id from the server send. delete returns an empty object.",
      code: {
        react: [
          "await account.createPushTarget({",
          "  targetId: me.$id + '-web',",
          "  identifier: pushToken,",
          "  providerId: '<PROVIDER_ID>',",
          "});",
          "await account.deletePushTarget({ targetId: me.$id + '-web' });"
        ].join("\n"),
        next: [
          "import { Messaging, ID } from 'node-appwrite';",
          "const messaging = new Messaging(adminClient);",
          "await messaging.createEmail({",
          "  messageId: ID.unique(),",
          "  subject: 'Order paid',",
          "  content: 'Your order is paid.',",
          "  users: [userId],",
          "});"
        ].join("\n"),
        native: [
          "await account.createPushTarget({",
          "  targetId: me.$id + '-phone',",
          "  identifier: deviceToken,",
          "  providerId: '<PROVIDER_ID>',",
          "});",
          "await account.updatePushTarget({",
          "  targetId: me.$id + '-phone',",
          "  identifier: deviceToken,",
          "});",
          "await account.deletePushTarget({ targetId: me.$id + '-phone' });"
        ].join("\n")
      }
    }],
    breakIt: "Send the order mail from the client with a messages.write key hidden in the app. Anyone who extracts it can mail your whole user list."
  });

  add({
    id: "sites",
    group: "Data",
    title: "Sites",
    summary: "Sites hosts a web build. A static site gets an ephemeral API key only during the build. A site with a server runtime gets one while the server runs. The visitor's own actions still use their session. React and React Native are clients of your API. They are not site hosts.",
    scope: "the scopes you grant the site, for the ephemeral key only",
    before: ["A Next.js app you are willing to deploy.", "Guest reads for published posts or active products, so the public pages do not need a key."],
    steps: [
      "Create a site in the Console and connect the repo or upload the build.",
      "Public pages call Appwrite as a guest or with the visitor session.",
      "Use the ephemeral key only for work a visitor must not be allowed to do.",
      "Do not copy that key into a NEXT_PUBLIC variable."
    ],
    blocks: [{
      title: "Visitor session, not the site key",
      returns: "Published rows the guest role can read. The site key never appears in the browser.",
      code: {
        react: [
          "// This app is a client. Deploying it is a host's job.",
          "// Call the same TablesDB methods against your endpoint."
        ].join("\n"),
        next: [
          "// Public catalog, no API key:",
          "const client = new Client()",
          "  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)",
          "  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID);",
          "const tables = new TablesDB(client);",
          "const page = await tables.listRows({",
          "  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "  tableId: 'products',",
          "  queries: [Query.equal('status', 'active'), Query.limit(24)],",
          "});",
          "",
          "// APPWRITE_SITE_API_KEY, when the Sites runtime injects it,",
          "// stays in a server function. Never prefix it with NEXT_PUBLIC_."
        ].join("\n"),
        native: [
          "// The phone is a client of the API.",
          "// It does not receive the site's ephemeral key."
        ].join("\n")
      }
    }],
    breakIt: "Render the catalog with the site's admin key so drafts show up on the marketing page. They will, for every visitor."
  });
})();
