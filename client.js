import { dishImage } from "../dish-images.js";
import { $, esc, money, modal, toast } from "../ui.js";
import { MENU, PRICES, STATUS } from "../config.js";
import { subscribeOrders, subscribeStock, subscribeMenu, createOrder, cancelOrder } from "../storage.js";
export function renderClient(root, { user, onLogout }) {
    const s = { cart: {}, orders: [], out: [], screen: "menu", table: "", method: "cash", card: "" };
    const count = () => Object.values(s.cart).reduce((a, b) => a + b, 0);
    const sum = () => Object.entries(s.cart).reduce((a, [k, v]) => a + (PRICES[k] || 0) * v, 0);
    const prune = () => Object.keys(s.cart).forEach(k => { if (!(k in PRICES))
        delete s.cart[k]; });
    const keep = () => { const t = $("#table", root), c = $("#card", root); if (t)
        s.table = t.value.trim(); if (c)
        s.card = c.value; };
    const mark = (id, msg) => { $("#" + id, root).classList.add("invalid"); $(`[data-error="${id}"]`, root).textContent = msg; };
    function drawMenu() {
        const y = window.scrollY;
        const mine = s.orders.filter(o => o.by === user.email && o.status !== "done").sort((a, b) => b.ts - a.ts);
        root.innerHTML = `<div class="screen" style="padding-bottom:90px">
      <div class="topbar"><div class="topbar__row"><span></span><b style="font-size:18px">KAFe</b><button class="link" data-act="logout" style="font-size:11px">Выйти</button></div>
        <nav class="cats">${MENU.map((c, i) => `<a href="#cat${i}">${esc(c.title)}</a>`).join("")}</nav></div>
      ${mine.length ? `<div class="my-orders">${mine.map(o => `<div class="row" style="border:0;padding:4px 0"><span><b>№ ${o.num}</b> · стол ${esc(o.table)}</span>
        <span><span class="badge">${STATUS[o.status]}</span>${o.status === "new" ? `<button class="btn btn--small btn--secondary" style="width:84px;margin-left:6px" data-cancel="${o.id}" data-num="${o.num}">Отменить</button>` : ""}</span></div>`).join("")}</div>` : ""}
      ${MENU.map((c, i) => `<h3 class="section-title" id="cat${i}">${esc(c.title)}</h3><div class="grid">${c.items.map(dish).join("")}</div>`).join("")}
      <div class="cartbar"><button class="btn" data-act="cart">${count() ? `Корзина · ${count()} · ${money(sum())}` : "Корзина"}</button></div></div>`;
        window.scrollTo(0, y);
    }
    function dish([name, price]) {
        const out = s.out.includes(name);
        const photo = dishImage(name);
        const image = photo ? `<img src="${photo}" alt="${esc(name)}" loading="lazy" draggable="false">` : "";
        const action = out
            ? '<span class="dish__badge">нет в наличии</span>'
            : `<button class="dish__add" data-add="${esc(name)}" aria-label="Добавить ${esc(name)}">+</button>`;
        return `<div class="dish ${out ? "dish--out" : ""}"><div class="dish__img">${image}${action}</div>
      ${esc(name)}<br><b>${money(price)}</b>${s.cart[name] ? ` · ×${s.cart[name]}` : ""}</div>`;
    }
    function drawCart() {
        const card = s.method === "card";
        root.innerHTML = `<div class="screen pad"><button class="link" data-act="menu">← Меню</button><h2>Корзина</h2>
      ${Object.entries(s.cart).map(([k, v]) => `<div class="row"><span>${esc(k)}<br><small class="muted">${money(PRICES[k])}</small></span>
        <span class="qty"><button data-dec="${esc(k)}">−</button>${v}<button data-add="${esc(k)}">+</button></span></div>`).join("")}
      <div class="row"><b>Итого</b><b>${money(sum())}</b></div>
      <label for="table">Номер стола</label><input id="table" inputmode="numeric" placeholder="Например, 4" value="${esc(s.table)}"><div class="error" data-error="table"></div>
      <p class="muted">Учебный заказ · Оплата на кассе</p>
      <button class="btn" data-act="send" style="margin-top:12px">Оформить заказ</button></div>`;
    }
    const draw = () => (s.screen === "menu" ? drawMenu() : drawCart());
    const openCart = () => {
        if (!count())
            return toast("Корзина пуста. Добавьте блюда");
        s.screen = "cart";
        drawCart();
        window.scrollTo(0, 0);
    };
    async function send() {
        keep();
        if (!count())
            return toast("Корзина пуста. Добавьте блюда");
        const digits = s.card.replace(/\s/g, "");
        let bad = false;
        if (!/^\d{1,5}$/.test(s.table)) {
            mark("table", "Укажите номер стола");
            bad = true;
        }
        if (s.method === "card" && !/^\d{16}$/.test(digits)) {
            mark("card", "Введите номер карты (16 цифр)");
            bad = true;
        }
        if (bad)
            return toast("Заполните все обязательные поля");
        const gone = Object.keys(s.cart).filter(k => s.out.includes(k));
        if (gone.length)
            return soldOut(gone);
        if (!navigator.onLine)
            return offline();
        try {
            const order = await createOrder({ table: s.table, items: s.cart, pay: { method: "cash" } });
            const paid = s.method === "card";
            s.cart = {};
            s.card = "";
            s.screen = "menu";
            drawMenu();
            modal({ title: `Заказ № ${order.num} принят`, text: paid ? "Оплата прошла. Мы уже передали заказ на кухню." : "Мы уже передали его на кухню. Оплата на кассе.", primary: "Отлично", ok: true });
        }
        catch (e) {
            if (e.code === "session-expired")
                return;
            if (e.code === "out-of-stock")
                return soldOut(e.data.items || []);
            if (e.code === "network")
                return offline();
            if (e.code === "payment-failed")
                return modal({ title: "Оплата не прошла", text: "Платёж отклонён банком. Попробуйте другую карту или оплатите на кассе", primary: "Другая карта", secondary: "Оплатить на кассе",
                    onPrimary: () => { s.card = ""; drawCart(); $("#card", root)?.focus(); },
                    onSecondary: () => { s.method = "cash"; s.card = ""; drawCart(); send(); } });
            if (e.status >= 500)
                return modal({ title: "Ошибка сервера", text: "Мы уже работаем над этим. Попробуйте через несколько минут", primary: "Обновить", secondary: "Закрыть", onPrimary: send });
            modal({ title: "Не удалось оформить заказ", text: "Что-то пошло не так. Ваша корзина сохранена.", primary: "Попробовать снова", secondary: "Отмена", onPrimary: send });
        }
    }
    function soldOut(names) {
        names.forEach(k => delete s.cart[k]);
        modal({ title: "Блюдо закончилось", text: `«${names.join("», «")}» только что закончилось. Оно удалено из корзины.`, primary: "Вернуться в меню", onPrimary: () => { s.screen = "menu"; drawMenu(); } });
    }
    const offline = () => modal({ title: "Нет подключения", text: "Проверьте интернет-соединение и повторите попытку", primary: "Повторить", secondary: "Закрыть", onPrimary: send });
    async function cancel(id, num) {
        try {
            await cancelOrder(id);
        }
        catch (e) {
            if (e.code !== "session-expired")
                toast(`Заказ № ${num} не удалось отменить`);
        }
    }
    root.onclick = e => {
        const t = e.target, d = t.dataset;
        if (d.add) {
            if (s.screen === "cart")
                keep();
            s.cart[d.add] = (s.cart[d.add] || 0) + 1;
            draw();
        }
        if (d.dec) {
            keep();
            if (--s.cart[d.dec] <= 0)
                delete s.cart[d.dec];
            if (!count())
                s.screen = "menu";
            draw();
        }
        if (d.method) {
            keep();
            s.method = d.method;
            drawCart();
        }
        if (d.cancel)
            cancel(d.cancel, d.num);
        if (d.act === "cart")
            openCart();
        if (d.act === "menu") {
            keep();
            s.screen = "menu";
            drawMenu();
        }
        if (d.act === "send")
            send();
        if (d.act === "logout")
            onLogout();
    };
    const stop = [
        subscribeOrders(o => { s.orders = o; if (s.screen === "menu")
            drawMenu(); }),
        subscribeStock(o => { s.out = o; if (s.screen === "menu")
            drawMenu(); }),
        subscribeMenu(() => {
            prune();
            if (s.screen === "menu")
                return drawMenu();
            keep();
            if (count())
                drawCart();
            else {
                s.screen = "menu";
                drawMenu();
            }
        }),
    ];
    return () => { stop.forEach(f => f()); root.onclick = null; };
}
