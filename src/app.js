(function () {
  var LANGS = [
    { id: "react", label: "React" },
    { id: "next", label: "Next.js" },
    { id: "native", label: "React Native" },
  ];
  var pages = window.HOWTO || [];
  var groupOrder = ["Start", "Account", "Signed in", "Access", "Data", "Patterns", "Shop", "Console", "Integration", "Examples"];
  pages.sort(function (a, b) {
    return groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group);
  });
  var lang = localStorage.getItem("howto-lang") || "react";
  if (!LANGS.some(function (item) { return item.id === lang; })) lang = "react";

  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("backdrop");
  var toggle = document.getElementById("nav-toggle");
  var nav = document.getElementById("nav");
  var article = document.getElementById("article");
  var search = document.getElementById("nav-search");

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function rich(value) {
    return escapeHtml(value).replace(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g, function (_, id, label) {
      return '<a class="font-medium text-copper underline decoration-copper/40 underline-offset-2 hover:decoration-copper" href="#/' + id + '">' + label + "</a>";
    });
  }

  function pageById(id) {
    for (var i = 0; i < pages.length; i++) if (pages[i].id === id) return pages[i];
    return pages[0];
  }

  function currentId() {
    var hash = (location.hash || "#/map").replace(/^#\/?/, "");
    return hash || "map";
  }

  function setLang(next) {
    lang = next;
    localStorage.setItem("howto-lang", lang);
    paintLang();
    paintCodes();
  }

  function paintLang() {
    document.querySelectorAll("[data-lang]").forEach(function (button) {
      var on = button.getAttribute("data-lang") === lang;
      button.setAttribute("aria-selected", on ? "true" : "false");
      button.classList.toggle("bg-ink", on);
      button.classList.toggle("text-paper", on);
      button.classList.toggle("text-stone-600", !on);
    });
    var fileLabel = { react: "React", next: "Next.js", native: "React Native" }[lang] || lang;
    document.querySelectorAll("[data-file]").forEach(function (node) {
      node.textContent = fileLabel;
    });
  }

  var KEYWORDS = {
    await: 1, async: 1, break: 1, case: 1, catch: 1, class: 1, const: 1, continue: 1,
    default: 1, delete: 1, do: 1, else: 1, export: 1, extends: 1, finally: 1, for: 1,
    from: 1, function: 1, if: 1, import: 1, in: 1, instanceof: 1, interface: 1, let: 1, new: 1,
    of: 1, return: 1, static: 1, switch: 1, throw: 1, try: 1, type: 1, typeof: 1, var: 1,
    void: 1, while: 1, yield: 1, as: 1
  };
  var CONSTANTS = { true: 1, false: 1, null: 1, undefined: 1, NaN: 1 };

  function token(kind, text) {
    return '<span class="tok-' + kind + '">' + escapeHtml(text) + "</span>";
  }

  function highlight(source) {
    var s = String(source);
    var out = "";
    var i = 0;
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === "/" && s.charAt(i + 1) === "/") {
        var lineEnd = s.indexOf("\n", i);
        if (lineEnd < 0) lineEnd = s.length;
        out += token("comment", s.slice(i, lineEnd));
        i = lineEnd;
        continue;
      }
      if (c === "/" && s.charAt(i + 1) === "*") {
        var blockEnd = s.indexOf("*/", i + 2);
        blockEnd = blockEnd < 0 ? s.length : blockEnd + 2;
        out += token("comment", s.slice(i, blockEnd));
        i = blockEnd;
        continue;
      }
      if (c === "'" || c === '"') {
        var q = c;
        var j = i + 1;
        while (j < s.length && s.charAt(j) !== q) {
          j += s.charAt(j) === "\\" ? 2 : 1;
        }
        if (j < s.length) j += 1;
        out += token("string", s.slice(i, j));
        i = j;
        continue;
      }
      if (c === "`") {
        var template = readTemplate(s, i);
        out += template.html;
        i = template.i;
        continue;
      }
      if (c >= "0" && c <= "9") {
        var n = i + 1;
        while (n < s.length && /[0-9a-fA-FxX._]/.test(s.charAt(n))) n += 1;
        out += token("number", s.slice(i, n));
        i = n;
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        var w = i + 1;
        while (w < s.length && /[A-Za-z0-9_$]/.test(s.charAt(w))) w += 1;
        var word = s.slice(i, w);
        var look = w;
        while (look < s.length && (s.charAt(look) === " " || s.charAt(look) === "\t")) look += 1;
        var kind = "";
        if (KEYWORDS[word]) kind = "keyword";
        else if (CONSTANTS[word]) kind = "number";
        else if (s.charAt(look) === "(") kind = "fn";
        else if (/^[A-Z]/.test(word)) kind = "class";
        out += kind ? token(kind, word) : escapeHtml(word);
        i = w;
        continue;
      }
      out += escapeHtml(c);
      i += 1;
    }
    return out;
  }

  function readTemplate(source, start) {
    var html = "";
    var buf = "`";
    var j = start + 1;
    function flush() {
      if (buf) html += token("string", buf);
      buf = "";
    }
    while (j < source.length) {
      var ch = source.charAt(j);
      if (ch === "\\") {
        buf += ch + source.charAt(j + 1);
        j += 2;
        continue;
      }
      if (ch === "`") {
        buf += "`";
        j += 1;
        flush();
        return { html: html, i: j };
      }
      if (ch === "$" && source.charAt(j + 1) === "{") {
        buf += "${";
        flush();
        j += 2;
        var depth = 1;
        var inner = j;
        while (j < source.length && depth) {
          if (source.charAt(j) === "{") depth += 1;
          else if (source.charAt(j) === "}") depth -= 1;
          if (depth) j += 1;
        }
        html += highlight(source.slice(inner, j));
        buf = "}";
        j += 1;
        continue;
      }
      buf += ch;
      j += 1;
    }
    flush();
    return { html: html, i: j };
  }

  function paintCodes() {
    document.querySelectorAll("[data-code]").forEach(function (node) {
      var block = pages[Number(node.getAttribute("data-page"))].blocks[Number(node.getAttribute("data-block"))];
      var fi = node.getAttribute("data-fi");
      var source = fi !== null ? block.files[Number(fi)].code[lang] : block.code[lang];
      var card = node.closest(".file-card");
      if (card) {
        card.style.display = source ? "" : "none";
        var file = block.files[Number(fi)];
        var shown = typeof file.path === "string" ? file.path : (file.path[lang] || "");
        card.querySelector(".file-path").textContent = shown;
      }
      var lines = (source || "").split("\n");
      var html = "";
      for (var i = 0; i < lines.length; i++) {
        html += '<span class="code-line"><span class="code-gutter" aria-hidden="true">' + (i + 1) + '</span><span class="code-text">' + highlight(lines[i]) + "</span></span>";
      }
      node.innerHTML = html;
    });
  }

  function closeNav() {
    sidebar.classList.add("-translate-x-full");
    sidebar.classList.remove("translate-x-0");
    backdrop.classList.add("hidden");
    toggle.setAttribute("aria-expanded", "false");
  }

  function openNav() {
    sidebar.classList.remove("-translate-x-full");
    sidebar.classList.add("translate-x-0");
    backdrop.classList.remove("hidden");
    toggle.setAttribute("aria-expanded", "true");
  }

  function renderNav() {
    var query = search.value.trim().toLowerCase();
    var html = "";
    var group = "";
    var active = currentId();
    pages.forEach(function (page) {
      var hay = (page.title + " " + page.summary + " " + page.group).toLowerCase();
      if (query && hay.indexOf(query) === -1) return;
      if (page.group !== group) {
        if (group) html += "</div>";
        group = page.group;
        html += '<div class="mb-4"><p class="mb-1 border-l-2 border-copper bg-stone-100 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink">' + escapeHtml(group) + "</p>";
      }
      var current = page.id === active;
      html += '<a href="#/' + page.id + '" class="mb-0.5 block rounded-md px-2 py-1.5 text-sm ' +
        (current ? "bg-paper font-medium text-ink" : "text-stone-700 hover:bg-stone-50") +
        '"' + (current ? ' aria-current="page"' : "") + ">" + escapeHtml(page.title) + "</a>";
    });
    if (group) html += "</div>";
    if (!html) html = '<p class="px-2 text-sm text-stone-500">No lessons match.</p>';
    nav.innerHTML = html;
  }

  function langRow() {
    return '<div class="flex flex-wrap gap-1" role="tablist" aria-label="Snippet language">' +
      LANGS.map(function (item) {
        return '<button type="button" data-lang="' + item.id + '" class="lang-btn rounded-md px-2.5 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-copper">' + item.label + "</button>";
      }).join("") +
      "</div>";
  }

  function renderArticle() {
    var page = pageById(currentId());
    if (currentId() !== page.id) location.replace("#/" + page.id);
    var index = pages.indexOf(page);
    var html = "";
    html += '<p class="text-xs font-semibold uppercase tracking-wide text-copper">' + escapeHtml(page.group) + "</p>";
    html += '<h1 class="mt-2 text-3xl font-semibold tracking-tight">' + escapeHtml(page.title) + "</h1>";
    html += '<p class="mt-3 text-base leading-7 text-stone-700">' + rich(page.summary) + "</p>";
    if (page.scope) {
      html += '<p class="mt-4 inline-flex rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-xs text-stone-600">Needs ' + escapeHtml(page.scope) + "</p>";
    }
    if (page.before && page.before.length) {
      html += '<h2 class="mt-8 text-lg font-semibold">Before you start</h2><ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-stone-700">';
      page.before.forEach(function (item) { html += "<li>" + rich(item) + "</li>"; });
      html += "</ul>";
    }
    if (page.steps && page.steps.length) {
      html += '<h2 class="mt-8 text-lg font-semibold">Steps</h2><ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-stone-700">';
      page.steps.forEach(function (item) { html += "<li>" + rich(item) + "</li>"; });
      html += "</ol>";
    }
    (page.blocks || []).forEach(function (block, blockIndex) {
      html += '<section class="mt-8 rounded-lg border border-stone-200 bg-white shadow-card">';
      html += '<div class="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">';
      html += "<h2 class=\"text-sm font-semibold\">" + escapeHtml(block.title || "Type this") + "</h2>";
      html += langRow();
      html += "</div>";
      if (block.body) html += '<p class="px-4 pt-3 text-sm leading-6 text-stone-700">' + rich(block.body) + "</p>";
      html += '<div class="space-y-4 px-4 py-3">';
      if (block.files) {
        block.files.forEach(function (file, fileIndex) {
          html += '<div class="file-card" data-file-card="' + index + ":" + blockIndex + ":" + fileIndex + '">';
          html += '<div class="mono-shell text-[13px] leading-6">';
          html += '<div class="mono-bar"><span class="file-path"></span>';
          html += '<button type="button" data-copy="' + index + ":" + blockIndex + ":" + fileIndex + '" class="copy-btn rounded-md px-2 py-1 text-xs focus-visible:ring-2 focus-visible:ring-copper">Copy</button></div>';
          html += '<pre class="mono-block"><code data-code data-page="' + index + '" data-block="' + blockIndex + '" data-fi="' + fileIndex + '"></code></pre>';
          html += "</div>";
          if (file.note) html += '<p class="mt-2 text-sm leading-6 text-stone-600">' + rich(file.note) + "</p>";
          html += "</div>";
        });
      } else {
        html += '<div class="mono-shell text-[13px] leading-6">';
        html += '<div class="mono-bar"><span data-file></span>';
        html += '<button type="button" data-copy="' + index + ":" + blockIndex + '" class="copy-btn rounded-md px-2 py-1 text-xs focus-visible:ring-2 focus-visible:ring-copper">Copy</button></div>';
        html += '<pre class="mono-block"><code data-code data-page="' + index + '" data-block="' + blockIndex + '"></code></pre>';
        html += "</div>";
      }
      html += "</div>";
      if (block.returns) html += '<p class="border-t border-stone-200 px-4 py-3 text-sm leading-6 text-stone-600"><span class="font-medium text-ink">You get back. </span>' + rich(block.returns) + "</p>";
      html += "</section>";
    });
    if (page.breakIt) {
      html += '<h2 class="mt-8 text-lg font-semibold">Break it on purpose</h2>';
      html += '<p class="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-stone-800">' + rich(page.breakIt) + "</p>";
    }
    article.innerHTML = html;
    paintLang();
    paintCodes();
    renderNav();
    document.title = page.title + " · Appwrite 2.8.0";
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", function (event) {
    var langButton = event.target.closest("[data-lang]");
    if (langButton) {
      setLang(langButton.getAttribute("data-lang"));
      return;
    }
    var copy = event.target.closest("[data-copy]");
    if (copy) {
      var parts = copy.getAttribute("data-copy").split(":");
      var copyBlock = pages[Number(parts[0])].blocks[Number(parts[1])];
      var text = parts.length > 2 ? copyBlock.files[Number(parts[2])].code[lang] : copyBlock.code[lang];
      var previous = copy.textContent;
      copy.textContent = "Copied";
      setTimeout(function () { copy.textContent = previous; }, 1200);
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
      }
      return;
    }
    if (event.target.closest("#nav a")) closeNav();
  });

  toggle.addEventListener("click", function () {
    if (toggle.getAttribute("aria-expanded") === "true") closeNav();
    else openNav();
  });
  backdrop.addEventListener("click", closeNav);
  search.addEventListener("input", renderNav);
  window.addEventListener("hashchange", renderArticle);
  renderArticle();
})();
