(() => {
  const byId = (id) => document.getElementById(id);
  const ui = {
    layout: byId("messagesLayout"), login: byId("messagesLogin"), status: byId("messagesStatus"),
    inbox: byId("messagesInbox"), inboxTitle: byId("inboxTitle"), inboxEmpty: byId("inboxEmpty"),
    inboxScroll: byId("inboxScroll"), search: byId("inboxSearch"), scope: byId("inboxScope"),
    all: byId("inboxAll"), unread: byId("inboxUnread"),
    inboxOlder: byId("inboxOlder"), inboxStatus: byId("inboxStatus"), inboxRetry: byId("inboxRetry"),
    title: byId("threadTitle"), avatar: byId("threadAvatar"),
    hint: byId("threadHint"),
    threadState: byId("threadState"), threadRetry: byId("threadRetry"),
    thread: byId("threadContent"), older: byId("threadOlder"), historyTools: byId("historyTools"),
    historyAction: byId("historyAction"), historyStatus: byId("historyStatus"), log: byId("messagesLog"),
    form: byId("messageForm"), text: byId("messageText"), send: byId("sendMessage"),
    sendLabel: byId("sendLabel"), messageStatus: byId("messageStatus"), count: byId("messageCount"),
    back: byId("messagesBack"),
  };
  const dayLabel = new Intl.DateTimeFormat("es-BO", { dateStyle: "long" });
  const dayKey = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" });
  const shortDate = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" });
  const timeLabel = new Intl.DateTimeFormat("es-BO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const numberLabel = new Intl.NumberFormat("es-BO", { useGrouping: "always" });
  const messageLimit = ui.text.maxLength;
  const autoSize = CSS.supports("field-sizing", "content");
  const session = new AbortController();
  let recent = [];
  const older = new Map();
  let nextPage = null;
  let inboxBusy = false;
  let inboxReady = false;
  let inboxUpdatedAt = 0;
  let inboxSignature = "";
  let inboxPosition = 0;
  let unreadOnly = false;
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

  function setAvatar(avatar, name, id) {
    avatar.textContent = name.trim().split(/\s+/u).slice(0, 2)
      .map((word) => [...word][0] ?? "").join("").toLocaleUpperCase("es-BO");
    let tone = 0;
    for (const character of id) tone = (tone * 31 + character.codePointAt(0)) % 5;
    avatar.dataset.tone = tone;
  }

  function timeNode(value, label) {
    const time = node("time", "", label);
    time.dateTime = value;
    return time;
  }

  function showContact(name = "", id = "") {
    const title = name || "Conversación";
    if (ui.title.textContent !== title || ui.avatar.dataset.contact !== id) {
      ui.title.textContent = title;
      setAvatar(ui.avatar, name, id);
      ui.avatar.dataset.contact = id;
    }
    ui.avatar.hidden = !name;
  }

  function setFeedback(target, message = "", error = false) {
    if (target.textContent !== message) target.textContent = message;
    target.toggleAttribute("data-error", error);
  }

  function resizeComposer() {
    ui.text.style.height = "auto";
    ui.text.style.height = (ui.text.scrollHeight + 2) + "px";
  }

  function updateComposer(body = ui.text.value.trim()) {
    const length = ui.text.value.length;
    const sending = Boolean(thread?.sending);
    ui.send.disabled = sending || !body || length > messageLimit;
    ui.text.readOnly = sending;
    ui.sendLabel.textContent = sending ? "Enviando…" : thread?.pending?.body === body ? "Reintentar" : "Enviar";
    ui.count.hidden = length < messageLimit - 200;
    if (!ui.count.hidden) ui.count.textContent = numberLabel.format(length) + " / " + numberLabel.format(messageLimit);
    if (!autoSize) resizeComposer();
  }

  function clearThread() {
    thread?.controller.abort();
    thread = undefined;
    ui.log.replaceChildren();
    ui.text.value = "";
    setFeedback(ui.messageStatus);
    setFeedback(ui.historyStatus);
    showContact();
    delete ui.layout.dataset.view;
    ui.threadState.hidden = false;
    ui.threadRetry.hidden = true;
    ui.hint.textContent = "Elige una conversación para ver el historial.";
    ui.thread.hidden = true;
    ui.back.hidden = true;
    ui.historyTools.hidden = true;
    ui.historyAction.textContent = "Ver mensajes anteriores";
    ui.older.removeAttribute("aria-disabled");
    updateComposer();
  }

  function restrict(message) {
    session.abort();
    clearTimeout(timer);
    clearThread();
    recent = [];
    older.clear();
    ui.search.value = "";
    ui.inbox.replaceChildren();
    ui.layout.hidden = true;
    ui.login.hidden = false;
    setFeedback(ui.status, message);
  }

  function report(error, target) {
    if (session.signal.aborted || error.name === "AbortError") return;
    if (error.status === 401) {
      restrict("Tu sesión terminó.");
      return;
    }
    setFeedback(target, error.status ? error.message : "No se pudo conectar. Inténtalo de nuevo.", true);
  }

  function normalizeName(value) {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-BO").trim();
  }

  function renderInbox() {
    const recentIds = new Set(recent.map((item) => item.id));
    const items = [...recent, ...[...older.values()].filter((item) => !recentIds.has(item.id))];
    const search = normalizeName(ui.search.value);
    const terms = search ? search.split(/\s+/u) : [];
    if (unreadOnly && thread && items.some((item) => item.id === thread.id && item.unread)) {
      thread.keepInUnread = true;
    }
    const visible = items.filter((item) => {
      if (unreadOnly && !item.unread && !(thread?.id === item.id && thread.keepInUnread)) return false;
      if (!terms.length) return true;
      const name = normalizeName(item.name);
      return terms.every((term) => name.includes(term));
    });
    const today = dayKey.format(Date.now());
    const signature = JSON.stringify([thread?.id, visible, today]);
    ui.scope.hidden = !search || !nextPage;
    if (ui.scope.hidden) ui.search.removeAttribute("aria-describedby");
    else ui.search.setAttribute("aria-describedby", ui.scope.id);
    ui.inboxOlder.hidden = !nextPage;
    let empty = "";
    if (inboxReady && !visible.length) {
      if (search) empty = unreadOnly ? "Ninguna conversación sin leer coincide con tu búsqueda." : "Ninguna conversación coincide con tu búsqueda.";
      else if (unreadOnly && items.length) empty = "Estás al día. No hay conversaciones sin leer.";
      else empty = "Todavía no tienes conversaciones. Abre el Directorio para iniciar una.";
    }
    setFeedback(ui.inboxEmpty, empty);
    if (signature === inboxSignature) return;
    inboxSignature = signature;
    const focused = ui.inbox.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    let restoreFocus;
    ui.inbox.replaceChildren(...visible.map((item) => {
      const entry = node("li");
      const link = node("a", "messages-item");
      link.href = "/mensajes?conversacion=" + encodeURIComponent(item.id);
      link.dataset.id = item.id;
      if (thread?.id === item.id) link.setAttribute("aria-current", "true");
      link.toggleAttribute("data-unread", item.unread);
      const avatar = node("span", "messages-avatar");
      setAvatar(avatar, item.name, item.id);
      avatar.setAttribute("aria-hidden", "true");
      const content = node("span", "messages-item-content");
      const heading = node("span", "messages-item-heading");
      heading.append(node("strong", "", item.name));
      const updated = new Date(item.updatedAt);
      if (Number.isFinite(updated.getTime())) {
        const formatter = dayKey.format(updated) === today ? timeLabel : shortDate;
        const timestamp = timeNode(item.updatedAt, formatter.format(updated));
        timestamp.title = dayLabel.format(updated) + ", " + timeLabel.format(updated);
        heading.append(timestamp);
      }
      const summary = node("span", "messages-item-summary");
      summary.append(node("span", "messages-item-preview", item.preview));
      if (item.unread) summary.append(node("span", "messages-unread", "Sin leer"));
      content.append(heading, summary);
      link.append(avatar, content);
      if (item.id === focused) restoreFocus = link;
      entry.append(link);
      return entry;
    }));
    if (focused) (restoreFocus ?? ui.inboxTitle).focus({ preventScroll: true });
  }

  async function loadInbox(more = false) {
    if (inboxBusy || (more && !nextPage)) return;
    inboxBusy = true;
    ui.inboxOlder.setAttribute("aria-disabled", "true");
    ui.inboxRetry.disabled = true;
    if (more) setFeedback(ui.inboxStatus, "Cargando más conversaciones…");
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
        inboxReady = true;
        inboxUpdatedAt = Date.now();
      }
      const moveFocus = more && !nextPage && document.activeElement === ui.inboxOlder;
      renderInbox();
      setFeedback(ui.inboxStatus);
      ui.inboxRetry.hidden = true;
      if (moveFocus) focusInbox();
    } finally {
      inboxBusy = false;
      ui.inboxOlder.removeAttribute("aria-disabled");
      ui.inboxRetry.disabled = false;
    }
  }

  async function loadInitialInbox() {
    setFeedback(ui.inboxStatus, "Cargando conversaciones…");
    try {
      await loadInbox();
    } catch (error) {
      report(error, ui.inboxStatus);
      ui.inboxRetry.hidden = session.signal.aborted;
    }
  }

  function renderMessage(message, name) {
    const entry = node("li", message.mine ? "messages-entry messages-entry-own" : "messages-entry");
    const body = node("p", "messages-body", message.body);
    const meta = node("small", "messages-meta");
    const when = new Date(message.createdAt);
    entry.dataset.day = dayKey.format(when);
    const sender = node("span", "messages-visually-hidden", (message.mine ? "Tú" : name) + ", ");
    meta.append(timeNode(message.createdAt, timeLabel.format(when)));
    entry.append(sender, body, meta);
    return entry;
  }

  function renderBatch(messages, name, previousDay) {
    const batch = document.createDocumentFragment();
    for (const message of messages) {
      const entry = renderMessage(message, name);
      if (entry.dataset.day !== previousDay) {
        const separator = node("li", "messages-day");
        separator.append(timeNode(entry.dataset.day, dayLabel.format(new Date(message.createdAt))));
        batch.append(separator);
        previousDay = entry.dataset.day;
      }
      batch.append(entry);
    }
    return batch;
  }

  function nearEnd() {
    return ui.log.clientHeight > 0 && ui.log.scrollHeight - ui.log.clientHeight - ui.log.scrollTop < 32;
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
      if (typeof checkUnreadNotifications === "function") void checkUnreadNotifications();
    }).catch((error) => {
      if (thread === current && error.status === 401) report(error, ui.status);
    }).finally(() => {
      current.marking = false;
    });
  }

  async function loadHistory(current, direction = "initial") {
    if (current.loading) return;
    current.loading = true;
    if (direction === "older") {
      ui.older.setAttribute("aria-disabled", "true");
      ui.historyAction.textContent = "Cargando mensajes anteriores…";
      setFeedback(ui.historyStatus);
    }
    try {
      const params = direction === "newer" ? { after: current.end }
        : direction === "older" ? { before: current.start } : undefined;
      const result = await api.messages.history(current.id, params, requestSignal(current.controller.signal));
      if (thread !== current) return;
      const stickToEnd = nearEnd();
      const anchor = direction === "older" ? ui.log.querySelector(".messages-entry") : null;
      const anchorTop = anchor?.getBoundingClientRect().top;
      const previousDay = direction === "newer" ? ui.log.lastElementChild?.dataset.day : undefined;
      const entries = renderBatch(result.messages, result.name, previousDay);
      showContact(result.name, current.id);
      if (direction === "initial") {
        ui.log.replaceChildren(entries);
        if (!result.messages.length) ui.log.append(node("li", "messages-placeholder muted", "Escribe el primer mensaje."));
        ui.thread.hidden = false;
        ui.threadState.hidden = true;
        if (!autoSize) resizeComposer();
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
        const moveFocus = document.activeElement === ui.older && !result.hasMore;
        ui.historyTools.hidden = !result.hasMore || !current.start;
        if (moveFocus) ui.log.focus({ preventScroll: true });
      }
      if (anchor) ui.log.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
      if (direction === "initial" || (direction === "newer" && stickToEnd)) ui.log.scrollTop = ui.log.scrollHeight;
      markVisible(current);
    } finally {
      current.loading = false;
      if (thread === current && direction === "older") {
        ui.older.removeAttribute("aria-disabled");
        ui.historyAction.textContent = "Ver mensajes anteriores";
      }
    }
  }

  async function openThread(current, focus) {
    ui.threadRetry.hidden = true;
    ui.hint.textContent = "Cargando conversación…";
    if (focus) ui.title.focus({ preventScroll: true });
    try {
      await loadHistory(current);
      if (thread !== current || ui.layout.dataset.view !== "thread") return;
      history.replaceState(null, "", "/mensajes?conversacion=" + encodeURIComponent(current.id));
    } catch (error) {
      if (thread !== current) return;
      report(error, ui.hint);
      ui.threadRetry.hidden = session.signal.aborted;
    }
  }

  async function selectThread(id, focus = false, name) {
    if (session.signal.aborted) return;
    if (ui.inboxScroll.clientHeight) inboxPosition = ui.inboxScroll.scrollTop;
    if (thread?.id === id) {
      const returning = ui.layout.dataset.view !== "thread";
      ui.layout.dataset.view = "thread";
      if (returning && !ui.thread.hidden) {
        ui.log.scrollTop = thread.logPosition ?? ui.log.scrollHeight;
        history.replaceState(null, "", "/mensajes?conversacion=" + encodeURIComponent(id));
        void poll();
      }
      if (focus) ui.title.focus({ preventScroll: true });
      return;
    }
    clearThread();
    const current = { id, controller: new AbortController(), start: 0, end: 0, read: 0 };
    thread = current;
    showContact(name ?? (recent.find((item) => item.id === id) ?? older.get(id))?.name, id);
    ui.layout.dataset.view = "thread";
    ui.back.hidden = false;
    renderInbox();
    await openThread(current, focus);
  }

  function focusInbox(id) {
    const item = Array.from(ui.inbox.querySelectorAll(".messages-item")).find((link) => link.dataset.id === id);
    (item ?? ui.inboxTitle).focus({ preventScroll: true });
    item?.scrollIntoView({ block: "nearest" });
  }

  function schedulePoll() {
    clearTimeout(timer);
    if (!session.signal.aborted && !document.hidden) timer = setTimeout(poll, pollDelay);
  }

  async function poll() {
    if (session.signal.aborted || document.hidden || polling) return;
    polling = true;
    const current = thread;
    let updatingHistory = current && ui.log.clientHeight > 0;
    try {
      if (updatingHistory) await loadHistory(current, "newer");
      updatingHistory = false;
      if (session.signal.aborted || document.hidden) return;
      if (Date.now() - inboxUpdatedAt >= 20000) await loadInbox();
      if (!session.signal.aborted) setFeedback(ui.status);
      pollDelay = thread && ui.title.getClientRects().length ? 5000 : 20000;
    } catch (error) {
      if (updatingHistory && thread !== current) return;
      if (error.status === 404 && updatingHistory) {
        clearThread();
        renderInbox();
        history.replaceState(null, "", "/mensajes");
        ui.inboxScroll.scrollTop = inboxPosition;
        focusInbox(current.id);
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
    if (!current || current.sending || !body || ui.text.value.length > messageLimit) return;
    current.sending = true;
    const restoreFocus = ui.form.contains(document.activeElement);
    updateComposer(body);
    setFeedback(ui.messageStatus, "Enviando…");
    try {
      if (current.pending?.body !== body) current.pending = { body, clientId: createClientId() };
      await api.messages.send(current.id, current.pending, requestSignal(current.controller.signal));
      if (thread !== current) return;
      current.pending = null;
      ui.text.value = "";
      setFeedback(ui.messageStatus, "Mensaje enviado.");
      inboxUpdatedAt = 0;
      void poll();
    } catch (error) {
      if (thread === current) report(error, ui.messageStatus);
    } finally {
      current.sending = false;
      if (thread === current) {
        updateComposer();
        if (restoreFocus && ui.form.getClientRects().length &&
          (document.activeElement === document.body || ui.form.contains(document.activeElement))) {
          ui.text.focus({ preventScroll: true });
        }
      }
    }
  });

  ui.text.addEventListener("input", () => {
    setFeedback(ui.messageStatus);
    updateComposer();
  });
  if (!autoSize) window.addEventListener("resize", resizeComposer);

  // Some mobile browsers resize only the visual viewport when the keyboard opens.
  const viewport = window.visualViewport;
  if (viewport) {
    const compactViewport = window.matchMedia("(max-width: 720px), (pointer: coarse)");
    const syncViewport = () => {
      const active = document.activeElement;
      if (compactViewport.matches && viewport.scale === 1 && (active === ui.text || active === ui.search)) {
        document.body.style.setProperty("--messages-viewport-height", `${Math.floor(viewport.height)}px`);
      } else {
        document.body.style.removeProperty("--messages-viewport-height");
      }
    };
    viewport.addEventListener("resize", syncViewport);
    compactViewport.addEventListener("change", syncViewport);
    for (const field of [ui.text, ui.search]) {
      field.addEventListener("focus", syncViewport);
      field.addEventListener("blur", () => requestAnimationFrame(syncViewport));
    }
  }

  let logHeight = 0;
  new ResizeObserver(() => {
    const height = ui.log.clientHeight;
    if (height && logHeight && ui.log.scrollHeight - logHeight - ui.log.scrollTop < 32) {
      ui.log.scrollTop = ui.log.scrollHeight;
    }
    logHeight = height;
  }).observe(ui.log);

  ui.inbox.addEventListener("click", (event) => {
    const link = event.target.closest(".messages-item");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void selectThread(link.dataset.id, true);
  });
  ui.search.addEventListener("input", () => {
    ui.inboxScroll.scrollTop = 0;
    renderInbox();
  });
  ui.all.addEventListener("click", () => setInboxFilter(false));
  ui.unread.addEventListener("click", () => setInboxFilter(true));

  function setInboxFilter(onlyUnread) {
    if (unreadOnly === onlyUnread) return;
    unreadOnly = onlyUnread;
    if (thread) thread.keepInUnread = false;
    ui.all.setAttribute("aria-pressed", String(!onlyUnread));
    ui.unread.setAttribute("aria-pressed", String(onlyUnread));
    ui.inboxScroll.scrollTop = 0;
    renderInbox();
  }

  ui.inboxOlder.addEventListener("click", () => void loadInbox(true).catch((error) => report(error, ui.inboxStatus)));
  ui.inboxRetry.addEventListener("click", () => {
    ui.inboxTitle.focus({ preventScroll: true });
    void loadInitialInbox();
  });
  ui.threadRetry.addEventListener("click", () => {
    if (thread) void openThread(thread, true);
  });
  ui.older.addEventListener("click", () => {
    const current = thread;
    if (current) void loadHistory(current, "older").catch((error) => {
      if (thread === current) {
        report(error, ui.historyStatus);
        ui.historyAction.textContent = "Reintentar mensajes anteriores";
      }
    });
  });
  ui.log.addEventListener("scroll", () => {
    if (thread) markVisible(thread);
  }, { passive: true });
  ui.back.addEventListener("click", () => {
    if (!thread) return;
    thread.logPosition = nearEnd() || ui.thread.hidden ? null : ui.log.scrollTop;
    ui.layout.dataset.view = "inbox";
    history.replaceState(null, "", "/mensajes");
    ui.inboxScroll.scrollTop = inboxPosition;
    focusInbox(thread.id);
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
    if (session.signal.aborted) return;
    if (!user) {
      restrict("");
      return;
    }
    ensureTermsAccepted(user);
    ui.layout.hidden = false;
    setFeedback(ui.status);
    void loadInitialInbox();
    const params = new URLSearchParams(location.search);
    if (params.has("perfil")) {
      try {
        const { id, name } = await api.messages.open(params.get("perfil"), requestSignal());
        if (!thread) await selectThread(id, true, name);
      } catch (error) {
        if (!thread || error.status === 401) report(error, ui.status);
      }
    } else if (params.has("conversacion")) {
      await selectThread(params.get("conversacion"));
    }
    schedulePoll();
  }

  void start().catch((error) => {
    void renderTopbar(null);
    report(error, ui.status);
    ui.login.hidden = false;
  });
})();
