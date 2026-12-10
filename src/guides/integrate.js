(function () {
  window.HOWTO = window.HOWTO || [];
  function add(page) { window.HOWTO.push(page); }
  function same(code) { return { react: code, next: code, native: code }; }

  add({
    id: "mcp",
    group: "Integration",
    title: "How MCP works",
    summary: "MCP is the wire between the editor and Appwrite. Cursor, Claude, or OpenCode is the client. The MCP server is a small program that turns the model's request into an Appwrite API call. On this Docker image the server runs on your machine, reads an API key from the environment, and talks to https://<APPWRITE_HOST>/v1. The hosted server at https://mcp.appwrite.io/ signs in to Appwrite Cloud with OAuth. The language tab does not change these pages. The snippet is the same editor config in every tab.",
    scope: "an API key on your machine for this instance; the key stays out of React, Next.js, and React Native",
    before: [
      "[[install|Install]] so you have a project id and the endpoint.",
      "[[api-keys|API keys]] and [[scopes|Scopes]]. The key's scopes are the limit on what the agent can do.",
      "uv installed, so uvx can start the server. On Windows: powershell -ExecutionPolicy ByPass -c \"irm https://astral.sh/uv/install.ps1 | iex\". Then open a new terminal and run uvx --version."
    ],
    steps: [
      "The client starts the server. For this instance that is a local process: command uvx, args mcp-server-appwrite, messages over stdin and stdout. That transport is called stdio.",
      "The client asks for the tool list. Each tool has a name, a description, and a JSON schema for its arguments. Those definitions are what the model can choose from.",
      "You write a sentence. The model answers with a tool name and arguments. The client runs that tool, and the server calls your Appwrite API with the key. The JSON result goes back to the model as the next piece of context.",
      "The current Appwrite server keeps that list small. appwrite_get_context reads the account and projects. appwrite_search_tools finds an API method in the catalog. appwrite_call_tool runs a read. appwrite_call_write_tool runs a create, update, or delete. appwrite_search_docs searches the Appwrite docs on the hosted server.",
      "A write includes confirm_write set to true and a reason of one line. Appwrite stores that reason on the project activity when the server version understands the X-Appwrite-Reason header. The 2.6 to 2.8 release notes do not mention that header, so a self-hosted build may ignore it and still perform the write. Check the activity log once before you rely on it.",
      "The tool list in the client, after the server connects, is the list this build actually exposes. Connect first, then read that list."
    ],
    blocks: [{
      title: "What the model is allowed to call",
      body: "Same names in every language tab. This is the documented Appwrite tool surface, not application code.",
      returns: "Tool definitions from the server after it connects. A write result is the Appwrite object the method returns. A refused write never reaches the API.",
      code: same([
        "appwrite_get_context",
        "appwrite_search_tools",
        "appwrite_call_tool",
        "appwrite_call_write_tool",
        "  confirm_write: true",
        "  reason: \"Create the profiles table for the workbook\"",
        "appwrite_search_docs"
      ].join("\n"))
    }],
    breakIt: "Paste https://mcp.appwrite.io/ into the client and expect it to open this Docker project. That URL signs in to Appwrite Cloud. This instance is reached by uvx mcp-server-appwrite with APPWRITE_ENDPOINT set to https://<APPWRITE_HOST>/v1. Then give the key users.write and ask the agent to tidy users. It can delete them. The scopes on the key are the boundary."
  });

  add({
    id: "mcp-cursor",
    group: "Integration",
    title: "Cursor",
    summary: "Cursor starts the local Appwrite MCP server from mcp.json. Use the user file so the API key stays out of the repo. Settings, then MCP, then Add new global MCP server opens that file. After it connects, Agent can list and change this project through the tools in [[mcp|How MCP works]].",
    scope: "user-level mcp.json; the API key is a server secret",
    before: [
      "[[mcp|How MCP works]]. uvx --version prints a version.",
      "A project API key from [[api-keys|API keys]]. Include read scopes for the services you want listed. The server exits during startup when the key cannot read the services it probes, and Cursor reports a reconnect error such as -32000.",
      "Windows path: %USERPROFILE%\\.cursor\\mcp.json. The same file is ~/.cursor/mcp.json. A project file .cursor/mcp.json also works, and it must stay out of git when it contains the key."
    ],
    steps: [
      "Put the block below in mcp.json. APPWRITE_ENDPOINT is https://<APPWRITE_HOST>/v1, the API base, with /v1 on the end.",
      "Save. Cursor starts uvx. In Settings, MCP, the appwrite server lists its tools.",
      "When the server fails to stay up, run the same command in a terminal with the three variables set. That printout is the error Cursor folded into the reconnect message.",
      "In Agent, ask it to list tables in this project. The reply should name a tool call, then the rows or the tables from your API.",
      "If uvx mcp-server-appwrite --help prints service flags such as --tablesdb and --users, add only the flags for the APIs you want. An older package enables database tools alone until those flags are present. A current package starts from the env block."
    ],
    blocks: [{
      title: "User mcp.json",
      body: "Replace the two placeholders. Leave the endpoint on your own host.",
      returns: "A connected server named appwrite, with tools enabled. The first successful Agent request returns Appwrite JSON, such as a table list.",
      code: same([
        "{",
        "  \"mcpServers\": {",
        "    \"appwrite\": {",
        "      \"command\": \"uvx\",",
        "      \"args\": [\"mcp-server-appwrite\"],",
        "      \"env\": {",
        "        \"APPWRITE_PROJECT_ID\": \"<PROJECT_ID>\",",
        "        \"APPWRITE_API_KEY\": \"<API_KEY>\",",
        "        \"APPWRITE_ENDPOINT\": \"https://<APPWRITE_HOST>/v1\"",
        "      }",
        "    }",
        "  }",
        "}"
      ].join("\n"))
    }, {
      title: "See the startup error",
      returns: "The process waits on stdio when the endpoint, project id, and key are accepted. Any other print is the reason the handshake never finished.",
      code: same([
        "APPWRITE_PROJECT_ID=<PROJECT_ID> \\",
        "APPWRITE_API_KEY=<API_KEY> \\",
        "APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1 \\",
        "uvx mcp-server-appwrite"
      ].join("\n"))
    }],
    breakIt: "Point APPWRITE_ENDPOINT at the Console address in the browser, without /v1. The process exits before any tool call. Then commit .cursor/mcp.json with a real key in it. That key can do everything its scopes allow, from anyone who can read the repo."
  });

  add({
    id: "mcp-claude",
    group: "Integration",
    title: "Claude",
    summary: "Claude Code registers the local server with claude mcp add and passes the endpoint, project id, and API key as environment variables. Claude Desktop uses the same command in its desktop config and needs a full restart. This is the stdio server for your Docker instance. The Cloud command, claude mcp add --transport http appwrite https://mcp.appwrite.io/, signs in to Appwrite Cloud.",
    scope: "Claude Code CLI, or Claude Desktop's local MCP config; API key on this machine",
    before: [
      "[[mcp|How MCP works]] and a key from [[api-keys|API keys]].",
      "uvx on PATH. The Claude Code command is available in the same terminal.",
      "Desktop config on Windows: %APPDATA%\\Claude\\claude_desktop_config.json. On macOS it is ~/Library/Application Support/Claude/claude_desktop_config.json."
    ],
    steps: [
      "In a terminal, run the Claude Code command below. The values after --env are the same three the Cursor file uses.",
      "Start Claude Code in the project. Run /mcp and select appwrite. A local stdio server is connected when it appears there. The browser OAuth prompt belongs to the Cloud URL.",
      "Ask it to list users, or to read one table. The tool result is the API response.",
      "For Claude Desktop, merge the JSON into the desktop config, save, and quit the app completely before opening it again. Settings, Developer, Edit Config opens that file."
    ],
    blocks: [{
      title: "Claude Code",
      returns: "The server is listed by claude mcp list, and /mcp shows appwrite connected. A prompt then returns Appwrite JSON.",
      code: same([
        "claude mcp add appwrite \\",
        "  --env APPWRITE_PROJECT_ID=<PROJECT_ID> \\",
        "  --env APPWRITE_API_KEY=<API_KEY> \\",
        "  --env APPWRITE_ENDPOINT=https://<APPWRITE_HOST>/v1 \\",
        "  -- uvx mcp-server-appwrite"
      ].join("\n"))
    }, {
      title: "Claude Desktop",
      returns: "After a full restart, the server appears under Developer, Local MCP servers. The first prompt returns Appwrite JSON.",
      code: same([
        "{",
        "  \"mcpServers\": {",
        "    \"appwrite\": {",
        "      \"command\": \"uvx\",",
        "      \"args\": [\"mcp-server-appwrite\"],",
        "      \"env\": {",
        "        \"APPWRITE_PROJECT_ID\": \"<PROJECT_ID>\",",
        "        \"APPWRITE_API_KEY\": \"<API_KEY>\",",
        "        \"APPWRITE_ENDPOINT\": \"https://<APPWRITE_HOST>/v1\"",
        "      }",
        "    }",
        "  }",
        "}"
      ].join("\n"))
    }],
    breakIt: "Register the Cloud server with --transport http and https://mcp.appwrite.io/, then ask about a user that exists only on this Docker instance. The agent is signed into Cloud. Register the local command as well under the same name and the second one replaces the first."
  });

  add({
    id: "mcp-opencode",
    group: "Integration",
    title: "OpenCode",
    summary: "OpenCode calls a local server type local. The command is an array, uvx then mcp-server-appwrite, and the API values live under environment. Put this in the user config so the key stays out of the repo. A project file named opencode.json is read too. The Cloud block, type remote and url https://mcp.appwrite.io/, signs in to Appwrite Cloud.",
    scope: "OpenCode user config; API key on this machine",
    before: [
      "[[mcp|How MCP works]]. uvx --version works in the terminal that launches OpenCode.",
      "A key from [[api-keys|API keys]] with scopes for the services you want the agent to read and change.",
      "User file: ~/.config/opencode/opencode.json. On Windows that is %USERPROFILE%\\.config\\opencode\\opencode.json. The project file is opencode.json in the repo root, and it must stay out of git when it holds the key."
    ],
    steps: [
      "Create the JSON below, or add the appwrite key under mcp if the file already exists.",
      "Start OpenCode again so it reads the file.",
      "Ask it to list the tables in this project. The tool call goes to uvx, and the result is your API.",
      "A startup failure is the same one as [[mcp-cursor|Cursor]]. Run uvx mcp-server-appwrite in a terminal with the three variables set and read the printout."
    ],
    blocks: [{
      title: "opencode.json",
      returns: "OpenCode lists appwrite as a local MCP server. A prompt returns Appwrite JSON from this endpoint.",
      code: same([
        "{",
        "  \"$schema\": \"https://opencode.ai/config.json\",",
        "  \"mcp\": {",
        "    \"appwrite\": {",
        "      \"type\": \"local\",",
        "      \"command\": [\"uvx\", \"mcp-server-appwrite\"],",
        "      \"enabled\": true,",
        "      \"environment\": {",
        "        \"APPWRITE_PROJECT_ID\": \"<PROJECT_ID>\",",
        "        \"APPWRITE_API_KEY\": \"<API_KEY>\",",
        "        \"APPWRITE_ENDPOINT\": \"https://<APPWRITE_HOST>/v1\"",
        "      }",
        "    }",
        "  }",
        "}"
      ].join("\n"))
    }],
    breakIt: "Set type to remote and the url to https://mcp.appwrite.io/. OpenCode signs in to Appwrite Cloud. Then set command to the string uvx mcp-server-appwrite. This client expects that field to be an array of the program and its arguments."
  });
})();
