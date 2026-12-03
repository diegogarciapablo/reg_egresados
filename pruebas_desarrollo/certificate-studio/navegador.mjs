import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
const fixtureDir = process.env.UAJMS_E2E_OUTPUT;
const host = process.env.UAJMS_E2E_URL;
assert.ok(["http://localhost:8081", "http://127.0.0.1:8081"].includes(host), "Ejecuta las pruebas de navegador en la instancia aislada del puerto 8081.");
const captures = process.env.UAJMS_E2E_CAPTURES;
const { templateId } = JSON.parse(await readFile(path.join(fixtureDir, "expected.json"), "utf8"));
const csv = path.join(fixtureDir, "ui-demo.csv");
await writeFile(csv, "Nombre;Curso\nÁlvaro Ejemplo;Aula ficticia\nBrisa Demostración;Aula ficticia\n", "utf8");
const profile = await mkdtemp(path.join(fixtureDir,"uajms-browser-"));
const env = { ...process.env };
delete env.UAJMS_E2E_PASSWORD;
const chrome = spawn(process.env.UAJMS_E2E_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",[
  "--headless=new", "--remote-debugging-port=0", "--user-data-dir="+profile,
  "--no-first-run","--no-default-browser-check","--disable-background-networking","about:blank",
], {windowsHide:true, stdio:"ignore",env});
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, label) {
  for (let i=0;i<80;i+=1) {
    const value = await check();
    if(value) return value;
    await delay(125);
  }
  throw new Error("No se observó: "+label);
}
let ws;
try {
  const port = await until(async()=> (await readFile(path.join(profile,"DevToolsActivePort"),"utf8").catch(()=>"")).split(/\r?\n/)[0], "Chrome");
  const page = await fetch("http://127.0.0.1:"+port+"/json/new?about:blank", {method:"PUT"}).then((r)=>r.json());
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=> {ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  let last=0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener("close", () => {
    for (const { reject } of pending.values()) reject(new Error("Chrome cerró la conexión de pruebas"));
    pending.clear();
  });
  ws.addEventListener("message", ({data})=>{
    const message = JSON.parse(data);
    if(message.id) {
      const callbacks = pending.get(message.id);
      pending.delete(message.id);
      if(message.error) callbacks.reject(new Error(message.error.message)); else callbacks.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      errors.push(message.params.args.map((arg) => arg.description || arg.value).join(" "));
    }
  });
  function send(method, params={}) {
    return new Promise((resolve,reject)=>{
      const id = ++last;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Chrome no respondió a ${method}`));
      }, 15000);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  async function run(expression, userGesture = false) {
    const reply = await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true,userGesture});
    if(reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description);
    return reply.result.value;
  }
  const ready = (expression,label)=>until(()=>run(expression),label);
  const click = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`, true);
  async function clickWithPointer(selector) {
    const { x, y } = await run(`(() => {
      const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    })()`);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, x, y });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, x, y });
  }
  async function resizeInEditor(direction, zoom, dx, dy, { fontFactor, widthDelta = dx, restore = true, capture } = {}) {
    const before = await run(`(() => {
      const zoom = document.querySelector('.cs-zoom-select');
      zoom.value = ${JSON.stringify(zoom)};
      zoom.dispatchEvent(new Event('change'));
      const handle = document.querySelector('.cs-selection-surface [data-handle="${direction}"]');
      handle.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
      const rect = handle.getBoundingClientRect();
      const layer = document.querySelector('.cs-paper .cs-layer[aria-pressed=true]');
      const scale = document.querySelector('[data-paper]').getBoundingClientRect().width / 297;
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, scale, width: parseFloat(layer.style.width)/scale, height: parseFloat(layer.style.height)/scale,
        font: Number(document.querySelector('[data-layer-font-size]')?.value) };
    })()`);
    const dest = { x: before.x + dx * before.scale, y: before.y + dy * before.scale };
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: before.x, y: before.y, button: "left", buttons: 1, clickCount: 1 });
    for (const fraction of [0.35, 0.7, 1]) {
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: before.x + dx * before.scale * fraction, y: before.y + dy * before.scale * fraction, button: "left", buttons: 1 });
    }
    if (fontFactor !== undefined) {
      const during = await run("Number(document.querySelector('[data-layer-font-size]').value)");
      assert.ok(Math.abs(during - before.font * fontFactor) < 0.15, "el inspector muestra los puntos durante el gesto");
    }
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...dest, button: "left", clickCount: 1 });
    const after = await run(`(() => {
      const layer = document.querySelector('.cs-paper .cs-layer[aria-pressed=true]');
      return { width:parseFloat(layer.style.width)/${before.scale}, height:parseFloat(layer.style.height)/${before.scale} };
    })()`);
    assert.ok(Math.abs(after.width - before.width - widthDelta) < 0.3, `ancho por arrastre ${direction} al ${zoom}`);
    assert.ok(Math.abs(after.height - before.height - dy) < 0.3, `alto por arrastre ${direction} al ${zoom}`);
    if (capture) await screenshot(capture);
    if (restore) await click('[data-action="undo"]');
    await run("(() => {const zoom = document.querySelector('.cs-zoom-select'); zoom.value='fit'; zoom.dispatchEvent(new Event('change'));})()");
    return before.font;
  }
  const viewport = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  async function auditSectionWidths(section) {
    for (const [width, height] of [[1366,768], [768,1024], [390,844]]) {
      await viewport(width, height);
      await ready(`innerWidth === ${width} && !document.querySelector('#cs-panel-${section}').hidden`, `${section} en ${width}×${height}`);
      await run("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
      assert.equal(await run("document.documentElement.scrollWidth <= innerWidth + 1"), true, `${section} sin desbordamiento en ${width}×${height}`);
    }
    await viewport(1366, 768);
  }
  async function screenshot(name) {
    if (!captures) return;
    await mkdir(captures, { recursive: true });
    await run("document.fonts.ready.then(() => true)");
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(path.join(captures, name + ".png"), Buffer.from(data, "base64"));
  }
  async function escape() {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  }
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.bringToFront");
  await send("DOM.enable");
  await viewport(1600, 900);
  await send("Page.navigate",{url:host + "/"});
  await ready(`location.origin === ${JSON.stringify(host)} && document.readyState === 'complete'`,"portada");
  const authBody=JSON.stringify({email:process.env.UAJMS_E2E_EMAIL,password:process.env.UAJMS_E2E_PASSWORD});
  const loggedIn = await run("fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:"+JSON.stringify(authBody)+"}).then(r=>r.status)");
  assert.equal(loggedIn,200);
  await send("Page.navigate",{url:host + "/admin?entity=certificate-studio"});
  await ready("Boolean(document.querySelector('[data-metric=certificatesTotal]'))", "Centro de control inicial");
  assert.equal(await run("document.querySelectorAll('.cs-tabs [role=tab]').length"),7);
  assert.equal(await run("document.querySelector('[aria-selected=true].cs-nav-tab').id"),"cs-tab-dashboard");
  assert.equal(await run("document.querySelector('#cs-panel-templates').hidden"),true);
  const stats = await run("fetch('/api/certificate-studio/admin/dashboard').then(r => r.json())");
  const metricKeys = ["certificatesTotal", "certificatesValid", "certificatesRevoked", "templatesActive", "batchesProcessed", "verificationsTotal"];
  if (stats.batchesInProgress) metricKeys.push("batchesInProgress");
  for (const key of metricKeys) {
    const format = new Intl.NumberFormat("es-BO");
    assert.equal(await run(`document.querySelector('[data-metric=${key}]').textContent`), format.format(stats[key]), key);
  }
  assert.equal(await run("Boolean(document.querySelector('[data-metric=batchesInProgress]'))"), stats.batchesInProgress > 0);
  assert.equal(await run("document.querySelector('.cs-overview-table tbody').rows.length"), stats.recentBatches.length);
  assert.equal(await run("Array.from(document.querySelectorAll('.cs-overview-track span'), e => Number(e.style.flexGrow)).join(',')"), `${stats.certificatesValid},${stats.certificatesRevoked}`);
  assert.equal(await run("document.querySelectorAll('.cs-overview-legend dd small').length"), 2);
  assert.equal(await run("document.querySelector('.cs-overview-actions a').pathname"), "/verificar-certificado");
  assert.ok(stats.recentBatches.length <= 5);
  await screenshot("centro-de-control");
  await click("[data-open-history]");
  await ready("document.activeElement.id === 'cs-tab-history' && !document.querySelector('#cs-panel-history').hidden", "historial completo con foco");
  await click("#cs-tab-dashboard");
  await ready("Boolean(document.querySelector('#cs-panel-dashboard tbody button'))", "actividad reciente visible");
  await click("#cs-panel-dashboard tbody button");
  await ready("Boolean(document.querySelector('#cs-panel-history [data-batch] a[href$=\"/zip\"]'))", "acceso al lote desde el resumen");
  await click("#cs-tab-templates");
  await ready("Boolean(document.querySelector('#cs-panel-templates li button'))","lista de plantillas autenticada");
  assert.equal(await run("document.querySelector('#cs-panel-dashboard').hidden"),true);
  assert.equal(await run("document.querySelectorAll('#cs-panel-templates [data-demo-template]').length"),3);
  await auditSectionWidths("templates");
  await click("#cs-panel-templates summary");
  await click("#cs-panel-templates details[open] button");
  await ready("Boolean(document.querySelector('dialog.cs-modal[open]'))", "vista previa de plantilla");
  await escape();
  await ready("!document.querySelector('dialog.cs-modal[open]')", "cierre accesible de vista previa");
  await run(`(async () => {
    const tpl = await fetch('/api/certificate-studio/admin/templates/${templateId}').then(r => r.json());
    const edit = Array.from(document.querySelectorAll('#cs-panel-templates li .cs-tpl-edit-btn')).find(b => b.getAttribute('aria-label') === 'Editar ' + tpl.name);
    edit.click();
  })()`);
  await ready("document.querySelectorAll('.cs-paper .cs-layer').length === 7","capas persistidas en lienzo");
  await screenshot("editor-normal");
  assert.equal(await run("document.querySelector('.cs-shortcut-help').open"), false);
  assert.match(await run("document.querySelector('.cs-zoom-select').selectedOptions[0].textContent"), /Ajustar · \d+ %/);
  await click("[data-layer=shape]");
  assert.equal(await run("document.querySelectorAll('.cs-paper .cs-layer').length"),8);
  await run("document.querySelector('[data-action=undo]').click()");
  assert.equal(await run("document.querySelectorAll('.cs-paper .cs-layer').length"),7);
  await run("document.querySelector('[data-action=redo]').click()");
  assert.equal(await run("document.querySelectorAll('.cs-paper .cs-layer').length"),8);
  await click("[data-action=undo]");

  const dimensions = () => run(`(() => {
    const node = document.querySelector('[data-paper]');
    const box = node.getBoundingClientRect();
    const work = document.querySelector('[data-workspace]');
    return { width: box.width, height: box.height, availableWidth: work.clientWidth, availableHeight: work.clientHeight };
  })()`);
  await click("[data-layer=shape]");
  await run(`window.studioEditorBefore = document.querySelector('[data-main-form]');
    const name = document.querySelector('.cs-name-input');
    name.value = 'Cambios ficticios sin guardar'; name.dispatchEvent(new Event('input', {bubbles:true}));`);
  const selection = () => run("document.querySelector('.cs-paper .cs-layer[aria-pressed=true]')?.dataset.layerId");
  const selected = await selection();
  const nameLayer = await run("document.querySelector('.cs-paper .cs-layer--field').dataset.layerId");
  const selectLayer = (id) => click(`.cs-layer-row[data-layer-id="${id}"] .cs-layer-label`);
  assert.ok(selected);
  await resizeInEditor("e", "0.5", 8, 0);
  await selectLayer(nameLayer);
  await resizeInEditor("e", "0.5", 8, 0, { fontFactor: 1 });
  await selectLayer(selected);
  const normal = await dimensions();
  const managementScroll = await run("window.scrollTo({ top: 125, behavior: 'instant' }); scrollY");
  await click("[data-action=expand]");
  await ready("document.querySelector('[data-paper]').getBoundingClientRect().width > " + normal.width, "Ajustar después de expandir");
  assert.equal(await run("getComputedStyle(document.querySelector('#topbar')).display"),"none");
  assert.equal(await run("getComputedStyle(document.querySelector('.admin-page .page-header')).display"),"none");
  assert.equal(await run("getComputedStyle(document.querySelector('.cs-studio-chrome')).display"),"none");
  assert.equal(await run("getComputedStyle(document.documentElement).overflow"),"hidden");
  assert.equal(await selection(), selected);
  await resizeInEditor("s", "1", 0, 8);
  await selectLayer(nameLayer);
  await resizeInEditor("s", "1", 0, 5, { fontFactor: 1 });
  await selectLayer(selected);
  await run(`const split = document.querySelector('[data-inspector-split]');
    split.focus(); split.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowDown', bubbles:true, cancelable:true}));`);
  assert.equal(await run("JSON.parse(localStorage.getItem('cs_editor_workspace')).propertiesShare"), 61);
  assert.equal(await run("document.querySelectorAll('details.cs-prop-section').length > 1"), true);
  assert.equal(await run("document.querySelector('.cs-name-input').value"), "Cambios ficticios sin guardar");
  assert.equal(await run("document.querySelector('[data-save-status]').textContent"), "Cambios sin guardar");
  await screenshot("editor-expandido");

  await clickWithPointer("[data-action=fullscreen]");
  await ready("document.fullscreenElement?.id === 'certificateStudioSection'", "entrada Fullscreen API").catch(async (error) => {
    const details = await run("({enabled: document.fullscreenEnabled, focused: document.hasFocus(), toast: document.querySelector('.cs-toast:last-child')?.textContent})");
    throw new Error(`${error.message} ${JSON.stringify(details)}`);
  });
  await resizeInEditor("se", "1.5", 8, 5);
  await selectLayer(nameLayer);
  await resizeInEditor("se", "1.5", 0, 2.3, { fontFactor: 1.1, widthDelta: 24.1 });
  await selectLayer(selected);
  await screenshot("editor-pantalla-completa");
  await escape();
  await ready("!document.fullscreenElement && document.querySelector('[data-action=fullscreen]').getAttribute('aria-pressed') === 'false'", "Escape y fullscreenchange de pantalla completa");
  assert.equal(await selection(), selected);
  await escape();
  assert.equal(await selection(), undefined);
  assert.equal(await run("document.querySelector('.cs-studio-expanded') !== null"), true);
  await escape();
  assert.equal(await run("document.querySelector('.cs-studio-expanded') === null"), true);
  assert.equal(await run("document.activeElement.dataset.action"), "expand");
  assert.equal(await run("scrollY"), managementScroll);
  assert.equal(await run(`JSON.parse(localStorage.getItem('cs_editor_draft_${templateId}')).name`), "Cambios ficticios sin guardar");
  assert.equal(await run("window.studioEditorBefore === document.querySelector('[data-main-form]')"), true);
  await click("[data-action=undo]");
  assert.equal(await run("document.querySelectorAll('.cs-paper .cs-layer').length"), 7);
  await click("[data-action=expand]");
  await click("[data-action=redo]");
  assert.equal(await run("document.querySelectorAll('.cs-paper .cs-layer').length"), 8);
  await run("document.querySelector('#certificateStudioSection').requestFullscreen = () => Promise.reject(new Error('Prueba de rechazo'))");
  await click("[data-action=fullscreen]");
  await ready("document.querySelector('.cs-toast:last-child')?.textContent.includes('No se pudo cambiar la pantalla completa')", "alternativa si Fullscreen se rechaza");
  assert.equal(await run("document.querySelector('.cs-studio-expanded') !== null"), true);
  await run("delete document.querySelector('#certificateStudioSection').requestFullscreen");

  await click("[data-tools-toggle]");
  await click("[data-inspector-toggle]");
  assert.equal(await run("document.querySelector('#cs-editor-tools').hidden && document.querySelector('#cs-editor-inspector').hidden"), true);
  assert.equal(await run("JSON.parse(localStorage.getItem('cs_editor_workspace')).toolsCollapsed"), true);
  await click("[data-tools-toggle]");
  assert.equal(await run("document.querySelector('#cs-editor-tools').hidden || !document.querySelector('#cs-editor-inspector').hidden"), false);
  await click("[data-inspector-toggle]");
  await run(`const divider = document.querySelector('.cs-inspector-resize');
    divider.focus(); divider.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowLeft', bubbles:true, cancelable:true}));`);
  assert.equal(await run("JSON.parse(localStorage.getItem('cs_editor_workspace')).inspectorWidth"), 324);

  await click("[data-drawer-toggle=document]");
  await run(`const snap = Array.from(document.querySelectorAll('.cs-tool-drawer label')).find(l => l.textContent.includes('Ajuste magnético')).querySelector('input');
    if (snap.checked) snap.click();`);
  await click("[data-drawer-toggle=document]");
  for (const zoom of ["0.5", "1", "1.5"]) {
    const before = await run(`(() => {
      const zoom = document.querySelector('.cs-zoom-select'); zoom.value = ${JSON.stringify(zoom)};
      zoom.dispatchEvent(new Event('change'));
      const layer = document.querySelector('.cs-paper [data-layer-id="${selected}"]');
      layer.scrollIntoView({block:'center', inline:'center', behavior:'instant'});
      const rect = layer.getBoundingClientRect();
      const scale = document.querySelector('[data-paper]').getBoundingClientRect().width / 297;
      return {x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, scale, mm: parseFloat(layer.style.left) / scale};
    })()`);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: before.x, y: before.y, button: "left", buttons: 1, clickCount: 1 });
    const dx = 13 * before.scale;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: before.x + dx, y: before.y, button: "left", buttons: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: before.x + dx, y: before.y, button: "left", clickCount: 1 });
    const after = await run(`parseFloat(document.querySelector('[data-layer-id="${selected}"]').style.left) / ${before.scale}`);
    assert.ok(Math.abs(after - before.mm - 13) <= 0.15, `arrastre de 13 mm al ${Number(zoom) * 100}% (${after - before.mm} mm)`);
  }
  await run("const zoom = document.querySelector('.cs-zoom-select'); zoom.value = 'fit'; zoom.dispatchEvent(new Event('change'))");

  for (const [width, height] of [[1920,1080], [1600,900], [1366,768], [1024,768], [768,1024], [390,844]]) {
    await viewport(width, height);
    await ready(`innerWidth === ${width} && innerHeight === ${height}`, "resolución solicitada");
    await delay(80);
    const fit = await dimensions();
    assert.ok(fit.width + 22 <= fit.availableWidth + 1 && fit.height + 20 <= fit.availableHeight + 1, `Ajustar en ${width}×${height}`);
    assert.ok(Math.abs(fit.width / fit.height - 297 / 210) < 0.01, "proporción física constante");
    assert.equal(await run("document.querySelector('#cs-editor-tools').scrollWidth <= document.querySelector('#cs-editor-tools').clientWidth + 1"), true, `rail sin scroll horizontal en ${width}×${height}`);
    if (width === 390) await screenshot("editor-expandido-movil");
    await click("[data-action=expand]");
    assert.equal(await run("document.documentElement.scrollWidth <= innerWidth + 1"), true, `editor normal sin desbordamiento en ${width}×${height}`);
    await click("#cs-tab-dashboard");
    await ready("Boolean(document.querySelector('[data-metric=certificatesTotal]'))", "resumen redimensionado");
    assert.equal(await run("document.documentElement.scrollWidth <= innerWidth + 1"), true, `resumen sin desbordamiento en ${width}×${height}`);
    if (width === 390) await screenshot("centro-de-control-movil");
    await click("#cs-tab-editor");
    assert.equal(await run("window.studioEditorBefore === document.querySelector('[data-main-form]')"), true);
    await click("[data-action=expand]");
  }
  await click("[data-action=expand]");
  await viewport(1366, 768);
  const storedWidth = 88.2;
  await run(`(() => {
    const input = Array.from(document.querySelectorAll('[data-properties] label')).find(label => label.textContent.includes('Ancho (mm)')).querySelector('input');
    input.value = '${storedWidth}';input.dispatchEvent(new Event('change', {bubbles:true}));
    const x = Array.from(document.querySelectorAll('[data-properties] label')).find(label => label.textContent === 'X (mm)').querySelector('input');
    x.value = '-6.4';x.dispatchEvent(new Event('change', {bubbles:true}));
    document.querySelector('[data-main-form]').requestSubmit();
  })()`);
  await ready("document.querySelector('[data-save-status]').textContent === 'Guardada'", "geometría guardada desde el editor");
  const geometry = await run(`fetch('/api/certificate-studio/admin/templates/${templateId}').then(r => r.json()).then(t => ({ revision:t.revision, layer:t.document.layers.find(l=>l.id==='${selected}') }))`);
  assert.equal(geometry.layer.width, storedWidth);
  assert.equal(geometry.layer.x, -6.4);
  const preview = await run(`(async () => {
    const response = await fetch('/api/certificate-studio/admin/preview/pdf', {
      method:'POST', headers:{'X-Certificate-Studio':'1','Content-Type':'application/json'},
      body:JSON.stringify({templateId:'${templateId}',revision:${geometry.revision},participant:{nombre:'Sangrado ficticio',curso:'Prueba de geometría'}}),
    });
    if (!response.ok) throw new Error(await response.text());
    const data = new Uint8Array(await response.arrayBuffer());
    return btoa(Array.from(data, v=>String.fromCharCode(v)).join(''));
  })()`);
  await writeFile(path.join(fixtureDir,"geometria.pdf"), Buffer.from(preview,"base64"));
  await selectLayer(nameLayer);
  await screenshot("texto-antes");
  const fontBefore = await resizeInEditor("se", "0.5", 0, 2.3, { fontFactor: 1.1, widthDelta: 24.1, restore: false });
  await screenshot("texto-escalado");
  await run("document.querySelector('[data-main-form]').requestSubmit()");
  await ready("document.querySelector('[data-save-status]').textContent === 'Guardada'", "tipografía guardada desde el editor");
  const savedFont = await run(`fetch('/api/certificate-studio/admin/templates/${templateId}').then(r => r.json()).then(t => ({ revision:t.revision, size:t.document.layers.find(l=>l.id==='${nameLayer}').size }))`);
  assert.equal(savedFont.size, Math.round(fontBefore * 11) / 10);
  for (const format of ["pdf", "png"]) {
    const bytes = await run(`(async () => {
      const response = await fetch('/api/certificate-studio/admin/preview/${format}', {
        method:'POST', headers:{'X-Certificate-Studio':'1','Content-Type':'application/json'},
        body:JSON.stringify({templateId:'${templateId}',revision:${savedFont.revision},participant:{nombre:'Sangrado ficticio',curso:'Prueba de geometría'}}),
      });
      if (!response.ok) throw new Error(await response.text());
      return await new Promise(resolve => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]);
        response.blob().then(blob => reader.readAsDataURL(blob));
      });
    })()`);
    await writeFile(path.join(fixtureDir,`tipografia.${format}`), Buffer.from(bytes, "base64"));
  }
  await click("#cs-tab-import");
  await ready("Boolean(document.querySelector('#cs-panel-import input[type=file]'))","entrada CSV");
  await auditSectionWidths("import");
  const tree=await send("DOM.getDocument");
  const {nodeId}=await send("DOM.querySelector",{nodeId:tree.root.nodeId,selector:"#cs-panel-import input[type=file]"});
  await send("DOM.setFileInputFiles",{nodeId,files:[csv]});
  const next=()=>run("document.querySelector('#cs-panel-import [data-next]').click()");
  await next();
  await ready("document.querySelectorAll('#cs-panel-import select[data-field]').length===2","mapeo de dos columnas");
  assert.equal(await run("document.activeElement.getAttribute('aria-selected')"), "true");
  await next();
  await ready("document.querySelectorAll('[data-validation] tbody tr').length===2","validación de dos filas");
  await next();
  await ready("document.querySelectorAll('[data-preview] tbody tr').length===2","vista previa");
  await next();
  await ready("Boolean(document.querySelector('#cs-panel-generate option[value=batch]'))","lote cargado");
  await auditSectionWidths("generate");
  assert.equal(await run("getComputedStyle(document.querySelector('.cs-generate-right')).position"), "sticky");
  assert.match(await run("document.querySelector('#cs-panel-generate [type=submit]').textContent"),/Emitir 2/);
  await run(`(() => {
    const mode = document.querySelector('#cs-panel-generate [data-mode]');
    mode.value = 'single'; mode.dispatchEvent(new Event('change'));
    const form = document.querySelector('[data-issue-form]');
    form.elements.nombre.value = 'Prueba ficticia de un nombre largo para la vista previa en vivo';
    form.elements.curso.value = 'Curso ficticio del navegador';
    form.elements.nombre.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  assert.match(await run("document.querySelector('[data-preview-stage]').textContent"), /Prueba ficticia de un nombre largo/);
  await run("document.querySelector('[data-issue-form]').requestSubmit()");
  await ready("Boolean(document.querySelector('#cs-panel-history:not([hidden]) [data-batch] a[href$=\"/zip\"]'))", "emisión registrada desde la interfaz");
  await ready("document.querySelector('#cs-panel-history [data-batch]').textContent.includes('Prueba ficticia de un nombre largo')", "participante emitido en historial");
  await ready("Array.from(document.querySelectorAll('#cs-panel-history [data-batch] button')).some(b => b.textContent === 'Copiar código')", "acciones de verificación en detalle");
  await run("document.querySelector('#cs-tab-history').click()");
  await ready("document.querySelectorAll('#cs-panel-history li button').length>=2","historial");
  await run("document.querySelector('#cs-panel-history li button').click()");
  await ready("Boolean(document.querySelector('#cs-panel-history a[href$=\"/zip\"]'))","descarga ZIP en historial");
  await auditSectionWidths("history");
  await run(`document.querySelector('[data-h-kind]').value = 'demo'; document.querySelector('[data-history-filters]').requestSubmit();`);
  await ready("document.querySelectorAll('.cs-history-demo').length > 0 && document.querySelectorAll('.cs-history-demo').length === document.querySelectorAll('.cs-history-row').length", "filtro de demostraciones del historial");
  if (process.env.UAJMS_E2E_XLSX) {
    const approval = "186b633a-4e4d-4801-8a64-10536118c002";
    await click("#cs-tab-import");
    await ready("Boolean(document.querySelector('#cs-panel-import [data-tpl-picker]'))", "selector de plantillas de importación");
    await run(`(() => {const picker = document.querySelector('#cs-panel-import [data-tpl-picker]');picker.value='${approval}';picker.dispatchEvent(new Event('change'));})()`);
    await ready(`document.querySelector('#cs-panel-import [data-tpl-picker]')?.value === '${approval}' && !document.querySelector('#cs-panel-import [data-tpl-picker]').disabled`, "plantilla de aprobación seleccionada");
    const dom = await send("DOM.getDocument");
    const excelInput = await send("DOM.querySelector", { nodeId:dom.root.nodeId, selector:"#cs-panel-import input[type=file]" });
    await send("DOM.setFileInputFiles", { nodeId:excelInput.nodeId, files:[process.env.UAJMS_E2E_XLSX] });
    await next();
    await ready("document.querySelectorAll('#cs-panel-import select[data-field]').length === 5", "cinco columnas de Excel");
    assert.equal(await run("document.querySelector('[data-field=nombre]').value"), "0");
    await run("(() => {const select = document.querySelector('[data-field=horas]'); select.value='';select.dispatchEvent(new Event('change'));})()");
    await run("(() => {const select = document.querySelector('[data-field=horas]');select.value='2';select.dispatchEvent(new Event('change'));})()");
    await next();
    await ready("document.querySelectorAll('[data-validation] tbody tr').length === 10", "diez filas del modelo profesional");
    assert.equal(await run("Array.from(document.querySelectorAll('[data-validation] input')).some(input => input.value.includes('Ñandú'))"), true);
    await next();
    await ready("document.querySelectorAll('[data-preview] tbody tr').length === 10", "vista previa de diez participantes de Excel");
    await next();
    await ready("document.querySelector('#cs-panel-generate [type=submit]')?.textContent.includes('Registrar 10 demostraciones')", "lote de demostración desde Excel");
  }
  await click("#cs-tab-media");
  await ready("Boolean(document.querySelector('.cs-media-card [data-zoom]'))", "recurso en biblioteca");
  await auditSectionWidths("media");
  await click(".cs-media-card [data-zoom]");
  await ready("Boolean(document.querySelector('dialog.cs-modal[open]'))", "vista previa de recurso");
  await escape();
  await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await run("document.querySelector('#cs-tab-editor').click()");
  await delay(300);
  assert.equal(await run("Math.round(document.documentElement.scrollWidth) <= innerWidth + 1"),true,"sin desbordamiento horizontal en móvil");
  await click("[data-tools-toggle]");
  await click("#cs-tab-dashboard");
  await send("Page.navigate",{url:host + "/admin?entity=certificate-studio"});
  await ready("!window.studioEditorBefore && Boolean(document.querySelector('[data-metric=certificatesTotal]'))", "recarga de Certificate Studio");
  await click("#cs-tab-editor");
  await ready("Boolean(document.querySelector('#cs-editor-tools'))", "preferencias de editor restauradas");
  assert.equal(await run("document.querySelector('#cs-editor-tools').hidden"), true);
  assert.equal(await run("document.querySelector('#cs-editor-inspector').hidden"), false);
  assert.equal(await run("document.querySelector('.cs-studio-shell').style.getPropertyValue('--cs-inspector-width')"), "324px");
  assert.equal(await run("document.querySelector('.cs-studio-shell').style.getPropertyValue('--cs-properties-share')"), "61");
  await click("#cs-tab-dashboard");
  await send("Page.navigate",{url:host + "/admin?entity=banners"});
  await ready("Boolean(document.querySelector('#bannerStudioSection iframe')?.contentDocument?.querySelector('#tab-btn-wizard'))","editor original de Banner Studio");
  const bannerFrame = "document.querySelector('#bannerStudioSection iframe').contentDocument";
  const bannerClick = (selector) => run(`${bannerFrame}.querySelector(${JSON.stringify(selector)}).click()`);
  await ready(`${bannerFrame}.querySelectorAll('.banner-card').length >= 7`, "lista de banners persistidos");
  await bannerClick('[data-id="certificados-digitales"] .btn-edit-action');
  for (let step = 1; step <= 5; step += 1) {
    await ready(`!${bannerFrame}.querySelector('#step-panel-${step}').hidden`, `paso ${step} del séptimo banner`);
    if (step === 5) {
      for (const device of ['desktop', 'tablet', 'mobile']) {
        await bannerClick(`[data-ve-device="${device}"]`);
        await ready(`${bannerFrame}.querySelector('#wizard-preview-stage').dataset.mode === '${device}'`, `encuadre de ${device}`);
      }
      await bannerClick('[data-ve-device="desktop"]');
    }
    await bannerClick('#btn-wizard-next');
  }
  await ready(`!${bannerFrame}.querySelector('#step-panel-6').hidden`, "publicación del banner sin fotografía");
  const version = await run("fetch('/api/banner-studio/admin/banners').then(r=>r.json()).then(data=>data.find(b=>b.id==='certificados-digitales').version)");
  await bannerClick('#btn-save-and-publish');
  await ready(`fetch('/api/banner-studio/admin/banners').then(r=>r.json()).then(data=>data.some(b=>b.id==='certificados-digitales' && b.version > ${version} && b.mediaType==='placeholder'))`, "guardado y publicación del marcador de posición");
  await send("Page.navigate", { url: host + "/banner-studio/preview.html" });
  await ready("typeof window.updatePreview === 'function'", "escenario de edición de capas de Banner Studio");
  await run(`(async () => {
    const {banners} = await import('/banner-studio/js/banners.data.js');
    const banner = banners.find(b=>b.id==='certificados-digitales');
    window.updatePreview({...banner, graphicLayers:[{id:'prueba-logo',name:'Logo ficticio de prueba',src:'/assets/logo-informatica.png',x:76,y:30,widthPct:19,aspectRatio:1.8}]}, {interactiveLayers:true,snapEnabled:false,selectedLayerId:'prueba-logo'});
  })()`);
  await ready("Boolean(window.getLayerGeometry('prueba-logo') && window.getLayerGeometry('titleLine1'))", "capas gráficas y de texto cargadas");
  async function dragBanner(selector, dx, dy) {
    const { x, y } = await run(`(() => {
      const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    })()`);
    await send("Input.dispatchMouseEvent", {type:"mousePressed", x, y, button:"left", buttons:1, clickCount:1});
    await send("Input.dispatchMouseEvent", {type:"mouseMoved", x:x+dx, y:y+dy, button:"left", buttons:1});
    await send("Input.dispatchMouseEvent", {type:"mouseReleased", x:x+dx, y:y+dy, button:"left", clickCount:1});
  }
  const graphic = '.slide:not([hidden]) [data-layer-id="prueba-logo"]';
  const graphicWidth = () => run("window.getLayerGeometry('prueba-logo').widthPct");
  let startWidth = await graphicWidth();
  await dragBanner(`${graphic} [data-corner=se]`, 26, 0);
  assert.ok(await graphicWidth() > startWidth, "gesto horizontal desde esquina gráfica");
  startWidth = await graphicWidth();
  await dragBanner(`${graphic} [data-corner=se]`, 0, 26);
  assert.ok(await graphicWidth() > startWidth, "gesto vertical desde esquina gráfica");
  const graphicBefore = await run("window.getLayerGeometry('prueba-logo')");
  await dragBanner(graphic, -20, 25);
  const graphicAfter = await run("window.getLayerGeometry('prueba-logo')");
  assert.ok(graphicAfter.x < graphicBefore.x && graphicAfter.y > graphicBefore.y, "arrastre de imagen");
  await run("window.selectLayer('titleLine1')");
  const titleWidth = await run("window.getLayerGeometry('titleLine1').widthPct");
  await dragBanner('.slide:not([hidden]) [data-layer-id="titleLine1"] [data-corner=se]', 18, 11);
  assert.ok(await run("window.getLayerGeometry('titleLine1').widthPct") > titleWidth, "redimensionamiento de texto");
  await viewport(1600, 900);
  await send("Page.navigate", { url: host + "/directorio" });
  await ready("document.readyState === 'complete' && document.querySelector('#directoryGrid') && getComputedStyle(document.querySelector('#directoryGrid')).gridTemplateColumns.split(' ').length === 3", "directorio público original de tres columnas");
  await send("Network.enable");
  await send("Network.clearBrowserCookies");
  await send("Page.navigate", { url: host + "/" });
  await ready("document.querySelectorAll('.hero__indicators button').length === 7 && document.querySelector('#topbar a[href=\"/verificar-certificado\"]')", "siete banners y acceso Certificados");
  assert.equal(await run("document.querySelector('#topbar a[href=\"/verificar-certificado\"]').textContent"), "Certificados");
  await click("#topbar a[href='/verificar-certificado']");
  await ready("location.pathname === '/verificar-certificado' && document.querySelector('#topbar a[href=\"/\"]')", "verificador público desde el navbar");
  await send("Page.navigate", { url: host + "/" });
  await ready("document.querySelectorAll('.hero__indicators button').length === 7", "siete banners después de volver de verificación");
  await click(".hero__indicators button:nth-child(7)");
  await ready("document.querySelector('.backdrop[data-banner-id=certificados-digitales]')?.dataset.mediaType === 'placeholder'", "banner de certificados sin imagen");
  assert.equal(await run("document.querySelector('.backdrop[data-banner-id=certificados-digitales] img') === null"), true);
  await delay(1100);
  await screenshot("septimo-banner");
  const verifyAction = '.hero__stage a[data-destination="/verificar-certificado"]';
  assert.equal(await run(`document.querySelector(${JSON.stringify(verifyAction)})?.pathname`), "/verificar-certificado");
  await click(verifyAction);
  await ready("location.pathname === '/verificar-certificado' && document.querySelector('#topbar a[href=\"/\"]')", "verificador público desde el banner");
  await screenshot("verificador-navbar");
  const links=JSON.parse(await readFile(path.join(fixtureDir,"verified-urls.json"),"utf8"));
  for (const [state,url] of Object.entries(links)) {
    assert.equal(new URL(url).origin, new URL(host).origin);
    assert.equal(new URL(url).pathname, "/verificar-certificado");
    await send("Page.navigate",{url});
    const statuses = { issued: "Certificado válido", revoked: "Certificado revocado", demo: "Certificado de demostración" };
    await ready("document.querySelector('#verification-status')?.textContent === "+JSON.stringify(statuses[state]),"página pública "+state);
  }
  await run("location.hash='' ");
  await ready("document.querySelector('#verification-state-hero')?.dataset.tone === 'idle'", "consulta vacía");
  await run(`(() => { const field = document.querySelector('#verification-code-input');
    field.value='DEMO-0123456789ABCDEF01234567';field.form.requestSubmit(); })()`);
  await ready("document.querySelector('#verification-badge')?.textContent === 'Formato inválido'", "folio rechazado como formato, sin consultar la base");
  await run(`(() => { const field = document.querySelector('#verification-code-input');
    field.value='uaj – 0000 0000 0000';field.form.requestSubmit(); })()`);
  await ready("document.querySelector('#verification-badge')?.textContent === 'Sin registro'", "código de formato válido e inexistente");
  await send("Network.setBlockedURLs", { urls:["*/api/certificate-studio/verify"] });
  await run("document.querySelector('#verification-code-form').requestSubmit()");
  await ready("document.querySelector('#verification-badge')?.textContent === 'Servicio temporalmente no disponible'", "error temporal diferenciado");
  await send("Network.setBlockedURLs", { urls:[] });
  assert.deepEqual(errors,[]);
  console.log("OK Chrome: siete pestañas, indicadores reales, editor en tres modos y seis resoluciones, selección, historial de edición, paneles, ajuste, arrastre a tres escalas, asistente CSV, historial, Banner Studio y verificación pública.");
} finally {
  ws?.close();
  chrome.kill();
}
