import {categories, products} from './catalog.mjs';
import {cakePrice, productPrice, prices, weights as cakeWeights} from './prices.mjs';
import {money, weightLabel} from './shared.mjs';
import {$, $$, chips, dialogClose, esc, focusAfterRerender, formattedDate, icon, photo, toast} from './ui.mjs';

const storageKey = 'maison-vanille-cart-v1';
const getProduct = id => products.find(product => product.id === id);
const productDialog = $('#product-dialog');
const cartDialog = $('#cart-dialog');
const cartContent = $('#cart-content');
const cartBottom = $('#cart-bottom');
const keygen = () => crypto.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2));
const references = new Map();
let orderRefresh = () => {};
let cart = readCart();

function readCart() {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(rows)) return [];
    return rows.filter(row => row && typeof row.key === 'string' && Number.isInteger(row.quantity) && row.quantity > 0 && row.quantity <= 99
      && (row.kind === 'custom' ? row.config && cakeWeights.includes(row.config.weight) && Object.hasOwn(prices.flavors,row.config.flavor)
        && Array.isArray(row.config.extras) : getProduct(row.id)?.weights.includes(row.weight)));
  } catch { return []; }
}

function fileStore(mode, handler) {
  return new Promise(resolve => {
    if (!globalThis.indexedDB) { resolve(undefined); return; }
    const request = indexedDB.open('maison-vanille-references',1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onerror = request.onblocked = () => resolve(undefined);
    request.onsuccess = () => {
      const db = request.result;
      let operation;
      try {
        const tx = db.transaction('photos',mode);
        operation = handler(tx.objectStore('photos'));
        tx.oncomplete = () => { db.close(); resolve(operation.result); };
        tx.onerror = tx.onabort = () => { db.close(); resolve(undefined); };
      } catch { db.close(); resolve(undefined); }
    };
  });
}

export async function cartFiles(rows = cart) {
  const items = rows.filter(row => row.kind === 'custom' && row.photoName);
  const files = await Promise.all(items.map(async row => ({
    key:row.key,
    file:references.get(row.key) ?? await fileStore('readonly', store => store.get(row.key)),
  })));
  return files.filter(item => item.file);
}

export function rowDetails(row) {
  if (row.kind === 'product') {
    const product = getProduct(row.id);
    return {name:product.name, image:product.image, weight:row.weight, flavor:product.flavor, unit:productPrice(product,row.weight)};
  }
  return {
    name:'Торт по вашему дизайну', image:row.image || 'vanilla.webp',
    weight:row.config.weight, flavor:row.config.flavor, unit:cakePrice(row.config,false),
  };
}
export const getCart = () => cart;
const subtotal = () => cart.reduce((sum,row) => sum + rowDetails(row).unit * row.quantity, 0);
export const cartTotal = (method = '') => subtotal() + ((method || (cart.some(row => row.config?.method === 'Доставка') ? 'Доставка' : 'Самовывоз')) === 'Доставка' ? prices.delivery ?? 0 : 0);

function saveCart({bump = false, prefill = false} = {}) {
  try { localStorage.setItem(storageKey,JSON.stringify(cart)); } catch { /* Continue in memory. */ }
  renderCart(bump);
  orderRefresh(prefill);
}

function addProduct(id, weight, goToOrder) {
  const match = cart.find(row => row.kind === 'product' && row.id === id && row.weight === weight && row.quantity < 99);
  if (match) match.quantity++;
  else cart.push({key:keygen(),kind:'product',id,weight,quantity:1});
  saveCart({bump:true,prefill:goToOrder});
  toast('Десерт добавлен в корзину');
  if (goToOrder) openCart();
}

export function addCustom(config, file, image) {
  const key = keygen();
  cart.push({key,kind:'custom',config:{...config,extras:[...config.extras]},quantity:1,photoName:file?.name ?? '',image});
  if (file) {
    references.set(key,file);
    void fileStore('readwrite', store => store.put(file,key));
  }
  saveCart({bump:true,prefill:true});
  toast('Ваш торт добавлен в корзину');
  openCart();
}

export function clearCart() {
  for (const row of cart) {
    if (!row.photoName) continue;
    references.delete(row.key);
    void fileStore('readwrite',store => store.delete(row.key));
  }
  cart = [];
  saveCart();
}

function renderCart(bump) {
  const count = cart.reduce((sum,row) => sum + row.quantity, 0);
  $$('[data-count]').forEach(node => {
    node.textContent = count > 99 ? '99+' : count;
    if (!bump) return;
    node.classList.remove('bump');
    requestAnimationFrame(() => node.classList.add('bump'));
  });
  $$('[data-cart-open]').forEach(button => button.setAttribute('aria-label','Корзина, товаров: '+count));
  if (!cart.length) {
    cartContent.innerHTML = '<div class="empty"><p>Корзина пока пуста.</p><a class="text-button" href="#catalog" data-close>Выбрать десерт</a></div>';
    cartBottom.replaceChildren();
    return;
  }
  cartContent.innerHTML = cart.map(row => {
    const item = rowDetails(row);
    const config = row.config;
    const weights = config ? cakeWeights : getProduct(row.id).weights;
    const options = config ? [config.occasion, config.style, config.customColor || config.palette, ...config.extras, config.inscription, config.date ? formattedDate(config.date) : '', config.time, config.method].filter(Boolean) : [];
    const key = esc(row.key);
    return `<article class="cart-item">${photo(item.image,item.name,'loading="lazy"')}<div><h3>${esc(item.name)}</h3>
      ${item.flavor ? '<p>Начинка: '+esc(item.flavor)+'</p>' : ''}
      ${options.length ? '<p>'+esc(options.join(' · '))+'</p>' : ''}
      ${row.photoName ? '<p>Референс: '+esc(row.photoName)+'</p>' : ''}
      <label class="sr" for="weight-${key}">Вес: ${esc(item.name)}</label><select id="weight-${key}" class="dialog-select" data-weight="${key}" data-focus="${key}-weight">${weights.map(w => '<option value="'+w+'"'+(w===item.weight?' selected':'')+'>'+weightLabel(w,Boolean(config))+'</option>').join('')}</select>
      <div class="cart-item-controls">
        <button class="icon-button" type="button" data-row="${key}" data-op="minus" data-focus="${key}-minus" aria-label="Уменьшить количество: ${esc(item.name)}" ${row.quantity===1?'disabled':''}>${icon('minus')}</button>
        <strong>${row.quantity}</strong>
        <button class="icon-button" type="button" data-row="${key}" data-op="plus" data-focus="${key}-plus" aria-label="Увеличить количество: ${esc(item.name)}" ${row.quantity===99?'disabled':''}>${icon('plus')}</button>
        <b>${money(item.unit*row.quantity)}</b>
        <button class="text-button" type="button" data-row="${key}" data-op="delete" aria-label="Удалить: ${esc(item.name)}">Удалить</button>
      </div></div></article>`;
  }).join('');
  const hasDelivery = cart.some(row => row.config?.method === 'Доставка');
  cartBottom.innerHTML = `<div class="estimate"><span>Предварительный итог</span><strong>${money(cartTotal())}</strong></div>
    <p class="price-note">${hasDelivery ? prices.delivery === null ? 'Стоимость доставки уточняется.' : 'Доставка включена один раз.' : 'Окончательную стоимость согласуем отдельно.'}</p>
    <a class="button" href="#order" id="checkout-link">Перейти к оформлению</a>`;
}

export function openCart() {
  if (productDialog.open) productDialog.close();
  if (!cartDialog.open) cartDialog.showModal();
}

const productState = {category:'all', limit:6};
const search = $('#catalog-search');
const sort = $('#catalog-sort');
const grid = $('#products');
const more = $('#catalog-more');

function normalize(value) {
  return value.toLowerCase().replaceAll('ё','е').trim();
}

function drawProducts() {
  const query = normalize(search.value);
  const match = products.filter(product => (productState.category === 'all' || product.category === productState.category)
    && normalize([product.name,product.description,product.ingredients,categories[product.category]].join(' ')).includes(query));
  if (sort.value !== 'featured') match.sort((a,b) => sort.value === 'asc' ? a.price-b.price : b.price-a.price);
  const show = match.slice(0,productState.limit);
  grid.innerHTML = show.length ? show.map(product => `<article class="product">
    <button class="product-image" type="button" data-detail="${product.id}" aria-label="Подробнее: ${esc(product.name)}">${photo(product.image,product.name,'loading="lazy" decoding="async"')}</button>
    <div class="product-meta"><span class="product-type">${esc(categories[product.category])}</span><h3>${esc(product.name)}</h3><p class="product-description">${esc(product.description)}</p>
    <div class="product-specs"><span><b>Состав:</b> ${esc(product.ingredients)}</span><span><b>Аллергены:</b> ${esc(product.allergens)}</span></div>
    <div class="product-price"><span>${product.weights.length > 1 ? 'от ' : ''}${money(product.price)}</span><small>${weightLabel(product.weights[0])}</small></div>
    <div class="product-actions"><button class="text-button" type="button" data-detail="${product.id}">Подробнее</button><button class="button" type="button" data-add="${product.id}">${icon('bag')}В корзину</button><button class="text-button product-quick" type="button" data-quick="${product.id}">Хочу этот десерт</button></div></div></article>`).join('')
    : '<p class="empty">Десерты не найдены. Попробуйте изменить запрос или выбрать другую категорию.</p>';
  more.hidden = show.length >= match.length;
  $('#catalog-status').textContent = 'Найдено: '+match.length+'. Показано: '+show.length+'.';
}

function showProduct(id, focusWeight) {
  const product = getProduct(id);
  productDialog.setAttribute('aria-labelledby','product-title');
  productDialog.innerHTML = `${dialogClose()}<article class="dialog-product">${photo(product.image,product.name)}<div class="dialog-copy">
    <span class="product-type">${esc(categories[product.category])}</span><h2 id="product-title">${esc(product.name)}</h2>
    <p>${esc(product.description)}</p><p><b>Состав:</b> ${esc(product.ingredients)}</p><p><b>Аллергены:</b> ${esc(product.allergens)}</p>
    <p class="demo-note">Демонстрационные характеристики и фотографии.</p>
    <label>Вес<select id="product-weight" class="dialog-select">${product.weights.map(weight => '<option value="'+weight+'">'+weightLabel(weight)+'</option>').join('')}</select></label>
    <div class="estimate"><span>Предварительная цена</span><strong id="detail-price" aria-live="polite">${money(product.price)}</strong></div>
    <div class="product-actions"><button class="button" type="button" data-detail-add>${icon('bag')}В корзину</button><button class="text-button" type="button" data-detail-quick>Хочу этот десерт</button></div>
    </div></article>`;
  const weight = $('#product-weight',productDialog);
  weight.addEventListener('change', () => $('#detail-price',productDialog).textContent = money(productPrice(product,Number(weight.value))));
  $('[data-detail-add]',productDialog).addEventListener('click', () => addProduct(product.id,Number(weight.value),false));
  $('[data-detail-quick]',productDialog).addEventListener('click', () => addProduct(product.id,Number(weight.value),true));
  productDialog.showModal();
  if (focusWeight) weight.focus();
}

export function initializeShop(onChange) {
  orderRefresh = onChange;
  chips($('#catalog-tabs'),categories,id => {
    productState.category = id; productState.limit = 6; drawProducts();
  });
  const redraw = () => { productState.limit = 6; drawProducts(); };
  search.addEventListener('input',redraw);
  sort.addEventListener('change',redraw);
  more.addEventListener('click', () => {
    const oldLimit = productState.limit;
    productState.limit += 6;
    drawProducts();
    $('.product:nth-child('+(oldLimit+1)+') .product-image',grid)?.focus({preventScroll:true});
  });
  grid.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.detail) showProduct(button.dataset.detail,false);
    if (button.dataset.quick) showProduct(button.dataset.quick,true);
    if (button.dataset.add) {
      const product = getProduct(button.dataset.add);
      addProduct(product.id,product.weights[0],false);
    }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-cart-open]')) openCart();
    if (event.target.closest('#checkout-link')) { cartDialog.close(); orderRefresh(true); }
  });
  cartContent.addEventListener('click', event => {
    const button = event.target.closest('[data-row]');
    if (!button) return;
    const row = cart.find(item => item.key === button.dataset.row);
    const {op, focus} = button.dataset;
    if (op === 'delete') {
      cart = cart.filter(item => item !== row);
      if (row.photoName) {
        references.delete(row.key);
        void fileStore('readwrite',store => store.delete(row.key));
      }
    } else row.quantity = Math.min(99,Math.max(1,row.quantity + (op === 'plus' ? 1 : -1)));
    saveCart();
    if (op === 'delete' && !cart.length) $('[data-close]',cartDialog).focus();
    else focusAfterRerender(cartContent,'[data-focus]',focus);
  });
  cartContent.addEventListener('change', event => {
    const select = event.target.closest('[data-weight]');
    if (!select) return;
    const row = cart.find(item => item.key === select.dataset.weight);
    if (row.kind === 'custom') row.config.weight = Number(select.value);
    else row.weight = Number(select.value);
    saveCart();
    focusAfterRerender(cartContent,'[data-focus]',select.dataset.focus);
  });
  drawProducts();
  renderCart();
}
