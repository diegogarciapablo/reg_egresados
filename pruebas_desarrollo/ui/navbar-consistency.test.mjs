import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const frontendDir = path.resolve("frontend");
const EXPECTED_VERSION = "20261217_navbar";

test("las 15 páginas HTML del portal comparten exactamente la misma versión de styles.css, api.js y ui.js", () => {
  const htmlFiles = fs.readdirSync(frontendDir)
    .filter((file) => file.endsWith(".html") && file !== "portal-alumni.html");
  assert.equal(htmlFiles.length, 15, `Se esperaban 15 páginas del portal, encontradas ${htmlFiles.length}`);

  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(frontendDir, file), "utf8");
    assert.ok(html.includes('id="topbar"'), `Falta #topbar en ${file}`);
    assert.ok(html.includes(`/css/styles.css?v=${EXPECTED_VERSION}`), `styles.css desincronizado en ${file}`);
    assert.ok(html.includes(`/js/api.js?v=${EXPECTED_VERSION}`), `api.js desincronizado en ${file}`);
    assert.ok(html.includes(`/js/ui.js?v=${EXPECTED_VERSION}`), `ui.js desincronizado en ${file}`);
    assert.ok(!html.includes(".admin-nav-dropdown"), `Clase obsoleta .admin-nav-dropdown en ${file}`);
  }
});

test("portada.html y Banner Studio no contaminan :root ni el topbar global", () => {
  const portada = fs.readFileSync(path.join(frontendDir, "portada.html"), "utf8");
  assert.ok(!portada.includes("<style>"), "portada.html no debe mantener parches inline sobre .topbar");

  const varsCss = fs.readFileSync(path.join(frontendDir, "banner-studio", "css", "variables.css"), "utf8");
  assert.doesNotMatch(varsCss, /^\s*:root\s*\{/m, "banner-studio/variables.css no debe sobreescribir :root");
});

test("Messages Dock mantiene flex: 1 1 0 en .msg-dock-thread-content para evitar colapso del historial", () => {
  const css = fs.readFileSync(path.join(frontendDir, "css", "messages-dock.css"), "utf8");
  assert.match(css, /\.msg-dock-thread-content\s*\{[^}]*flex:\s*1\s+1\s+0\s*;/s);
});

test("PWA Service Worker v4 y pwa.js esperan navigator.serviceWorker.ready antes de suscribir push", () => {
  const sw = fs.readFileSync(path.join(frontendDir, "sw.js"), "utf8");
  assert.ok(sw.includes('const CACHE_NAME = "alumni-pwa-v4"'));
  assert.ok(sw.includes(`/css/styles.css?v=${EXPECTED_VERSION}`));
  assert.ok(sw.includes("vibrate:"));

  const pwa = fs.readFileSync(path.join(frontendDir, "js", "pwa.js"), "utf8");
  assert.ok(pwa.includes("const reg = await navigator.serviceWorker.ready;"));
  assert.ok(pwa.includes("api.notifications.pushTest()"));

  const styles = fs.readFileSync(path.join(frontendDir, "css", "styles.css"), "utf8");
  assert.match(styles, /@media\s*\(max-width:\s*1080px\)\s*\{[\s\S]*?\.notif-dropdown\s*\{[^}]*position:\s*fixed;[^}]*left:\s*12px;[^}]*right:\s*12px;/);
});
