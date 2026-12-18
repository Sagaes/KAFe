import { renderAuth } from "./views/auth.js";
import { renderClient } from "./views/client.js";
import { renderAdmin } from "./views/admin.js";
import { currentSession, logout } from "./auth.js";
import { disconnect } from "./storage.js";
import { loadMenu } from "./config.js";
import { toast } from "./ui.js";
const root = document.getElementById("app");
let cleanup = null;
function go(view, props = {}) {
    cleanup?.();
    window.scrollTo(0, 0);
    const toAuth = () => { logout(); disconnect(); go("auth"); };
    if (view === "client")
        cleanup = renderClient(root, { user: props.user, onLogout: toAuth });
    else if (view === "admin")
        cleanup = renderAdmin(root, { onLogout: toAuth });
    else
        cleanup = renderAuth(root, { onClient: user => go("client", { user }), onAdmin: () => go("admin") });
}
async function boot() {
    try {
        await loadMenu();
    }
    catch {
        root.innerHTML = `<div class="screen pad center"><h2>Нет связи с сервером</h2><p class="muted">Проверьте, что сервер запущен (npm start)</p><button class="btn" id="retry">Повторить</button></div>`;
        document.getElementById("retry").onclick = boot;
        return;
    }
    const s = currentSession();
    if (s?.role === "admin")
        go("admin");
    else if (s)
        go("client", { user: s.user });
    else
        go("auth");
}
window.addEventListener("offline", () => toast("Нет подключения к интернету"));
boot();
