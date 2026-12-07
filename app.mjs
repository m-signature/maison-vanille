import {analytics} from './analytics.mjs';
import {initializeBuilder} from './builder.mjs';
import {faq, gallery, galleryCategories, reviews} from './editorial.mjs';
import {settings} from './settings.mjs';
import {addCustom, cartFiles, cartTotal, clearCart, getCart, initializeShop, rowDetails} from './shop.mjs';
import {money, orderProblem, today, weightLabel} from './shared.mjs';
import {$, $$, chips, dialogClose, esc, icon, photo, setFilebox} from './ui.mjs';

const dialogGallery = $('#gallery-dialog');
const legalDialog = $('#legal-dialog');
const galleryGrid = $('#gallery-grid');
const form = $('#order-form');
const field = name => form.elements.namedItem(name);
const status = $('#form-status');
let orderMode = settings.api ? 'checking' : 'static';
const mediaPreference = matchMedia('(prefers-reduced-motion: reduce)');
let shownGallery = gallery;
let galleryIndex = 0;
let zoomed = false;
let reviewIndex = 0;
let orderFile = null;
let previousPayload = '';
let requestId = '';
const configureAnalytics = analytics(settings);
const turnstileReady = new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => window.turnstile.ready(resolve);
  script.onerror = reject;
  document.head.appendChild(script);
});
function drawGallery(category) {
  shownGallery = category === 'all' ? gallery : gallery.filter(([,id]) => id === category);
  galleryGrid.innerHTML = shownGallery.map(([file,,caption],index) => `<button type="button" class="gallery-item" data-photo="${index}" aria-label="Открыть фото: ${esc(caption)}">${photo(file+'.webp',caption,'loading="lazy" decoding="async"')}<span>${esc(caption)}</span></button>`).join('');
}

function drawLightbox(focus) {
  const [file,,caption] = shownGallery[galleryIndex];
  dialogGallery.innerHTML = `<div class="lightbox-top"><span>${galleryIndex+1} / ${shownGallery.length}</span><button class="icon-button" type="button" data-zoom aria-pressed="${zoomed}" aria-label="${zoomed?'Уменьшить':'Увеличить'}">${icon(zoomed?'minus':'plus')}</button><button type="button" class="icon-button" data-close aria-label="Закрыть галерею">${icon('close')}</button></div>
    <figure class="lightbox-photo${zoomed?' zoom':''}">${photo(file+'.webp',caption)}</figure>
    <div class="lightbox-bottom"><button type="button" class="icon-button" data-gallery-direction="-1" aria-label="Предыдущая фотография" ${shownGallery.length===1?'disabled':''}>${icon('left')}</button><p>${esc(caption)}<br>Демонстрационная фотография</p><button type="button" class="icon-button" data-gallery-direction="1" aria-label="Следующая фотография" ${shownGallery.length===1?'disabled':''}>${icon('right')}</button></div>`;
  if (focus) $(focus,dialogGallery)?.focus();
}

function slideGallery(direction) {
  if (shownGallery.length < 2) return;
  galleryIndex = (galleryIndex + direction + shownGallery.length) % shownGallery.length;
  zoomed = false;
  drawLightbox('[data-gallery-direction="'+direction+'"]');
}
chips($('#gallery-tabs'),galleryCategories,drawGallery);
galleryGrid.addEventListener('click',event => {
  const button = event.target.closest('[data-photo]');
  if (!button) return;
  galleryIndex = Number(button.dataset.photo);
  zoomed = false;
  drawLightbox();
  dialogGallery.showModal();
  $('[data-close]',dialogGallery).focus();
});
dialogGallery.addEventListener('click',event => {
  const slide = event.target.closest('[data-gallery-direction]');
  if (slide) slideGallery(Number(slide.dataset.galleryDirection));
  if (event.target.closest('[data-zoom]')) { zoomed = !zoomed; drawLightbox('[data-zoom]'); }
});
dialogGallery.addEventListener('keydown',event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (zoomed) return;
  event.preventDefault();
  slideGallery(event.key === 'ArrowLeft' ? -1 : 1);
});
drawGallery('all');

function drawReview() {
  const [name,initial,quote,file] = reviews[reviewIndex];
  $('#review-card').innerHTML = `<span class="review-stars" aria-label="5 из 5">★★★★★</span><blockquote class="review-quote">«${esc(quote)}»</blockquote>
    <div class="review-person"><span class="avatar" aria-hidden="true">${esc(initial)}</span><span><b>${esc(name)}</b><small>Демонстрационный отзыв</small></span>${photo(file+'.webp','Демонстрационное фото десерта','class="review-desert" loading="lazy"')}</div>`;
  $$('#review-dots button').forEach((button,index) => button.setAttribute('aria-pressed',String(index===reviewIndex)));
}
$('#review-dots').innerHTML = reviews.map((_,index) => '<button type="button" aria-label="Отзыв '+(index+1)+'"><span></span></button>').join('');
$$('#review-dots button').forEach((button,index) => button.addEventListener('click',() => {reviewIndex=index;drawReview();}));
$$('[data-review]').forEach(button => button.addEventListener('click',() => {
  reviewIndex = (reviewIndex+Number(button.dataset.review)+reviews.length)%reviews.length;
  drawReview();
}));
drawReview();

$('#faq-list').innerHTML = faq.map(([question,answer]) => `<details><summary>${esc(question)}${icon('plus')}</summary><p>${esc(answer)}</p></details>`).join('');
$('#delivery-details').innerHTML = settings.delivery.map(([name,description]) => `<div><dt>${esc(name)}</dt><dd>${esc(description)}</dd></div>`).join('');

function allowedURL(value, local = false) {
  if (!value) return '';
  try {
    const url = new URL(value, location.href);
    if (url.protocol === 'https:' || local && url.origin === location.origin && ['http:','https:'].includes(url.protocol)) return url.href;
  } catch { /* Ignore incomplete settings. */ }
  return '';
}
function drawContacts() {
  const links = [];
  if (settings.phone) links.push(['tel:'+settings.phone.replace(/[^+\d]/g,''),settings.phone]);
  if (settings.email) links.push(['mailto:'+settings.email,settings.email]);
  const web = [['Telegram',settings.telegram],['WhatsApp',settings.whatsapp],...settings.socials];
  web.forEach(([label,url]) => { if (allowedURL(url)) links.push([allowedURL(url),label]); });
  const lines = [settings.city,settings.address,settings.hours].filter(Boolean);
  $('#contact-details').innerHTML = links.map(([href,label]) => '<a href="'+esc(href)+'">'+esc(label)+'</a>').join('') + lines.map(line => '<p>'+esc(line)+'</p>').join('') || '<p>Контакты и часы работы появятся после подтверждения владельцем.</p>';
  const map = allowedURL(settings.mapEmbed);
  if (map) $('#contact-map').innerHTML = '<iframe src="'+esc(map)+'" title="Карта самовывоза" loading="lazy" referrerpolicy="no-referrer"></iframe>';
  const video = allowedURL(settings.video,true);
  if (video) {
    const captions = allowedURL(settings.videoCaptions,true);
    const player = document.createElement('video');
    player.className = 'kitchen-video';
    player.preload = 'none';
    player.poster = './assets/kitchen.webp';
    player.controls = true;
    player.playsInline = true;
    player.src = video;
    if (captions) {
      const track = document.createElement('track');
      Object.assign(track,{kind:'captions',srclang:'ru',label:'Русский',src:captions});
      player.append(track);
    }
    $('#kitchen-status').replaceWith(player);
  }
}
drawContacts();

document.addEventListener('click',event => {
  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog')?.close();
  if (event.target instanceof HTMLDialogElement && event.target !== dialogGallery) {
    const rect = event.target.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.target.close();
  }
  const legal = event.target.closest('[data-legal]');
  if (legal) {
    const [title,...paragraphs] = settings.legal[legal.dataset.legal];
    legalDialog.setAttribute('aria-labelledby','legal-title');
    legalDialog.innerHTML = dialogClose()+'<h2 id="legal-title">'+esc(title)+'</h2>'+paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('');
    if (legal.dataset.legal === 'privacy' && configureAnalytics) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button';
      configureAnalytics(button);
      legalDialog.append(button);
    }
    legalDialog.showModal();
  }
});

const menuToggle = $('.menu-toggle');
const mainNav = $('#main-nav');
function closeMenu() {
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded','false');
  menuToggle.setAttribute('aria-label','Открыть меню');
}
menuToggle.addEventListener('click',() => {
  if (mainNav.classList.contains('open')) { closeMenu(); return; }
  mainNav.classList.add('open');
  menuToggle.setAttribute('aria-expanded','true');
  menuToggle.setAttribute('aria-label','Закрыть меню');
});
mainNav.addEventListener('click',event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && mainNav.classList.contains('open')) { closeMenu(); menuToggle.focus(); }
});

function updateAddress() {
  const supply = field('method').value === 'Доставка';
  $('#address-row').hidden = !supply;
  field('address').required = supply;
}
function updateOrder(prefill = false) {
  const cart = getCart();
  const summary = $('#order-summary');
  const custom = [...cart].reverse().find(row => row.kind === 'custom');
  if (prefill && custom) {
    if (!field('date').value) field('date').value = custom.config.date;
    if (!form.dataset.methodSelected) field('method').value = custom.config.method;
    if (!field('flavor').value) field('flavor').value = custom.config.flavor;
    if (!field('weight').value) field('weight').value = weightLabel(custom.config.weight,true);
  }
  if (prefill && !custom && cart.length === 1) {
    const item = rowDetails(cart[0]);
    if (!field('flavor').value) field('flavor').value = item.flavor;
    if (!field('weight').value) field('weight').value = weightLabel(item.weight);
  }
  summary.innerHTML = cart.length ? `<b>В вашем заказе</b><ul>${cart.map(row => {
    const item = rowDetails(row);
    const options = [item.flavor, row.config?.style, row.config?.customColor || row.config?.palette,
      row.config?.extras.join(', '), row.config?.inscription, row.config?.date, row.config?.time, row.config?.method, row.photoName].filter(Boolean);
    return '<li>'+esc(item.name)+' · '+weightLabel(item.weight,row.kind==='custom')+' × '+row.quantity+(options.length ? '<br><small>'+esc(options.join(' · '))+'</small>' : '')+'</li>';
  }).join('')}</ul><b>Предварительно: ${money(cartTotal(field('method').value))}</b> · <button class="text-button" type="button" data-cart-open>Изменить корзину</button>`
  : '<p>Выберите десерты в <a class="text-button" href="#catalog">каталоге</a> или опишите заказ в форме.</p>';
  updateAddress();
}
field('date').min = today();
field('method').addEventListener('change',() => { form.dataset.methodSelected = '1'; updateOrder(); });
setFilebox($('#order-file'),{id:'order-upload',file:null,onChange:file => {orderFile=file;}});
if (settings.api) {
  fetch(settings.api,{signal:AbortSignal.timeout(6000)}).then(async response => {
    if (!response.ok) throw new Error();
    const {mode} = await response.json();
    orderMode = mode === 'live' ? 'live' : 'demo';
    if (orderMode === 'live') $('#order-mode').textContent = 'После отправки дождитесь подтверждения приёма заявки. Дату и детали кондитер согласует отдельно.';
  }).catch(() => {
    orderMode = 'unavailable';
    $('#order-mode').textContent = 'Сервер оформления временно недоступен. Перезагрузите страницу, чтобы проверить соединение.';
  });
}

function showStatus(message,success = false) {
  status.textContent = message;
  status.classList.toggle('success',success);
}
form.addEventListener('input',event => event.target.removeAttribute('aria-invalid'));
form.addEventListener('submit',async event => {
  event.preventDefault();
  const button = $('.order-submit',form);
  if (button.disabled) return;
  const data = Object.fromEntries(new FormData(form).entries());
  const order = {...data, rows:getCart(), consent:field('consent').checked};
  const problem = orderProblem(order);
  $$('[aria-invalid]',form).forEach(input => input.removeAttribute('aria-invalid'));
  if (problem) {
    const [name,message] = problem;
    field(name)?.setAttribute('aria-invalid','true');
    field(name)?.focus();
    showStatus(message);
    return;
  }
  if (orderMode === 'static') {
    showStatus('Проверка прошла. Это демонстрационный режим: заявка не отправлена, данные остаются в форме.',true);
    return;
  }
  if (!['live','demo'].includes(orderMode)) {
    showStatus('Дождитесь подключения к серверу или перезагрузите страницу.');
    return;
  }
  button.disabled = true;
  button.setAttribute('aria-busy','true');
  showStatus('');
  button.textContent = 'Отправляем заявку…';
  try {
    const body = new FormData();
    const files = await cartFiles(order.rows);
    if (files.length + Number(Boolean(orderFile)) > 3) throw new Error('Оставьте до трёх фотографий на один заказ. Референсы из конструктора входят в это число.');
    const signature = JSON.stringify([order,orderFile?.name,orderFile?.size,orderFile?.lastModified]);
    if (signature !== previousPayload) { previousPayload = signature; requestId = crypto.randomUUID(); }
    body.set('order',JSON.stringify({...order,requestId}));
    for (const {key,file} of files) body.append('reference:'+key,file);
    if (orderFile) body.set('photo',orderFile);
   
await Promise.race([
  turnstileReady,
  new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Защита не загрузилась')), 15000)
  )
]);

const widget = document.createElement('div');
form.appendChild(widget);
let widgetId;
let timer;

try {
  const token = await new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(
      new Error('Повторите проверку безопасности')
    ), 120000);

    widgetId = window.turnstile.render(widget, {
      sitekey: '0x4AAAAAAGkm7WdIBCxwyqBO',
      action: 'order',
      appearance: 'interaction-only',
      size: 'flexible',
      callback: resolve,
      'error-callback': () => reject(
        new Error('Ошибка проверки безопасности')
      ),
      'timeout-callback': () => reject(
        new Error('Время проверки истекло')
      )
    });
  });

  body.set('turnstile', token);
} finally {
  clearTimeout(timer);
  if (widgetId !== undefined) {
    window.turnstile.remove(widgetId);
  }
  widget.remove();
}

const response = await fetch(settings.api,{method:'POST',body,signal:AbortSignal.timeout(25000)});

    const result = await response.json();
    if (response.ok && result.ok && result.mode === 'demo') { showStatus(result.message,true); return; }
    if (!response.ok || !result.ok || typeof result.id !== 'string') throw new Error(result.message || 'Сервер не подтвердил приём заявки.');
    form.reset();
    orderFile = null;
    delete form.dataset.methodSelected;
    setFilebox($('#order-file'),{id:'order-upload',file:null,onChange:file => {orderFile=file;}});
    clearCart();
    previousPayload = '';
    showStatus('Заявка принята. Номер: '+result.id+'.',true);
  } catch (error) {
    showStatus(error.name === 'TimeoutError' ? 'Сервер не ответил вовремя. Данные сохранены в форме.' : error.message === 'Failed to fetch' ? 'Не удалось связаться с сервером. Повторите попытку позже.' : error.message);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.textContent = 'Оформить сладкий заказ';
  }
});
initializeShop(updateOrder);
initializeBuilder(addCustom);
updateOrder();

if ('IntersectionObserver' in window && !mediaPreference.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const item of entries) {
      if (!item.isIntersecting) continue;
      item.target.classList.add('visible');
      observer.unobserve(item.target);
    }
  },{rootMargin:'0px 0px 25px 0px',threshold:.05});
  document.documentElement.classList.add('observe');
  $$('.reveal').forEach(node => observer.observe(node));
}

if (!mediaPreference.matches) {
  let frame = 0;
  const heroImage = $('.hero-frame img');
  window.addEventListener('scroll',() => {
    if (frame || window.scrollY > 750 || mediaPreference.matches) return;
    frame = requestAnimationFrame(() => {
      heroImage.parentNode.style.setProperty('--parallax',Math.min(14,-22+window.scrollY*.071)+'px');
      frame=0;
    });
  },{passive:true});
}
