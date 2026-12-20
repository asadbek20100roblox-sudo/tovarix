export const documents = {
  contacts: ['Huquqiy aloqa va xizmat ko‘rsatuvchi', 'Контакты и поставщик услуг', 'Legal contacts and service provider'],
  privacy: ['Maxfiylik siyosati', 'Политика конфиденциальности', 'Privacy policy'],
  terms: ['Foydalanish shartlari', 'Условия использования', 'Terms of service'],
  cookies: ['Cookie va brauzer xotirasi siyosati', 'Cookie и хранилище браузера', 'Cookies and browser storage'],
  subscription: ['Obuna va tariflar', 'Подписка и тарифы', 'Subscriptions and plans'],
  refund: ['To‘lovlar, balans va pulni qaytarish', 'Платежи, баланс и возврат', 'Payments, balance and refunds'],
  'public-offer': ['Ommaviy oferta', 'Публичная оферта', 'Public offer'],
  'acceptable-use': ['Ruxsat etilgan foydalanish', 'Допустимое использование', 'Acceptable use'],
  disclaimer: ['Mas’uliyat va AI siyosati', 'Ответственность и политика ИИ', 'Liability and AI policy'],
  'data-retention': ['Ma’lumotlarni saqlash va o‘chirish', 'Хранение и удаление данных', 'Data retention and deletion'],
  security: ['Xavfsizlik siyosati', 'Политика безопасности', 'Security policy'],
  copyright: ['Mualliflik huquqi', 'Авторское право', 'Copyright'],
  subprocessors: ['Ma’lumotlarga ishlov beruvchilar', 'Обработчики данных', 'Subprocessors'],
} as const;

export type DocumentSlug = keyof typeof documents;
export const telegram = 'https://t.me/uzPixelForge';
export const legalRevision = '1.0 · 21.12.2026';
const alias: Record<string, DocumentSlug> = {
  'ai-policy': 'disclaimer', dpa:'subprocessors', subscriptions:'subscription', refunds:'refund',
  retention:'data-retention', offer:'public-offer', ai:'disclaimer',
};

export function resolveDocument(slug: string): DocumentSlug | undefined {
  if (Object.hasOwn(documents, slug)) return slug as DocumentSlug;
  return Object.hasOwn(alias,slug) ? alias[slug] : undefined;
}
