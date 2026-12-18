const KEY = "kafe_session";
export const session = {
    get() { try {
        return JSON.parse(sessionStorage.getItem(KEY));
    }
    catch {
        return null;
    } },
    set(v) { sessionStorage.setItem(KEY, JSON.stringify(v)); },
    clear() { sessionStorage.removeItem(KEY); },
};
import { modal } from "./ui.js";
let expiredShown = false;
export class ApiError extends Error {
    constructor(code, status, data = {}) { super(code); this.code = code; this.status = status; this.data = data; }
}
export async function api(path, { method = "GET", body } = {}) {
    const s = session.get();
    let res;
    try {
        res = await fetch("/api" + path, {
            method,
            headers: { "Content-Type": "application/json", ...(s ? { Authorization: "Bearer " + s.token } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        });
    }
    catch {
        throw new ApiError("network", 0);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        if (res.status === 401 && s) {
            session.clear();
            if (!expiredShown) {
                expiredShown = true;
                modal({ title: "Сессия истекла", text: "Войдите снова, чтобы продолжить", primary: "Войти", onPrimary: () => location.reload() });
            }
            throw new ApiError("session-expired", 401);
        }
        throw new ApiError(data.error || "server", res.status, data);
    }
    return data;
}
