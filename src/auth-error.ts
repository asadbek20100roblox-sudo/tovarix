import type { Language } from './labels';
const text = {
 uz: ['Email yoki parol noto‘g‘ri.','Avval emailingizni tasdiqlang.','Juda ko‘p urinish. Birozdan so‘ng qayta urinib ko‘ring.','Havola eskirgan yoki yaroqsiz. Yangi havola so‘rang.','Parol xavfsizlik talablariga mos emas. Kamida 8 ta belgidan foydalaning.','Hozir ro‘yxatdan o‘tish yopiq.','So‘rov bajarilmadi. Internetni tekshirib, qayta urinib ko‘ring.'],
 ru: ['Неверный email или пароль.','Сначала подтвердите email.','Слишком много попыток. Повторите позже.','Ссылка истекла или недействительна. Запросите новую.','Пароль не соответствует требованиям безопасности. Используйте не менее 8 символов.','Регистрация сейчас закрыта.','Не удалось выполнить запрос. Проверьте интернет и повторите.'],
 en: ['Invalid email or password.','Confirm your email first.','Too many attempts. Please try again later.','The link expired or is invalid. Request a new link.','The password does not meet security requirements. Use at least 8 characters.','Registration is currently closed.','Request failed. Check your connection and retry.'],
} as const;
export function authError(error: {code?:string;status?:number}, lang: Language): string {
 const code=error.code ?? '';
 const index=code==='invalid_credentials'?0:code==='email_not_confirmed'?1:
  error.status===429 || code.includes('rate_limit')?2:
  ['otp_expired','flow_state_expired','flow_state_not_found','bad_code_verifier'].includes(code)?3:
  ['weak_password','same_password'].includes(code)?4:
  ['signup_disabled','email_provider_disabled'].includes(code)?5:6;
 return text[lang][index];
}
