import { COGNI_API_URL } from "./globals";
import axios from "axios"
export const API_URL = "https://localhost:7055";


const api = axios.create({
    baseURL: COGNI_API_URL,
    withCredentials: true,
});

export const createUser = async (user) => {
    return await api.post("/User/CreateUser", user);
}

export const loginUser = async (user) => {
    return await api.post("/User/LoginByEmail", user);
}

export const checkUser = async (email) => {
    return await api.get("/User/ChekUser", { params: { login: email } });
}

export const revokeRefreshToken = (refreshToken) =>
    api.post("/Token/Logout", undefined, {
        headers: { "Refresh-Token": refreshToken },
        timeout: 5000,
    });

//Валидация
export const isFormValid = (user, passwordRepeat) => {
    var reply = {status: true, name: false, surname: false, email: false, password: false, passwordRepeat: false};

    if (!validateName(user?.name)) {
        reply.name = true;
        reply.status = false;
    }
    if (!validateSurname(user?.surname)) {
        reply.surname = true;
        reply.status = false;
    }
    if (!validateEmail(user?.email)) {
        reply.email = true;
        reply.status = false;
    }
    if (!validatePassword(user?.password)) {
        reply.password = true;
        reply.status = false;
    }
    if (!validatePasswordRepeat(user?.password, passwordRepeat)) {
        reply.passwordRepeat = true;
        reply.status = false;
    }
    return reply;
};

export const isFormMbtiValid = (user) => {
    var reply = {status: true, mbti: false};
    if (!validateMBTI(user?.mbtiType)) {
        reply.mbti = true;
        reply.status = false;
    }
    return reply;
};



//Валидация имени
const validateName = (name) => {
    var re = /^[\u0400-\u04FF]+$/;
    return re.test(name);
};

//Валидация Фамилии
const validateSurname = (surname) => {
    var re = /^[\u0400-\u04FF]+$/;
    return re.test(surname);
};

//Валидация email
const validateEmail = (email) => {
    return email.match(
      /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
    );
};

//Валидация password
const validatePassword = (password) => {
    var re = /^(?=.*\d)(?=.*[!@#$%^&*])(?=.*[a-zA-Z]).{8,}$/;
    return re.test(password);
};

//Проверка повтора пароля
const validatePasswordRepeat = (password, passwordRepeat) => {
    return password == passwordRepeat && !!passwordRepeat.length;
};

//Проверка mbti
const validateMBTI = (mbti) => {
    var re = /^[A-Z]+$/;
    return re.test(mbti) && mbti.length == 4 ;
};
