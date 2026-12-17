// Dock flotante global de mensajería privada (estilo LinkedIn Messaging, coordinado con Farol).

const dayLabel = new Intl.DateTimeFormat("es-BO", { dateStyle: "long" });
const dayKey = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" });
const shortDate = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" });
const timeLabel = new Intl.DateTimeFormat("es-BO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const numberLabel = new Intl.NumberFormat("es-BO", { useGrouping: "always" });

let controllerInstance = null;

function ensureStylesheet() {
  if (document.querySelector('link[href^="/css/messages-dock.css"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/css/messages-dock.css?v=20261217_navbar";
  document.head.appendChild(link);
}

function makeNode(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function normalizeName(value) {
  return String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-BO").trim();
}

function createClientId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function setAvatar(avatar, name, id) {
  avatar.textContent = String(name || "").trim().split(/\s+/u).slice(0, 2)
    .map((word) => [...word][0] ?? "").join("").toLocaleUpperCase("es-BO");
  let tone = 0;
  for (const ch of String(id || "")) tone = (tone * 31 + ch.codePointAt(0)) % 5;
  avatar.dataset.tone = String(tone);
}

function timeNode(value, label) {
  const time = makeNode("time", "", label);
  time.dateTime = value;
  return time;
}

function createMessagesDockController() {
  ensureStylesheet();

  const root = makeNode("aside", "msg-dock");
  root.id = "messagesDock";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Mensajes privados");

  root.innerHTML = `
    <header class="msg-dock-bar">
      <div class="msg-dock-bar-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <span>Mensajes</span>
      </div>
      <div class="msg-dock-bar-actions">
        <a class="msg-dock-new-link" href="/directorio" title="Elegir un graduado en el Directorio">+ Nuevo</a>
        <button type="button" class="msg-dock-icon-btn" data-md="close" aria-label="Cerrar mensajes" title="Cerrar">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </header>
    <p class="msg-dock-status-bar" data-md="status" role="status"></p>
    <div class="msg-dock-body" data-md="body" data-view="inbox">
      <section class="msg-dock-sidebar" aria-label="Conversaciones">
        <div class="msg-dock-controls">
          <div class="msg-dock-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>
            <input type="search" data-md="search" placeholder="Buscar por nombre" autocomplete="off" aria-label="Buscar conversaciones por nombre" />
          </div>
          <div class="msg-dock-filters" role="group" aria-label="Filtrar conversaciones">
            <button type="button" data-md="all" aria-pressed="true">Todas</button>
            <button type="button" data-md="unread" aria-pressed="false">Sin leer</button>
          </div>
        </div>
        <div class="msg-dock-inbox-scroll" data-md="inboxScroll">
          <p class="msg-dock-placeholder" data-md="inboxStatus" role="status" hidden></p>
          <button type="button" class="msg-dock-list-btn" data-md="inboxRetry" hidden>Reintentar</button>
          <p class="msg-dock-placeholder" data-md="inboxEmpty" role="status" hidden></p>
          <ul class="msg-dock-list" data-md="inbox"></ul>
          <button type="button" class="msg-dock-list-btn" data-md="inboxOlder" hidden>Más conversaciones</button>
        </div>
      </section>
      <section class="msg-dock-thread" aria-label="Conversación activa">
        <header class="msg-dock-contact">
          <button type="button" class="msg-dock-back" data-md="back" aria-label="Volver a conversaciones">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <span class="msg-dock-avatar" data-md="avatar" aria-hidden="true" hidden></span>
          <h3 data-md="title" tabindex="-1">Conversación</h3>
        </header>
        <div class="msg-dock-thread-state" data-md="threadState">
          <p class="msg-dock-placeholder" data-md="hint" role="status">Elige una conversación para ver los mensajes.</p>
          <button type="button" class="msg-dock-list-btn" style="width:auto;" data-md="threadRetry" hidden>Reintentar</button>
        </div>
        <div class="msg-dock-thread-content" data-md="threadContent" hidden>
          <div class="msg-dock-history-tools" data-md="historyTools" hidden>
            <button type="button" data-md="older">Ver mensajes anteriores</button>
          </div>
          <ol class="msg-dock-log" data-md="log" tabindex="0" aria-label="Historial de mensajes"></ol>
          <form class="msg-dock-form" data-md="form">
            <div class="msg-dock-form-row">
              <textarea data-md="text" maxlength="2000" rows="1" placeholder="Escribe un mensaje…" aria-label="Escribe un mensaje" required></textarea>
              <button type="submit" class="msg-dock-send" data-md="send" disabled>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                <span data-md="sendLabel">Enviar</span>
              </button>
            </div>
            <div class="msg-dock-form-foot">
              <span data-md="messageStatus" role="status"></span>
              <span data-md="count" hidden></span>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;

  document.body.appendChild(root);

  const q = (name) => root.querySelector(`[data-md="${name}"]`);
  const ui = {
    close: q("close"),
    status: q("status"),
    body: q("body"),
    search: q("search"),
    all: q("all"),
    unread: q("unread"),
    inboxScroll: q("inboxScroll"),
    inboxStatus: q("inboxStatus"),
    inboxRetry: q("inboxRetry"),
    inboxEmpty: q("inboxEmpty"),
    inbox: q("inbox"),
    inboxOlder: q("inboxOlder"),
    back: q("back"),
    avatar: q("avatar"),
    title: q("title"),
    threadState: q("threadState"),
    hint: q("hint"),
    threadRetry: q("threadRetry"),
    threadContent: q("threadContent"),
    historyTools: q("historyTools"),
    older: q("older"),
    log: q("log"),
    form: q("form"),
    text: q("text"),
    send: q("send"),
    sendLabel: q("sendLabel"),
    messageStatus: q("messageStatus"),
    count: q("count"),
  };

  const messageLimit = ui.text.maxLength;
  let activeUser = null;
  let isOpen = false;
  let sessionController = new AbortController();
  let recent = [];
  const older = new Map();
  let nextPage = null;
  let inboxBusy = false;
  let inboxReady = false;
  let inboxUpdatedAt = 0;
  let inboxSignature = "";
  let unreadOnly = false;
  let thread = null;
  let timer = null;
  let polling = false;
  let pollDelay = 5000;

  function requestSignal(signal = sessionController.signal) {
    return AbortSignal.any([signal, AbortSignal.timeout(12000)]);
  }

  function syncTriggerButtons() {
    document.querySelectorAll('[data-messages-dock-trigger="true"]').forEach((btn) => {
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  }

  function syncUnreadBadges() {
    const unreadCount = recent.filter((item) => item.unread).length;
    document.querySelectorAll(".messages-dock-badge").forEach((badge) => {
      if (unreadCount > 0) {
        badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
        badge.removeAttribute("hidden");
      } else {
        badge.textContent = "";
        badge.setAttribute("hidden", "");
      }
    });
  }

  function setFeedback(target, message = "", error = false) {
    target.textContent = message;
    target.toggleAttribute("data-error", error);
    if (target === ui.inboxStatus || target === ui.inboxEmpty) {
      target.hidden = !message;
    }
  }

  function showContact(name = "", id = "") {
    ui.title.textContent = name || "Conversación";
    if (name) {
      setAvatar(ui.avatar, name, id);
      ui.avatar.hidden = false;
    } else {
      ui.avatar.hidden = true;
    }
  }

  function resizeComposer() {
    ui.text.style.height = "auto";
    ui.text.style.height = `${Math.min(ui.text.scrollHeight + 2, 88)}px`;
  }

  function updateComposer(body = ui.text.value.trim()) {
    const length = ui.text.value.length;
    const sending = Boolean(thread?.sending);
    ui.send.disabled = sending || !body || length > messageLimit;
    ui.text.readOnly = sending;
    ui.sendLabel.textContent = sending ? "…" : thread?.pending?.body === body ? "Reintentar" : "Enviar";
    ui.count.hidden = length < messageLimit - 200;
    if (!ui.count.hidden) {
      ui.count.textContent = `${numberLabel.format(length)} / ${numberLabel.format(messageLimit)}`;
    }
    resizeComposer();
  }

  function clearThread() {
    thread?.controller.abort();
    thread = null;
    ui.log.replaceChildren();
    ui.text.value = "";
    setFeedback(ui.messageStatus);
    showContact();
    ui.body.dataset.view = "inbox";
    ui.threadState.hidden = false;
    ui.threadRetry.hidden = true;
    ui.hint.textContent = "Elige una conversación para ver los mensajes.";
    ui.threadContent.hidden = true;
    ui.historyTools.hidden = true;
    updateComposer();
  }

  function resetAll() {
    sessionController.abort();
    sessionController = new AbortController();
    clearTimeout(timer);
    timer = null;
    polling = false;
    clearThread();
    recent = [];
    older.clear();
    nextPage = null;
    inboxReady = false;
    inboxUpdatedAt = 0;
    inboxSignature = "";
    ui.search.value = "";
    ui.inbox.replaceChildren();
    setFeedback(ui.status);
    syncUnreadBadges();
  }

  function report(error, target) {
    if (sessionController.signal.aborted || error?.name === "AbortError") return;
    if (error?.status === 401) {
      close(false);
      resetAll();
      return;
    }
    setFeedback(target, error?.status ? error.message : "No se pudo conectar. Intenta de nuevo.", true);
  }

  function renderInbox() {
    const recentIds = new Set(recent.map((item) => item.id));
    const items = [...recent, ...[...older.values()].filter((item) => !recentIds.has(item.id))];
    const search = normalizeName(ui.search.value);
    const terms = search ? search.split(/\s+/u) : [];

    const visible = items.filter((item) => {
      if (unreadOnly && !item.unread && thread?.id !== item.id) return false;
      if (!terms.length) return true;
      const name = normalizeName(item.name);
      return terms.every((term) => name.includes(term));
    });

    const today = dayKey.format(Date.now());
    const signature = JSON.stringify([thread?.id, visible, today]);
    ui.inboxOlder.hidden = !nextPage;

    let empty = "";
    if (inboxReady && !visible.length) {
      if (search) empty = "Ninguna conversación coincide con la búsqueda.";
      else if (unreadOnly && items.length) empty = "No tienes conversaciones sin leer.";
      else empty = "Aún no tienes conversaciones. Usa «+ Nuevo» para escribir desde el Directorio.";
    }
    setFeedback(ui.inboxEmpty, empty);
    syncUnreadBadges();

    if (signature === inboxSignature) return;
    inboxSignature = signature;

    ui.inbox.replaceChildren(...visible.map((item) => {
      const li = makeNode("li");
      const btn = makeNode("button", "msg-dock-item");
      btn.type = "button";
      btn.dataset.id = item.id;
      if (thread?.id === item.id) btn.setAttribute("aria-current", "true");
      btn.toggleAttribute("data-unread", Boolean(item.unread));

      const avatar = makeNode("span", "msg-dock-avatar");
      setAvatar(avatar, item.name, item.id);
      avatar.setAttribute("aria-hidden", "true");

      const body = makeNode("span", "msg-dock-item-body");
      const top = makeNode("span", "msg-dock-item-top");
      top.append(makeNode("strong", "", item.name));
      const updated = new Date(item.updatedAt);
      if (Number.isFinite(updated.getTime())) {
        const formatter = dayKey.format(updated) === today ? timeLabel : shortDate;
        top.append(timeNode(item.updatedAt, formatter.format(updated)));
      }

      const bottom = makeNode("span", "msg-dock-item-bottom");
      bottom.append(makeNode("span", "msg-dock-item-preview", item.preview || ""));
      if (item.unread) {
        const dot = makeNode("span", "msg-dock-unread-dot");
        dot.title = "Sin leer";
        bottom.append(dot);
      }

      body.append(top, bottom);
      btn.append(avatar, body);
      li.append(btn);
      return li;
    }));
  }

  async function loadInbox(more = false) {
    if (!activeUser || inboxBusy || (more && !nextPage)) return;
    inboxBusy = true;
    ui.inboxOlder.disabled = true;
    ui.inboxRetry.disabled = true;
    if (more) setFeedback(ui.inboxStatus, "Cargando más…");
    try {
      const result = await api.messages.list(more ? nextPage : undefined, requestSignal());
      if (sessionController.signal.aborted) return;
      if (more) {
        for (const item of result.conversations) older.set(item.id, item);
        nextPage = result.next;
      } else {
        if (!older.size) nextPage = result.next;
        if (older.size) {
          for (const item of recent) older.set(item.id, item);
        }
        recent = result.conversations;
        inboxReady = true;
        inboxUpdatedAt = Date.now();
      }
      renderInbox();
      setFeedback(ui.inboxStatus);
      ui.inboxRetry.hidden = true;
    } catch (error) {
      report(error, ui.inboxStatus);
      ui.inboxRetry.hidden = !isOpen;
    } finally {
      inboxBusy = false;
      ui.inboxOlder.disabled = false;
      ui.inboxRetry.disabled = false;
    }
  }

  function renderMessage(message, name) {
    const entry = makeNode("li", message.mine ? "msg-dock-entry msg-dock-entry-own" : "msg-dock-entry");
    const body = makeNode("p", "msg-dock-bubble-text", message.body);
    const meta = makeNode("small", "msg-dock-bubble-meta");
    const when = new Date(message.createdAt);
    entry.dataset.day = dayKey.format(when);
    const sr = makeNode("span", "msg-dock-sr-only", `${message.mine ? "Tú" : name}, `);
    meta.append(timeNode(message.createdAt, timeLabel.format(when)));
    entry.append(sr, body, meta);
    return entry;
  }

  function renderBatch(messages, name, previousDay) {
    const fragment = document.createDocumentFragment();
    for (const message of messages) {
      const entry = renderMessage(message, name);
      if (entry.dataset.day !== previousDay) {
        const sep = makeNode("li", "msg-dock-day");
        sep.append(timeNode(entry.dataset.day, dayLabel.format(new Date(message.createdAt))));
        fragment.append(sep);
        previousDay = entry.dataset.day;
      }
      fragment.append(entry);
    }
    return fragment;
  }

  function nearEnd() {
    return ui.log.clientHeight > 0 && ui.log.scrollHeight - ui.log.clientHeight - ui.log.scrollTop < 36;
  }

  function markVisible(current) {
    if (!isOpen || thread !== current || document.hidden || current.marking || !nearEnd() || current.end <= current.read) {
      return;
    }
    const through = current.end;
    current.marking = true;
    void api.messages.markRead(current.id, through, requestSignal(current.controller.signal)).then(() => {
      if (thread !== current) return;
      current.read = through;
      recent = recent.map((item) => (item.id === current.id ? { ...item, unread: false } : item));
      inboxUpdatedAt = 0;
      renderInbox();
      if (typeof checkUnreadNotifications === "function") void checkUnreadNotifications();
    }).catch((error) => {
      if (thread === current && error?.status === 401) report(error, ui.status);
    }).finally(() => {
      current.marking = false;
    });
  }

  async function loadHistory(current, direction = "initial") {
    if (current.loading) return;
    current.loading = true;
    if (direction === "older") {
      ui.older.disabled = true;
      ui.older.textContent = "Cargando…";
    }
    try {
      const params = direction === "newer" ? { after: current.end }
        : direction === "older" ? { before: current.start } : undefined;
      const result = await api.messages.history(current.id, params, requestSignal(current.controller.signal));
      if (thread !== current) return;

      const stickToEnd = nearEnd();
      const anchor = direction === "older" ? ui.log.querySelector(".msg-dock-entry") : null;
      const anchorTop = anchor?.getBoundingClientRect().top;
      const previousDay = direction === "newer" ? ui.log.lastElementChild?.dataset.day : undefined;
      const entries = renderBatch(result.messages, result.name, previousDay);
      showContact(result.name, current.id);

      if (direction === "initial") {
        ui.log.replaceChildren(entries);
        if (!result.messages.length) {
          ui.log.append(makeNode("li", "msg-dock-placeholder", "Escribe el primer mensaje."));
        }
        ui.threadContent.hidden = false;
        ui.threadState.hidden = true;
        resizeComposer();
      } else if (direction === "older") {
        if (anchor && entries.lastElementChild?.dataset.day === anchor.dataset.day) {
          anchor.previousElementSibling?.remove();
        }
        ui.log.prepend(entries);
      } else if (result.messages.length) {
        if (!current.end) ui.log.replaceChildren();
        ui.log.append(entries);
      }

      if (result.messages.length) {
        current.start = Math.min(current.start || Infinity, result.messages[0].sequence);
        current.end = Math.max(current.end, result.messages.at(-1).sequence);
      }
      if (direction !== "newer") {
        ui.historyTools.hidden = !result.hasMore || !current.start;
      }
      if (anchor) ui.log.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
      if (direction === "initial" || (direction === "newer" && stickToEnd)) {
        ui.log.scrollTop = ui.log.scrollHeight;
      }
      markVisible(current);
    } finally {
      current.loading = false;
      if (thread === current && direction === "older") {
        ui.older.disabled = false;
        ui.older.textContent = "Ver mensajes anteriores";
      }
    }
  }

  async function openThread(current, focus = false) {
    ui.threadRetry.hidden = true;
    ui.hint.textContent = "Cargando conversación…";
    try {
      await loadHistory(current, "initial");
      if (focus && thread === current && isOpen) {
        ui.text.focus({ preventScroll: true });
      }
    } catch (error) {
      if (thread !== current) return;
      report(error, ui.hint);
      ui.threadRetry.hidden = false;
    }
  }

  async function selectThread(id, { focus = false, name = undefined } = {}) {
    if (!id || !activeUser) return;
    if (thread?.id === id) {
      ui.body.dataset.view = "thread";
      if (!ui.threadContent.hidden) {
        ui.log.scrollTop = ui.log.scrollHeight;
        void poll();
      }
      if (focus) ui.text.focus({ preventScroll: true });
      return;
    }
    clearThread();
    const current = { id, controller: new AbortController(), start: 0, end: 0, read: 0 };
    thread = current;
    const knownName = name ?? (recent.find((item) => item.id === id) ?? older.get(id))?.name;
    showContact(knownName, id);
    ui.body.dataset.view = "thread";
    renderInbox();
    await openThread(current, focus);
  }

  function schedulePoll() {
    clearTimeout(timer);
    if (!isOpen || !activeUser || document.hidden || sessionController.signal.aborted) return;
    timer = setTimeout(poll, pollDelay);
  }

  async function poll() {
    if (!isOpen || !activeUser || document.hidden || polling || sessionController.signal.aborted) return;
    polling = true;
    const current = thread;
    try {
      if (current && ui.log.clientHeight > 0) {
        await loadHistory(current, "newer");
      }
      if (!isOpen || document.hidden || sessionController.signal.aborted) return;
      if (Date.now() - inboxUpdatedAt >= 15000) {
        await loadInbox(false);
      }
      setFeedback(ui.status);
      pollDelay = thread ? 5000 : 15000;
    } catch (error) {
      report(error, ui.status);
      pollDelay = Math.min(pollDelay * 2, 30000);
    } finally {
      polling = false;
      schedulePoll();
    }
  }

  async function open({ conversationId = null, graduateId = null } = {}) {
    if (!activeUser) {
      window.location.href = "/login.html";
      return;
    }

    // Exclusión mutua: al abrir Mensajes, se cierra Farol inmediatamente.
    window.dispatchEvent(new CustomEvent("alumni:dock-open", { detail: { source: "messages" } }));

    isOpen = true;
    root.hidden = false;
    syncTriggerButtons();
    setFeedback(ui.status);

    if (!inboxReady || Date.now() - inboxUpdatedAt > 15000) {
      void loadInbox(false);
    }

    if (graduateId) {
      try {
        setFeedback(ui.status, "Abriendo conversación…");
        const opened = await api.messages.open(graduateId, requestSignal());
        setFeedback(ui.status);
        await selectThread(opened.id, { focus: true, name: opened.name });
        inboxUpdatedAt = 0;
        void loadInbox(false);
      } catch (error) {
        report(error, ui.status);
      }
    } else if (conversationId) {
      await selectThread(conversationId, { focus: true });
    } else if (!thread && window.innerWidth > 700 && recent.length > 0) {
      await selectThread(recent[0].id, { focus: false });
    }

    schedulePoll();
  }

  function close(returnFocus = false) {
    if (!isOpen) return;
    isOpen = false;
    root.hidden = true;
    clearTimeout(timer);
    timer = null;
    syncTriggerButtons();
    if (returnFocus) {
      const trigger = document.querySelector('[data-messages-dock-trigger="true"]:not([hidden])');
      trigger?.focus({ preventScroll: true });
    }
  }

  function toggle() {
    if (isOpen) close(true);
    else void open();
  }

  function syncUser(user) {
    const prevId = activeUser?.id || null;
    const nextId = user?.id || null;
    activeUser = user || null;
    if (prevId !== nextId) {
      close(false);
      resetAll();
    }
    syncTriggerButtons();
    if (activeUser) {
      // Carga ligera en segundo plano para mostrar el contador de conversaciones sin leer en el ícono.
      void loadInbox(false);
    }
  }

  // Eventos de UI del dock
  ui.close.addEventListener("click", () => close(true));
  ui.back.addEventListener("click", () => {
    ui.body.dataset.view = "inbox";
  });
  ui.inbox.addEventListener("click", (event) => {
    const btn = event.target.closest(".msg-dock-item");
    if (!btn) return;
    void selectThread(btn.dataset.id, { focus: true });
  });
  ui.search.addEventListener("input", () => {
    ui.inboxScroll.scrollTop = 0;
    renderInbox();
  });
  ui.all.addEventListener("click", () => {
    unreadOnly = false;
    ui.all.setAttribute("aria-pressed", "true");
    ui.unread.setAttribute("aria-pressed", "false");
    renderInbox();
  });
  ui.unread.addEventListener("click", () => {
    unreadOnly = true;
    ui.all.setAttribute("aria-pressed", "false");
    ui.unread.setAttribute("aria-pressed", "true");
    renderInbox();
  });
  ui.inboxOlder.addEventListener("click", () => void loadInbox(true));
  ui.inboxRetry.addEventListener("click", () => void loadInbox(false));
  ui.threadRetry.addEventListener("click", () => { if (thread) void openThread(thread, true); });
  ui.older.addEventListener("click", () => {
    if (thread) void loadHistory(thread, "older").catch((err) => report(err, ui.status));
  });
  ui.log.addEventListener("scroll", () => {
    if (thread) markVisible(thread);
  }, { passive: true });

  ui.text.addEventListener("input", () => {
    setFeedback(ui.messageStatus);
    updateComposer();
  });
  ui.text.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      ui.form.requestSubmit();
    }
  });

  ui.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = thread;
    const body = ui.text.value.trim();
    if (!current || current.sending || !body || ui.text.value.length > messageLimit) return;
    current.sending = true;
    updateComposer(body);
    setFeedback(ui.messageStatus, "Enviando…");
    try {
      if (current.pending?.body !== body) {
        current.pending = { body, clientId: createClientId() };
      }
      await api.messages.send(current.id, current.pending, requestSignal(current.controller.signal));
      if (thread !== current) return;
      current.pending = null;
      ui.text.value = "";
      setFeedback(ui.messageStatus);
      inboxUpdatedAt = 0;
      void poll();
    } catch (error) {
      if (thread === current) report(error, ui.messageStatus);
    } finally {
      current.sending = false;
      if (thread === current) {
        updateComposer();
        ui.text.focus({ preventScroll: true });
      }
    }
  });

  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      close(true);
    }
  });

  // Exclusión mutua: si se abre Farol u otro dock, cerramos Mensajes.
  window.addEventListener("alumni:dock-open", (event) => {
    if (event.detail?.source !== "messages" && isOpen) {
      close(false);
    }
  });

  document.addEventListener("visibilitychange", () => {
    clearTimeout(timer);
    if (!document.hidden && isOpen) void poll();
  });

  const handleSessionChange = () => {
    close(false);
    resetAll();
  };
  window.addEventListener("alumni:session-change", handleSessionChange);
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("alumni:session");
    channel.onmessage = ({ data }) => {
      if (data === "changed") handleSessionChange();
    };
  }

  return {
    open,
    openConversation: (conversationId) => open({ conversationId }),
    openGraduate: (graduateId) => open({ graduateId }),
    close,
    toggle,
    syncUser,
    isOpen: () => isOpen,
  };
}

export function initMessagesDock(user = null) {
  if (!controllerInstance) {
    controllerInstance = createMessagesDockController();
    window.alumniMessages = controllerInstance;
  }
  if (user !== undefined) {
    controllerInstance.syncUser(user);
  }
  return controllerInstance;
}
