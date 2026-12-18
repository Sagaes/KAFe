export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = n => n.toLocaleString("ru-RU").replace(/\u00a0/g, " ") + " ₸";
export const time = ts => new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
export function modal({ title, text, primary, secondary, onPrimary, onSecondary, ok = false }) {
    const el = document.createElement("div");
    el.className = "overlay";
    el.innerHTML = `<div class="modal">
    <div class="modal__icon ${ok ? "modal__icon--ok" : ""}">${ok ? "✓" : "!"}</div>
    <h2>${esc(title)}</h2><p>${esc(text)}</p>
    <button class="btn" data-ok>${esc(primary)}</button>
    ${secondary ? `<button class="btn btn--secondary" data-cancel>${esc(secondary)}</button>` : ""}
  </div>`;
    const close = () => el.remove();
    el.addEventListener("click", e => {
        if (e.target === el)
            close();
        if (e.target.matches("[data-cancel]")) {
            close();
            onSecondary?.();
        }
        if (e.target.matches("[data-ok]")) {
            close();
            onPrimary?.();
        }
    });
    document.body.appendChild(el);
}
export function toast(text) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = "● " + text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
}
