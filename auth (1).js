import { api, session } from "./api.js";
export function validate({ name, phone, email, password, password2 }, mode) {
    const errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email))
        errors.email = "Введите корректный email";
    if (password.length < 6)
        errors.password = "Минимум 6 символов";
    if (mode === "register" && password2 !== password)
        errors.password2 = "Пароли не совпадают";
    return errors;
}
async function enter(path, body) {
    const result = await api(path, { method: "POST", body });
    session.set(result);
    return result.user;
}
export const register = ({ name, phone, email, password }) => enter("/register", { name, phone, email, password });
export const login = ({ email, password }) => enter("/login", { email, password });
export const staffLogin = pin => enter("/staff-login", { pin });
export const currentSession = () => session.get();
export const logout = () => session.clear();

export const guest = () => enter("/guest", {});
