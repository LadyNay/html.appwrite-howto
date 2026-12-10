(function () {
  // Lays the long snippets out as one card per file. Each spec cuts lines
  // out of the block's existing code, so the code lives in one place.
  var LANGS = ["react", "next", "native"];
  var ALL = [1, 100000];

  function page(id) {
    for (var i = 0; i < window.HOWTO.length; i++) if (window.HOWTO[i].id === id) return window.HOWTO[i];
    throw new Error("files.js: no page " + id);
  }

  function cut(code, range) {
    return code.split("\n").slice(range[0] - 1, range[1]).join("\n");
  }

  // specs: [{ path, note, lines: [a, b] | { react: [a, b], ... } }]
  function split(id, blockIndex, specs) {
    var block = page(id).blocks[blockIndex];
    var source = block.code;
    block.files = specs.map(function (spec) {
      var code = {};
      LANGS.forEach(function (lang) {
        var range = Array.isArray(spec.lines) ? spec.lines : spec.lines && spec.lines[lang];
        if (range && source[lang]) code[lang] = cut(source[lang], range);
      });
      return { path: spec.path, note: spec.note, code: code };
    });
    delete block.code;
  }

  function wrap(id, blockIndex, path, note) {
    split(id, blockIndex, [{ path: path, note: note, lines: ALL }]);
  }

  var fn = function (name) { return "functions/" + name + "/src/main.js"; };

  // contact
  wrap("contact", 0, { react: "src/lib/contact.js", next: "app/actions/contact.js", native: "src/lib/contact.js" },
    "Send the three fields to the function. The API key stays inside the function.");
  split("contact", 1, [
    { path: fn("contact"), note: "Part 1. Read the form, stop on bad input, and open an admin client.", lines: [1, 18] },
    { path: fn("contact"), note: "Part 2. Store the inquiry, then mail the admin.", lines: [20, 33] },
    { path: fn("contact"), note: "Part 3. Find or create the visitor's target, send the thank-you, and answer the form.", lines: [35, 54] }
  ]);

  // blog
  split("blog", 0, [
    { path: { react: "src/lib/listPosts.js", next: "app/blog/page.js", native: "src/lib/listPosts.js" }, note: "The index: published posts, newest first.", lines: { react: [1, 8], next: [1, 11], native: [1, 8] } },
    { path: { react: "src/lib/getPost.js", next: "app/blog/[slug]/page.js", native: "src/lib/getPost.js" }, note: "One post by slug. An empty page is your 404.", lines: { react: [10, 15], next: [13, 32], native: [10, 14] } },
    { path: "src/lib/relatedPosts.js", note: "Three more from the same category, skipping this post.", lines: { react: [17, 25] } }
  ]);
  split("blog", 1, [
    { path: { react: "src/lib/publish.js", next: "app/actions/publish.js", native: "src/lib/library.js" }, note: "A members-only post is published with read for signed-in users. The native tab lists that library.", lines: ALL }
  ]);

  // blog-filters
  split("blog-filters", 0, [
    { path: { react: "src/lib/postQueries.js", next: "lib/postQueries.js", native: "src/lib/filters.js" }, note: "Start with published, then add one query per filter that is set.", lines: { react: [1, 12], next: [1, 14], native: [1, 11] } },
    { path: "src/lib/debounce.js", note: "Wait 300 ms after typing, and drop the old cursor on every change.", lines: { react: [14, 18] } },
    { path: { react: "src/pages/Blog.jsx", next: "app/blog/page.js" }, note: "Pass the filters to listRows.", lines: { react: [19, 22], next: [16, 23] } }
  ]);

  // blog-comments
  split("blog-comments", 0, [
    { path: { react: "src/lib/sendComment.js", next: "app/actions/sendComment.js", native: "src/lib/sendComment.js" }, note: "The form calls the function. The function decides status and permissions.", lines: [1, 6] },
    { path: { react: "src/lib/listComments.js", next: "app/actions/listComments.js", native: "src/lib/listComments.js" }, note: "Everyone lists approved comments. The author lists their own, pending ones included.", lines: { react: [8, 20], next: [8, 17], native: [8, 15] } }
  ]);
  split("blog-comments", 1, [
    { path: fn("comment-create"), note: "Part 1. Read the comment and open an admin client.", lines: [1, 15] },
    { path: fn("comment-create"), note: "Part 2. Save it as pending. Only the author and admins can read it.", lines: [16, 28] }
  ]);
  split("blog-comments", 2, [
    { path: fn("comment-review"), note: "Part 1. Read the id and the decision, and open an admin client.", lines: [1, 13] },
    { path: fn("comment-review"), note: "Part 2. Rebuild the permissions. Approved adds public read.", lines: [14, 31] },
    { path: fn("comment-review"), note: "Part 3. Tell the author when it goes live.", lines: [32, 42] }
  ]);

  // bookings
  wrap("bookings", 0, { react: "src/lib/bookings.js", next: "app/actions/bookings.js", native: "src/lib/bookings.js" },
    "Take the slot, list your own, and cancel by deleting the row.");

  // photo-upload
  wrap("photo-upload", 0, { react: "src/components/PhotoUpload.jsx", next: "app/components/PhotoUpload.jsx", native: "src/components/PhotoUpload.js" },
    "Upload with onProgress, then build the image address from the file id.");

  // newsletter
  wrap("newsletter", 0, { react: "src/lib/newsletter.js", next: "app/actions/newsletter.js", native: "src/lib/newsletter.js" },
    "Join with the email target from account.get(). Leave with the same subscriber id.");
  split("newsletter", 1, [
    { path: fn("newsletter-signup"), note: "A public box sends an address. Find or create its target, subscribe it, and store the signup.", lines: [1, 25] },
    { path: fn("send-issue"), note: "Send one issue to everyone on the topic.", lines: [27, 32] }
  ]);

  // invoices
  split("invoices", 0, [
    { path: fn("invoices"), note: "Part 1. Open the clients and find subscriptions that are due.", lines: [1, 21] },
    { path: fn("invoices"), note: "Part 2. Inside the loop, write the invoice row first. A 409 means this period is already done.", lines: [22, 36] },
    { path: fn("invoices"), note: "Part 3. Draw a one-page PDF and store it in the invoices bucket.", lines: [37, 49] },
    { path: fn("invoices"), note: "Part 4. Mail the PDF, move nextAt forward, and close the loop.", lines: [50, 67] }
  ]);

  // todos
  split("todos", 0, [
    { path: { react: "src/lib/todos.js", next: "app/actions/todos.js" }, note: "Create a todo that only its owner can read and change.", lines: { react: [1, 9], next: [1, 7] } },
    { path: { react: "src/lib/todos.js", next: "app/actions/todos.js", native: "src/lib/todos.js" }, note: "List the open ones, soonest first.", lines: { react: [10, 17], next: [8, 11], native: [1, 8] } },
    { path: { react: "src/lib/todos.js", native: "src/lib/todos.js" }, note: "Mark one done.", lines: { react: [18, 21], native: [9, 12] } }
  ]);
  split("todos", 1, [
    { path: fn("todo-reminders"), note: "Part 1. Find todos whose reminder time has passed.", lines: [1, 10] },
    { path: fn("todo-reminders"), note: "Part 2. Mail the owner, then mark the todo reminded so it is sent once.", lines: [11, 24] }
  ]);

  // kanban
  wrap("kanban", 0, { react: "src/lib/board.js", next: "app/actions/board.js", native: "src/lib/board.js" },
    "Create the lists and cards, then move a card by changing listId and order.");
  wrap("kanban", 1, { react: "src/lib/liveBoard.js", next: "src/lib/liveBoard.js", native: "src/lib/liveBoard.js" },
    "Subscribe in the browser or the phone so another person's drop shows up.");

  // calendar
  split("calendar", 0, [
    { path: { react: "src/lib/events.js", next: "app/calendar/page.js", native: "src/lib/events.js" }, note: "List one month of events, in start order.", lines: { react: [1, 9], next: [1, 10] } },
    { path: "src/lib/meetings.js", note: "Create a meeting the team can read, then an invite row the guest can update.", lines: { react: [10, 23] } },
    { path: "src/lib/meetings.js", note: "The guest accepts by updating their own invite.", lines: { react: [24, 27] } },
    { path: "src/lib/events.js", note: "The phone lists events and creates meetings the same way.", lines: { native: [1, 100000] } }
  ]);
  split("calendar", 1, [
    { path: fn("meeting-reminders"), note: "Part 1. Find meetings starting in the next 15 minutes that have not been reminded.", lines: [1, 13] },
    { path: fn("meeting-reminders"), note: "Part 2. Mail each accepted guest, then mark the meeting reminded.", lines: [14, 34] }
  ]);

  // invites
  wrap("invites", 0, { react: "src/lib/invites.js", next: "app/actions/invites.js", native: "src/lib/invites.js" },
    "Send the invitation mail, then accept it with the userId and secret from the link.");

  // auth examples
  wrap("auth-email", 0, { react: "src/auth/register.js", next: "app/actions/register.js", native: "src/auth/register.js" },
    "Create the account, then the session. Next.js writes the cookie.");
  wrap("auth-email", 1, { react: "src/auth/account.js", next: "app/actions/account.js", native: "src/auth/account.js" },
    "Read the user and the profile row, update both, and verify the email.");
  wrap("auth-email", 2, { react: "src/auth/session.js", next: "app/actions/session.js", native: "src/auth/session.js" },
    "Sign in with an email code, sign out, and block the account. Deleting it outright is a server job.");
  wrap("auth-mfa", 0, { react: "src/auth/mfa.js", next: "app/actions/mfa.js", native: "src/auth/mfa.js" },
    "Add the authenticator, confirm it with a code, turn MFA on, and create recovery codes.");
  wrap("auth-mfa", 1, { react: "src/auth/login.js", next: "app/actions/login.js", native: "src/auth/login.js" },
    "Password first. When account.get() answers user_more_factors_required, finish the challenge before the home screen.");
  wrap("auth-mfa", 2, { react: "src/auth/google.js", next: "app/actions/google.js", native: "src/auth/google.js" },
    "Start Google sign-in. The challenge from the previous file still runs afterwards.");
  wrap("auth-magic", 0, { react: "src/auth/magic.js", next: "app/actions/magic.js", native: "src/auth/magic.js" },
    "Send the link, then turn tokenId and secret into a session.");
  wrap("auth-magic", 1, { react: "src/auth/account.js", next: "app/actions/account.js", native: "src/auth/account.js" },
    "Load the profile, verify the email, sign out, and block the account.");

  // profile CRUD and forms
  wrap("profile-crud", 0, { react: "src/lib/profiles.js", next: "app/profiles/page.js", native: "src/lib/profiles.js" },
    "List the directory, open one person, and build the picture address.");
  wrap("profile-crud", 1, { react: "src/lib/saveProfile.js", next: "app/actions/saveProfile.js", native: "src/lib/saveProfile.js" },
    "Update the login email and name, then save the same fields on the profile row.");
  split("profile-crud", 2, [
    { path: { react: "src/lib/avatar.js", next: "src/components/Avatar.jsx", native: "src/lib/avatar.js" }, note: "Upload the new picture, point the row at it, then remove the old file.", lines: { react: [1, 18], next: [1, 20], native: [1, 18] } },
    { path: { react: "src/lib/deleteProfile.js", next: "src/components/Avatar.jsx", native: "src/lib/deleteProfile.js" }, note: "Delete button. Remove the file first, then the row.", lines: { react: [21, 26], next: [23, 28], native: [21, 26] } }
  ]);
  wrap("password-change", 0, { react: "src/lib/password.js", next: "app/actions/password.js", native: "src/lib/password.js" },
    "Compare the two new passwords, send the new and the current one, then optionally sign out the other devices.");
  wrap("verify-account", 0, { react: "src/lib/verify.js", next: "app/actions/verify.js", native: "src/lib/verify.js" },
    "Send the verification, then confirm it with the code or the link.");
  wrap("verify-account", 1, { react: "src/lib/changeEmail.js", next: "app/actions/changeEmail.js", native: "src/lib/changeEmail.js" },
    "The current password is the check. A 401 leaves the address as it was.");
  wrap("form-checks", 0, { react: "src/lib/validateProfile.js", next: "lib/validateProfile.js", native: "src/lib/validateProfile.js" },
    "Return an errors object. An empty object means the form can save.");
  wrap("form-checks", 1, { react: "src/lib/validatePassword.js", next: "lib/validatePassword.js", native: "src/lib/validatePassword.js" },
    "Check the three password fields before updatePassword.");

  // ---- every remaining page: one card per file, long files in parts ----
  var MAX = 16;
  function units(code) {
    var lines = code.split("\n"), out = [], cur = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i], prev = cur.length ? cur[cur.length - 1] : "";
      var indent = line.length - line.replace(/^\s+/, "").length;
      var edge = cur.length && (prev.trim() === "" ||
        (/[;})\]]$/.test(prev.trim()) && indent <= 2 && !/^\s*[})\]]|^\s*(else|catch|finally)\b/.test(line)));
      if (edge && line.trim() !== "" ) { out.push(cur); cur = []; }
      cur.push(line);
    }
    if (cur.length) out.push(cur);
    return out;
  }
  function parts(code) {
    if (!code) return [];
    if (code.split("\n").length <= 22) return [code];
    var chunks = [], cur = [];
    units(code).forEach(function (u) {
      if (cur.length && cur.length + u.length > MAX) { chunks.push(cur); cur = []; }
      cur = cur.concat(u);
    });
    if (cur.length) chunks.push(cur);
    return chunks.map(function (c) { return c.join("\n").replace(/^\n+|\n+$/g, ""); });
  }
  function auto(id, blockIndex, path, note) {
    var block = page(id).blocks[blockIndex];
    var per = {}, count = 0;
    LANGS.forEach(function (lang) { per[lang] = parts(block.code[lang]); count = Math.max(count, per[lang].length); });
    var files = [];
    for (var k = 0; k < count; k++) {
      var code = {};
      LANGS.forEach(function (lang) { if (per[lang][k]) code[lang] = per[lang][k]; });
      files.push({ path: path, note: k === 0 ? note : "Same file, next part.", code: code });
    }
    block.files = files;
    delete block.code;
  }
  function P(name, nextPath, nativePath) {
    return { react: "src/lib/" + name + ".js", next: nextPath || "app/actions/" + name + ".js", native: nativePath || "src/lib/" + name + ".js" };
  }
  function FN(name) { return "functions/" + name + "/src/main.js"; }

  var T = [
    ["map", 0, "Checklist", "Work through these in order and you finish with a signed-in app."],
    ["register", 0, P("register"), "Create the user, then sign them in. Next.js stores the session secret in a cookie."],
    ["login", 0, P("login"), "Open a session with the email and password."],
    ["logout", 0, P("logout"), "Delete the current session. Next.js also removes the cookie."],
    ["logout", 1, P("sessions"), "List sessions, then end one other device, every other device, or all of them."],
    ["session", 0, P("session"), "Read the user and the session list on launch."],
    ["otp", 0, P("emailCode"), "Send a six-digit code by email, then trade token.$id and the code for a session."],
    ["otp", 1, P("phoneCode"), "The same two calls with a phone number. createSession replaces updatePhoneSession."],
    ["magic-link", 0, P("magicLink"), "Send the link, then turn the tokenId and secret in the URL into a session."],
    ["recovery", 0, P("recovery"), "Request the mail, then set the new password from the link."],
    ["verification", 0, P("verifyEmail"), "Send the verification, then confirm it with the link or the code."],
    ["verification", 1, P("verifyPhone"), "Verify the phone after the number changed."],
    ["delete-account", 0, P("deleteAccount"), "The signed-in user blocks themselves. A server job removes the user."],
    ["social", 0, P("social", "app/actions/social.js"), "Start browser OAuth. The provider returns to your app with tokenId and secret, or already signed in."],
    ["social", 1, P("idToken", "app/actions/idToken.js"), "An Apple or Google ID token becomes a session with createIdTokenSession, on the phone or from Google One Tap."],
    ["identities", 0, P("identities"), "List linked providers and unlink one."],
    ["anonymous", 0, P("anonymous"), "Start a guest session, then attach an email and password to keep the data."],
    ["mfa", 0, P("mfa"), "Enrol an authenticator, confirm it, and answer the challenge at login."],
    ["jwt", 0, P("jwt", "app/api/mine/route.js"), "Mint a short token and hand it to another service."],
    ["profile", 0, P("account"), "Read the account, then update the name and the prefs."],
    ["profile", 1, P("profileRow"), "The public profile row. Only the owner can change it."],
    ["avatars", 0, P("avatars", "app/avatar/[userId]/route.js"), "Show the best photo for a user, with initials, a flag or a QR code as the other generators."],
    ["avatars", 2, P("uploadAvatar"), "Upload a picture to your own bucket and keep its id on the profile row."],
    ["permissions", 0, P("permissions"), "Create a row, then change who can read and write it."],
    ["labels", 0, P("labels", "app/actions/labels.js"), "Labels change through a server action or a function. Browsers and phones call it."],
    ["teams", 0, P("teams"), "Invite a member by email, then accept the invite from the link."],
    ["functions", 0, P("callFunction"), "Run a function and read its response."],
    ["functions", 1, FN("on-user-event"), "The function file. It runs on users.*.create and users.*.delete and holds the API key."],
    ["api-keys", 0, P("keys", ".env.local", "src/lib/keys.js"), "The key lives on the server. Browsers and phones call a function instead."],
    ["scopes", 0, "Console → Settings → API keys", "Tick only the scopes the lesson names."],
    ["db-linking", 0, P("ids", "app/actions/ids.js"), "The two ids the client needs to read a table."],
    ["db-crud", 0, P("rows"), "Create, read, update, delete, upsert and increment on one row."],
    ["storage", 0, P("files"), "Upload a file, build a preview, and download it."],
    ["s3", 0, P("s3", "app/actions/s3.js"), "The AWS SDK runs on the server. Sessions upload through Appwrite storage."],
    ["realtime", 0, P("liveRow", "app/components/LiveRow.jsx"), "Subscribe to one row and update the screen when it changes."],
    ["messaging", 0, P("push"), "Register the device target, then send from the server."],
    ["sites", 0, P("catalog", "app/catalog/page.js"), "A site reads public data with the visitor's session. The site key stays on the host."],
    ["relationships", 0, P("pivot"), "Create both rows, then the pivot row that links them."],
    ["schema", 0, "Console → Tables → products", "Create the columns in the Console, then send matching values."],
    ["list-screen", 0, P("listScreen"), "Load the first page, then the next one with a cursor."],
    ["form", 0, P("saveForm"), "Submit, and turn an AppwriteException into a message."],
    ["transactions", 0, P("transaction"), "Write the company and first contact together, or neither."],
    ["attachments", 0, P("attachments"), "Upload the file, then save its id on the row."],
    ["locale", 0, P("locale"), "Fetch countries, currencies and phone codes for your dropdowns."],
    ["search", 0, P("productQueries", "lib/productQueries.js"), "Build the query list from whatever filters are set."],
    ["presence", 0, P("presence"), "Mark a user as here, then remove them when they leave."],
    ["reassign", 0, FN("reassign-owner"), "A function with the API key rewrites the row's access."],
    ["publish", 0, P("publish"), "Add guest read to publish, and remove it to hide."],
    ["sensitive", 0, P("sensitive"), "Keep private columns in a second table with tighter access."],
    ["audit", 0, FN("write-audit"), "Write the audit row inside the function, with the actor's id."],
    ["import-export", 0, P("importExport"), "Page through every row for an export. Start a function for imports."],
    ["tenancy", 0, P("tenancy"), "Create a team per company, then stamp its rows with the team role."],
    ["comments", 0, P("notes"), "Write a note on a record, and list the notes."],
    ["totals", 1, P("totals", "app/actions/totals.js"), "The old way, still useful without aggregates: a page sum covers one page, and a loop sums them all."],
    ["graphql", 0, P("graphql"), "Send one GraphQL query and read the data."],
    ["nearby", 0, P("nearby"), "Add a distance query to find rows within a radius."],
    ["cron", 0, FN("cancel-stale-orders"), "A scheduled function cancels orders that sat pending too long."],
    ["api-lookup", 0, P("lookup"), "Read a row by id, or search by sku."],
    ["external-api", 0, { react: "src/lib/quote.js", next: FN("quote"), native: "src/lib/quote.js" }, "The client runs a function. The function calls the outside API."],
    ["payment", 0, FN("start-payment"), "Start checkout for an order the user owns."],
    ["payment", 1, FN("stripe-webhook"), "Verify the Stripe signature, then mark the order paid."],
    ["checkout", 0, FN("create-order"), "Create the pending order and its lines on the server."],
    ["stock", 0, FN("stripe-webhook"), "Take stock off inside the webhook, once per paid order."],
    ["chat", 0, P("chat", "app/components/Chat.jsx"), "Load the latest messages, send one, and listen for new ones."],
    ["chat", 1, P("typing", "app/components/Typing.jsx"), "Show who is typing with a presence row that expires on its own."],
    ["document", 0, P("sharedDoc", "app/components/SharedDoc.jsx"), "Save only when nobody else saved first, and listen for their edits."],
    ["reviews", 0, P("review"), "One review per person and product, enforced by the row id."],
    ["policies", 0, "Console → Auth → Policies", "Change the setting, then retry the call the lesson names."],
    ["policy-sessions", 0, P("policySessions"), "The cookie lifetime follows the session policy."],
    ["policy-users", 0, P("policyUsers"), "Public sign-up needs the policy on. An admin client can still create users."],
    ["policy-emails", 0, P("policyEmails"), "Try an allowed address, then one the policy rejects."],
    ["policy-memberships", 0, P("policyMemberships"), "List the memberships the policy allows."],
    ["policy-passwords", 0, P("policyPasswords"), "Warn in the form, and let the API make the final call."],
    ["policy-passkeys", 0, "Console → Auth → Policies → Passkeys", "Settle the relying party id and the origins before anyone registers a passkey."],
    ["templates", 0, P("callback", "app/callback/page.js", "src/lib/callback.js"), "Read tokenId or userId, and the secret, from the link the mail template builds."],
    ["settings", 0, { react: ".env", next: ".env.local", native: ".env" }, "Env values that match this screen."],
    ["errors", 0, P("errors"), "Branch on the exception's code."],

    ["mcp", 0, "Tools the server exposes", "The model can call these five tools and nothing else."],
    ["mcp-cursor", 0, "~/.cursor/mcp.json", "Add the server to the user config of Cursor."],
    ["mcp-cursor", 1, "terminal", "Run the server by hand to see why it did not start."],
    ["mcp-claude", 0, "terminal", "Register the server with Claude Code."],
    ["mcp-claude", 1, "claude_desktop_config.json", "The same server for Claude Desktop."],
    ["mcp-opencode", 0, "opencode.json", "Declare the server as local with a command array and an environment block."]
  ];
  T.forEach(function (t) { auto(t[0], t[1], t[2], t[3]); });
})();
