import {channels, methods} from './prices.mjs';

export const maxFile = 5 * 1024 * 1024;
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const phonePattern = /^\+?[\d\s().-]+$/;
const rubles = new Intl.NumberFormat('ru-RU', {style:'currency', currency:'RUB', maximumFractionDigits:0});
export const money = amount => rubles.format(amount);
export const weightLabel = (weight, open = false) => open && weight === 5 ? '5 кг и больше' : Number(weight).toLocaleString('ru-RU') + ' кг';

export function today() {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Moscow'}).format(new Date());
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') || value < today()) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === value;
}

export function fileProblem(file) {
  if (!file || !file.size) return 'Выберите изображение.';
  if (!imageTypes.includes(file.type)) return 'Подходит изображение JPG, PNG или WebP.';
  if (file.size > maxFile) return 'Файл должен быть не больше 5 МБ.';
  return '';
}

export function orderProblem(order) {
  if (typeof order.name !== 'string' || order.name.trim().length < 2 || order.name.length > 80) return ['name','Укажите имя от 2 до 80 символов.'];
  const digits = typeof order.phone === 'string' ? order.phone.replace(/\D/g,'').length : 0;
  if (digits < 10 || digits > 15 || order.phone.length > 30 || !phonePattern.test(order.phone)) return ['phone','Введите телефон с 10–15 цифрами.'];
  if (order.email && (typeof order.email !== 'string' || order.email.length > 150 || !emailPattern.test(order.email))) return ['email','Укажите корректную электронную почту.'];
  if (!channels.includes(order.channel)) return ['channel','Выберите способ связи.'];
  if (order.channel === 'Электронная почта' && !order.email) return ['email','Укажите почту, чтобы кондитер мог ответить.'];
  if (!order.rows?.length && !order.items?.trim()) return ['items','Выберите изделия в каталоге или укажите их вручную.'];
  if (!validDate(order.date)) return ['date','Выберите сегодняшнюю или более позднюю дату.'];
  if (!methods.includes(order.method)) return ['method','Выберите доставку или самовывоз.'];
  if (order.method === 'Доставка' && !order.address?.trim()) return ['address','Укажите адрес доставки.'];
  if (order.consent !== true) return ['consent','Подтвердите согласие на обработку данных.'];
  return null;
}
