(() => {
  const byId = (id) => document.getElementById(id);
  const ui = {
    layout: byId("messagesLayout"), login: byId("messagesLogin"), status: byId("messagesStatus"),
    inbox: byId("messagesInbox"), inboxTitle: byId("inboxTitle"), inboxEmpty: byId("inboxEmpty"),
    inboxOlder: byId("inboxOlder"), title: byId("threadTitle"), hint: byId("threadHint"),
    thread: byId("threadContent"), older: byId("threadOlder"), log: byId("messagesLog"),
    form: byId("messageForm"), text: byId("messageText"), send: byId("sendMessage"),
    messageStatus: byId("messageStatus"), back: byId("messagesBack"),
  };
  const date = new Intl.DateTimeFormat("es-BO", { dateStyle: "short", timeStyle: "short" });
  const session = new AbortController();
  let recent = [];
  const older = new Map();
  let nextPage = null;
  let inboxBusy = false;
  let inboxUpdatedAt = 0;
  let inboxSignature = "";
  let thread;
  let timer;
  let polling = false;
  let pollDelay = 5000;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function requestSignal(signal = session.signal) {
    return AbortSignal.any([signal, AbortSignal.timeout(12000)]);
  }

  function clearThread() {
    thread?.controller.abort();
    thread = undefined;
    ui.log.replaceChildren();
    ui.text.value = "";
    ui.messageStatus.textContent = "";
    ui.title.textContent = "Conversación";
    ui.hint.hidden = false;
    ui.hint.textContent = "Elige una conversación para ver el historial.";
    ui.thread.hidden = true;
    ui.back.hidden = true;
    ui.older.hidden = true;
    ui.send.disabled = false;
    ui.text.readOnly = false;
  }

  function restrict(message) {
    session.abort();
    clearTimeout(timer);
    clearThread();
    recent = [];
    older.clear();
    ui.inbox.replaceChildren();
    ui.layout.hidden = true;
    ui.login.hidden = false;
    ui.status.textContent = message;
  }

  function report(error, target) {
    if (session.signal.aborted || error.name === "AbortError") return;
    if (error.status === 401) {
      restrict("Tu sesión terminó.");
      return;
    }
    target.textContent = error.status ? error.message : "No se pudo conectar. Inténtalo de nuevo.";
  }

  function renderInbox() {
    const recentIds = new Set(recent.map((item) => item.id));
    const items = [...recent, ...[...older.values()].filter((item) => !recentIds.has(item.id))];
    const signature = JSON.stringify([thread?.id, items, nextPage]);
    if (signature === inboxSignature) return;
    inboxSignature = signature;
    const focused = ui.inbox.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    let restoreFocus;
    ui.inbox.replaceChildren(...items.map((item) => {
      const entry = node("li");
      const link = node("a", "messages-item");
      link.href = "/mensajes?conversacion=" + encodeURIComponent(item.id);
      link.dataset.id = item.id;
      if (thread?.id === item.id) link.setAttribute("aria-current", "true");
      link.append(node("strong", "", item.name), node("small", "", item.preview));
      if (item.unread) link.append(node("small", "messages-unread", "Sin leer"));
      link.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        void selectThread(item.id, true);
      });
      if (item.id === focused) restoreFocus = link;
      entry.append(link);
      return entry;
    }));
    ui.inboxEmpty.hidden = items.length > 0;
    ui.inboxOlder.hidden = !nextPage;
    if (focused) (restoreFocus ?? ui.inboxTitle).focus({ preventScroll: true });
  }

  async function loadInbox(more = false) {
    if (inboxBusy || (more && !nextPage)) return;
    inboxBusy = true;
    ui.inboxOlder.disabled = true;
    try {
      const result = await api.messages.list(more ? nextPage : undefined, requestSignal());
      if (session.signal.aborted) return;
      if (more) {
        for (const item of result.conversations) older.set(item.id, item);
        nextPage = result.next;
      } else {
        if (!older.size) nextPage = result.next;
        // Retain previously loaded conversations that move off the first page.
        if (older.size) {
          for (const item of recent) older.set(item.id, item);
        }
        recent = result.conversations;
        inboxUpdatedAt = Date.now();
      }
      renderInbox();
    } finally {
      inboxBusy = false;
      ui.inboxOlder.disabled = false;
    }
  }

  function renderMessage(message, name) {
    const entry = node("li", message.mine ? "messages-entry messages-entry-own" : "messages-entry");
    const body = node("p", "messages-body", message.body);
    const meta = node("small", "messages-meta", (message.mine ? "Tú" : name) + " · ");
    const time = node("time", "", date.format(new Date(message.createdAt)));
    time.dateTime = message.createdAt;
    meta.append(time);
    entry.append(body, meta);
    return entry;
  }

  function nearEnd() {
    return ui.log.scrollHeight - ui.log.clientHeight - ui.log.scrollTop < 32;
  }

  function markVisible(current) {
    if (thread !== current || document.hidden || current.marking || !nearEnd() || current.end <= current.read) return;
    const through = current.end;
    current.marking = true;
    void api.messages.markRead(current.id, through, requestSignal(current.controller.signal)).then(() => {
      if (thread !== current) return;
      current.read = through;
      // Refresh the unread badge in the next poll.
      inboxUpdatedAt = 0;
    }).catch((error) => {
      if (thread === current && error.status === 401) report(error, ui.status);
    }).finally(() => {
      current.marking = false;
    });
  }

  async function loadHistory(current, direction = "initial") {
    if (current.loading) return;
    current.loading = true;
    ui.older.disabled = true;
    try {
      const params = direction === "newer" ? { after: current.end }
        : direction === "older" ? { before: current.start } : undefined;
      const result = await api.messages.history(current.id, params, requestSignal(current.controller.signal));
      if (thread !== current) return;
      const stickToEnd = nearEnd();
      const oldHeight = ui.log.scrollHeight;
      const entries = result.messages.map((message) => renderMessage(message, result.name));
      current.name = result.name;
      ui.title.textContent = current.name;
      if (direction === "initial") {
        ui.log.replaceChildren(...entries);
        if (!entries.length) ui.log.append(node("li", "muted", "Escribe el primer mensaje."));
        ui.thread.hidden = false;
        ui.hint.hidden = true;
        ui.back.hidden = false;
      } else if (direction === "older") {
        ui.log.prepend(...entries);
      } else if (entries.length) {
        if (!current.end) ui.log.replaceChildren();
        ui.log.append(...entries);
      }
      if (entries.length) {
        current.start = Math.min(current.start || Infinity, result.messages[0].sequence);
        current.end = Math.max(current.end, result.messages.at(-1).sequence);
      }
      if (direction !== "newer") ui.older.hidden = !result.hasMore || !current.start;
      if (direction === "older") ui.log.scrollTop += ui.log.scrollHeight - oldHeight;
      if (direction === "initial" || (direction === "newer" && stickToEnd)) ui.log.scrollTop = ui.log.scrollHeight;
      markVisible(current);
    } finally {
      current.loading = false;
      if (thread === current) ui.older.disabled = false;
    }
  }

  async function selectThread(id, focus = false) {
    if (thread?.id === id) return;
    clearThread();
    const current = { id, controller: new AbortController(), start: 0, end: 0, read: 0 };
    thread = current;
    ui.hint.textContent = "Cargando conversación…";
    renderInbox();
    try {
      await loadHistory(current);
      if (thread !== current) return;
      history.replaceState(null, "", "/mensajes?conversacion=" + encodeURIComponent(id));
      if (focus) {
        ui.title.focus({ preventScroll: true });
        ui.title.scrollIntoView({ block: "nearest" });
      }
    } catch (error) {
      if (thread !== current) return;
      clearThread();
      renderInbox();
      report(error, ui.hint);
    }
  }

  function schedulePoll() {
    clearTimeout(timer);
    if (!session.signal.aborted && !document.hidden) timer = setTimeout(poll, pollDelay);
  }

  async function poll() {
    if (session.signal.aborted || document.hidden || polling) return;
    polling = true;
    const current = thread;
    try {
      if (current && !ui.thread.hidden) await loadHistory(current, "newer");
      if (Date.now() - inboxUpdatedAt >= 20000) await loadInbox();
      ui.status.textContent = "";
      pollDelay = thread ? 5000 : 20000;
    } catch (error) {
      if (error.status === 404 && thread === current) {
        clearThread();
        renderInbox();
      }
      report(error, ui.status);
      pollDelay = Math.min(pollDelay * 2, 30000);
    } finally {
      polling = false;
      schedulePoll();
    }
  }

  function createClientId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  ui.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = thread;
    const body = ui.text.value.trim();
    if (!current || current.sending || !body) return;
    current.sending = true;
    ui.send.disabled = true;
    ui.text.readOnly = true;
    ui.messageStatus.textContent = "Enviando…";
    try {
      if (current.pending?.body !== body) current.pending = { body, clientId: createClientId() };
      await api.messages.send(current.id, current.pending, requestSignal(current.controller.signal));
      if (thread !== current) return;
      current.pending = null;
      ui.text.value = "";
      ui.messageStatus.textContent = "Mensaje enviado.";
      inboxUpdatedAt = 0;
      void poll();
    } catch (error) {
      if (thread === current) report(error, ui.messageStatus);
    } finally {
      current.sending = false;
      if (thread === current) {
        ui.send.disabled = false;
        ui.text.readOnly = false;
        ui.text.focus();
      }
    }
  });

  ui.inboxOlder.addEventListener("click", () => void loadInbox(true).catch((error) => report(error, ui.status)));
  ui.older.addEventListener("click", () => {
    const current = thread;
    if (current) void loadHistory(current, "older").catch((error) => {
      if (thread === current) report(error, ui.messageStatus);
    });
  });
  ui.log.addEventListener("scroll", () => {
    if (thread) markVisible(thread);
  }, { passive: true });
  ui.back.addEventListener("click", (event) => {
    event.preventDefault();
    clearThread();
    renderInbox();
    history.replaceState(null, "", "/mensajes");
    ui.inboxTitle.focus();
  });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(timer);
    if (!document.hidden && !ui.layout.hidden) void poll();
  });
  window.addEventListener("pagehide", () => restrict(""));
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
  window.addEventListener("alumni:session-change", () => restrict("Tu sesión cambió."));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("alumni:session");
    channel.onmessage = ({ data }) => {
      if (data === "changed") restrict("Tu sesión cambió.");
    };
  }

  async function start() {
    const { user } = await api.auth.me();
    if (session.signal.aborted) return;
    await renderTopbar(user);
    if (!user) {
      restrict("");
      return;
    }
    ensureTermsAccepted(user);
    ui.layout.hidden = false;
    ui.status.textContent = "";
    void loadInbox().catch((error) => report(error, ui.status));
    const params = new URLSearchParams(location.search);
    if (params.has("perfil")) {
      try {
        const { id } = await api.messages.open(params.get("perfil"), requestSignal());
        await selectThread(id, true);
      } catch (error) {
        report(error, ui.status);
      }
    } else if (params.has("conversacion")) {
      await selectThread(params.get("conversacion"));
    }
    schedulePoll();
  }

  void start().catch((error) => {
    void renderTopbar(null);
    report(error, ui.status);
  });
})();
