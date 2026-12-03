/** A themed, keyboard-accessible confirmation. Cancel is the default focus. */
export function confirmAction(message: string, action = "Confirm", title = "Are you sure?", danger = false): Promise<boolean> {
  return new Promise(resolve => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.createElement("dialog"); dialog.className = "hapag-confirm";
    const heading = document.createElement("h2"); heading.textContent = title;
    const id = `confirm-${Math.random().toString(36).slice(2)}`; heading.id = id;
    dialog.setAttribute("aria-labelledby", id);
    const text = document.createElement("p"); text.textContent = message; text.id = `${id}-body`; dialog.setAttribute("aria-describedby",text.id);
    const controls = document.createElement("div"); controls.className = "confirm-actions";
    const no = document.createElement("button"); no.type = "button"; no.className = "btn"; no.textContent = "Cancel"; no.autofocus = true;
    const yes = document.createElement("button"); yes.type = "button"; yes.className = `btn ${danger ? "btn-danger" : "btn-primary"}`; yes.textContent = action;
    no.onclick = () => dialog.close("cancel"); yes.onclick = () => dialog.close("confirm");
    dialog.addEventListener("close", () => { const accepted = dialog.returnValue === "confirm"; dialog.remove(); if(previous?.isConnected) previous.focus(); resolve(accepted); }, {once:true});
    controls.append(no, yes); dialog.append(heading, text, controls); document.body.append(dialog); dialog.showModal(); no.focus();
  });
}
