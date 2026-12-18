export const STATUS = { new: "Новый", cooking: "Готовится", ready: "Готов", done: "Выдан" };
export const NEXT_STATUS = { new: "cooking", cooking: "ready", ready: "done" };
export const MENU = [];
export const PRICES = {};
export async function loadMenu() {
    const res = await fetch("/api/menu");
    if (!res.ok)
        throw new Error("menu");
    const menu = (await res.json()).filter(c => c.items.length);
    MENU.splice(0, MENU.length, ...menu);
    Object.keys(PRICES).forEach(k => delete PRICES[k]);
    menu.flatMap(c => c.items).forEach(([name, price]) => (PRICES[name] = price));
}
