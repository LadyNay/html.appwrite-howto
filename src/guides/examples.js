(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "contact",
    group: "Examples",
    title: "Contact form",
    summary: "The visitor submits name, email, and a message. A function writes an inquiries row, then sends two mails through Messaging: one to the admin user, and one to the address they typed. On node-appwrite 29, createEmail delivers to user ids, target ids, or topics. The typed address is stored on the row, and a target on a mailbox user is what the thank-you uses.",
    scope: "function execute for any; the function's key has rows.write, messages.write, users.read, and users.write",
    before: [
      "SMTP is configured. [[settings|Settings]] and [[messaging|Messaging]].",
      "An admin user who signed up with email, so they already have an email target. Put that user id in the function variable ADMIN_USER_ID.",
      "A mailbox user created in the Console. Its only job is to own targets for people who never registered. MAILBOX_USER_ID is that user id.",
      "Table inquiries: name (string), email (email), message (string, size large enough), status (enum: new). Row security on. No guest read and no guest create. The function inserts the row."
    ],
    steps: [
      "The form calls createExecution with JSON { name, email, message }. The function id can be public. The API key stays in the function runtime.",
      "The function checks the three fields, then createRow. Permissions are admin read only. status is new. The client does not choose either.",
      "Mail the admin with users: [ADMIN_USER_ID].",
      "listTargets on the mailbox user for that identifier. createTarget with providerType email when the list is empty. Mail the visitor with targets: [target.$id].",
      "Write the row before the mail. A mail failure still leaves the inquiry for you to read in the Console."
    ],
    blocks: [{
      title: "Submit the form",
      returns: "An execution. responseBody is JSON with the new row id when responseStatusCode is under 400.",
      code: {
        react: [
          "import { Functions } from 'appwrite';",
          "const functions = new Functions(client);",
          "const run = await functions.createExecution({",
          "  functionId: import.meta.env.VITE_CONTACT_FUNCTION_ID,",
          "  body: JSON.stringify({ name, email, message }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "const saved = JSON.parse(run.responseBody);"
        ].join("\n"),
        next: [
          "'use server';",
          "import { Client, Functions } from 'node-appwrite';",
          "",
          "export async function sendInquiry(formData) {",
          "  const client = new Client()",
          "    .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)",
          "    .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID);",
          "  const functions = new Functions(client);",
          "  const run = await functions.createExecution({",
          "    functionId: process.env.NEXT_PUBLIC_CONTACT_FUNCTION_ID,",
          "    body: JSON.stringify({",
          "      name: String(formData.get('name') || ''),",
          "      email: String(formData.get('email') || ''),",
          "      message: String(formData.get('message') || ''),",
          "    }),",
          "    async: false,",
          "  });",
          "  if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "  return JSON.parse(run.responseBody);",
          "}"
        ].join("\n"),
        native: [
          "import { Functions } from 'react-native-appwrite';",
          "const functions = new Functions(client);",
          "const run = await functions.createExecution({",
          "  functionId: process.env.EXPO_PUBLIC_CONTACT_FUNCTION_ID,",
          "  body: JSON.stringify({ name, email, message }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "const saved = JSON.parse(run.responseBody);"
        ].join("\n")
      }
    }, {
      title: "Store the row, then send both mails",
      body: "Same file on every host. Scopes: rows.write, messages.write, users.read, users.write. Execute: Any. Variables: DATABASE_ID, ADMIN_USER_ID, MAILBOX_USER_ID.",
      returns: "An inquiries row, then two message records. The admin message lists the admin user. The thank-you lists the target whose identifier is the visitor's email.",
      code: same([
        "import { Client, TablesDB, Users, Messaging, ID, Query, Permission, Role } from 'node-appwrite';",
        "",
        "export default async ({ req, res, error }) => {",
        "  const body = req.bodyJson || {};",
        "  const name = String(body.name || '').trim();",
        "  const email = String(body.email || '').trim();",
        "  const message = String(body.message || '').trim();",
        "  if (!name || !email.includes('@') || message.length < 2 || message.length > 5000) {",
        "    return res.json({ ok: false }, 400);",
        "  }",
        "",
        "  const client = new Client()",
        "    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)",
        "    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)",
        "    .setKey(req.headers['x-appwrite-key']);",
        "  const tables = new TablesDB(client);",
        "  const users = new Users(client);",
        "  const messaging = new Messaging(client);",
        "",
        "  const row = await tables.createRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'inquiries',",
        "    rowId: ID.unique(),",
        "    data: { name, email, message, status: 'new' },",
        "    permissions: [Permission.read(Role.label('admin'))],",
        "  });",
        "",
        "  await messaging.createEmail({",
        "    messageId: ID.unique(),",
        "    subject: 'New inquiry from ' + name,",
        "    content: name + ' <' + email + '>\\n\\n' + message,",
        "    users: [process.env.ADMIN_USER_ID],",
        "  });",
        "",
        "  const listed = await users.listTargets({",
        "    userId: process.env.MAILBOX_USER_ID,",
        "    queries: [Query.equal('identifier', email), Query.limit(1)],",
        "  });",
        "  const target = listed.targets[0] || await users.createTarget({",
        "    userId: process.env.MAILBOX_USER_ID,",
        "    targetId: ID.unique(),",
        "    providerType: 'email',",
        "    identifier: email,",
        "    name: name.slice(0, 128),",
        "  });",
        "  await messaging.createEmail({",
        "    messageId: ID.unique(),",
        "    subject: 'We received your message',",
        "    content: 'Thanks ' + name + '. We have it, and we will reply to ' + email + '.',",
        "    targets: [target.$id],",
        "  });",
        "",
        "  return res.json({ id: row.$id });",
        "};"
      ].join("\n"))
    }],
    breakIt: "Add emails: [email] because a newer Cloud doc shows that field. node-appwrite 29 createEmail does not take it. The admin user still gets a mail. The visitor does not. Also grant Role.any() create on inquiries and insert from the browser: the visitor can set their own read permission and then list the inbox."
  });

  add({
    id: "blog",
    group: "Examples",
    title: "Blog",
    summary: "A public page lists published posts and opens one by its slug. Drafts stay invisible to guests because they lack Role.any() read. That is [[publish|Draft and publish]]. A second permission, Role.users(), is a members' library: signed-in readers see it, and a guest client does not.",
    scope: "rows.read for guests on published posts",
    before: [
      "Table posts: title, slug (unique index), excerpt, body, category (string), tags (string array), status (enum draft or published), publishedAt (datetime).",
      "Key indexes on slug, status, category, and publishedAt. A fulltext index on title comes in [[blog-filters|Categories and tags]].",
      "The public client has no API key. [[sites|Sites]]."
    ],
    steps: [
      "The index query is status published, newest publishedAt first, limit 12.",
      "One post is Query.equal('slug', slug) and limit 1. An empty rows array is your 404.",
      "Related posts reuse the category, skip this row id, and stay on published.",
      "A members' post is published in the column and Permission.read(Role.users()) on the row. Guests use a client with no session, so listRows omits it."
    ],
    blocks: [{
      title: "Index, one post, three related",
      returns: "A page of posts, then either one row or an empty page. Related rows share the category.",
      code: {
        react: [
          "const index = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [",
          "    Query.equal('status', 'published'),",
          "    Query.orderDesc('publishedAt'),",
          "    Query.limit(12),",
          "  ],",
          "});",
          "",
          "const found = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [Query.equal('slug', slug), Query.limit(1)],",
          "});",
          "const post = found.rows[0];",
          "if (!post) throw new Error('missing');",
          "",
          "const related = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [",
          "    Query.equal('status', 'published'),",
          "    Query.equal('category', post.category),",
          "    Query.notEqual('$id', post.$id),",
          "    Query.limit(3),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "import { Query } from 'node-appwrite';",
          "",
          "const index = await tables.listRows({",
          "  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "  tableId: 'posts',",
          "  queries: [",
          "    Query.equal('status', 'published'),",
          "    Query.orderDesc('publishedAt'),",
          "    Query.limit(12),",
          "  ],",
          "});",
          "",
          "export default async function PostPage({ params }) {",
          "  const found = await tables.listRows({",
          "    databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "    tableId: 'posts',",
          "    queries: [Query.equal('slug', params.slug), Query.limit(1)],",
          "  });",
          "  const post = found.rows[0];",
          "  if (!post) return null;",
          "  const related = await tables.listRows({",
          "    databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "    tableId: 'posts',",
          "    queries: [",
          "      Query.equal('status', 'published'),",
          "      Query.equal('category', post.category),",
          "      Query.notEqual('$id', post.$id),",
          "      Query.limit(3),",
          "    ],",
          "  });",
          "  return { post, related: related.rows };",
          "}"
        ].join("\n"),
        native: [
          "const index = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [",
          "    Query.equal('status', 'published'),",
          "    Query.orderDesc('publishedAt'),",
          "    Query.limit(12),",
          "  ],",
          "});",
          "",
          "const found = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [Query.equal('slug', slug), Query.limit(1)],",
          "});",
          "const post = found.rows[0];"
        ].join("\n")
      }
    }, {
      title: "Members' library",
      returns: "The row shows up after login. The same query on a guest client returns an empty page.",
      code: {
        react: [
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'posts', rowId,",
          "  data: { status: 'published' },",
          "  permissions: [",
          "    Permission.read(Role.users()),",
          "    Permission.update(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'posts', rowId,",
          "  data: { status: 'published' },",
          "  permissions: [",
          "    Permission.read(Role.users()),",
          "    Permission.update(Role.label('admin')),",
          "  ],",
          "});"
        ].join("\n"),
        native: [
          "const library = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: [Query.equal('status', 'published'), Query.limit(12)],",
          "});",
          "// This client is the signed-in session. A guest client omits members-only rows."
        ].join("\n")
      }
    }],
    breakIt: "Publish by setting status to published and leave the draft's Role.user(author) permissions in place. Your index query is correct and the post is still missing for everyone else. Then drop the unique index and create two rows with the same slug. The page renders whichever row comes back first."
  });

  add({
    id: "blog-filters",
    group: "Examples",
    title: "Categories and tags",
    summary: "Category is an exact column, so the query is Query.equal. A tag is one value inside a string array, so the query is Query.containsAny with that one tag. A search box uses Query.search on title, which needs a fulltext index. Each of these is AND-ed with status published. Empty params are left out, the same rule as [[search|Search and filters]].",
    scope: "rows.read",
    before: [
      "[[blog|Blog]] table, plus a fulltext index on title and an index on tags before containsAny.",
      "Category values are the strings you actually stored, such as news or notes. The URL can show that string."
    ],
    steps: [
      "Category page: equal category, equal published, orderDesc publishedAt.",
      "Tag page: Query.containsAny('tags', [tag]) and equal published.",
      "Search: Query.search('title', q) and equal published. A short pause before the request keeps each keystroke from firing.",
      "Next.js reads searchParams q, category, and tag so the filtered URL can be shared."
    ],
    blocks: [{
      title: "Published, then one more filter",
      returns: "Posts that match every param you sent. An exception names a missing index. An empty page means nothing matched.",
      code: {
        react: [
          "export function postQueries(params) {",
          "  const queries = [",
          "    Query.equal('status', 'published'),",
          "    Query.orderDesc('publishedAt'),",
          "    Query.limit(12),",
          "  ];",
          "  if (params.q) queries.push(Query.search('title', params.q));",
          "  if (params.category) queries.push(Query.equal('category', params.category));",
          "  if (params.tag) queries.push(Query.containsAny('tags', [params.tag]));",
          "  if (params.cursor) queries.push(Query.cursorAfter(params.cursor));",
          "  return queries;",
          "}",
          "",
          "let timer;",
          "function onChange(next) {",
          "  clearTimeout(timer);",
          "  timer = setTimeout(() => load({ ...next, cursor: undefined }), 300);",
          "}",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts',",
          "  queries: postQueries(params),",
          "});"
        ].join("\n"),
        next: [
          "import { Query } from 'node-appwrite';",
          "",
          "export function postQueries(params) {",
          "  const queries = [",
          "    Query.equal('status', 'published'),",
          "    Query.orderDesc('publishedAt'),",
          "    Query.limit(12),",
          "  ];",
          "  if (params.q) queries.push(Query.search('title', params.q));",
          "  if (params.category) queries.push(Query.equal('category', params.category));",
          "  if (params.tag) queries.push(Query.containsAny('tags', [params.tag]));",
          "  if (params.cursor) queries.push(Query.cursorAfter(params.cursor));",
          "  return queries;",
          "}",
          "",
          "export default async function BlogPage({ searchParams }) {",
          "  const page = await tables.listRows({",
          "    databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "    tableId: 'posts',",
          "    queries: postQueries(searchParams),",
          "  });",
          "  return page.rows;",
          "}"
        ].join("\n"),
        native: [
          "const queries = [",
          "  Query.equal('status', 'published'),",
          "  Query.orderDesc('publishedAt'),",
          "  Query.limit(12),",
          "];",
          "if (q) queries.push(Query.search('title', q));",
          "if (category) queries.push(Query.equal('category', category));",
          "if (tag) queries.push(Query.containsAny('tags', [tag]));",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'posts', queries,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Store tags as one comma-separated string. containsAny looks for an element of an array, so split them into a string array, index it, and pass one tag in the list. Then search before the fulltext index exists and read the exception."
  });

  add({
    id: "blog-comments",
    group: "Examples",
    title: "Comments and approval",
    summary: "A signed-in reader submits a comment. It is stored as pending and only the author and an admin can read it. The public post asks for status approved, and the permission list is what actually hides the pending ones. An admin function is the only writer that may flip status and add Role.any() read. On approval it mails the author, who already has an email target from registration.",
    scope: "comment function execute for users; approve function execute for label admin; both keys have rows.read and rows.write; approve also has messages.write",
    before: [
      "[[blog|Blog]] and a signed-in session. [[login|Login]].",
      "Table comments: postId (string), userId (string), body (string), status (enum pending, approved, rejected). Indexes on postId, userId, and status.",
      "Row security on. Guests have no create permission. [[comments|Comments]] is the same shape without the queue."
    ],
    steps: [
      "The form calls the comment function with postId and body. The function reads the caller from the x-appwrite-user-id header, forces status pending, and sets read for that user and for label admin. It does not grant update to the author.",
      "The public list is equal postId, equal approved, orderDesc $createdAt. A guest client never receives pending rows.",
      "The author lists their own with equal userId. Pending ones are in that page because they can read them.",
      "Approve and reject go through a second function. Execute permission is Role.label('admin'). It loads the row, then writes status and the permission list from the database, not from the form.",
      "Approval also createEmail with users: [row.userId]."
    ],
    blocks: [{
      title: "Submit, then list what you are allowed to see",
      returns: "The new comment id. The public page is approved rows. The author's page includes their pending rows.",
      code: {
        react: [
          "const run = await functions.createExecution({",
          "  functionId: import.meta.env.VITE_COMMENT_FUNCTION_ID,",
          "  body: JSON.stringify({ postId, body }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "",
          "const publicComments = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'comments',",
          "  queries: [",
          "    Query.equal('postId', postId),",
          "    Query.equal('status', 'approved'),",
          "    Query.orderDesc('$createdAt'),",
          "    Query.limit(50),",
          "  ],",
          "});",
          "const mine = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'comments',",
          "  queries: [Query.equal('userId', me.$id), Query.equal('postId', postId)],",
          "});"
        ].join("\n"),
        next: [
          "const run = await functions.createExecution({",
          "  functionId: process.env.NEXT_PUBLIC_COMMENT_FUNCTION_ID,",
          "  body: JSON.stringify({ postId, body }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "",
          "const publicComments = await tables.listRows({",
          "  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID,",
          "  tableId: 'comments',",
          "  queries: [",
          "    Query.equal('postId', postId),",
          "    Query.equal('status', 'approved'),",
          "    Query.orderDesc('$createdAt'),",
          "    Query.limit(50),",
          "  ],",
          "});"
        ].join("\n"),
        native: [
          "const run = await functions.createExecution({",
          "  functionId: process.env.EXPO_PUBLIC_COMMENT_FUNCTION_ID,",
          "  body: JSON.stringify({ postId, body }),",
          "  async: false,",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "",
          "const publicComments = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'comments',",
          "  queries: [",
          "    Query.equal('postId', postId),",
          "    Query.equal('status', 'approved'),",
          "    Query.orderDesc('$createdAt'),",
          "  ],",
          "});"
        ].join("\n")
      }
    }, {
      title: "Force pending on create",
      body: "Execute: Users. Scopes: rows.write. The user id comes from the runtime, not the JSON.",
      returns: "A comments row with status pending. The author can getRow it. A guest cannot.",
      code: same([
        "import { Client, TablesDB, ID, Permission, Role } from 'node-appwrite';",
        "",
        "export default async ({ req, res }) => {",
        "  const userId = req.headers['x-appwrite-user-id'];",
        "  const body = req.bodyJson || {};",
        "  const postId = String(body.postId || '');",
        "  const text = String(body.body || '').trim();",
        "  if (!userId || !postId || text.length < 1 || text.length > 2000) {",
        "    return res.json({ ok: false }, 400);",
        "  }",
        "  const client = new Client()",
        "    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)",
        "    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)",
        "    .setKey(req.headers['x-appwrite-key']);",
        "  const tables = new TablesDB(client);",
        "  const row = await tables.createRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'comments',",
        "    rowId: ID.unique(),",
        "    data: { postId, userId, body: text, status: 'pending' },",
        "    permissions: [",
        "      Permission.read(Role.user(userId)),",
        "      Permission.read(Role.label('admin')),",
        "      Permission.update(Role.label('admin')),",
        "    ],",
        "  });",
        "  return res.json({ id: row.$id });",
        "};"
      ].join("\n"))
    }, {
      title: "Admin approves, or rejects",
      body: "A second function. Execute: label admin. Scopes: rows.read, rows.write, messages.write. status in the JSON may only be approved or rejected.",
      returns: "The comment's status changes. Approved adds guest read and emails that user id. Rejected leaves the row visible to the author and the admin.",
      code: same([
        "import { Client, TablesDB, Messaging, ID, Permission, Role } from 'node-appwrite';",
        "",
        "export default async ({ req, res }) => {",
        "  const body = req.bodyJson || {};",
        "  const commentId = String(body.commentId || '');",
        "  const status = body.status === 'approved' ? 'approved' : 'rejected';",
        "  if (!commentId) return res.json({ ok: false }, 400);",
        "",
        "  const client = new Client()",
        "    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)",
        "    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)",
        "    .setKey(req.headers['x-appwrite-key']);",
        "  const tables = new TablesDB(client);",
        "  const row = await tables.getRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'comments',",
        "    rowId: commentId,",
        "  });",
        "  const permissions = [",
        "    Permission.read(Role.user(row.userId)),",
        "    Permission.read(Role.label('admin')),",
        "    Permission.update(Role.label('admin')),",
        "  ];",
        "  if (status === 'approved') permissions.unshift(Permission.read(Role.any()));",
        "  await tables.updateRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'comments',",
        "    rowId: commentId,",
        "    data: { status },",
        "    permissions,",
        "  });",
        "  if (status === 'approved') {",
        "    const messaging = new Messaging(client);",
        "    await messaging.createEmail({",
        "      messageId: ID.unique(),",
        "      subject: 'Your comment is on the post',",
        "      content: 'It is visible on the post now.',",
        "      users: [row.userId],",
        "    });",
        "  }",
        "  return res.json({ id: commentId, status });",
        "};"
      ].join("\n"))
    }],
    breakIt: "Let the browser updateRow status to approved. The author has no update permission, so it is 403, and the public page stays the same. Then approve in the function but forget to add Role.any() read. The column says approved and a guest still cannot see the row. Then set the approve function's execute permission to Any, and call it signed out with someone else's comment id."
  });

  add({
    id: "bookings",
    group: "Examples",
    title: "Book a slot",
    summary: "A lesson, a table, or a call is one row. slotKey is serviceId plus the start time, and that column has a unique index. The second person to take the same slot gets 409. Cancel deletes the row, which frees the key. Keeping the row and only changing status to cancelled leaves the slot taken.",
    scope: "rows.read, rows.write, and rows.delete for the signed-in user on their own rows",
    before: [
      "A session. [[login|Login]].",
      "Table bookings: slotKey (string, unique index), serviceId, startsAt (datetime), userId, status (enum booked). Row security on."
    ],
    steps: [
      "Build slotKey in one place, on the client and in any reminder function, with the same format. Example: service id, a colon, then the ISO start.",
      "createRow with read and delete for Role.user(me.$id), and read for label admin.",
      "My bookings are Query.equal('userId', me.$id) and orderAsc startsAt.",
      "Cancel is deleteRow. The unique index releases slotKey when the row is gone."
    ],
    blocks: [{
      title: "Take the slot, list mine, cancel",
      returns: "The booking row, or a 409 whose message is a conflict on slotKey. deleteRow returns an empty object and the next create for that slot succeeds.",
      code: {
        react: [
          "const slotKey = serviceId + ':' + startsAt;",
          "const booking = await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'bookings', rowId: ID.unique(),",
          "  data: { slotKey, serviceId, startsAt, userId: me.$id, status: 'booked' },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "    Permission.read(Role.label('admin')),",
          "  ],",
          "});",
          "const mine = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'bookings',",
          "  queries: [Query.equal('userId', me.$id), Query.orderAsc('startsAt')],",
          "});",
          "await tables.deleteRow({",
          "  databaseId: DATABASE_ID, tableId: 'bookings', rowId: booking.$id,",
          "});"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const db = process.env.APPWRITE_DATABASE_ID;",
          "const slotKey = serviceId + ':' + startsAt;",
          "const booking = await tables.createRow({",
          "  databaseId: db, tableId: 'bookings', rowId: ID.unique(),",
          "  data: { slotKey, serviceId, startsAt, userId, status: 'booked' },",
          "  permissions: [",
          "    Permission.read(Role.user(userId)),",
          "    Permission.delete(Role.user(userId)),",
          "    Permission.read(Role.label('admin')),",
          "  ],",
          "});",
          "const mine = await tables.listRows({",
          "  databaseId: db, tableId: 'bookings',",
          "  queries: [Query.equal('userId', userId), Query.orderAsc('startsAt')],",
          "});"
        ].join("\n"),
        native: [
          "const slotKey = serviceId + ':' + startsAt;",
          "const booking = await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'bookings', rowId: ID.unique(),",
          "  data: { slotKey, serviceId, startsAt, userId: me.$id, status: 'booked' },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "    Permission.read(Role.label('admin')),",
          "  ],",
          "});",
          "await tables.deleteRow({",
          "  databaseId: DATABASE_ID, tableId: 'bookings', rowId: booking.$id,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Skip the unique index and rely on reading the table first. Two phones pass the check, then both createRow, and the hour is double-booked. Then cancel by updateRow status cancelled. The row remains, the unique key remains, and the next person still gets 409."
  });

  add({
    id: "photo-upload",
    group: "Examples",
    title: "Image upload",
    summary: "The photos bucket is the S3 bucket from [[s3|S3 linking]]. The browser and the phone upload with Storage.createFile, so the API key stays on the server. onProgress receives a percent in progress, plus sizeUploaded, chunksUploaded, and chunksTotal. That percent is the bar. getFileView is the address you put on an image. A public read permission is what lets that address load, because an img tag does not send the session.",
    scope: "files.create on the photos bucket for the signed-in user; files.read for Role.any() if the image is public",
    before: [
      "A session. [[login|Login]].",
      "Bucket photos. File security on. Allowed extensions jpg, png, webp.",
      "[[storage|Upload and download]] for the calls. [[s3|S3 linking]] if a server later reads the same bucket with the AWS SDK."
    ],
    steps: [
      "Pass the file and onProgress to createFile. Set the bar to event.progress. It moves from 0 to 100.",
      "Grant Role.any() read when the picture is meant to be seen in an img tag. Grant delete to the uploader.",
      "Web getFileView returns the URL string. React Native getFileViewURL is positional and returns a URL. Use that string as the image source.",
      "Save uploaded.$id on the row that owns the picture, the same way [[avatars|Avatars]] stores avatarFileId."
    ],
    blocks: [{
      title: "Bar, then the image address",
      returns: "A file ($id, name, mimeType, size) when the promise resolves. During the upload, event.progress is the percent. The view URL loads the bytes for anyone when Role.any() can read.",
      code: {
        react: [
          "import { ID, Permission, Role, Storage } from 'appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'photos',",
          "  fileId: ID.unique(),",
          "  file: input.files[0],",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "  onProgress: (event) => setPercent(event.progress),",
          "});",
          "const src = storage.getFileView('photos', uploaded.$id);"
        ].join("\n"),
        next: [
          "'use client';",
          "import { ID, Permission, Role, Storage } from 'appwrite';",
          "",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'photos',",
          "  fileId: ID.unique(),",
          "  file: input.files[0],",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "  onProgress: (event) => setPercent(event.progress),",
          "});",
          "const src = storage.getFileView('photos', uploaded.$id);"
        ].join("\n"),
        native: [
          "import { ID, Permission, Role, Storage } from 'react-native-appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'photos',",
          "  fileId: ID.unique(),",
          "  file: { name: asset.fileName, type: asset.mimeType, size: asset.fileSize, uri: asset.uri },",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "  onProgress: (event) => setPercent(event.progress),",
          "});",
          "const src = storage.getFileViewURL('photos', uploaded.$id).toString();"
        ].join("\n")
      }
    }],
    breakIt: "Leave the read permission as Role.user(you) and set an img src to getFileView. The upload succeeds and the bar hits 100. The image request is 403, because that request does not carry the session. Add Role.any() read, or fetch the bytes with the SDK instead of an img tag."
  });

  add({
    id: "newsletter",
    group: "Examples",
    title: "Newsletter",
    summary: "A topic is the list. createSubscriber attaches one email target to that topic. createEmail with topics sends one message to every subscriber. A signed-in reader already has an email target on account.get(). A visitor who only types an address uses the mailbox user from [[contact|Contact form]], because createEmail on this SDK does not take a raw address.",
    scope: "the topic allows this user to subscribe; the send runs in a function with messages.write",
    before: [
      "SMTP from [[settings|Settings]]. A topic named newsletter in the Console. Subscribe permission Any, or Users if only accounts may join.",
      "[[messaging|Messaging]] for targets and createEmail."
    ],
    steps: [
      "Signed in: account.get(), find the target whose providerType is email, createSubscriber with subscriberId set to the user id.",
      "Unsubscribe is deleteSubscriber with that same subscriber id.",
      "A public box calls a function. The function finds or creates a target on the mailbox user, then createSubscriber, and stores the email plus subscriber id.",
      "Sending the issue is createEmail with topics: ['newsletter']. The client does not send it."
    ],
    blocks: [{
      title: "Join and leave",
      returns: "A subscriber. A second subscribe with the same subscriber id is 409. deleteSubscriber returns an empty object, and the next issue skips that target.",
      code: {
        react: [
          "import { Messaging } from 'appwrite';",
          "const messaging = new Messaging(client);",
          "const me = await account.get();",
          "const target = me.targets.find((item) => item.providerType === 'email');",
          "await messaging.createSubscriber({",
          "  topicId: 'newsletter',",
          "  subscriberId: me.$id,",
          "  targetId: target.$id,",
          "});",
          "await messaging.deleteSubscriber({ topicId: 'newsletter', subscriberId: me.$id });"
        ].join("\n"),
        next: [
          "const me = await account.get();",
          "const target = me.targets.find((item) => item.providerType === 'email');",
          "const messaging = new Messaging(sessionClient);",
          "await messaging.createSubscriber({",
          "  topicId: 'newsletter',",
          "  subscriberId: me.$id,",
          "  targetId: target.$id,",
          "});"
        ].join("\n"),
        native: [
          "import { Messaging } from 'react-native-appwrite';",
          "const messaging = new Messaging(client);",
          "const me = await account.get();",
          "const target = me.targets.find((item) => item.providerType === 'email');",
          "await messaging.createSubscriber({",
          "  topicId: 'newsletter',",
          "  subscriberId: me.$id,",
          "  targetId: target.$id,",
          "});"
        ].join("\n")
      }
    }, {
      title: "Public signup, then send the issue",
      body: "The calls below sit in the function, after the client from [[contact|Contact form]]. Scopes: messages.write, users.read, users.write, rows.write. Execute: Any. The send call belongs in a second function whose execute permission is label admin.",
      returns: "A signup row and a subscriber. The issue message lists the topic, not each address.",
      code: same([
        "import { Client, Users, Messaging, TablesDB, ID, Query, Permission, Role } from 'node-appwrite';",
        "",
        "const listed = await users.listTargets({",
        "  userId: process.env.MAILBOX_USER_ID,",
        "  queries: [Query.equal('identifier', email), Query.limit(1)],",
        "});",
        "const target = listed.targets[0] || await users.createTarget({",
        "  userId: process.env.MAILBOX_USER_ID,",
        "  targetId: ID.unique(),",
        "  providerType: 'email',",
        "  identifier: email,",
        "});",
        "const subscriberId = ID.unique();",
        "await messaging.createSubscriber({",
        "  topicId: 'newsletter',",
        "  subscriberId,",
        "  targetId: target.$id,",
        "});",
        "await tables.createRow({",
        "  databaseId: process.env.DATABASE_ID,",
        "  tableId: 'newsletterSignups',",
        "  rowId: ID.unique(),",
        "  data: { email, subscriberId },",
        "  permissions: [Permission.read(Role.label('admin'))],",
        "});",
        "",
        "await messaging.createEmail({",
        "  messageId: ID.unique(),",
        "  subject: 'This week',",
        "  content: body,",
        "  topics: ['newsletter'],",
        "});"
      ].join("\n"))
    }],
    breakIt: "Call createEmail from the browser with the visitor's typed address in users. users wants user ids. The call fails or mails the wrong person. Subscribe them to the topic, and send with topics."
  });

  add({
    id: "invoices",
    group: "Examples",
    title: "Recurring invoices",
    summary: "A subscription row holds cents, intervalDays, and nextAt. A daily cron, the same idea as [[cron|Cron]], loads subscriptions whose nextAt has passed, writes an invoice, builds a one-page PDF, stores it in a private bucket, and mails the user with that file attached. The attachment string is bucketId:fileId. Price stays integer cents.",
    scope: "function scopes rows.read, rows.write, files.write, messages.write; the bucket is not public",
    before: [
      "Table subscriptions: userId, cents (integer), intervalDays (integer), nextAt (datetime), status (enum active or paused). Index status and nextAt.",
      "Table invoices: invoiceKey (string, unique), subscriptionId, period, cents, fileId, status (enum sent). ",
      "Bucket invoices. File security on. No Role.any() read.",
      "npm install pdf-lib inside the function. SMTP is configured."
    ],
    steps: [
      "Schedule the function every morning. The run has no user id. It uses the function key.",
      "listRows where status is active and nextAt is lessThanEqual now.",
      "invoiceKey is the subscription id, an underscore, and the date. The unique index makes a second run the same morning return 409. Skip that subscription.",
      "pdf-lib draws the period and the amount. InputFile.fromBuffer uploads the bytes. permissions read for Role.user(that user).",
      "createEmail users: [userId] and attachments: ['invoices:' + file.$id]. Then set nextAt forward by intervalDays."
    ],
    blocks: [{
      title: "One morning's run",
      body: "Same file on every host. Wrap createRow in a check for code 409 so a repeated cron does not send a second PDF.",
      returns: "An invoices row, a private PDF, and a message. The user opens the file with the Storage SDK while signed in. A guest getFileView of that id is 403.",
      code: same([
        "import { PDFDocument, StandardFonts } from 'pdf-lib';",
        "import { Client, TablesDB, Storage, Messaging, ID, InputFile, Query, Permission, Role } from 'node-appwrite';",
        "export default async ({ req, res }) => {",
        "  const client = new Client()",
        "    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)",
        "    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)",
        "    .setKey(req.headers['x-appwrite-key']);",
        "  const tables = new TablesDB(client);",
        "  const storage = new Storage(client);",
        "  const messaging = new Messaging(client);",
        "",
        "  const now = new Date().toISOString();",
        "  const due = await tables.listRows({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'subscriptions',",
        "    queries: [",
        "      Query.equal('status', 'active'),",
        "      Query.lessThanEqual('nextAt', now),",
        "      Query.limit(25),",
        "    ],",
        "  });",
        "  for (const sub of due.rows) {",
        "    const period = String(sub.nextAt).slice(0, 10);",
        "    const invoiceKey = (sub.$id + '_' + period).slice(0, 36);",
        "    try {",
        "      await tables.createRow({",
        "        databaseId: process.env.DATABASE_ID,",
        "        tableId: 'invoices',",
        "        rowId: ID.unique(),",
        "        data: { invoiceKey, subscriptionId: sub.$id, period, cents: sub.cents, fileId: '', status: 'sent' },",
        "        permissions: [Permission.read(Role.user(sub.userId))],",
        "      });",
        "    } catch (cause) {",
        "      if (cause.code === 409) continue;",
        "      throw cause;",
        "    }",
        "    const pdf = await PDFDocument.create();",
        "    const page = pdf.addPage();",
        "    const font = await pdf.embedFont(StandardFonts.Helvetica);",
        "    const amount = (sub.cents / 100).toFixed(2);",
        "    page.drawText('Invoice ' + period, { x: 50, y: 740, size: 18, font });",
        "    page.drawText(amount + ' due', { x: 50, y: 710, size: 12, font });",
        "    const bytes = await pdf.save();",
        "    const file = await storage.createFile({",
        "      bucketId: 'invoices',",
        "      fileId: ID.unique(),",
        "      file: InputFile.fromBuffer(bytes, 'invoice-' + period + '.pdf'),",
        "      permissions: [Permission.read(Role.user(sub.userId))],",
        "    });",
        "    await messaging.createEmail({",
        "      messageId: ID.unique(),",
        "      subject: 'Invoice ' + period,",
        "      content: 'Your invoice is attached.',",
        "      users: [sub.userId],",
        "      attachments: ['invoices:' + file.$id],",
        "    });",
        "    const nextAt = new Date(sub.nextAt);",
        "    nextAt.setUTCDate(nextAt.getUTCDate() + Number(sub.intervalDays));",
        "    await tables.updateRow({",
        "      databaseId: process.env.DATABASE_ID,",
        "      tableId: 'subscriptions',",
        "      rowId: sub.$id,",
        "      data: { nextAt: nextAt.toISOString() },",
        "    });",
        "  }",
        "  return res.json({ invoiced: due.rows.length });",
        "};"
      ].join("\n"))
    }],
    breakIt: "Bump nextAt before the unique invoice row exists. The mail fails, the next morning the query skips the subscription, and the customer never gets a PDF. Write the invoice row first. Then run the cron twice in one day and watch the second pass stop on 409."
  });

  add({
    id: "todos",
    group: "Examples",
    title: "Todos and reminders",
    summary: "A todo is a row: title, notes, dueAt, remindAt, done, reminded, userId. The screen lists what is still open. A cron, as in [[cron|Cron]], mails you when remindAt has passed and reminded is still false, then sets reminded so tomorrow's run stays quiet.",
    scope: "rows.read and rows.write on your own rows; the cron function has rows.read, rows.write, and messages.write",
    before: [
      "A session. [[login|Login]]. SMTP if the reminder is email. [[messaging|Messaging]].",
      "Table todos. Indexes on userId, done, reminded, and remindAt. Row security on."
    ],
    steps: [
      "Create with done false and reminded false. Read and update stay on Role.user(you).",
      "The open list is equal userId, equal done false, orderAsc dueAt.",
      "Checking the box is updateRow data done true.",
      "The morning function lists done false, reminded false, remindAt lessThanEqual now. It createEmail to that userId, then sets reminded true."
    ],
    blocks: [{
      title: "Add, list, complete",
      returns: "Your open todos. Another user's rows are absent, because the permission is yours.",
      code: {
        react: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'todos', rowId: ID.unique(),",
          "  data: { title, notes, dueAt, remindAt, done: false, reminded: false, userId: me.$id },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});",
          "const open = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'todos',",
          "  queries: [",
          "    Query.equal('userId', me.$id),",
          "    Query.equal('done', false),",
          "    Query.orderAsc('dueAt'),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'todos', rowId,",
          "  data: { done: true },",
          "});"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const db = process.env.APPWRITE_DATABASE_ID;",
          "await tables.createRow({",
          "  databaseId: db, tableId: 'todos', rowId: ID.unique(),",
          "  data: { title, notes, dueAt, remindAt, done: false, reminded: false, userId },",
          "  permissions: [Permission.read(Role.user(userId)), Permission.update(Role.user(userId))],",
          "});",
          "const open = await tables.listRows({",
          "  databaseId: db, tableId: 'todos',",
          "  queries: [Query.equal('userId', userId), Query.equal('done', false), Query.orderAsc('dueAt')],",
          "});"
        ].join("\n"),
        native: [
          "const open = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'todos',",
          "  queries: [",
          "    Query.equal('userId', me.$id),",
          "    Query.equal('done', false),",
          "    Query.orderAsc('dueAt'),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'todos', rowId,",
          "  data: { done: true },",
          "});"
        ].join("\n")
      }
    }, {
      title: "Mail the ones that are due",
      body: "Schedule it each morning. Same file on every host. Build the client, tables, and messaging the way [[contact|Contact form]] does.",
      returns: "One email per due todo, then reminded true. A finished todo is skipped because done is true.",
      code: same([
        "const due = await tables.listRows({",
        "  databaseId: process.env.DATABASE_ID,",
        "  tableId: 'todos',",
        "  queries: [",
        "    Query.equal('done', false),",
        "    Query.equal('reminded', false),",
        "    Query.lessThanEqual('remindAt', new Date().toISOString()),",
        "    Query.limit(50),",
        "  ],",
        "});",
        "for (const todo of due.rows) {",
        "  await messaging.createEmail({",
        "    messageId: ID.unique(),",
        "    subject: 'Reminder: ' + todo.title,",
        "    content: todo.notes || 'This todo is due.',",
        "    users: [todo.userId],",
        "  });",
        "  await tables.updateRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'todos',",
        "    rowId: todo.$id,",
        "    data: { reminded: true },",
        "  });",
        "}"
      ].join("\n"))
    }],
    breakIt: "Send the reminder and forget to set reminded. Tomorrow's cron sends the same mail again. Then grant Role.users() read so the list is easy to build. You are now reading someone else's todos."
  });

  add({
    id: "kanban",
    group: "Examples",
    title: "Kanban",
    summary: "A board is a team. Lists are the columns. Cards store listId, boardId, title, and an integer order. Moving a card is updateRow on listId and order. There is no drag API. The screen draws the columns, and realtime from [[realtime|Realtime]] tells the other people the card moved. Who may open the board is [[invites|Invites]].",
    scope: "rows.read and rows.write for Role.team(the board team)",
    before: [
      "Tables boards (name, teamId), lists (boardId, name, order), cards (boardId, listId, title, order). Indexes on boardId, listId, and order.",
      "A team per board. [[teams|Teams]]. Row security on. Permissions use Role.team(teamId), not Role.users()."
    ],
    steps: [
      "Create the team, then the board row, then three lists: To do, Doing, Done, with order 0, 1, and 2.",
      "Create a card on the first list with order 0 and the same team permissions.",
      "A drop calls updateRow with the destination listId and the new order.",
      "Subscribe to card updates. If payload.boardId is this board, replace that card in local state.",
      "Load each column with equal listId and orderAsc order."
    ],
    blocks: [{
      title: "Column, card, and a move",
      returns: "The card's listId changes. listRows for the old column no longer returns it. The new column returns it in order.",
      code: {
        react: [
          "const team = await teams.create({ teamId: ID.unique(), name: boardName });",
          "const board = await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'boards', rowId: ID.unique(),",
          "  data: { name: boardName, teamId: team.$id },",
          "  permissions: [Permission.read(Role.team(team.$id)), Permission.update(Role.team(team.$id, 'owner'))],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'cards', rowId: ID.unique(),",
          "  data: { boardId: board.$id, listId, title, order: 0 },",
          "  permissions: [Permission.read(Role.team(team.$id)), Permission.update(Role.team(team.$id))],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'cards', rowId: cardId,",
          "  data: { listId: destinationListId, order: nextOrder },",
          "});",
          "const column = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'cards',",
          "  queries: [Query.equal('listId', destinationListId), Query.orderAsc('order')],",
          "});"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const db = process.env.APPWRITE_DATABASE_ID;",
          "await tables.updateRow({",
          "  databaseId: db, tableId: 'cards', rowId: cardId,",
          "  data: { listId: destinationListId, order: nextOrder },",
          "});",
          "const column = await tables.listRows({",
          "  databaseId: db, tableId: 'cards',",
          "  queries: [Query.equal('listId', listId), Query.orderAsc('order')],",
          "});"
        ].join("\n"),
        native: [
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'cards', rowId: cardId,",
          "  data: { listId: destinationListId, order: nextOrder },",
          "});",
          "const column = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'cards',",
          "  queries: [Query.equal('boardId', boardId), Query.orderAsc('order')],",
          "});"
        ].join("\n")
      }
    }, {
      title: "Another person sees the drop",
      returns: "An update event whose payload is the card. Ignore a payload whose boardId is a different board.",
      code: {
        react: [
          "import { Channel } from 'appwrite';",
          "const channel = Channel.tablesdb(DATABASE_ID).table('cards').row().update().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.boardId === boardId) replaceCard(event.payload);",
          "});"
        ].join("\n"),
        next: [
          "'use client';",
          "import { Channel } from 'appwrite';",
          "const channel = Channel.tablesdb(process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID)",
          "  .table('cards').row().update().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.boardId === boardId) replaceCard(event.payload);",
          "});"
        ].join("\n"),
        native: [
          "import { Channel } from 'react-native-appwrite';",
          "const channel = Channel.tablesdb(DATABASE_ID).table('cards').row().update().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.boardId === boardId) replaceCard(event.payload);",
          "});",
          "return () => unsubscribe();"
        ].join("\n")
      }
    }],
    breakIt: "Grant Role.users() read on cards so the first demo is easy. Every signed-in person sees every board. Then move a card by changing only a local array. The other browser still shows the old column until you updateRow."
  });

  add({
    id: "calendar",
    group: "Examples",
    title: "Calendar",
    summary: "An event has startsAt, endsAt, and a kind of event or meeting. A month view is a range on startsAt. A meeting also has invite rows. Someone who already has an account gets a row they can accept. Someone who does not is [[invites|an auth invite]] to the team. A cron reminds accepted people shortly before startsAt.",
    scope: "rows.read and rows.write for the team; the reminder function has rows.read, rows.write, and messages.write",
    before: [
      "Table events: title, startsAt, endsAt, kind (enum event or meeting), teamId, reminded (boolean). Indexes on teamId, kind, startsAt, reminded.",
      "Table meetingInvites: eventId, userId, status (enum pending, accepted, declined). Indexes on eventId and status.",
      "[[teams|Teams]] so the people in the room share Role.team."
    ],
    steps: [
      "The visible month is greaterThanEqual startsAt at the first instant, and lessThan startsAt at the first instant of the next month. orderAsc startsAt.",
      "Create a meeting, then one meetingInvites row per guest user id. They get read and update on that invite. The organizer gets read.",
      "Accept is their updateRow status accepted.",
      "The reminder function loads meetings with reminded false whose startsAt is between now and 15 minutes from now. It mails each accepted userId, then sets reminded true."
    ],
    blocks: [{
      title: "Month, meeting, accept",
      returns: "Events in that range. The guest's invite list includes the pending row. After accept, status is accepted.",
      code: {
        react: [
          "const month = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'events',",
          "  queries: [",
          "    Query.equal('teamId', teamId),",
          "    Query.greaterThanEqual('startsAt', monthStart),",
          "    Query.lessThan('startsAt', monthEnd),",
          "    Query.orderAsc('startsAt'),",
          "  ],",
          "});",
          "const meeting = await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'events', rowId: ID.unique(),",
          "  data: { title, startsAt, endsAt, kind: 'meeting', teamId, reminded: false },",
          "  permissions: [Permission.read(Role.team(teamId)), Permission.update(Role.user(me.$id))],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'meetingInvites', rowId: ID.unique(),",
          "  data: { eventId: meeting.$id, userId: guestId, status: 'pending' },",
          "  permissions: [",
          "    Permission.read(Role.user(guestId)),",
          "    Permission.update(Role.user(guestId)),",
          "    Permission.read(Role.user(me.$id)),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'meetingInvites', rowId: inviteId,",
          "  data: { status: 'accepted' },",
          "});"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const db = process.env.APPWRITE_DATABASE_ID;",
          "const month = await tables.listRows({",
          "  databaseId: db, tableId: 'events',",
          "  queries: [",
          "    Query.greaterThanEqual('startsAt', monthStart),",
          "    Query.lessThan('startsAt', monthEnd),",
          "    Query.orderAsc('startsAt'),",
          "  ],",
          "});"
        ].join("\n"),
        native: [
          "const month = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'events',",
          "  queries: [",
          "    Query.equal('teamId', teamId),",
          "    Query.greaterThanEqual('startsAt', monthStart),",
          "    Query.lessThan('startsAt', monthEnd),",
          "    Query.orderAsc('startsAt'),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'meetingInvites', rowId: inviteId,",
          "  data: { status: 'accepted' },",
          "});"
        ].join("\n")
      }
    }, {
      title: "Remind accepted guests",
      body: "Run every few minutes. Same file on every host. Build the client the way [[contact|Contact form]] does. 15 minutes is the window you type into the query.",
      returns: "One mail per accepted guest, then reminded true on the meeting so the next run skips it.",
      code: same([
        "const now = new Date();",
        "const soon = new Date(now.getTime() + 15 * 60 * 1000).toISOString();",
        "const upcoming = await tables.listRows({",
        "  databaseId: process.env.DATABASE_ID,",
        "  tableId: 'events',",
        "  queries: [",
        "    Query.equal('kind', 'meeting'),",
        "    Query.equal('reminded', false),",
        "    Query.greaterThanEqual('startsAt', now.toISOString()),",
        "    Query.lessThanEqual('startsAt', soon),",
        "    Query.limit(25),",
        "  ],",
        "});",
        "for (const meeting of upcoming.rows) {",
        "  const guests = await tables.listRows({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'meetingInvites',",
        "    queries: [Query.equal('eventId', meeting.$id), Query.equal('status', 'accepted'), Query.limit(50)],",
        "  });",
        "  for (const guest of guests.rows) {",
        "    await messaging.createEmail({",
        "      messageId: ID.unique(),",
        "      subject: 'Soon: ' + meeting.title,",
        "      content: 'Starts at ' + meeting.startsAt,",
        "      users: [guest.userId],",
        "    });",
        "  }",
        "  await tables.updateRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'events',",
        "    rowId: meeting.$id,",
        "    data: { reminded: true },",
        "  });",
        "}"
      ].join("\n"))
    }],
    breakIt: "Query the whole events table and filter the month in the browser. You download every year, and a team you do not belong to is included if you granted Role.users(). Put the range and the team in the query. Then mark reminded true before the mails go out. A failed send still suppresses the next run."
  });

  add({
    id: "invites",
    group: "Examples",
    title: "Invites",
    summary: "Appwrite's auth invite is a team membership. createMembership emails a link. The link opens your join route with userId, membershipId, secret, and teamId. updateMembershipStatus confirms it. After that, Role.team on the [[kanban|board]] and the [[calendar|meetings]] includes this person. The details of the call are also on [[teams|Teams]].",
    scope: "teams.write for the person who sends; the guest needs the secret from the mail to accept",
    before: [
      "A team for the workspace. You are an owner.",
      "A join route on the web app, and a Linking URL on the phone. The hostname or bundle is a registered platform. [[install|Install]].",
      "SMTP, or the membership mail never leaves the Console. [[settings|Settings]]."
    ],
    steps: [
      "createMembership with the email, the role, and the url they will open. The url is your page, not an Appwrite page.",
      "Appwrite appends userId, membershipId, secret, and teamId to that url.",
      "The join page reads those four values and calls updateMembershipStatus. The person must be signed in as that userId. A new person registers first, then accepts.",
      "Rows you create after they join should use Role.team(teamId). Rows you already created with that role start working for them as soon as the membership is confirmed."
    ],
    blocks: [{
      title: "Send the mail, then accept it",
      returns: "A membership that stays unconfirmed until updateMembershipStatus. After it, listMemberships includes them and Role.team matches.",
      code: {
        react: [
          "import { Teams } from 'appwrite';",
          "const teams = new Teams(client);",
          "await teams.createMembership({",
          "  teamId,",
          "  roles: ['member'],",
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
          "import { Teams } from 'node-appwrite';",
          "const teams = new Teams(sessionClient);",
          "await teams.createMembership({",
          "  teamId,",
          "  roles: ['member'],",
          "  email,",
          "  url: 'https://<APP_HOST>/join',",
          "});",
          "await teams.updateMembershipStatus({ teamId, membershipId, userId, secret });"
        ].join("\n"),
        native: [
          "import { Teams } from 'react-native-appwrite';",
          "import * as Linking from 'expo-linking';",
          "const teams = new Teams(client);",
          "await teams.createMembership({",
          "  teamId,",
          "  roles: ['member'],",
          "  email,",
          "  url: Linking.createURL('join'),",
          "});",
          "",
          "const url = await Linking.getInitialURL();",
          "const params = Linking.parse(url || '');",
          "await teams.updateMembershipStatus({",
          "  teamId: params.queryParams.teamId,",
          "  membershipId: params.queryParams.membershipId,",
          "  userId: params.queryParams.userId,",
          "  secret: params.queryParams.secret,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Accept the link while signed in as a different user than userId in the query. updateMembershipStatus fails. Sign in as the invited account, or register that email first, then open the link again. Also invite them and never call updateMembershipStatus. Role.team still does not include them, and the board is 403."
  });

  add({
    id: "auth-email",
    group: "Examples",
    title: "Email and password setup",
    summary: "One account, in order. Register creates the user and a session. The launch reads that session and the profiles row. Verification proves the email. A later visit can sign in with a password or with an email code. Logout ends this device. Delete blocks the user from the app, and only the server removes the user. Each call is also its own lesson: [[register|Register]], [[login|Login]], [[session|Session]], [[profile|Profile]], [[verification|Verification]], [[otp|OTP]], [[logout|Logout]], [[delete-account|Delete account]].",
    scope: "no API key in the browser or the phone; Next.js uses the admin client for register and login, and the session client after the cookie is set",
    before: [
      "[[install|Install]] and [[session-key|Session and API key]]. Email/password and email OTP are enabled. SMTP is configured. [[settings|Settings]].",
      "The profiles row is created by the users.*.create function. [[functions|Functions]]."
    ],
    steps: [
      "Register, then createEmailPasswordSession with the same email and password. Next.js writes session.secret into the a_session cookie.",
      "On every launch, account.get(). Load profiles at row id user.$id. That is [[cold-start|Cold start]].",
      "While emailVerification is false, send the verification message and confirm it. The person is already signed in. Verification is not a login.",
      "A later sign-in is either the password again, or createEmailToken plus createSession with the code. The code is not an MFA challenge.",
      "Show name from the account and displayName from the profiles row. updateName and updateRow are different writes.",
      "Logout is deleteSession({ sessionId: 'current' }). Next.js also deletes the cookie.",
      "The in-app delete button is updateStatus, which blocks the user. users.delete runs only on the server."
    ],
    blocks: [{
      title: "Register, then the session",
      returns: "A user, then a session. On the server SDK the session includes secret. The Web and React Native SDKs store that secret themselves.",
      code: {
        react: [
          "import { ID } from 'appwrite';",
          "await account.create({ userId: ID.unique(), email, password, name });",
          "await account.createEmailPasswordSession({ email, password });",
          "const me = await account.get();"
        ].join("\n"),
        next: [
          "'use server';",
          "import { ID } from 'node-appwrite';",
          "import { cookies } from 'next/headers';",
          "const { account } = createAdminClient();",
          "await account.create({ userId: ID.unique(), email, password, name });",
          "const session = await account.createEmailPasswordSession({ email, password });",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});"
        ].join("\n"),
        native: [
          "import { ID } from 'react-native-appwrite';",
          "await account.create({ userId: ID.unique(), email, password, name });",
          "await account.createEmailPasswordSession({ email, password });",
          "const me = await account.get();"
        ].join("\n")
      }
    }, {
      title: "Launch, profile, and verification",
      returns: "account.get() is the signed-in user. The profiles row id is that user's $id. After the confirm call, emailVerification is true.",
      code: {
        react: [
          "const me = await account.get();",
          "const profile = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});",
          "await account.updateName({ name });",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "  data: { displayName: name },",
          "});",
          "if (!me.emailVerification) {",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "}",
          "const params = new URLSearchParams(location.search);",
          "await account.updateEmailVerification({",
          "  userId: params.get('userId'),",
          "  secret: params.get('secret'),",
          "});"
        ].join("\n"),
        next: [
          "const { account, tables } = await createSessionClient();",
          "const me = await account.get();",
          "const profile = await tables.getRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles', rowId: me.$id,",
          "});",
          "await account.updateName({ name });",
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles', rowId: me.$id,",
          "  data: { displayName: name },",
          "});",
          "await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "await account.updateEmailVerification({ userId, secret });"
        ].join("\n"),
        native: [
          "const me = await account.get();",
          "const profile = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "  data: { displayName: name },",
          "});",
          "const sent = await account.createEmailVerificationOTP();",
          "await account.updateEmailVerificationOTP({ userId: sent.userId, secret: code });"
        ].join("\n")
      }
    }, {
      title: "Email code, logout, and delete",
      returns: "createEmailToken returns a token whose $id you pass to createSession as tokenId. deleteSession ends this device. updateStatus blocks the user. users.delete removes them, and it is not a client call.",
      code: {
        react: [
          "const token = await account.createEmailToken({ userId: ID.unique(), email });",
          "await account.createSession({ tokenId: token.$id, secret: code });",
          "await account.deleteSession({ sessionId: 'current' });",
          "await account.updateStatus();"
        ].join("\n"),
        next: [
          "import { ID, Users } from 'node-appwrite';",
          "import { cookies } from 'next/headers';",
          "const { client, account } = createAdminClient();",
          "const token = await account.createEmailToken({ userId: ID.unique(), email });",
          "const session = await account.createSession({ tokenId: token.$id, secret: code });",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});",
          "const current = await createSessionClient();",
          "await current.account.deleteSession({ sessionId: 'current' });",
          "(await cookies()).delete('a_session');",
          "await current.account.updateStatus();",
          "const users = new Users(client);",
          "await users.delete({ userId });"
        ].join("\n"),
        native: [
          "const token = await account.createEmailToken({ userId: ID.unique(), email });",
          "await account.createSession({ tokenId: token.$id, secret: code });",
          "await account.deleteSession({ sessionId: 'current' });",
          "await account.updateStatus();"
        ].join("\n")
      }
    }],
    breakIt: "Call account.create and skip the session, then account.get(). That is 401. Then submit the email OTP code to updateMFAChallenge. That challenge belongs to [[auth-mfa|Authenticator and Google]], and this code will not match. Then call users.delete from the phone. The client SDK has no Users service."
  });

  add({
    id: "auth-mfa",
    group: "Examples",
    title: "Authenticator and Google",
    summary: "The account from [[auth-email|Email and password setup]] stays the same: register, session, profile, verification, logout, and delete. Two extra doors sit on that session. An authenticator app, including Google Authenticator, is the TOTP factor. Google sign-in is OAuth, a different call. Turning MFA on means a later password login and a later Google login both stop for the code before the home screen.",
    scope: "current session to enrol; no key for OAuth",
    before: [
      "[[auth-email|Email and password setup]] already reaches a session and a profiles row.",
      "Auth has MFA available. Google is enabled under Social, with success and failure URLs on a registered platform. [[social|Social providers]].",
      "The TOTP secret is shown once. Recovery codes are shown once."
    ],
    steps: [
      "While signed in, createMFAAuthenticator with type totp. Show factor.uri as a QR code or factor.secret as text in the authenticator app.",
      "Confirm with updateMFAAuthenticator and the 6-digit code. Then updateMFA({ mfa: true }). Create the recovery codes and show that list once.",
      "On the next password login, createEmailPasswordSession, then account.get(). If it throws user_more_factors_required, ask for the code, createMFAChallenge for totp, and updateMFAChallenge. Only then load the profile. Checking user.mfa does not work, because account.get() fails before you can read it.",
      "Google is createOAuth2Session, or createOAuth2Token when Next.js must store the cookie. If that account has MFA on, the challenge still runs before home.",
      "Logout and delete are unchanged: deleteSession for this device, updateStatus to block, users.delete only on the server."
    ],
    blocks: [{
      title: "Add the authenticator and turn MFA on",
      returns: "factor.secret and factor.uri from the first call. The user after updateMFAAuthenticator. user.mfa becomes true after updateMFA. recoveryCodes is the spare list.",
      code: {
        react: [
          "import { AuthenticatorType } from 'appwrite';",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "const me = await account.updateMFA({ mfa: true });",
          "const recovery = await account.createMFARecoveryCodes();"
        ].join("\n"),
        next: [
          "import { AuthenticatorType } from 'node-appwrite';",
          "const { account } = await createSessionClient();",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "const me = await account.updateMFA({ mfa: true });",
          "const recovery = await account.createMFARecoveryCodes();"
        ].join("\n"),
        native: [
          "import { AuthenticatorType } from 'react-native-appwrite';",
          "const factor = await account.createMFAAuthenticator({ type: AuthenticatorType.Totp });",
          "await account.updateMFAAuthenticator({ type: AuthenticatorType.Totp, otp });",
          "const me = await account.updateMFA({ mfa: true });",
          "const recovery = await account.createMFARecoveryCodes();"
        ].join("\n")
      }
    }, {
      title: "Password login, then the code",
      returns: "A session from the password call that is not finished until updateMFAChallenge returns. Until then account.get() throws 401 user_more_factors_required, so that error is the signal to show the code screen.",
      code: {
        react: [
          "import { AuthenticationFactor } from 'appwrite';",
          "",
          "// askForCode() shows the code screen and resolves with the six digits.",
          "export async function login(email, password, askForCode) {",
          "  await account.createEmailPasswordSession({ email, password });",
          "  try {",
          "    return await account.get();",
          "  } catch (err) {",
          "    if (err.type !== 'user_more_factors_required') throw err;",
          "  }",
          "  const otp = await askForCode();",
          "  const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "  await account.updateMFAChallenge({ challengeId: challenge.$id, otp });",
          "  return account.get();",
          "}"
        ].join("\n"),
        next: [
          "'use server';",
          "import { cookies } from 'next/headers';",
          "import { AuthenticationFactor } from 'node-appwrite';",
          "import { createAdminClient, createSessionClient } from '@/lib/appwrite';",
          "",
          "export async function login(email, password) {",
          "  const { account } = createAdminClient();",
          "  const session = await account.createEmailPasswordSession({ email, password });",
          "  (await cookies()).set('a_session', session.secret, {",
          "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "  });",
          "  try {",
          "    await (await createSessionClient()).account.get();",
          "    return { done: true };",
          "  } catch (err) {",
          "    if (err.type === 'user_more_factors_required') return { needsCode: true };",
          "    throw err;",
          "  }",
          "}",
          "",
          "// The code form calls this when login answered needsCode.",
          "export async function submitCode(otp) {",
          "  const { account } = await createSessionClient();",
          "  const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "  await account.updateMFAChallenge({ challengeId: challenge.$id, otp });",
          "  return { done: true };",
          "}"
        ].join("\n"),
        native: [
          "import { AuthenticationFactor } from 'react-native-appwrite';",
          "",
          "// askForCode() navigates to the code screen and resolves with the six digits.",
          "export async function login(email, password, askForCode) {",
          "  await account.createEmailPasswordSession({ email, password });",
          "  try {",
          "    return await account.get();",
          "  } catch (err) {",
          "    if (err.type !== 'user_more_factors_required') throw err;",
          "  }",
          "  const otp = await askForCode();",
          "  const challenge = await account.createMFAChallenge({ factor: AuthenticationFactor.Totp });",
          "  await account.updateMFAChallenge({ challengeId: challenge.$id, otp });",
          "  return account.get();",
          "}"
        ].join("\n")
      }
    }, {
      title: "Google sign-in, then the same challenge",
      returns: "createOAuth2Session lands on the success URL signed in. createOAuth2Token lands with tokenId and secret, and you still call createSession. If that account has MFA on, account.get() throws user_more_factors_required and the TOTP challenge from the previous block runs before the profile loads.",
      code: {
        react: [
          "import { OAuthProvider } from 'appwrite';",
          "account.createOAuth2Session({",
          "  provider: OAuthProvider.Google,",
          "  success: 'https://<APP_HOST>/auth/done',",
          "  failure: 'https://<APP_HOST>/auth/failed',",
          "});"
        ].join("\n"),
        next: [
          "import { OAuthProvider } from 'node-appwrite';",
          "const { account } = createAdminClient();",
          "const url = await account.createOAuth2Token({",
          "  provider: OAuthProvider.Google,",
          "  success: 'https://<APP_HOST>/auth/done',",
          "  failure: 'https://<APP_HOST>/auth/failed',",
          "});",
          "redirect(url);",
          "// app/auth/done/route.js reads tokenId and secret from the query:",
          "const session = await account.createSession({ tokenId, secret });",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});"
        ].join("\n"),
        native: [
          "import { OAuthProvider } from 'react-native-appwrite';",
          "import * as Linking from 'expo-linking';",
          "import * as WebBrowser from 'expo-web-browser';",
          "const success = Linking.createURL('auth');",
          "const url = account.createOAuth2Token({",
          "  provider: OAuthProvider.Google,",
          "  success,",
          "  failure: Linking.createURL('auth-failed'),",
          "});",
          "const result = await WebBrowser.openAuthSessionAsync(url.toString(), success);",
          "if (result.type !== 'success') return;",
          "const parsed = Linking.parse(result.url);",
          "await account.createSession({",
          "  tokenId: parsed.queryParams.tokenId,",
          "  secret: parsed.queryParams.secret,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Open the home screen after the password succeeds and before updateMFAChallenge. The session exists and the factor is still unproved. Also treat Google OAuth as a replacement for MFA. Google proves the Google account. The authenticator code is a second step, and user.mfa still requires it."
  });

  add({
    id: "auth-magic",
    group: "Examples",
    title: "Magic link setup",
    summary: "The same account after the session exists: profile, verification, logout, and delete. The door is a mail link instead of a password. createMagicURLToken sends it. createSession on your page turns tokenId and secret into the session. This is not the verification link and not the MFA challenge. Those still run from [[auth-email|Email and password setup]] and [[auth-mfa|Authenticator and Google]] once the person is signed in.",
    scope: "no key; SMTP must be able to send the template",
    before: [
      "The magic-link template points at a URL you control. [[templates|Templates]] and [[magic-link|Magic link]].",
      "The web hostname, or the phone bundle, is a registered platform. [[install|Install]].",
      "The profiles function from [[functions|Functions]] still creates the row on users.*.create. A magic-link sign-in for a new email creates the user."
    ],
    steps: [
      "Ask for the email. createMagicURLToken with a url your app can open. The first response does not contain the secret. The mail does.",
      "On that url, read tokenId and secret. createSession. Next.js stores session.secret in the a_session cookie.",
      "account.get(), then the profiles row. If emailVerification is false, run verification. A magic link signed them in. It did not flip that flag by itself.",
      "If account.get() throws user_more_factors_required, run the challenge from [[auth-mfa|Authenticator and Google]] or [[auth-2fa|Two-step sign-in]] before home.",
      "Logout is deleteSession({ sessionId: 'current' }). The in-app delete button is updateStatus."
    ],
    blocks: [{
      title: "Send the link and open it",
      returns: "A token when the mail is queued. A session after createSession. Then account.get() is that user.",
      code: {
        react: [
          "import { ID } from 'appwrite';",
          "await account.createMagicURLToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  url: 'https://<APP_HOST>/magic',",
          "});",
          "const params = new URLSearchParams(location.search);",
          "await account.createSession({",
          "  tokenId: params.get('tokenId'),",
          "  secret: params.get('secret'),",
          "});",
          "const me = await account.get();"
        ].join("\n"),
        next: [
          "import { ID } from 'node-appwrite';",
          "import { cookies } from 'next/headers';",
          "const { account } = createAdminClient();",
          "await account.createMagicURLToken({",
          "  userId: ID.unique(),",
          "  email,",
          "  url: 'https://<APP_HOST>/magic',",
          "});",
          "// app/magic/page.js posts tokenId and secret to a server action, shown in the last block:",
          "const session = await account.createSession({ tokenId, secret });",
          "(await cookies()).set('a_session', session.secret, {",
          "  path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
          "});"
        ].join("\n"),
        native: [
          "import { ID } from 'react-native-appwrite';",
          "import * as Linking from 'expo-linking';",
          "const redirect = Linking.createURL('magic');",
          "await account.createMagicURLToken({ userId: ID.unique(), email, url: redirect });",
          "const parsed = Linking.parse(url);",
          "await account.createSession({",
          "  tokenId: parsed.queryParams.tokenId,",
          "  secret: parsed.queryParams.secret,",
          "});",
          "const me = await account.get();"
        ].join("\n")
      }
    }, {
      title: "Profile, verification, logout, delete",
      returns: "The profiles row, a verified flag after the confirm call, an empty object from deleteSession, and a blocked user from updateStatus.",
      code: {
        react: [
          "const me = await account.get();",
          "const profile = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});",
          "if (!me.emailVerification) {",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "}",
          "await account.deleteSession({ sessionId: 'current' });",
          "await account.updateStatus();"
        ].join("\n"),
        next: [
          "const { account, tables } = await createSessionClient();",
          "const me = await account.get();",
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles', rowId: me.$id,",
          "  data: { displayName },",
          "});",
          "await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "await account.deleteSession({ sessionId: 'current' });",
          "(await cookies()).delete('a_session');",
          "await account.updateStatus();"
        ].join("\n"),
        native: [
          "const me = await account.get();",
          "const profile = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});",
          "const sent = await account.createEmailVerificationOTP();",
          "await account.updateEmailVerificationOTP({ userId: sent.userId, secret: code });",
          "await account.deleteSession({ sessionId: 'current' });",
          "await account.updateStatus();"
        ].join("\n")
      }
    }, {
      title: "A link page that scanners cannot use up",
      body: "Mail security systems open every link in a message to check it, and the secret works once. The page waits for a click, which a scanner never makes, and explains an expired link instead of showing an error.",
      returns: "A session after the click. A 401 user_invalid_token becomes \"This link has expired or was already used\" with a way to send a new one.",
      files: [{
        path: { react: "src/auth/MagicLanding.jsx", next: "app/magic/page.js", native: "app/magic.jsx" },
        note: "React and the phone call createSession on the button. Next.js posts the hidden fields to the action in the next file.",
        code: {
          react: [
            "import { useState } from 'react';",
            "import { account } from '../lib/appwrite';",
            "",
            "export function MagicLanding({ onSignedIn }) {",
            "  const params = new URLSearchParams(location.search);",
            "  const [state, setState] = useState('ready');",
            "",
            "  async function signIn() {",
            "    setState('busy');",
            "    try {",
            "      await account.createSession({ tokenId: params.get('tokenId'), secret: params.get('secret') });",
            "      history.replaceState(null, '', location.pathname);",
            "      onSignedIn();",
            "    } catch (err) {",
            "      setState(err.type === 'user_invalid_token' ? 'expired' : 'failed');",
            "    }",
            "  }",
            "",
            "  if (state === 'expired') {",
            "    return <p>This link has expired or was already used. <a href='/login'>Send a new one</a>.</p>;",
            "  }",
            "  return (",
            "    <main>",
            "      <h1>Sign in</h1>",
            "      <button onClick={signIn} disabled={state === 'busy'}>Continue</button>",
            "      {state === 'failed' && <p role='alert'>Something went wrong. Try again.</p>}",
            "    </main>",
            "  );",
            "}"
          ].join("\n"),
          next: [
            "import { finishMagic } from '@/app/actions/magic';",
            "",
            "export default async function MagicPage({ searchParams }) {",
            "  const { tokenId = '', secret = '', expired } = await searchParams;",
            "  if (expired) {",
            "    return <p>This link has expired or was already used. <a href='/login'>Send a new one</a>.</p>;",
            "  }",
            "  return (",
            "    <main>",
            "      <h1>Sign in</h1>",
            "      <form action={finishMagic}>",
            "        <input type='hidden' name='tokenId' value={tokenId} />",
            "        <input type='hidden' name='secret' value={secret} />",
            "        <button>Continue</button>",
            "      </form>",
            "    </main>",
            "  );",
            "}"
          ].join("\n"),
          native: [
            "import { useState } from 'react';",
            "import { Pressable, Text, View } from 'react-native';",
            "import { router, useLocalSearchParams } from 'expo-router';",
            "import { account } from '../src/lib/appwrite';",
            "",
            "// The link myapp://magic?tokenId=…&secret=… opens this screen.",
            "export default function Magic() {",
            "  const { tokenId, secret } = useLocalSearchParams();",
            "  const [state, setState] = useState('ready');",
            "",
            "  async function signIn() {",
            "    setState('busy');",
            "    try {",
            "      await account.createSession({ tokenId, secret });",
            "      router.replace('/');",
            "    } catch (err) {",
            "      setState(err.type === 'user_invalid_token' ? 'expired' : 'failed');",
            "    }",
            "  }",
            "",
            "  return (",
            "    <View>",
            "      {state === 'expired'",
            "        ? <Text>This link has expired or was already used. Send a new one from the sign-in screen.</Text>",
            "        : <Pressable onPress={signIn} disabled={state === 'busy'} style={{ minHeight: 44 }}><Text>Continue</Text></Pressable>}",
            "      {state === 'failed' && <Text>Something went wrong. Try again.</Text>}",
            "    </View>",
            "  );",
            "}"
          ].join("\n")
        }
      }, {
        path: { next: "app/actions/magic.js" },
        note: "Server actions can set cookies, so no route handler is needed.",
        code: {
          next: [
            "'use server';",
            "import { cookies } from 'next/headers';",
            "import { redirect } from 'next/navigation';",
            "import { createAdminClient } from '@/lib/appwrite';",
            "",
            "export async function finishMagic(formData) {",
            "  const { account } = createAdminClient();",
            "  let session;",
            "  try {",
            "    session = await account.createSession({",
            "      tokenId: String(formData.get('tokenId')),",
            "      secret: String(formData.get('secret')),",
            "    });",
            "  } catch (err) {",
            "    if (err.type === 'user_invalid_token') redirect('/magic?expired=1');",
            "    throw err;",
            "  }",
            "  (await cookies()).set('a_session', session.secret, {",
            "    path: '/', httpOnly: true, sameSite: 'strict', secure: true,",
            "  });",
            "  redirect('/');",
            "}"
          ].join("\n")
        }
      }]
    }],
    breakIt: "Use the magic-link URL as the verification URL. createSession on that page signs them in and leaves emailVerification false, so a project that requires verification still has to send createEmailVerification. Then store the secret from the mail in your own database. It is a one-time session secret, and createSession consumes it."
  });

  add({
    id: "profile-crud",
    group: "Examples",
    title: "Profile CRUD",
    summary: "A directory of people. Each profiles row id is the account id. Columns are name, surname, email, description, and avatarFileId. The signed-in person lists the directory, opens one row, saves their own fields, replaces the picture, and deletes their row. The login email is updated with updateEmail, and the same address is stored on the row so the list can show it. Run [[form-checks|Form validation]] before these calls.",
    scope: "the user can read every profile and update or delete only their own row; files.create and files.delete on the avatars bucket",
    before: [
      "Table profiles: name (string, required), surname (string, required), email (email, required), description (string, size 500), avatarFileId (string). Row security on.",
      "The users.*.create function inserts the row with Permission.read(Role.users()), Permission.update(Role.user(userId)), and Permission.delete(Role.user(userId)). [[functions|Functions]] and [[profile|Profile]].",
      "Bucket avatars. Allowed extensions jpg, png, webp. File security on. [[avatars|Avatars]] and [[photo-upload|Image upload]]."
    ],
    steps: [
      "listRows ordered by surname. getRow for the person you opened. When avatarFileId is set, the picture address is getFileView. On the phone it is getFileViewURL.",
      "Save with upsertRow so the first visit still works if the function has not inserted the row yet. updateName stores name and surname as the account name.",
      "When the typed email differs from account.get().email, updateEmail with the current password, then write that email onto the row. updateEmail clears emailVerification. Send the mail from [[verify-account|Email and password verification]].",
      "A new picture is createFile, then updateRow with the new file id, then deleteFile on the previous id.",
      "Delete removes the file, then deleteRow. The account remains until [[delete-account|Delete account]]."
    ],
    blocks: [{
      title: "List the directory and open one person",
      returns: "A row list ({ rows, total }) and one row. The image value is a URL string when avatarFileId is set.",
      code: {
        react: [
          "import { Query, Storage } from 'appwrite';",
          "const storage = new Storage(client);",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID,",
          "  tableId: 'profiles',",
          "  queries: [Query.orderAsc('surname'), Query.limit(25)],",
          "});",
          "const person = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId,",
          "});",
          "const src = person.avatarFileId",
          "  ? storage.getFileView('avatars', person.avatarFileId)",
          "  : '';"
        ].join("\n"),
        next: [
          "import { Query } from 'node-appwrite';",
          "const { tables } = await createSessionClient();",
          "const page = await tables.listRows({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles',",
          "  queries: [Query.orderAsc('surname'), Query.limit(25)],",
          "});",
          "const person = await tables.getRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles', rowId,",
          "});",
          "",
          "// Client component. The browser SDK returns a URL string.",
          "import { Storage } from 'appwrite';",
          "const src = person.avatarFileId",
          "  ? new Storage(browserClient).getFileView('avatars', person.avatarFileId)",
          "  : '';"
        ].join("\n"),
        native: [
          "import { Query, Storage } from 'react-native-appwrite';",
          "const storage = new Storage(client);",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID,",
          "  tableId: 'profiles',",
          "  queries: [Query.orderAsc('surname'), Query.limit(25)],",
          "});",
          "const person = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId,",
          "});",
          "const src = person.avatarFileId",
          "  ? storage.getFileViewURL('avatars', person.avatarFileId).toString()",
          "  : '';"
        ].join("\n")
      }
    }, {
      title: "Save name, surname, email, and description",
      returns: "The user after updateName, and again after updateEmail when the address changed. The profiles row from upsertRow. A wrong current password on updateEmail is 401.",
      code: {
        react: [
          "import { Permission, Role } from 'appwrite';",
          "const me = await account.get();",
          "if (email !== me.email) {",
          "  await account.updateEmail({ email, password });",
          "}",
          "await account.updateName({ name: name + ' ' + surname });",
          "const saved = await tables.upsertRow({",
          "  databaseId: DATABASE_ID,",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { name, surname, email, description },",
          "  permissions: [",
          "    Permission.read(Role.users()),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "import { Permission, Role } from 'node-appwrite';",
          "const { account, tables } = await createSessionClient();",
          "const me = await account.get();",
          "if (email !== me.email) {",
          "  await account.updateEmail({ email, password });",
          "}",
          "await account.updateName({ name: name + ' ' + surname });",
          "const saved = await tables.upsertRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { name, surname, email, description },",
          "  permissions: [",
          "    Permission.read(Role.users()),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n"),
        native: [
          "import { Permission, Role } from 'react-native-appwrite';",
          "const me = await account.get();",
          "if (email !== me.email) {",
          "  await account.updateEmail({ email, password });",
          "}",
          "await account.updateName({ name: name + ' ' + surname });",
          "const saved = await tables.upsertRow({",
          "  databaseId: DATABASE_ID,",
          "  tableId: 'profiles',",
          "  rowId: me.$id,",
          "  data: { name, surname, email, description },",
          "  permissions: [",
          "    Permission.read(Role.users()),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n")
      }
    }, {
      title: "Replace the profile image, or delete the person",
      returns: "A file, then the row pointing at file.$id. deleteFile and deleteRow each return an empty object. The previous picture is removed only after the new upload resolves.",
      code: {
        react: [
          "import { ID, Permission, Role, Storage } from 'appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: input.files[0],",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "  data: { avatarFileId: uploaded.$id },",
          "});",
          "if (previousFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: previousFileId });",
          "}",
          "",
          "// Delete button. Run this on its own, not after the upload above.",
          "if (person.avatarFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: person.avatarFileId });",
          "}",
          "await tables.deleteRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});"
        ].join("\n"),
        next: [
          "'use client';",
          "import { ID, Permission, Role, Storage, TablesDB } from 'appwrite';",
          "const storage = new Storage(client);",
          "const tables = new TablesDB(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: input.files[0],",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "  data: { avatarFileId: uploaded.$id },",
          "});",
          "if (previousFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: previousFileId });",
          "}",
          "",
          "// Delete button. Run this on its own, not after the upload above.",
          "if (person.avatarFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: person.avatarFileId });",
          "}",
          "await tables.deleteRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});"
        ].join("\n"),
        native: [
          "import { ID, Permission, Role, Storage } from 'react-native-appwrite';",
          "const storage = new Storage(client);",
          "const uploaded = await storage.createFile({",
          "  bucketId: 'avatars',",
          "  fileId: ID.unique(),",
          "  file: { name: asset.fileName, type: asset.mimeType, size: asset.fileSize, uri: asset.uri },",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "  data: { avatarFileId: uploaded.$id },",
          "});",
          "if (previousFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: previousFileId });",
          "}",
          "",
          "// Delete button. Run this on its own, not after the upload above.",
          "if (person.avatarFileId) {",
          "  await storage.deleteFile({ bucketId: 'avatars', fileId: person.avatarFileId });",
          "}",
          "await tables.deleteRow({",
          "  databaseId: DATABASE_ID, tableId: 'profiles', rowId: me.$id,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Write the new email only with updateRow. The directory shows it and the login still uses the previous account email. Then delete the row and leave the file in the bucket. The picture remains, and the next upload does not know the old id."
  });

  add({
    id: "password-change",
    group: "Examples",
    title: "Password change",
    summary: "A signed-in person replaces their password. The form collects the current password, the new one, and a repeat of the new one. updatePassword sends the new password and the current one as oldPassword. The project password policy still decides. Match the form to that policy in [[form-checks|Form validation]].",
    scope: "current session",
    before: [
      "Email and password sign-in from [[auth-email|Email and password setup]].",
      "Read Auth → Policies → Passwords. [[policy-passwords|Policies: Passwords]]. The SDK floor is 8 characters. A stricter Console rule still rejects a shorter one.",
      "An account created with Google, a magic link, or a team invite can omit oldPassword. An email-and-password account includes it."
    ],
    steps: [
      "Compare the new password with the repeat on the form. Stop when they differ.",
      "updatePassword({ password, oldPassword }).",
      "Read the user that comes back. passwordUpdate is the time of this change.",
      "Offer 'Sign out my other devices' and call deleteSessions({ current: false }). Anyone who knew the old password and still holds a session elsewhere is signed out. This device stays signed in.",
      "A wrong current password is 401. A password the policy rejects is 400."
    ],
    blocks: [{
      title: "Replace the current password",
      returns: "The user. passwordUpdate is the new timestamp. 401 when oldPassword does not match. 400 when the new password fails the policy.",
      code: {
        react: [
          "if (password !== confirm) { setError('The two new passwords do not match.'); return; }",
          "const me = await account.updatePassword({ password, oldPassword });",
          "if (signOutOthers) await account.deleteSessions({ current: false });"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "if (password !== confirm) return { message: 'The two new passwords do not match.' };",
          "const me = await account.updatePassword({ password, oldPassword });",
          "if (signOutOthers) await account.deleteSessions({ current: false });"
        ].join("\n"),
        native: [
          "if (password !== confirm) { setError('The two new passwords do not match.'); return; }",
          "const me = await account.updatePassword({ password, oldPassword });",
          "if (signOutOthers) await account.deleteSessions({ current: false });"
        ].join("\n")
      }
    }],
    breakIt: "Leave oldPassword out for an email-and-password account. updatePassword returns 401. Then reuse a password that is still inside the history window from [[policy-passwords|Policies: Passwords]]. The length check on the form passes and the API still rejects it."
  });

  add({
    id: "verify-account",
    group: "Examples",
    title: "Email and password verification",
    summary: "Two checks on the signed-in account. Email verification sets emailVerification to true after the person opens the mail, or after the phone code. The password check is the current password you send with updateEmail or updatePassword. A mismatch is 401. These SDKs have no separate verify-password call. Changing the email clears emailVerification, so the mail goes out again.",
    scope: "current session; SMTP for the verification mail",
    before: [
      "A session from [[login|Login]] or [[auth-email|Email and password setup]].",
      "The verification template and a redirect on a registered platform. [[verification|Verification]] and [[templates|Templates]].",
      "[[password-change|Password change]] is where the new password is stored. This page is the check that the current password matches."
    ],
    steps: [
      "account.get(). When emailVerification is false, createEmailVerification. On the confirm page, updateEmailVerification with userId and secret from the query.",
      "On the phone, createEmailVerificationOTP, then updateEmailVerificationOTP with the code.",
      "When the profile form changes the email, updateEmail({ email, password }). The password argument is the verification. Then send the verification mail again, because the flag is false.",
      "Read err.code. 401 means the password did not match. The address was left as it was."
    ],
    blocks: [{
      title: "Confirm the email address",
      returns: "A token from the send call. After the confirm call, account.get().emailVerification is true.",
      code: {
        react: [
          "const me = await account.get();",
          "if (!me.emailVerification) {",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "}",
          "const params = new URLSearchParams(location.search);",
          "await account.updateEmailVerification({",
          "  userId: params.get('userId'),",
          "  secret: params.get('secret'),",
          "});"
        ].join("\n"),
        next: [
          "const { account } = await createSessionClient();",
          "const me = await account.get();",
          "if (!me.emailVerification) {",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "}",
          "await account.updateEmailVerification({ userId, secret });"
        ].join("\n"),
        native: [
          "const me = await account.get();",
          "if (!me.emailVerification) {",
          "  const sent = await account.createEmailVerificationOTP();",
          "  await account.updateEmailVerificationOTP({ userId: sent.userId, secret: code });",
          "}"
        ].join("\n")
      }
    }, {
      title: "Check the current password, then verify the new email",
      returns: "The user from updateEmail when the password matches. 401 when it does not, and the email stays unchanged. emailVerification is false after a successful address change until the confirm call.",
      code: {
        react: [
          "import { AppwriteException } from 'appwrite';",
          "try {",
          "  const me = await account.updateEmail({ email: nextEmail, password });",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "} catch (err) {",
          "  if (err instanceof AppwriteException && err.code === 401) {",
          "    setError('That password does not match this account.');",
          "  }",
          "  throw err;",
          "}"
        ].join("\n"),
        next: [
          "import { AppwriteException } from 'node-appwrite';",
          "const { account } = await createSessionClient();",
          "try {",
          "  await account.updateEmail({ email: nextEmail, password });",
          "  await account.createEmailVerification({ url: 'https://<APP_HOST>/verify' });",
          "} catch (err) {",
          "  if (err instanceof AppwriteException && err.code === 401) {",
          "    return { message: 'That password does not match this account.' };",
          "  }",
          "  throw err;",
          "}"
        ].join("\n"),
        native: [
          "import { AppwriteException } from 'react-native-appwrite';",
          "try {",
          "  await account.updateEmail({ email: nextEmail, password });",
          "  const sent = await account.createEmailVerificationOTP();",
          "  await account.updateEmailVerificationOTP({ userId: sent.userId, secret: code });",
          "} catch (err) {",
          "  if (err instanceof AppwriteException && err.code === 401) {",
          "    setError('That password does not match this account.');",
          "  }",
          "  throw err;",
          "}"
        ].join("\n")
      }
    }],
    breakIt: "Treat a fresh session as proof of the mailbox and skip createEmailVerification. emailVerification stays false. Then send updateEmail with the new password from [[password-change|Password change]] instead of the current one. That is 401, and the address does not change."
  });

  add({
    id: "form-checks",
    group: "Examples",
    title: "Form validation",
    summary: "Check the profile form and the password form in the browser or on the phone before any Appwrite call. The picture check is the MIME type: image/jpeg, image/png, or image/webp. The bucket's allowed extensions still run after the upload starts. A form that passes here can still be rejected by [[policy-passwords|Policies: Passwords]] or by the bucket.",
    scope: "no request until the errors object is empty",
    before: [
      "The fields from [[profile-crud|Profile CRUD]]: name, surname, email, description, and an optional image.",
      "The fields from [[password-change|Password change]]: current password, new password, and the repeat.",
      "Bucket avatars allows jpg, png, and webp. [[photo-upload|Image upload]]."
    ],
    steps: [
      "Build an errors object. Required name and surname. Email matches a single address shape. Description stays within 500 characters.",
      "On the password form, require the current password, require 8 characters on the new one, and require the repeat to match.",
      "When a file is present, allow only image/jpeg, image/png, and image/webp. On the phone the value is asset.mimeType. An empty type fails the same check.",
      "Return while the object has keys. Call the save or updatePassword only when it is empty."
    ],
    blocks: [{
      title: "Profile fields and the image MIME type",
      returns: "An errors object. An empty object means the form may call upsertRow and createFile. A disallowed type never reaches the bucket.",
      code: {
        react: [
          "const allowed = ['image/jpeg', 'image/png', 'image/webp'];",
          "function profileErrors({ name, surname, email, description, file }) {",
          "  const errors = {};",
          "  if (!name.trim()) errors.name = 'Name is required.';",
          "  if (!surname.trim()) errors.surname = 'Surname is required.';",
          "  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.email = 'Enter a valid email.';",
          "  if (description.length > 500) errors.description = 'Keep the description under 500 characters.';",
          "  if (file && !allowed.includes(file.type)) errors.file = 'Use a JPEG, PNG, or WebP image.';",
          "  return errors;",
          "}",
          "const errors = profileErrors({ name, surname, email, description, file: input.files[0] });",
          "if (Object.keys(errors).length) { setErrors(errors); return; }"
        ].join("\n"),
        next: [
          "'use client';",
          "const allowed = ['image/jpeg', 'image/png', 'image/webp'];",
          "function profileErrors({ name, surname, email, description, file }) {",
          "  const errors = {};",
          "  if (!name.trim()) errors.name = 'Name is required.';",
          "  if (!surname.trim()) errors.surname = 'Surname is required.';",
          "  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.email = 'Enter a valid email.';",
          "  if (description.length > 500) errors.description = 'Keep the description under 500 characters.';",
          "  if (file && !allowed.includes(file.type)) errors.file = 'Use a JPEG, PNG, or WebP image.';",
          "  return errors;",
          "}",
          "const errors = profileErrors({ name, surname, email, description, file: input.files[0] });",
          "if (Object.keys(errors).length) return errors;"
        ].join("\n"),
        native: [
          "const allowed = ['image/jpeg', 'image/png', 'image/webp'];",
          "function profileErrors({ name, surname, email, description, mimeType }) {",
          "  const errors = {};",
          "  if (!name.trim()) errors.name = 'Name is required.';",
          "  if (!surname.trim()) errors.surname = 'Surname is required.';",
          "  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.email = 'Enter a valid email.';",
          "  if (description.length > 500) errors.description = 'Keep the description under 500 characters.';",
          "  if (mimeType && !allowed.includes(mimeType)) errors.file = 'Use a JPEG, PNG, or WebP image.';",
          "  return errors;",
          "}",
          "const errors = profileErrors({",
          "  name, surname, email, description, mimeType: asset?.mimeType,",
          "});",
          "if (Object.keys(errors).length) { setErrors(errors); return; }"
        ].join("\n")
      }
    }, {
      title: "Password form",
      returns: "An errors object. An empty object means the form may call updatePassword. The API can still reject the new password under the project policy.",
      code: {
        react: [
          "function passwordErrors({ oldPassword, password, confirm }) {",
          "  const errors = {};",
          "  if (!oldPassword) errors.oldPassword = 'Enter your current password.';",
          "  if (password.length < 8) errors.password = 'Use at least 8 characters.';",
          "  if (password !== confirm) errors.confirm = 'The two new passwords do not match.';",
          "  return errors;",
          "}",
          "const errors = passwordErrors({ oldPassword, password, confirm });",
          "if (Object.keys(errors).length) { setErrors(errors); return; }",
          "await account.updatePassword({ password, oldPassword });"
        ].join("\n"),
        next: [
          "function passwordErrors({ oldPassword, password, confirm }) {",
          "  const errors = {};",
          "  if (!oldPassword) errors.oldPassword = 'Enter your current password.';",
          "  if (password.length < 8) errors.password = 'Use at least 8 characters.';",
          "  if (password !== confirm) errors.confirm = 'The two new passwords do not match.';",
          "  return errors;",
          "}",
          "const errors = passwordErrors({ oldPassword, password, confirm });",
          "if (Object.keys(errors).length) return errors;",
          "const { account } = await createSessionClient();",
          "await account.updatePassword({ password, oldPassword });"
        ].join("\n"),
        native: [
          "function passwordErrors({ oldPassword, password, confirm }) {",
          "  const errors = {};",
          "  if (!oldPassword) errors.oldPassword = 'Enter your current password.';",
          "  if (password.length < 8) errors.password = 'Use at least 8 characters.';",
          "  if (password !== confirm) errors.confirm = 'The two new passwords do not match.';",
          "  return errors;",
          "}",
          "const errors = passwordErrors({ oldPassword, password, confirm });",
          "if (Object.keys(errors).length) { setErrors(errors); return; }",
          "await account.updatePassword({ password, oldPassword });"
        ].join("\n")
      }
    }],
    breakIt: "Skip the MIME check and upload a PDF. createFile fails when the bucket allows only jpg, png, and webp. Then accept an email with a space in it. The form would have stopped it, and updateEmail rejects it too."
  });
})();
