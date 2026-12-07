// Демонстрационные тарифы в рублях. Доставка с неизвестным тарифом исключается из суммы.
export const prices = {
  flavors: {
    'Ваниль и клубника': 2600, 'Шоколад и малина': 2900, 'Фисташка и малина': 3300,
    'Медовая': 2400, 'Солёная карамель': 2950, 'Ягодная': 2750, 'Чизкейк': 2700,
  },
  styles: {
    'Французский минимализм': 0, 'Нежное цветочное': 600, 'Ягодное': 500,
    'Винтажное': 850, 'Детское': 950, 'Свадебное': 1800, 'Шоколадное': 650, 'Индивидуальный дизайн': 1200,
  },
  extras: {'Надпись': 250, 'Свечи': 160, 'Топпер': 350, 'Подарочная упаковка': 380, 'Дополнительный декор': 520},
  delivery: null,
};

export const weights = [.5, 1, 1.5, 2, 3, 4, 5];
export const occasions = ['День рождения','Детский праздник','Свадьба','Юбилей','Романтический вечер','Семейный праздник','Корпоративное мероприятие','Другой повод'];
export const palettes = {'Кремовая':'#f3e4c8','Розовая':'#e7b6bc','Белая':'#fffdf8','Шалфейная':'#a4ae98','Шоколадная':'#765040','Лавандовая':'#c7b9d5','Собственный цвет':'#d4a574'};
export const slots = ['10:00–12:00','12:00–14:00','14:00–16:00','16:00–18:00','18:00–20:00'];
export const methods = ['Самовывоз','Доставка'];
export const channels = ['Телефон','Telegram','WhatsApp','Электронная почта'];
export const styleImages = {
  'Французский минимализм':'vanilla.webp','Нежное цветочное':'wedding.webp','Ягодное':'cheesecake.webp',
  'Винтажное':'vanilla.webp','Детское':'kids.webp','Свадебное':'wedding.webp','Шоколадное':'chocolate.webp',
};
export function cakePrice(config, includeDelivery = true) {
  const base = (prices.flavors[config.flavor] ?? 0) * (Number(config.weight) || 0);
  const decorations = (config.extras ?? []).reduce((sum, extra) => sum + (prices.extras[extra] ?? 0), 0);
  const delivery = includeDelivery && config.method === 'Доставка' ? prices.delivery ?? 0 : 0;
  return Math.round(base + (prices.styles[config.style] ?? 0) + decorations + delivery);
}
export function productPrice(product, weight) {
  return Math.round(product.price * weight / product.weights[0]);
}
