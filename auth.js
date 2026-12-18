import { $, $$, modal } from "../ui.js";
import { guest, validate, register, login, staffLogin } from "../auth.js";
export function renderAuth(root, { onClient, onAdmin }) {
    const state = { tab: "login", staff: false };
    const field = (id, label, type = "text", placeholder = "") => `<label for="${id}">${label}</label><input id="${id}" type="${type}" placeholder="${placeholder}"><div class="error" data-error="${id}"></div>`;
    function draw() {
        const reg = state.tab === "register";
        root.innerHTML = `<div class="screen pad"><div style="height:30px"></div><h1>KAFe</h1>
      <p class="center muted" style="font-size:12px">${state.staff ? "Вход для сотрудников" : "Демо кафе · Заказы учебные"}</p>
      ${state.staff ? `${field("pin", "PIN-код", "password", "Введите PIN")}
        <button class="btn" data-submit style="margin-top:14px">Войти</button>
        <p class="center"><button class="link" data-staff="off">← Для клиентов</button></p>` : `
        <button class="btn" data-guest style="margin:8px 0 20px">Открыть меню без регистрации</button><div class="tabs"><button data-tab="login" class="${reg ? "" : "active"}">Вход</button><button data-tab="register" class="${reg ? "active" : ""}">Регистрация</button></div>
        ${field("email", "Email", "email", "name@mail.com")}
        ${field("password", "Пароль", "password", "Минимум 6 символов")}
        ${reg ? field("password2", "Повторите пароль", "password", "Ещё раз пароль") : ""}
        <button class="btn" data-submit style="margin-top:14px">${reg ? "Создать аккаунт" : "Войти"}</button>
        <p class="center"><button class="link" data-staff="on">Для сотрудников</button></p>`}
    </div>`;
    }
    const showErrors = errors => {
        $$("input", root).forEach(i => i.classList.toggle("invalid", i.id in errors));
        $$("[data-error]", root).forEach(e => (e.textContent = errors[e.dataset.error] || ""));
    };
    const values = () => Object.fromEntries($$("input", root).map(i => [i.id, i.value.trim()]));
    const offline = () => modal({ title: "Нет подключения", text: "Не удаётся связаться с сервером. Проверьте соединение и повторите попытку", primary: "Закрыть" });
    async function submit() {
        const v = values();
        if (state.staff) {
            try {
                await staffLogin(v.pin);
                onAdmin();
            }
            catch (e) {
                e.code === "network" ? offline() : showErrors({ pin: "Неверный PIN-код" });
            }
            return;
        }
        const mode = state.tab;
        const errors = validate(v, mode);
        showErrors(errors);
        if (Object.keys(errors).length)
            return;
        try {
            onClient(mode === "register" ? await register(v) : await login(v));
        }
        catch (e) {
            if (e.code === "network")
                offline();
            else if (e.code === "email-taken")
                modal({ title: "Email уже зарегистрирован", text: "Войдите или используйте другой адрес", primary: "Войти", secondary: "Изменить email", onPrimary: () => { state.tab = "login"; draw(); } });
            else
                modal({ title: "Неверный email или пароль", text: "Проверьте введённые данные и попробуйте ещё раз", primary: "Повторить", secondary: "Закрыть" });
        }
    }
    root.onclick = e => {
        const t = e.target;
        if (t.matches("[data-guest]")) {
            t.disabled = true;
            guest().then(onClient).catch(() => { t.disabled=false; offline(); });
            return;
        }
        if (t.dataset.tab) {
            state.tab = t.dataset.tab;
            draw();
        }
        if (t.dataset.staff) {
            state.staff = t.dataset.staff === "on";
            draw();
        }
        if (t.matches("[data-submit]"))
            submit();
    };
    draw();
    return () => { root.onclick = null; };
}
