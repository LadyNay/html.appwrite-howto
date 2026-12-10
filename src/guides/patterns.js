(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "relationships",
    group: "Patterns",
    title: "Relationships and pivot tables",
    summary: "A relationship is a column. Appwrite stores a plain many-to-many for you, as an array of row ids. A pivot table is a table you create when the link needs its own columns, such as quantity or a role. The built-in many-to-many has nowhere to put those.",
    scope: "rows.read and rows.write on both tables",
    before: ["Two tables exist before you add the column.", "You pick one-to-one, one-to-many, many-to-one, or many-to-many, whether the other table gets a column back, and on delete: cascade, restrict, or set null."],
    steps: [
      "Post to author is many-to-one. Set author to one user id. Two-way adds posts on the user side.",
      "Company to contacts is one-to-many. Each contact stores company. Query.select(['*', 'contacts.*']) loads the children with the parent.",
      "Post to tags is many-to-many. Set tags to an array of tag ids. You do not create a third table. Restrict on delete refuses to remove a tag that posts still use. Cascade removes the link.",
      "orderItems, cartItems, dealContacts, and enrollments are pivots: two many-to-one columns plus qty, unitPrice, role, or enrolledAt.",
      "Read a pivot with listRows and Query.equal('order', orderId). Index every relationship column you filter."
    ],
    blocks: [{
      title: "Many-to-many, then a pivot",
      returns: "The post includes tag ids. The order item includes qty and unitPrice. Selecting variant.* adds the variant's columns to that item.",
      code: {
        react: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'posts', rowId: ID.unique(),",
          "  data: { title, author: me.$id, tags: [tagId] },",
          "});",
          "const company = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'companies', rowId: companyId,",
          "  queries: [Query.select(['*', 'contacts.*'])],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'orderItems', rowId: ID.unique(),",
          "  data: { order: orderId, variant: variantId, qty: 2, unitPrice: 1999 },",
          "});",
          "const lines = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'orderItems',",
          "  queries: [Query.equal('order', orderId), Query.select(['*', 'variant.*'])],",
          "});"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const db = process.env.APPWRITE_DATABASE_ID;",
          "await tables.createRow({",
          "  databaseId: db, tableId: 'posts', rowId: ID.unique(),",
          "  data: { title, author: userId, tags: [tagId] },",
          "});",
          "const lines = await tables.listRows({",
          "  databaseId: db, tableId: 'orderItems',",
          "  queries: [Query.equal('order', orderId), Query.select(['*', 'variant.*'])],",
          "});"
        ].join("\n"),
        native: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'orderItems', rowId: ID.unique(),",
          "  data: { order: orderId, variant: variantId, qty: 2, unitPrice: 1999 },",
          "});",
          "const lines = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'orderItems',",
          "  queries: [Query.equal('order', orderId)],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Add qty to the tags many-to-many and look for a field to store it. There isn't one. Create orderItems (or a tag link table) and put qty there. Then cascade-delete a variant that order lines still reference and watch the history disappear. Switch that column to restrict."
  });

  add({
    id: "schema",
    group: "Patterns",
    title: "Schema",
    summary: "Columns are set in the Console: string, integer, float, boolean, datetime, email, url, ip, enum, array, relationship. Enums are the workflow. A unique index makes a duplicate create return 409. A key index is required before equal, between, or order on that column. A fulltext index is required before search.",
    scope: "Console, then rows.write when you insert",
    before: ["[[db-linking|Database]] is open."],
    steps: [
      "status on a deal, a leave request, or a post is an enum. The API rejects any other string.",
      "Price on a product is an integer of cents, not a float.",
      "Slug or company domain gets a unique index.",
      "Create the index, then run the query. The lesson asks you to run the query once before the index so you can see the failure."
    ],
    blocks: [{
      title: "What you click, then the value you send",
      returns: "A row when the enum value is one you defined. An error when it is not.",
      code: same([
        "Console columns for products:",
        "  name        string, required, size 128",
        "  slug        string, required, unique index",
        "  status      enum: draft | active | archived",
        "  price       integer          // cents",
        "  currency    string, size 3   // USD",
        "  stock       integer, min 0",
        "  tags        string array",
        "  category    relationship, many-to-one",
        "Indexes:",
        "  key on status, price, stock, category",
        "  fulltext on name",
        "  unique on slug"
      ].join("\n"))
    }],
    breakIt: "Send status: 'live' when the enum says active. Then Query.search('name', 'shirt') before the fulltext index exists."
  });

  add({
    id: "list-screen",
    group: "Patterns",
    title: "List",
    summary: "One list call with a limit, a sort, and a cursor. Prefer cursorAfter over a large offset. An empty rows array is a valid page. An exception is not.",
    scope: "rows.read",
    before: ["Indexes from [[schema|Schema]]."],
    steps: [
      "Always send Query.limit.",
      "Pass the last row's $id as cursorAfter for the next page.",
      "Numbered pages, such as 1 2 3 in an admin table: spread ...Query.page(page, 25). It expands to the limit and the offset for that page number, counting from 1. Fine for small tables. Use the cursor for feeds.",
      "A query list too long for a URL, such as an ids filter with hundreds of values: tables.createQuery takes the same arguments as listRows and sends the queries in the request body.",
      "Changing a filter clears the cursor. [[search|Search]] shows why."
    ],
    blocks: [{
      title: "First page and the next",
      returns: "rows and total. total is 0 if you passed total: false. The next cursor is the last row's $id.",
      code: {
        react: [
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'records',",
          "  queries: [",
          "    Query.limit(24),",
          "    Query.orderDesc('$createdAt'),",
          "    Query.equal('status', 'open'),",
          "    ...(cursor ? [Query.cursorAfter(cursor)] : []),",
          "  ],",
          "});",
          "const nextCursor = page.rows.at(-1)?.$id;"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const page = await tables.listRows({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'records',",
          "  queries: [Query.limit(24), Query.orderDesc('$createdAt')],",
          "});"
        ].join("\n"),
        native: [
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'records',",
          "  queries: [Query.limit(24), Query.orderDesc('$createdAt')],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Use Query.offset(5000) on a big table. It gets slower as the offset grows. Switch to cursorAfter."
  });

  add({
    id: "form",
    group: "Patterns",
    title: "Form",
    summary: "One function calls the SDK. On failure, show AppwriteException.message and leave the fields filled in.",
    scope: "the permission for that create or update",
    before: ["[[errors|Errors]] so you know 401 from 403 from 409."],
    steps: [
      "Keep the form state outside the request.",
      "Catch AppwriteException. Show message. Do not reset the form.",
      "On success, go to the new row."
    ],
    blocks: [{
      title: "Submit",
      returns: "The new row, or a message on screen. code, type, and message are the fields to log.",
      code: {
        react: [
          "import { AppwriteException } from 'appwrite';",
          "",
          "async function onSubmit(event) {",
          "  event.preventDefault();",
          "  setError('');",
          "  try {",
          "    const row = await tables.createRow({",
          "      databaseId: DATABASE_ID, tableId: 'records', rowId: ID.unique(),",
          "      data: { title, status: 'open', ownerId: me.$id },",
          "    });",
          "    location.hash = '#/records/' + row.$id;",
          "  } catch (error) {",
          "    if (error instanceof AppwriteException) setError(error.message);",
          "    else throw error;",
          "  }",
          "}"
        ].join("\n"),
        next: [
          "'use server';",
          "import { AppwriteException, ID } from 'node-appwrite';",
          "",
          "export async function createRecord(prev, formData) {",
          "  try {",
          "    const { tables, account } = await createSessionClient();",
          "    const me = await account.get();",
          "    await tables.createRow({",
          "      databaseId: process.env.APPWRITE_DATABASE_ID,",
          "      tableId: 'records', rowId: ID.unique(),",
          "      data: { title: String(formData.get('title')), status: 'open', ownerId: me.$id },",
          "    });",
          "    return { ok: true };",
          "  } catch (error) {",
          "    if (error instanceof AppwriteException) return { message: error.message };",
          "    throw error;",
          "  }",
          "}"
        ].join("\n"),
        native: [
          "import { AppwriteException, ID } from 'react-native-appwrite';",
          "",
          "try {",
          "  await tables.createRow({",
          "    databaseId: DATABASE_ID, tableId: 'records', rowId: ID.unique(),",
          "    data: { title, status: 'open', ownerId: me.$id },",
          "  });",
          "} catch (error) {",
          "  if (error instanceof AppwriteException) setError(error.message);",
          "}"
        ].join("\n")
      }
    }],
    breakIt: "Clear the form in a finally block. A 409 then leaves the person with an empty form and a duplicate-id message."
  });

  add({
    id: "transactions",
    group: "Patterns",
    title: "Transactions",
    summary: "createTransaction, add the row operations, then commit. Roll back when one of the writes must not survive without the other. A company and its first contact are the example. Checkout uses the same idea for an order and its lines.",
    scope: "rows.write",
    before: ["Both tables exist. [[relationships|Relationships]]."],
    steps: [
      "createTransaction.",
      "createOperations with the creates, each pointing at that transaction id.",
      "updateTransaction with commit: true, or rollback: true."
    ],
    blocks: [{
      title: "Company and first contact",
      returns: "Either both rows, or neither. A failed commit leaves no orphan company.",
      code: {
        react: [
          "const tx = await tables.createTransaction();",
          "const companyId = ID.unique();",
          "try {",
          "  await tables.createRow({",
          "    databaseId: DATABASE_ID, tableId: 'companies', rowId: companyId,",
          "    data: { name }, transactionId: tx.$id,",
          "  });",
          "  await tables.createRow({",
          "    databaseId: DATABASE_ID, tableId: 'contacts', rowId: ID.unique(),",
          "    data: { name: contactName, company: companyId }, transactionId: tx.$id,",
          "  });",
          "  await tables.updateTransaction({ transactionId: tx.$id, commit: true });",
          "} catch (error) {",
          "  await tables.updateTransaction({ transactionId: tx.$id, rollback: true });",
          "  throw error;",
          "}"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const tx = await tables.createTransaction();",
          "await tables.createOperations({ transactionId: tx.$id, operations });",
          "await tables.updateTransaction({ transactionId: tx.$id, commit: true });"
        ].join("\n"),
        native: [
          "const tx = await tables.createTransaction();",
          "await tables.createOperations({ transactionId: tx.$id, operations });",
          "await tables.updateTransaction({ transactionId: tx.$id, commit: true });"
        ].join("\n")
      }
    }],
    breakIt: "Create the company, then create the contact in a second call with no transaction. Pull the network cable between them. You now have a company with no contact and no automatic undo."
  });

  add({
    id: "attachments",
    group: "Patterns",
    title: "Attachments",
    summary: "The row stores file ids. The bytes live in a bucket. Deleting the row does not delete the files unless a function does, on the row's delete event.",
    scope: "rows.write and files.write",
    before: ["[[storage|Upload]] works.", "A string-array column fileIds, or a pivot of row id plus file id."],
    steps: [
      "Upload, then update the row's fileIds array.",
      "On delete, the function reads the row if it still can, or you pass the ids in the delete path before the row is gone.",
      "Prefer deleting the files in the same function that deletes the row, before deleteRow returns."
    ],
    blocks: [{
      title: "Save the ids",
      returns: "The row's fileIds includes the new file. The bucket still has the file after a raw deleteRow.",
      code: {
        react: [
          "const uploaded = await storage.createFile({",
          "  bucketId: 'attachments', fileId: ID.unique(), file: input.files[0],",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'records', rowId,",
          "  data: { fileIds: [...row.fileIds, uploaded.$id] },",
          "});"
        ].join("\n"),
        next: [
          "const uploaded = await storage.createFile({",
          "  bucketId: 'attachments', fileId: ID.unique(),",
          "  file: InputFile.fromBuffer(buffer, filename),",
          "});",
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'records', rowId, data: { fileIds: [...existing, uploaded.$id] },",
          "});"
        ].join("\n"),
        native: [
          "const uploaded = await storage.createFile({",
          "  bucketId: 'attachments', fileId: ID.unique(),",
          "  file: { name: asset.fileName, type: asset.mimeType, size: asset.fileSize, uri: asset.uri },",
          "});",
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'records', rowId,",
          "  data: { fileIds: [...row.fileIds, uploaded.$id] },",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "deleteRow and assume the bucket shrank. List the bucket. The file is still there."
  });

  add({
    id: "locale",
    group: "Patterns",
    title: "Locale",
    summary: "Country, currency, phone code, and language lists come from the Locale service. Use them for address forms and for the currency code stored next to a price in cents. locale.get() suggests a country from the IP.",
    scope: "no session required for the lists",
    before: ["A select that should not be a hardcoded list of five countries."],
    steps: [
      "Call the list method once and cache it for the session.",
      "Store a country code and a currency code, not the display name."
    ],
    blocks: [{
      title: "Lists",
      returns: "countries, currencies (symbol, name, decimals), phones, languages, and a locale object with country and currency from the IP.",
      code: {
        react: [
          "import { Locale } from 'appwrite';",
          "const locale = new Locale(client);",
          "const countries = await locale.listCountries();",
          "const currencies = await locale.listCurrencies();",
          "const phones = await locale.listCountriesPhones();",
          "const languages = await locale.listLanguages();",
          "const here = await locale.get();"
        ].join("\n"),
        next: [
          "import { Locale } from 'node-appwrite';",
          "const locale = new Locale(sessionClient);",
          "const countries = await locale.listCountries();",
          "const currencies = await locale.listCurrencies();"
        ].join("\n"),
        native: [
          "import { Locale } from 'react-native-appwrite';",
          "const locale = new Locale(client);",
          "const countries = await locale.listCountries();",
          "const phones = await locale.listCountriesPhones();",
          "const here = await locale.get();"
        ].join("\n")
      }
    }],
    breakIt: "Save the country label 'United States' as the column value, then switch the Console locale and fail to match the row."
  });

  add({
    id: "search",
    group: "Patterns",
    title: "Search and filters",
    summary: "One function turns a params object into a queries array. Every query in the array is AND. Query.or is only for 'any of these categories'. This is the product catalog and every other filtered list.",
    scope: "rows.read",
    before: [
      "Fulltext index on name before Query.search.",
      "Key indexes on category, price, stock, status, and sku.",
      "Price is integer cents. [[schema|Schema]]."
    ],
    steps: [
      "Exact lookup is Query.equal('sku', sku) or Query.equal('$id', id). That is not fulltext.",
      "Text is Query.search('name', q). Query.startsWith is a prefix on a key index, not a fulltext index.",
      "Omit a filter when its param is empty: category, min price, max price, in stock, tag.",
      "Sort with orderAsc('price') or orderDesc('$createdAt').",
      "limit 24 and cursorAfter(lastId). Changing any filter clears the cursor.",
      "listRows total:true is the size of this filter. It is not facet counts. These SDKs have no group-by and no Query.sum.",
      "React and React Native wait until typing pauses. Next.js reads searchParams: q, category, min, max, tag, sort, cursor."
    ],
    blocks: [{
      title: "Query builder",
      returns: "A page of products. total is how many match. Empty rows means nothing matched. An exception means a missing index or a permission failure.",
      code: {
        react: [
          "export function productQueries(params) {",
          "  const queries = [Query.limit(params.limit ?? 24), Query.equal('status', 'active')];",
          "  if (params.q) queries.push(Query.search('name', params.q));",
          "  if (params.sku) queries.push(Query.equal('sku', params.sku));",
          "  if (params.categoryId) queries.push(Query.equal('category', params.categoryId));",
          "  if (params.categories?.length) queries.push(Query.or(params.categories.map((id) => Query.equal('category', id))));",
          "  if (params.min != null) queries.push(Query.greaterThanEqual('price', Number(params.min)));",
          "  if (params.max != null) queries.push(Query.lessThanEqual('price', Number(params.max)));",
          "  if (params.inStock) queries.push(Query.greaterThan('stock', 0));",
          "  if (params.tag) queries.push(Query.contains('tags', params.tag));",
          "  if (params.sort === 'priceAsc') queries.push(Query.orderAsc('price'));",
          "  else queries.push(Query.orderDesc('$createdAt'));",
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
          "  databaseId: DATABASE_ID, tableId: 'products',",
          "  queries: productQueries(params), total: true,",
          "});"
        ].join("\n"),
        next: [
          "import { Query } from 'node-appwrite';",
          "",
          "export function productQueries(params) {",
          "  const queries = [Query.limit(24), Query.equal('status', 'active')];",
          "  if (params.q) queries.push(Query.search('name', params.q));",
          "  if (params.category) queries.push(Query.equal('category', params.category));",
          "  if (params.min) queries.push(Query.greaterThanEqual('price', Number(params.min)));",
          "  if (params.max) queries.push(Query.lessThanEqual('price', Number(params.max)));",
          "  if (params.tag) queries.push(Query.contains('tags', params.tag));",
          "  if (params.inStock === '1') queries.push(Query.greaterThan('stock', 0));",
          "  if (params.sort === 'priceAsc') queries.push(Query.orderAsc('price'));",
          "  else queries.push(Query.orderDesc('$createdAt'));",
          "  if (params.cursor) queries.push(Query.cursorAfter(params.cursor));",
          "  return queries;",
          "}",
          "",
          "// app/products/page.js",
          "export default async function Page({ searchParams }) {",
          "  const params = await searchParams;",
          "  const page = await tables.listRows({",
          "    databaseId: process.env.APPWRITE_DATABASE_ID,",
          "    tableId: 'products',",
          "    queries: productQueries(params),",
          "    total: true,",
          "  });",
          "  return page.rows;",
          "}"
        ].join("\n"),
        native: [
          "import { Query } from 'react-native-appwrite';",
          "",
          "export function productQueries(params) {",
          "  const queries = [Query.limit(24), Query.equal('status', 'active')];",
          "  if (params.q) queries.push(Query.search('name', params.q));",
          "  if (params.categoryId) queries.push(Query.equal('category', params.categoryId));",
          "  if (params.min != null) queries.push(Query.greaterThanEqual('price', Number(params.min)));",
          "  if (params.max != null) queries.push(Query.lessThanEqual('price', Number(params.max)));",
          "  if (params.inStock) queries.push(Query.greaterThan('stock', 0));",
          "  if (params.tag) queries.push(Query.contains('tags', params.tag));",
          "  queries.push(params.sort === 'priceAsc' ? Query.orderAsc('price') : Query.orderDesc('$createdAt'));",
          "  if (params.cursor) queries.push(Query.cursorAfter(params.cursor));",
          "  return queries;",
          "}",
          "",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'products',",
          "  queries: productQueries(params), total: true,",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Search, then press next page, then change the text and keep the old cursor. The second page is empty. Clear cursor whenever q, category, min, max, tag, or sort changes. Also run Query.search once before the fulltext index exists."
  });

  add({
    id: "presence",
    group: "Patterns",
    title: "Presence",
    summary: "presences.upsert with the user id while the app is open. presences.delete on logout. Expired rows disappear. Use it for who can take a lead, who is clocked in, who is in a chat, or who has a document open.",
    scope: "the signed-in user; default permissions are that user",
    before: ["A session from [[cold-start|Cold start]]."],
    steps: [
      "Upsert on focus with a status and an expiresAt a few minutes out.",
      "Refresh it on a timer.",
      "Delete it on logout. Put team read permission on it if managers should see the list."
    ],
    blocks: [{
      title: "Here, then gone",
      returns: "A presence row. list() hides expired ones. metadata is yours: typing, document id, team.",
      code: {
        react: [
          "import { Presences, Permission, Role } from 'appwrite';",
          "const presences = new Presences(client);",
          "await presences.upsert({",
          "  presenceId: me.$id, status: 'online',",
          "  expiresAt: new Date(Date.now() + 120000).toISOString(),",
          "  permissions: [Permission.read(Role.team('<TEAM_ID>'))],",
          "  metadata: { screen: 'pipeline' },",
          "});",
          "await presences.delete({ presenceId: me.$id });"
        ].join("\n"),
        next: [
          "import { Presences } from 'node-appwrite';",
          "const presences = new Presences(sessionClient);",
          "await presences.upsert({",
          "  presenceId: user.$id, status: 'online',",
          "  expiresAt: new Date(Date.now() + 120000).toISOString(),",
          "});"
        ].join("\n"),
        native: [
          "import { Presences } from 'react-native-appwrite';",
          "const presences = new Presences(client);",
          "await presences.upsert({",
          "  presenceId: me.$id, status: 'clocked-in',",
          "  expiresAt: new Date(Date.now() + 120000).toISOString(),",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Never delete and never set expiresAt. Yesterday's 'online' list is still there."
  });

  add({
    id: "reassign",
    group: "Patterns",
    title: "Reassignment",
    summary: "Writing a new ownerId does not change who can read the row. A function on row update replaces Permission.read and Permission.update for the new owner and the manager team. The client that can edit the row must not be the thing that grants the manager role.",
    scope: "the function needs rows.write",
    before: ["[[permissions|Permissions]] and [[functions|Functions]]."],
    steps: [
      "The client updates ownerId only.",
      "The function reads the row and sets permissions from the stored owner and a fixed manager team id.",
      "Do not accept a permissions array from the client body."
    ],
    blocks: [{
      title: "Function rewrites access",
      returns: "The row's permissions match the new owner. The previous owner gets 403 on getRow.",
      code: same([
        "export default async ({ req, res }) => {",
        "  const row = req.bodyJson;",
        "  const ownerId = row.ownerId;",
        "  await tables.updateRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'deals',",
        "    rowId: row.$id,",
        "    permissions: [",
        "      Permission.read(Role.user(ownerId)),",
        "      Permission.update(Role.user(ownerId)),",
        "      Permission.read(Role.team(process.env.MANAGER_TEAM_ID, 'manager')),",
        "      Permission.update(Role.team(process.env.MANAGER_TEAM_ID, 'manager')),",
        "    ],",
        "  });",
        "  return res.json({ ok: true });",
        "};"
      ].join("\n"))
    }],
    breakIt: "Update ownerId from the client and stop. Sign in as the new owner. getRow is 403. The column changed. The permission string did not."
  });

  add({
    id: "publish",
    group: "Patterns",
    title: "Draft and publish",
    summary: "A draft is readable by its author only. Publishing updates status and adds Permission.read(Role.any()). Unpublishing removes that permission. Guests do not get a query that hides drafts. They cannot see the row at all. The same switch is active versus draft on a product.",
    scope: "the author can update their row; guests have no key",
    before: ["Row security is on.", "[[search|Search]] already filters status for the public list. That filter is extra. Permissions are the lock."],
    steps: [
      "Create with read and update for Role.user(authorId) only.",
      "Publish: set status active or published and add Role.any() read.",
      "Unpublish: set status draft and pass a permission list that does not include Role.any()."
    ],
    blocks: [{
      title: "Flip guest read",
      returns: "A guest listRows stops returning the row when you unpublish, even if the guest also sends no status filter.",
      code: {
        react: [
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'posts', rowId,",
          "  data: { status: 'published' },",
          "  permissions: [",
          "    Permission.read(Role.any()),",
          "    Permission.update(Role.user(me.$id)),",
          "    Permission.delete(Role.user(me.$id)),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "await tables.updateRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'products', rowId,",
          "  data: { status: 'active' },",
          "  permissions: [Permission.read(Role.any()), Permission.update(Role.label('admin'))],",
          "});"
        ].join("\n"),
        native: [
          "await tables.updateRow({",
          "  databaseId: DATABASE_ID, tableId: 'posts', rowId,",
          "  data: { status: 'draft' },",
          "  permissions: [Permission.read(Role.user(me.$id)), Permission.update(Role.user(me.$id))],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Leave Role.any() in place and only change status to draft. A guest who knows the row id can still getRow."
  });

  add({
    id: "sensitive",
    group: "Patterns",
    title: "Sensitive columns",
    summary: "There is no per-column permission. Salary, bank details, and internal notes go in a second table. The employee can read the leave request and not the salary row. HR is Role.team(hrTeamId, 'hr') or a label set only from the server.",
    scope: "separate permissions on the second table",
    before: ["[[permissions|Permissions]] and [[labels|Labels]]."],
    steps: [
      "leaveRequests: employee read and create on their own rows. HR can update status.",
      "salaries: no permission for Role.user(employee). HR read only.",
      "The employee screen never queries salaries."
    ],
    blocks: [{
      title: "Two tables",
      returns: "The employee gets 403 on salaries even if they guess the row id, which is their user id.",
      code: {
        react: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'leaveRequests', rowId: ID.unique(),",
          "  data: { userId: me.$id, status: 'pending', days: 2 },",
          "  permissions: [",
          "    Permission.read(Role.user(me.$id)),",
          "    Permission.read(Role.team('<HR_TEAM_ID>', 'hr')),",
          "    Permission.update(Role.team('<HR_TEAM_ID>', 'hr')),",
          "  ],",
          "});"
        ].join("\n"),
        next: [
          "await adminTables.createRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'salaries', rowId: employeeId,",
          "  data: { cents: 8000000, currency: 'USD' },",
          "  permissions: [Permission.read(Role.team(process.env.HR_TEAM_ID, 'hr'))],",
          "});"
        ].join("\n"),
        native: [
          "const leave = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'leaveRequests',",
          "  queries: [Query.equal('userId', me.$id)],",
          "});",
          "// Do not add a salaries call on this screen."
        ].join("\n")
      }
    }],
    breakIt: "Add a salaryCents column on leaveRequests because it was convenient. Every person who can read their leave request can read the number."
  });

  add({
    id: "audit",
    group: "Patterns",
    title: "Audit",
    summary: "A function on create, update, and delete writes who, when, and which row. The client can forge an audit row, so the client is not allowed to create one. HRM and CRM both need this.",
    scope: "function rows.write on the audit table; no create permission for users",
    before: ["[[functions|Functions]] events for the table."],
    steps: [
      "Table audits: at, actorId, action, table, rowId. Permissions: HR or admin read. Nobody else creates.",
      "The function uses its key, so it can insert even though users cannot.",
      "actorId comes from the event user header when a person did it, and is empty for cron."
    ],
    blocks: [{
      title: "Write the log inside the function",
      returns: "An audits row. A create from the browser is 403.",
      code: same([
        "await tables.createRow({",
        "  databaseId: process.env.DATABASE_ID,",
        "  tableId: 'audits',",
        "  rowId: ID.unique(),",
        "  data: {",
        "    at: new Date().toISOString(),",
        "    actorId: req.headers['x-appwrite-user-id'] || '',",
        "    action: 'update',",
        "    table: 'deals',",
        "    rowId: req.bodyJson.$id,",
        "  },",
        "  permissions: [Permission.read(Role.label('admin'))],",
        "});"
      ].join("\n"))
    }],
    breakIt: "Grant Permission.create(Role.users()) on audits so the screen can log. Change actorId to someone else before you send it."
  });

  add({
    id: "import-export",
    group: "Patterns",
    title: "Import and export",
    summary: "Export loops listRows with a cursor. Import runs in a function so each row gets the right permissions. A client loop stamps every row with the importer's user id.",
    scope: "rows.read for export; the function's rows.write for import",
    before: ["[[list-screen|List]] cursor.", "[[functions|Functions]]."],
    steps: [
      "Export: repeat listRows until a page is shorter than the limit. Write CSV from the rows you received.",
      "Import: the file goes to a bucket or to the function body. The function creates rows and sets permissions. It does not trust an ownerId column in the file unless you mean to."
    ],
    blocks: [{
      title: "Page until the end",
      returns: "Every row this user is allowed to read, not every row in the table. The import function returns how many it wrote.",
      code: {
        react: [
          "const all = [];",
          "let cursor;",
          "for (;;) {",
          "  const page = await tables.listRows({",
          "    databaseId: DATABASE_ID, tableId: 'contacts',",
          "    queries: [Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],",
          "  });",
          "  all.push(...page.rows);",
          "  if (page.rows.length < 100) break;",
          "  cursor = page.rows.at(-1).$id;",
          "}"
        ].join("\n"),
        next: [
          "const run = await functions.createExecution({",
          "  functionId: process.env.IMPORT_FUNCTION_ID,",
          "  body: JSON.stringify({ fileId }),",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);"
        ].join("\n"),
        native: [
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'contacts',",
          "  queries: [Query.limit(100)],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Import 1,000 contacts in the browser with createRow. Every contact's permission is you, and the screen locks up on the first 429."
  });

  add({
    id: "tenancy",
    group: "Patterns",
    title: "Teams as tenants",
    summary: "A consultancy CRM uses one team per customer. An internal HRM uses departments as teams inside one project. The permission helpers are the same. The layout of teams is the decision.",
    scope: "teams.write to create a customer team; Role.team on that customer's rows",
    before: ["[[teams|Teams]]."],
    steps: [
      "On a new customer, create a team and put Role.team(team.$id) on every row for that customer.",
      "Do not add a tenantId column and forget the permission. The column is a filter. The team role is the lock.",
      "HR departments are the same call with a different name."
    ],
    blocks: [{
      title: "One team, then the row",
      returns: "A team id you store on the company row and also embed in the row's permissions.",
      code: {
        react: [
          "const team = await teams.create({ teamId: ID.unique(), name: companyName });",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'companies', rowId: ID.unique(),",
          "  data: { name: companyName, teamId: team.$id },",
          "  permissions: [Permission.read(Role.team(team.$id)), Permission.update(Role.team(team.$id, 'owner'))],",
          "});"
        ].join("\n"),
        next: [
          "const team = await new Teams(sessionClient).create({ teamId: ID.unique(), name });",
          "await tables.createRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'companies', rowId: ID.unique(),",
          "  data: { name, teamId: team.$id },",
          "  permissions: [Permission.read(Role.team(team.$id))],",
          "});"
        ].join("\n"),
        native: [
          "const team = await teams.create({ teamId: ID.unique(), name: 'Payroll' });",
          "// Department team. Rows for that department use Role.team(team.$id)."
        ].join("\n")
      }
    }],
    breakIt: "Filter with Query.equal('teamId', mine) and grant Role.users() read. Another tenant changes the query and reads your companies."
  });

  add({
    id: "comments",
    group: "Patterns",
    title: "Comments and notes",
    summary: "A child table plus a realtime channel. CRM activities and CMS comments are the same shape: parent id, user id, body. Subscribe to the table and ignore events for other parents, or rely on permissions so you only receive rows you can read.",
    scope: "rows.read on the parent and the child",
    before: ["[[realtime|Realtime]] and [[relationships|Relationships]]."],
    steps: [
      "Create the comment with parent id and Permission.read matching whoever can read the parent.",
      "List with Query.equal('parentId', id) and orderDesc('$createdAt').",
      "Subscribe, and append when payload.parentId matches the open record."
    ],
    blocks: [{
      title: "Note on a record",
      returns: "The new comment, then a realtime event with the same row.",
      code: {
        react: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'comments', rowId: ID.unique(),",
          "  data: { parentId, userId: me.$id, body },",
          "  permissions: [Permission.read(Role.user(me.$id)), Permission.read(Role.team('<TEAM_ID>'))],",
          "});",
          "const channel = Channel.tablesdb(DATABASE_ID).table('comments').row().create().toString();",
          "client.subscribe(channel, (event) => {",
          "  if (event.payload.parentId === parentId) prepend(event.payload);",
          "});"
        ].join("\n"),
        next: [
          "const notes = await tables.listRows({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'comments',",
          "  queries: [Query.equal('parentId', parentId), Query.orderDesc('$createdAt'), Query.limit(50)],",
          "});"
        ].join("\n"),
        native: [
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'comments', rowId: ID.unique(),",
          "  data: { parentId, userId: me.$id, body },",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "Subscribe to comments and render every payload. Open two records. Notes for the other record appear on this screen."
  });

  add({
    id: "totals",
    group: "Patterns",
    title: "Totals",
    summary: "The server adds, counts, and groups for you. Put Query.count, Query.sum, Query.avg, Query.min, or Query.max in listRows with an alias, and optionally Query.groupBy. The answer is one row per group, with your aliases as columns. Permissions still apply, so a user's total covers only the rows that user can read.",
    scope: "rows.read for the rows being totalled; a function or the admin client for a company-wide total",
    before: ["[[search|Search and filters]], because the same filters narrow what gets totalled.", "An index on the groupBy column once the table is large. [[schema|Schema]]."],
    steps: [
      "Give every aggregate an alias: Query.sum('price', 'cents'). The alias becomes the column name on the returned row.",
      "Without groupBy you get one row. With Query.groupBy(['status']) you get one row per status, and total is the number of groups, not the number of rows counted.",
      "Filters such as Query.equal run before the totals. Query.having filters the groups after, such as only stages with more than 10 deals.",
      "Query.builder() chains the same calls and ends with .build(), if you prefer that to an array.",
      "A user's total only covers rows that user may read. For a company-wide number shown to everyone, run the query from a function or the Next.js admin client and return only the number.",
      "Joins also exist (Query.join, Query.leftJoin, Query.on) for reading two tables in one call. Learn them after [[relationships|Relationships]] feels boring."
    ],
    blocks: [{
      title: "Count, sum, and group on the server",
      body: "Tested against server 2.8.0. A count and sum over 72 rows came back as one row holding { n: 72, area: 4698 }.",
      returns: "rows, each with the usual $ fields plus one column per alias and one per groupBy column. Values are numbers. total is the number of rows returned, which is the number of groups.",
      files: [{
        path: { react: "src/lib/pipeline.js", next: "app/actions/pipeline.js", native: "src/lib/pipeline.js" },
        note: "Won deals in total, then the pipeline split by stage. Both run as one request each.",
        code: {
          react: [
            "import { Query } from 'appwrite';",
            "import { tables, DATABASE_ID } from './appwrite';",
            "",
            "export async function wonTotal() {",
            "  const res = await tables.listRows({",
            "    databaseId: DATABASE_ID, tableId: 'deals',",
            "    queries: [Query.equal('status', 'won'), Query.count('$id', 'deals'), Query.sum('price', 'cents')],",
            "  });",
            "  return res.rows[0]; // { deals: 12, cents: 4830000, ... }",
            "}",
            "",
            "export async function byStage() {",
            "  const res = await tables.listRows({",
            "    databaseId: DATABASE_ID, tableId: 'deals',",
            "    queries: [",
            "      Query.groupBy(['stage']),",
            "      Query.count('$id', 'deals'),",
            "      Query.avg('price', 'avgCents'),",
            "      Query.orderAsc('stage'),",
            "    ],",
            "  });",
            "  return res.rows.map(({ stage, deals, avgCents }) => ({ stage, deals, avgCents }));",
            "}"
          ].join("\n"),
          next: [
            "'use server';",
            "import { Query } from 'node-appwrite';",
            "import { createAdminClient } from '@/lib/appwrite';",
            "",
            "// Company-wide, so the admin client. Return only the numbers.",
            "export async function companyPipeline() {",
            "  const { tables } = createAdminClient();",
            "  const res = await tables.listRows({",
            "    databaseId: process.env.APPWRITE_DATABASE_ID,",
            "    tableId: 'deals',",
            "    queries: Query.builder()",
            "      .notEqual('status', 'lost')",
            "      .groupBy(['stage'])",
            "      .count('$id', 'deals')",
            "      .sum('price', 'cents')",
            "      .build(),",
            "  });",
            "  return res.rows.map(({ stage, deals, cents }) => ({ stage, deals, cents }));",
            "}"
          ].join("\n"),
          native: [
            "import { Query } from 'react-native-appwrite';",
            "import { tables, DATABASE_ID } from './appwrite';",
            "",
            "export async function myOpenTotal() {",
            "  const res = await tables.listRows({",
            "    databaseId: DATABASE_ID, tableId: 'deals',",
            "    queries: [Query.equal('status', 'open'), Query.count('$id', 'deals'), Query.sum('price', 'cents')],",
            "  });",
            "  const { deals = 0, cents = 0 } = res.rows[0] ?? {};",
            "  return { deals, cents };",
            "}"
          ].join("\n")
        }
      }]
    }, {
      title: "Before aggregates: a page sum versus a function",
      returns: "A number you computed, or a function body that is only the total. The function must not return the raw rows to a user who cannot read them.",
      code: {
        react: [
          "const pageSum = page.rows.reduce((sum, row) => sum + row.price, 0);",
          "const run = await functions.createExecution({ functionId: '<TOTALS_FUNCTION_ID>' });",
          "const grand = JSON.parse(run.responseBody).cents;"
        ].join("\n"),
        next: [
          "let cents = 0;",
          "let cursor;",
          "for (;;) {",
          "  const page = await adminTables.listRows({",
          "    databaseId: process.env.APPWRITE_DATABASE_ID, tableId: 'deals',",
          "    queries: [Query.limit(100), Query.equal('status', 'won'), ...(cursor ? [Query.cursorAfter(cursor)] : [])],",
          "  });",
          "  cents += page.rows.reduce((sum, row) => sum + row.price, 0);",
          "  if (page.rows.length < 100) break;",
          "  cursor = page.rows.at(-1).$id;",
          "}",
          "return { cents };"
        ].join("\n"),
        native: [
          "const pageSum = page.rows.reduce((sum, row) => sum + row.price, 0);"
        ].join("\n")
      }
    }],
    breakIt: "Leave out the alias: Query.sum('price'). Then read res.rows[0].cents. It is undefined, because the column is named after whatever the server chose. Then show the session user's sum as the company pipeline. It only covers the deals that user can read."
  });

  add({
    id: "graphql",
    group: "Patterns",
    title: "GraphQL",
    summary: "Optional. After TablesDB feels ordinary, the Graphql service can ask for several fields in one request. Copy the query from the Console explorer. Do not guess field names. Permissions do not change. Skip this until [[relationships|Relationships]] is boring.",
    scope: "the same row reads",
    before: ["You can already do it with Query.select."],
    steps: ["Send a query document that asks for the fields you would have selected.", "If it fails, go back to TablesDB. Do not learn GraphQL and Appwrite on the same afternoon."],
    blocks: [{
      title: "One query, then stop",
      returns: "The same row you can get with getRow and Query.select. If the shape differs, trust TablesDB while you are learning.",
      code: {
        react: [
          "import { Graphql } from 'appwrite';",
          "const graphql = new Graphql(client);",
          "// Paste the query the Console explorer gives you.",
          "const result = await graphql.query({ query });"
        ].join("\n"),
        next: [
          "import { Graphql } from 'node-appwrite';",
          "const graphql = new Graphql(sessionClient);",
          "const result = await graphql.query({ query });"
        ].join("\n"),
        native: [
          "import { Graphql } from 'react-native-appwrite';",
          "const graphql = new Graphql(client);",
          "const result = await graphql.query({ query });"
        ].join("\n")
      }
    }],
    breakIt: "Replace every listRows with a guessed GraphQL field name. The errors will be about the schema, and you will learn neither API."
  });

  add({
    id: "nearby",
    group: "Patterns",
    title: "Nearby",
    summary: "Optional, and off the main track. Query.distanceLessThan filters a point column. Contacts near an office is the example. You need a point column and an index the Console accepts for it. Skip this until search and filters are solid.",
    scope: "rows.read",
    before: ["A column that stores coordinates, and a spatial index if the API asks for one."],
    steps: ["Pass the column, a point, and a distance in meters.", "Combine it with your other filters. It is still AND."],
    blocks: [{
      title: "Within a radius",
      returns: "Rows whose point is inside the radius, and that you are allowed to read.",
      code: {
        react: [
          "Query.distanceLessThan('location', [longitude, latitude], 5000, true)"
        ].join("\n"),
        next: [
          "queries.push(Query.distanceLessThan('location', [longitude, latitude], 5000, true));"
        ].join("\n"),
        native: [
          "Query.distanceLessThan('location', [longitude, latitude], 5000, true)"
        ].join("\n")
      }
    }],
    breakIt: "Store latitude and longitude as two strings and pass them to distanceLessThan. The query is about a point column, not two text fields."
  });

  add({
    id: "cron",
    group: "Patterns",
    title: "Cron",
    summary: "A function can run on a schedule with nobody signed in. You set the cron expression on the function in the Console. There is no user id, so the function uses its own key. scheduledAt on createExecution is one future run, not a repeating job.",
    scope: "the function's own scopes; execute permission does not matter for the schedule",
    before: ["The deployment is active. A schedule on an old deployment does nothing.", "[[functions|Functions]]."],
    steps: [
      "Every 15 minutes: cancel pending orders older than 30 minutes.",
      "Every few minutes: publish posts whose publishAt has passed, using the permission change from [[publish|Draft and publish]].",
      "Each morning: list products with stock at or below 5.",
      "For one post at 09:00, the app calls createExecution with scheduledAt instead of a cron."
    ],
    blocks: [{
      title: "Cancel stale orders",
      body: "Schedule in the Console, for example every 15 minutes. Confirm a row appears under Executions. The other two jobs are the same loop with a different query.",
      returns: "Executions with trigger schedule. Orders still pending and older than 30 minutes move to cancelled. Stock is not returned here if you only decrement on paid. See [[stock|Stock]].",
      code: same([
        "const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();",
        "let cursor;",
        "for (;;) {",
        "  const page = await tables.listRows({",
        "    databaseId: process.env.DATABASE_ID, tableId: 'orders',",
        "    queries: [",
        "      Query.equal('status', 'pending'),",
        "      Query.lessThan('$createdAt', cutoff),",
        "      Query.limit(100),",
        "      ...(cursor ? [Query.cursorAfter(cursor)] : []),",
        "    ],",
        "  });",
        "  for (const order of page.rows) {",
        "    await tables.updateRow({",
        "      databaseId: process.env.DATABASE_ID, tableId: 'orders', rowId: order.$id,",
        "      data: { status: 'cancelled' },",
        "    });",
        "  }",
        "  if (page.rows.length < 100) break;",
        "  cursor = page.rows.at(-1).$id;",
        "}",
        "",
        "// One-shot, from the app, not a cron:",
        "await functions.createExecution({",
        "  functionId: '<PUBLISH_FUNCTION_ID>',",
        "  body: JSON.stringify({ rowId }),",
        "  scheduledAt: '2026-12-08T09:00:00.000Z',",
        "});"
      ].join("\n"))
    }],
    breakIt: "Set a cron and leave the previous deployment active, or type a schedule the Console rejects. Executions stays empty. Fix the expression or activate the deployment, then wait for one run."
  });

  add({
    id: "api-lookup",
    group: "Patterns",
    title: "Look up your data",
    summary: "getRow by id, or listRows with Query.equal, using the user session. You already did this for the catalog. If the user should not be allowed to make the lookup, it belongs in a function.",
    scope: "rows.read",
    before: ["[[search|Search]] for filters. This page is the exact id or the exact column."],
    steps: [
      "Known id: getRow.",
      "Known sku or email: listRows with Query.equal and Query.limit(1).",
      "A lookup across rows the user cannot read: function, admin key, return only the field they are allowed to see."
    ],
    blocks: [{
      title: "By id and by sku",
      returns: "One row, or a 404, or an empty list. An empty list is not a 404.",
      code: {
        react: [
          "const row = await tables.getRow({",
          "  databaseId: DATABASE_ID, tableId: 'products', rowId,",
          "});",
          "const found = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'products',",
          "  queries: [Query.equal('sku', sku), Query.limit(1)],",
          "});",
          "const product = found.rows[0] || null;"
        ].join("\n"),
        next: [
          "const { tables } = await createSessionClient();",
          "const row = await tables.getRow({",
          "  databaseId: process.env.APPWRITE_DATABASE_ID,",
          "  tableId: 'products', rowId,",
          "});"
        ].join("\n"),
        native: [
          "const found = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'products',",
          "  queries: [Query.equal('sku', sku), Query.limit(1)],",
          "});"
        ].join("\n")
      }
    }],
    breakIt: "getRow on salaries from the employee app because you know the id. 403. Move that lookup into a function that checks the caller is HR."
  });

  add({
    id: "external-api",
    group: "Patterns",
    title: "Call another API",
    summary: "The function calls fetch. The secret stays in a function variable. The app only sees the function response. The lesson is a shipping quote: the client sends a country code, the function adds the secret, and it returns the price.",
    scope: "execution.write for the user; the secret is not a scope",
    before: ["[[functions|Functions]].", "A variable SHIPPING_SECRET on the function. Not in the repo."],
    steps: [
      "The client sends country. Nothing else.",
      "The function checks the response. A non-200 becomes a failed execution and a log line.",
      "Do not put the secret in the response body or in log()."
    ],
    blocks: [{
      title: "Quote",
      returns: "The execution body is { cents }. The shipping API's raw response stays in the function.",
      code: {
        react: [
          "const run = await functions.createExecution({",
          "  functionId: '<QUOTE_FUNCTION_ID>',",
          "  body: JSON.stringify({ country: 'US' }),",
          "});",
          "if (run.responseStatusCode >= 400) throw new Error(run.responseBody);",
          "const quote = JSON.parse(run.responseBody);"
        ].join("\n"),
        next: [
          "export default async ({ req, res, error }) => {",
          "  const country = (req.bodyJson || {}).country;",
          "  const response = await fetch('https://quotes.example/v1/rates?country=' + country, {",
          "    headers: { Authorization: 'Bearer ' + process.env.SHIPPING_SECRET },",
          "  });",
          "  if (!response.ok) {",
          "    error('shipping quote failed');",
          "    return res.json({ ok: false }, response.status);",
          "  }",
          "  const payload = await response.json();",
          "  return res.json({ cents: payload.amount });",
          "};"
        ].join("\n"),
        native: [
          "const run = await functions.createExecution({",
          "  functionId: '<QUOTE_FUNCTION_ID>',",
          "  body: JSON.stringify({ country }),",
          "});",
          "const quote = JSON.parse(run.responseBody);"
        ].join("\n")
      }
    }],
    breakIt: "log(process.env.SHIPPING_SECRET) while debugging a 401 from the quote API. The secret is now in Executions, which more people can open than the variable screen."
  });

  add({
    id: "payment",
    group: "Shop",
    title: "Payment",
    summary: "Appwrite does not charge cards. A function does, by calling the gateway. The secret stays in a function variable. Stripe is the sample. Every gateway has the same shape: amount from your database, webhook verified before the order changes. [[payment-yoco|Yoco payments]] and [[payment-paypal|PayPal payments]] are complete versions for those two.",
    scope: "the start function: users may execute it; the webhook function: any, because the gateway is not a user, and the signature is the lock",
    before: [
      "An order from [[checkout|Checkout]] with status pending and a total copied onto orderItems.",
      "Function variables STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.",
      "The webhook URL has to be reachable from the internet. A laptop-only Docker install needs a tunnel."
    ],
    steps: [
      "Start payment. The signed-in user runs createExecution. The function checks the order is theirs and still pending, adds orderItems itself, and ignores any amount in the request.",
      "It creates a Checkout Session and stores the session id on the order. The response is only the redirect url.",
      "The gateway calls the second function. A bad signature does not change the order. The browser's success page is not proof.",
      "Check the paid amount against the order. Insert the event id with a unique index so a retry does not decrement stock twice. Then set paid and decrement. See [[stock|Stock]]."
    ],
    blocks: [{
      title: "Start checkout",
      body: "This is the function. The app only sends { orderId }.",
      returns: "A url. The order gains gatewaySessionId and stays pending.",
      code: same([
        "const body = req.bodyJson || {};",
        "const order = await tables.getRow({",
        "  databaseId: process.env.DATABASE_ID, tableId: 'orders', rowId: body.orderId,",
        "});",
        "if (order.userId !== req.headers['x-appwrite-user-id']) return res.json({ ok: false }, 403);",
        "if (order.status !== 'pending') return res.json({ ok: false }, 409);",
        "const lines = await tables.listRows({",
        "  databaseId: process.env.DATABASE_ID, tableId: 'orderItems',",
        "  queries: [Query.equal('order', order.$id), Query.limit(100)],",
        "});",
        "const cents = lines.rows.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);",
        "const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {",
        "  method: 'POST',",
        "  headers: {",
        "    Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,",
        "    'Content-Type': 'application/x-www-form-urlencoded',",
        "  },",
        "  body: new URLSearchParams({",
        "    mode: 'payment',",
        "    'line_items[0][quantity]': '1',",
        "    'line_items[0][price_data][currency]': order.currency.toLowerCase(),",
        "    'line_items[0][price_data][unit_amount]': String(cents),",
        "    'line_items[0][price_data][product_data][name]': order.$id,",
        "    success_url: 'https://<APP_HOST>/orders/return',",
        "    cancel_url: 'https://<APP_HOST>/orders/cancel',",
        "    'metadata[orderId]': order.$id,",
        "  }),",
        "});",
        "const session = await response.json();",
        "await tables.updateRow({",
        "  databaseId: process.env.DATABASE_ID, tableId: 'orders', rowId: order.$id,",
        "  data: { gatewaySessionId: session.id },",
        "});",
        "return res.json({ url: session.url });"
      ].join("\n"))
    }, {
      title: "Webhook",
      body: "Point the gateway at the function's public HTTPS domain. Verify with the gateway's library. This sample uses Stripe's constructEvent. A second delivery with the same event id hits the unique index and stops.",
      returns: "The order status becomes paid once. Stock decrements once. A bad signature returns 400 and the order stays pending.",
      code: same([
        "import Stripe from 'stripe';",
        "const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);",
        "",
        "export default async ({ req, res, error }) => {",
        "  let event;",
        "  try {",
        "    event = stripe.webhooks.constructEvent(",
        "      req.bodyText,",
        "      req.headers['stripe-signature'],",
        "      process.env.STRIPE_WEBHOOK_SECRET,",
        "    );",
        "  } catch (cause) {",
        "    error('bad signature');",
        "    return res.json({ ok: false }, 400);",
        "  }",
        "  if (event.type !== 'checkout.session.completed') return res.json({ ok: true });",
        "  const order = await tables.getRow({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'orders',",
        "    rowId: event.data.object.metadata.orderId,",
        "  });",
        "  if (event.data.object.amount_total !== order.total) return res.json({ ok: false }, 409);",
        "  try {",
        "    await tables.createRow({",
        "      databaseId: process.env.DATABASE_ID, tableId: 'gatewayEvents',",
        "      rowId: event.id, data: { orderId: order.$id },",
        "    });",
        "  } catch (cause) {",
        "    return res.json({ ok: true });",
        "  }",
        "  await tables.updateRow({",
        "    databaseId: process.env.DATABASE_ID, tableId: 'orders', rowId: order.$id,",
        "    data: { status: 'paid' },",
        "  });",
        "  return res.json({ ok: true });",
        "};"
      ].join("\n"))
    }],
    breakIt: "Mark the order paid in the success-url page because the person came back to your site. Refresh that URL without paying. Also send amount: 50 from the client and use it instead of the sum of orderItems."
  });

  add({
    id: "checkout",
    group: "Shop",
    title: "Checkout",
    summary: "Checkout is a function. It loads variant prices, ignores a price on the request, checks the coupon, and writes orders plus orderItems. The line copies name, sku, unit price, and quantity. A later catalog change does not rewrite the order.",
    scope: "the user may execute the function; the function has rows.write",
    before: ["Products and variants from [[schema|Schema]] and [[relationships|Relationships]].", "A cart is either local until login, or cartItems rows once there is a session. A local cart is not in Appwrite.", "[[payment|Payment]] runs after this, not inside the button that only creates the order."],
    steps: [
      "The client sends variant ids and quantities. Not prices.",
      "The function loads each variant and uses variant.price.",
      "It writes the order as pending, then the pivot rows.",
      "Coupon: look up the code, check expiry and remaining uses, and subtract inside the function. The client does not write the discount."
    ],
    blocks: [{
      title: "Create the pending order",
      returns: "An order id and a total in cents. Status is pending. Nothing is paid yet.",
      code: same([
        "const body = req.bodyJson || {};",
        "const userId = req.headers['x-appwrite-user-id'];",
        "let discount = 0;",
        "if (body.coupon) {",
        "  const found = await tables.listRows({",
        "    databaseId: process.env.DATABASE_ID, tableId: 'coupons',",
        "    queries: [Query.equal('code', body.coupon), Query.limit(1)],",
        "  });",
        "  const coupon = found.rows[0];",
        "  const fresh = coupon && coupon.usesLeft > 0 && new Date(coupon.expiresAt) > new Date();",
        "  if (fresh) discount = coupon.centsOff;",
        "}",
        "let total = 0;",
        "const lines = [];",
        "for (const item of body.items || []) {",
        "  const variant = await tables.getRow({",
        "    databaseId: process.env.DATABASE_ID, tableId: 'variants', rowId: item.variantId,",
        "  });",
        "  const qty = Number(item.qty) || 0;",
        "  total += variant.price * qty;",
        "  lines.push({ variant, qty, unitPrice: variant.price });",
        "}",
        "total = Math.max(0, total - discount);",
        "const order = await tables.createRow({",
        "  databaseId: process.env.DATABASE_ID, tableId: 'orders', rowId: ID.unique(),",
        "  data: { userId, status: 'pending', total, currency: 'USD' },",
        "  permissions: [Permission.read(Role.user(userId))],",
        "});",
        "for (const line of lines) {",
        "  await tables.createRow({",
        "    databaseId: process.env.DATABASE_ID, tableId: 'orderItems', rowId: ID.unique(),",
        "    data: {",
        "      order: order.$id, variant: line.variant.$id, qty: line.qty,",
        "      unitPrice: line.unitPrice, name: line.variant.name, sku: line.variant.sku,",
        "    },",
        "    permissions: [Permission.read(Role.user(userId))],",
        "  });",
        "}",
        "return res.json({ orderId: order.$id, total });"
      ].join("\n"))
    }],
    breakIt: "Trust item.price from the request. Set it to 1. The order total becomes 1 cent and the payment function, if it also trusted you, would charge that."
  });

  add({
    id: "stock",
    group: "Shop",
    title: "Stock",
    summary: "decrementRowColumn with min: 0 stops the number going negative when two buyers pay at once. If the decrement fails, the order is not marked paid. Restock is incrementRowColumn. Do this in the payment function, not in the browser.",
    scope: "the payment function's rows.write",
    before: ["[[payment|Payment]] webhook has verified the event.", "variants.stock is an integer."],
    steps: [
      "For each order item, decrement the variant by qty with min 0.",
      "If one call throws, do not set the order to paid. Return the stock you already took with incrementRowColumn.",
      "A cancelled unpaid order does not increment, because unpaid orders never decremented."
    ],
    blocks: [{
      title: "Decrement inside the webhook",
      returns: "Stock is lower by qty, and never below 0. The second buyer gets an error instead of a negative number.",
      code: same([
        "for (const line of lines.rows) {",
        "  await tables.decrementRowColumn({",
        "    databaseId: process.env.DATABASE_ID,",
        "    tableId: 'variants',",
        "    rowId: line.variant,",
        "    column: 'stock',",
        "    value: line.qty,",
        "    min: 0,",
        "  });",
        "}",
        "",
        "// Restock when a paid order is cancelled:",
        "await tables.incrementRowColumn({",
        "  databaseId: process.env.DATABASE_ID,",
        "  tableId: 'variants', rowId: variantId,",
        "  column: 'stock', value: qty,",
        "});"
      ].join("\n"))
    }],
    breakIt: "Read stock, subtract in JavaScript, and updateRow. Two webhooks read the same stock and both write the same result. You sold the last item twice. The column helper is the fix, not a faster server."
  });

  add({
    id: "chat",
    group: "Patterns",
    title: "Chat",
    summary: "Appwrite has no chat product. A room is a team, or a rooms row plus membership. messages rows store roomId, userId, and body. You only receive realtime creates for rows you can read, so another room stays out. Who is typing is a presence row for that room, and the screen prints their name plus \"is typing...\". [[whatsapp|Chat, like WhatsApp]] adds photos, videos, voice notes, documents, read ticks, and delete.",
    scope: "rows.read and rows.create on messages for members",
    before: ["[[teams|Teams]] or a rooms table.", "[[realtime|Realtime]] and [[presence|Presence]]."],
    steps: [
      "Grant members Permission.read and Permission.create on each message, or grant the team on the table.",
      "Load the latest page with Query.equal('roomId', id), orderDesc('$createdAt'), limit 50, and a cursor.",
      "Sending is createRow.",
      "Subscribe to the messages channel.",
      "On the first character, upsert metadata.typing true and metadata.name. After two quiet seconds, on blur, and on send, upsert typing false. Subscribe to Channel.presences() and print the other names as \"is typing...\". Skip your own userId. Unsubscribe when leaving the screen."
    ],
    blocks: [{
      title: "Load, send, listen",
      returns: "A page of messages, then events whose payload is a new message for a room you can read.",
      code: {
        react: [
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'messages',",
          "  queries: [Query.equal('roomId', roomId), Query.orderDesc('$createdAt'), Query.limit(50)],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'messages', rowId: ID.unique(),",
          "  data: { roomId, userId: me.$id, body },",
          "  permissions: [Permission.read(Role.team(roomId)), Permission.create(Role.team(roomId))],",
          "});",
          "const channel = Channel.tablesdb(DATABASE_ID).table('messages').row().create().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.roomId === roomId) append(event.payload);",
          "});",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "await presences.upsert({",
          "  presenceId,",
          "  status: 'online',",
          "  metadata: { roomId, typing: false },",
          "  permissions: [Permission.read(Role.team(roomId))],",
          "});"
        ].join("\n"),
        next: [
          "'use client';",
          "import { Client, TablesDB, Query, ID, Permission, Role, Channel, Presences } from 'appwrite';",
          "",
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'messages',",
          "  queries: [Query.equal('roomId', roomId), Query.orderDesc('$createdAt'), Query.limit(50)],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'messages', rowId: ID.unique(),",
          "  data: { roomId, userId: me.$id, body },",
          "  permissions: [Permission.read(Role.team(roomId)), Permission.create(Role.team(roomId))],",
          "});",
          "const channel = Channel.tablesdb(DATABASE_ID).table('messages').row().create().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.roomId === roomId) append(event.payload);",
          "});",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "await presences.upsert({",
          "  presenceId,",
          "  status: 'online',",
          "  metadata: { roomId, typing: false },",
          "  permissions: [Permission.read(Role.team(roomId))],",
          "});"
        ].join("\n"),
        native: [
          "const page = await tables.listRows({",
          "  databaseId: DATABASE_ID, tableId: 'messages',",
          "  queries: [Query.equal('roomId', roomId), Query.orderDesc('$createdAt'), Query.limit(50)],",
          "});",
          "await tables.createRow({",
          "  databaseId: DATABASE_ID, tableId: 'messages', rowId: ID.unique(),",
          "  data: { roomId, userId: me.$id, body },",
          "  permissions: [Permission.read(Role.team(roomId)), Permission.create(Role.team(roomId))],",
          "});",
          "const channel = Channel.tablesdb(DATABASE_ID).table('messages').row().create().toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  if (event.payload.roomId === roomId) append(event.payload);",
          "});",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "await presences.upsert({",
          "  presenceId,",
          "  status: 'online',",
          "  metadata: { roomId, typing: false },",
          "  permissions: [Permission.read(Role.team(roomId))],",
          "});",
          "return () => unsubscribe();"
        ].join("\n")
      }
    }, {
      title: "Show \"is typing...\"",
      body: "The line sits under the message list. mark(true) runs once when typing starts. mark(false) runs when the field is empty, when the person sends, and two seconds after the last change.",
      returns: "A presence row whose metadata.typing is true or false. The subscribe callback receives that row. The label is the other people's names joined with a comma, then \" is typing...\".",
      code: {
        react: [
          "import { ID, Channel, Presences, Permission, Role } from 'appwrite';",
          "const presences = new Presences(client);",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "let typing = false;",
          "let idle;",
          "",
          "function mark(next) {",
          "  typing = next;",
          "  return presences.upsert({",
          "    presenceId, status: 'online',",
          "    permissions: [Permission.read(Role.team(roomId))],",
          "    metadata: { roomId, typing: next, name: me.name },",
          "  });",
          "}",
          "",
          "async function onChange(text) {",
          "  clearTimeout(idle);",
          "  if (!text) { await mark(false); return; }",
          "  if (!typing) await mark(true);",
          "  idle = setTimeout(() => mark(false), 2000);",
          "}",
          "",
          "const unsubscribe = client.subscribe(Channel.presences(), (event) => {",
          "  const row = event.payload;",
          "  if (!row.metadata || row.metadata.roomId !== roomId) return;",
          "  if (row.userId === me.$id) return;",
          "  setTyping((current) => {",
          "    const next = { ...current };",
          "    if (row.metadata && row.metadata.typing) next[row.userId] = row.metadata.name;",
          "    else delete next[row.userId];",
          "    return next;",
          "  });",
          "});",
          "// typingState is the object setTyping keeps.",
          "const names = Object.values(typingState);",
          "const line = names.length ? names.join(', ') + ' is typing...' : '';"
        ].join("\n"),
        next: [
          "'use client';",
          "import { ID, Channel, Presences, Permission, Role } from 'appwrite';",
          "const presences = new Presences(client);",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "let typing = false;",
          "let idle;",
          "",
          "function mark(next) {",
          "  typing = next;",
          "  return presences.upsert({",
          "    presenceId, status: 'online',",
          "    permissions: [Permission.read(Role.team(roomId))],",
          "    metadata: { roomId, typing: next, name: me.name },",
          "  });",
          "}",
          "",
          "async function onChange(text) {",
          "  clearTimeout(idle);",
          "  if (!text) { await mark(false); return; }",
          "  if (!typing) await mark(true);",
          "  idle = setTimeout(() => mark(false), 2000);",
          "}",
          "",
          "const unsubscribe = client.subscribe(Channel.presences(), (event) => {",
          "  const row = event.payload;",
          "  if (!row.metadata || row.metadata.roomId !== roomId) return;",
          "  if (row.userId === me.$id) return;",
          "  setTyping((current) => {",
          "    const next = { ...current };",
          "    if (row.metadata && row.metadata.typing) next[row.userId] = row.metadata.name;",
          "    else delete next[row.userId];",
          "    return next;",
          "  });",
          "});",
          "// typingState is the object setTyping keeps.",
          "const names = Object.values(typingState);",
          "const line = names.length ? names.join(', ') + ' is typing...' : '';"
        ].join("\n"),
        native: [
          "import { ID, Channel, Presences, Permission, Role } from 'react-native-appwrite';",
          "const presences = new Presences(client);",
          "const presenceId = ID.unique(); // once per open screen, then reused",
          "let typing = false;",
          "let idle;",
          "",
          "function mark(next) {",
          "  typing = next;",
          "  return presences.upsert({",
          "    presenceId, status: 'online',",
          "    permissions: [Permission.read(Role.team(roomId))],",
          "    metadata: { roomId, typing: next, name: me.name },",
          "  });",
          "}",
          "",
          "async function onChangeText(text) {",
          "  clearTimeout(idle);",
          "  if (!text) { await mark(false); return; }",
          "  if (!typing) await mark(true);",
          "  idle = setTimeout(() => mark(false), 2000);",
          "}",
          "",
          "const unsubscribe = client.subscribe(Channel.presences(), (event) => {",
          "  const row = event.payload;",
          "  if (!row.metadata || row.metadata.roomId !== roomId) return;",
          "  if (row.userId === me.$id) return;",
          "  setTyping((current) => {",
          "    const next = { ...current };",
          "    if (row.metadata && row.metadata.typing) next[row.userId] = row.metadata.name;",
          "    else delete next[row.userId];",
          "    return next;",
          "  });",
          "});",
          "// typingState is the object setTyping keeps.",
          "const names = Object.values(typingState);",
          "const line = names.length ? names.join(', ') + ' is typing...' : '';",
          "return () => { unsubscribe(); mark(false); };"
        ].join("\n")
      }
    }],
    breakIt: "Forget to unsubscribe when the screen closes. Come back later and each message is appended twice. Also call mark(true) on every key. The room writes a presence for each character, and the line flickers. Leave your own userId in the label and you read \"is typing...\" under your own draft."
  });

  add({
    id: "document",
    group: "Patterns",
    title: "Shared document",
    summary: "A documents row holds title and body. Editors are a team. Subscribe to that row. Save body on a short timer, not on every key. Appwrite broadcasts the saved row. It does not merge keystrokes. If two people type, the later save replaces the earlier one unless you check $updatedAt.",
    scope: "rows.read and rows.update for the editor team",
    before: ["[[realtime|Realtime]] and [[presence|Presence]]."],
    steps: [
      "Load the row and remember $updatedAt.",
      "Subscribe to that row's channel. If a remote update arrives, show it and store the new $updatedAt.",
      "Before you save, getRow again. If $updatedAt is newer than the one you loaded, stop and show both texts.",
      "Presence on the document id shows who has it open.",
      "This is a shared note. It is not character-by-character collaboration. For that, see [[collab-doc|Live doc, like Google Docs]] and [[collab-sheet|Live sheet]]."
    ],
    blocks: [{
      title: "Save only if nobody else saved",
      returns: "Your text is stored, or you are holding both versions and nothing was overwritten.",
      code: {
        react: [
          "let base = doc.$updatedAt;",
          "const channel = Channel.tablesdb(DATABASE_ID).table('documents').row(doc.$id).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setRemote(event.payload.body);",
          "  base = event.payload.$updatedAt;",
          "});",
          "",
          "async function save(body) {",
          "  const fresh = await tables.getRow({",
          "    databaseId: DATABASE_ID, tableId: 'documents', rowId: doc.$id,",
          "  });",
          "  if (fresh.$updatedAt !== base) {",
          "    setConflict({ yours: body, theirs: fresh.body });",
          "    return;",
          "  }",
          "  const saved = await tables.updateRow({",
          "    databaseId: DATABASE_ID, tableId: 'documents', rowId: doc.$id,",
          "    data: { body },",
          "  });",
          "  base = saved.$updatedAt;",
          "}",
          "",
          "await presences.upsert({",
          "  presenceId, // ID.unique() once when the document opens",
          "  status: 'editing',",
          "  metadata: { docId: doc.$id },",
          "  permissions: [Permission.read(Role.team('<EDITORS_TEAM_ID>'))],",
          "});"
        ].join("\n"),
        next: [
          "'use client';",
          "import { Client, TablesDB, Channel, Permission, Role, Presences } from 'appwrite';",
          "",
          "let base = doc.$updatedAt;",
          "const channel = Channel.tablesdb(DATABASE_ID).table('documents').row(doc.$id).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setRemote(event.payload.body);",
          "  base = event.payload.$updatedAt;",
          "});",
          "",
          "async function save(body) {",
          "  const fresh = await tables.getRow({",
          "    databaseId: DATABASE_ID, tableId: 'documents', rowId: doc.$id,",
          "  });",
          "  if (fresh.$updatedAt !== base) {",
          "    setConflict({ yours: body, theirs: fresh.body });",
          "    return;",
          "  }",
          "  const saved = await tables.updateRow({",
          "    databaseId: DATABASE_ID, tableId: 'documents', rowId: doc.$id,",
          "    data: { body },",
          "  });",
          "  base = saved.$updatedAt;",
          "}"
        ].join("\n"),
        native: [
          "const channel = Channel.tablesdb(DATABASE_ID).table('documents').row(doc.$id).toString();",
          "const unsubscribe = client.subscribe(channel, (event) => {",
          "  setRemote(event.payload.body);",
          "  base = event.payload.$updatedAt;",
          "});",
          "const timer = setInterval(() => save(draft), 800);",
          "return () => { clearInterval(timer); unsubscribe(); };"
        ].join("\n")
      }
    }],
    breakIt: "Skip the $updatedAt check. Open the same note in two browsers and type in both. The last timer to fire deletes the other person's paragraph."
  });
})();
