import { api, session } from "./api.js";
import { MENU, loadMenu } from "./config.js";
const subs = { orders: new Set(), stock: new Set(), menu: new Set() };
const load = {
    orders: () => api("/orders"),
    stock: async () => (await api("/stock")).out,
    menu: async () => { await loadMenu(); return true; },
};
let source = null;
const last = {};
async function refresh(name) {
    try {
        const data = await load[name]();
        const snapshot = JSON.stringify(name === "menu" ? MENU : data);
        if (snapshot === last[name]) return;
        last[name] = snapshot;
        subs[name].forEach(cb => cb(data));
    }
    catch { }
}
function connect() {
    if (source) return;
    source = setInterval(() => {
        if (!document.hidden && session.get()) Object.keys(subs).forEach(refresh);
    }, 4000);
}
export function disconnect() {
    clearInterval(source);
    source = null;
    Object.keys(last).forEach(key => delete last[key]);
}
function subscribe(name, cb) {
    subs[name].add(cb);
    connect();
    refresh(name);
    return () => subs[name].delete(cb);
}
export const subscribeOrders = cb => subscribe("orders", cb);
export const subscribeStock = cb => subscribe("stock", cb);
export const subscribeMenu = cb => subscribe("menu", cb);
export const createOrder = order => api("/orders", { method: "POST", body: order });
export const updateOrder = (id, patch) => api("/orders/" + id, { method: "PATCH", body: patch });
export const cancelOrder = id => api("/orders/" + id, { method: "DELETE" });
export const setStock = out => api("/stock", { method: "PUT", body: { out } });
export const deleteDish = name => api("/menu/" + encodeURIComponent(name), { method: "DELETE" });
