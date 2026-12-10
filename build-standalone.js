// Inlines styles.css and every script from index.html into one file.
// Run: node build-standalone.js
const fs = require("fs");

let html = fs.readFileSync("index.html", "utf8");

html = html.replace(/<link rel="stylesheet" href="([^"]+)"\s*\/?>/g, (_, href) =>
  "<style>\n" + fs.readFileSync(href, "utf8") + "\n</style>");

html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  "<script>\n" + fs.readFileSync(src, "utf8").replace(/<\/script/gi, "<\\/script") + "\n</script>");

fs.writeFileSync("appwrite-guides.html", html);
console.log("appwrite-guides.html", Math.round(html.length / 1024) + " KB");
