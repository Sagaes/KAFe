import { esc, money, time, modal } from "../ui.js";
import { MENU, NEXT_STATUS } from "../config.js";
import { subscribeOrders, subscribeStock, subscribeMenu, updateOrder, setStock, deleteDish } from "../storage.js";
const COLUMNS = [["Новые", "new", "Принять"], ["Готовятся", "cooking", "Готово"], ["Готовы", "ready", "Выдан"]];
export function renderAdmin(root, { onLogout }) {
    const s = { tab: "orders", orders: [], out: [] };
    const payLine = o => (o.pay?.method === "card" ? `Оплачено картой ··${esc(o.pay.last4)}` : "Оплата на кассе");
    const orderCard = (o, label) => `<div class="order"><div class="order__head"><span>№ ${o.num} · Стол ${esc(o.table)}</span><span class="muted">${time(o.ts)}</span></div>
    <div class="order__items">${Object.entries(o.items).map(([k, v]) => `${esc(k)} × ${v}`).join("<br>")}</div>
    <div style="font-weight:700;margin-top:6px">${money(o.total)}</div><div class="muted" style="font-size:11px">${payLine(o)}</div>
    <button class="btn btn--small" data-order="${o.id}" data-from="${o.status}">${label}</button></div>`;
    function ordersTab() {
        const by = st => s.orders.filter(o => o.status === st).sort((a, b) => a.ts - b.ts);
        const total = s.orders.reduce((a, o) => a + o.total, 0);
        return `<h2 style="margin:0">Заказы</h2>
      <div class="stats">${COLUMNS.map(([t, st]) => `<div class="stat"><small>${t}</small><div>${by(st).length}</div></div>`).join("")}<div class="stat"><small>Сумма заказов</small><div>${money(total)}</div></div></div>
      <div class="columns">${COLUMNS.map(([t, st, label]) => `<div class="column"><b>${t}</b>${by(st).map(o => orderCard(o, label)).join("")}</div>`).join("")}</div>`;
    }
    function menuTab() {
        return `<h2 style="margin:0 0 14px">Меню · наличие</h2>${MENU.map(c => `<h3>${esc(c.title)}</h3>${c.items.map(([name, price]) => {
            const out = s.out.includes(name);
            return `<div class="stock-row"><span>${esc(name)} · ${money(price)}</span><div class="stock-actions">
        <button class="btn btn--small ${out ? "is-out" : ""}" data-stock="${esc(name)}">${out ? "Нет в наличии" : "В наличии"}</button>
        <button class="btn btn--small btn--secondary" data-delete="${esc(name)}">Удалить</button></div></div>`;
        }).join("")}`).join("")}`;
    }
    function draw() {
        root.innerHTML = `<div class="admin"><aside class="sidebar"><b class="sidebar__logo">KAFe</b>
      <button data-tab="orders" class="${s.tab === "orders" ? "active" : ""}">Заказы</button>
      <button data-tab="menu" class="${s.tab === "menu" ? "active" : ""}">Меню</button>
      <button data-act="logout" class="muted">Выйти</button></aside>
      <main class="main">${s.tab === "orders" ? ordersTab() : menuTab()}</main></div>`;
    }
    function problem(e) {
        if (e.code === "session-expired")
            return;
        if (e.code === "network")
            return modal({ title: "Нет подключения", text: "Не удаётся связаться с сервером. Повторите попытку.", primary: "Закрыть" });
        modal({ title: "Ошибка сервера", text: "Мы уже работаем над этим. Попробуйте через несколько минут", primary: "Закрыть" });
    }
    const alreadyDone = () => modal({ title: "Не удалось принять заказ", text: "Заказ уже обработан другим сотрудником", primary: "Обновить список", onPrimary: draw });
    async function advance(id, from) {
        const o = s.orders.find(x => x.id === id);
        if (!o || o.status !== from)
            return alreadyDone();
        try {
            await updateOrder(id, { status: NEXT_STATUS[from], from });
        }
        catch (e) {
            e.code === "conflict" ? alreadyDone() : problem(e);
        }
    }
    async function toggleStock(name) {
        const next = s.out.includes(name) ? s.out.filter(x => x !== name) : [...s.out, name];
        try {
            await setStock(next);
        }
        catch (e) {
            problem(e);
        }
    }
    function confirmDelete(name) {
        modal({ title: "Удалить блюдо?", text: "Блюдо пропадёт из меню клиентов. Это действие нельзя отменить", primary: "Удалить", secondary: "Отмена",
            onPrimary: async () => { try {
                await deleteDish(name);
            }
            catch (e) {
                e.code === "not-found" ? draw() : problem(e);
            } } });
    }
    root.onclick = e => {
        const d = e.target.dataset;
        if (d.tab) {
            s.tab = d.tab;
            draw();
        }
        if (d.order)
            advance(d.order, d.from);
        if (d.stock)
            toggleStock(d.stock);
        if (d.delete)
            confirmDelete(d.delete);
        if (d.act === "logout")
            onLogout();
    };
    const stop = [
        subscribeOrders(o => { s.orders = o; draw(); }),
        subscribeStock(o => { s.out = o; draw(); }),
        subscribeMenu(() => draw()),
    ];
    return () => { stop.forEach(f => f()); root.onclick = null; };
}
