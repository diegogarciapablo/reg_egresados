let studioDialogCounter = 0;

export function showStudioDialog(container, { title, content, acceptLabel, cancelLabel, returnFocus }) {
  const dialog = document.createElement("dialog");
  dialog.className = "cs-modal cs-modal--notice";
  const identifier = `cs-notice-${++studioDialogCounter}`;
  dialog.setAttribute("aria-labelledby", identifier);
  dialog.setAttribute("aria-describedby", identifier + "-body");

  const heading = document.createElement("h3");
  heading.id = identifier;
  heading.textContent = title;
  const header = document.createElement("header");
  header.className = "cs-modal-head";
  header.append(heading);

  const description = document.createElement("p");
  description.id = identifier + "-body";
  description.append(...(Array.isArray(content) ? content : [content]));

  const actions = document.createElement("form");
  actions.method = "dialog";
  actions.className = "cs-notice-actions";
  const makeButton = (label, value, primary, focus) => {
    const button = document.createElement("button");
    button.type = "submit";
    button.value = value;
    button.className = primary ? "btn btn-primary" : "btn btn-secondary";
    button.textContent = label;
    button.autofocus = focus;
    return button;
  };
  if (cancelLabel) actions.append(makeButton(cancelLabel, "cancel", false, true));
  actions.append(makeButton(acceptLabel, "accept", true, !cancelLabel));

  const body = document.createElement("div");
  body.className = "cs-modal-body";
  body.append(description, actions);
  dialog.append(header, body);
  container.append(dialog);

  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      const accepted = dialog.returnValue === "accept";
      dialog.remove();
      if (returnFocus?.isConnected && !returnFocus.disabled) returnFocus.focus({ preventScroll: true });
      resolve(accepted);
    }, { once: true });
    dialog.showModal();
  });
}
