import {cakePrice, methods, occasions, palettes, prices, slots, styleImages, weights} from './prices.mjs';
import {money, today, validDate, weightLabel} from './shared.mjs';
import {$, esc, formattedDate, icon, photo, setFilebox} from './ui.mjs';

const labels = ['Повод','Начинка','Вес','Оформление','Палитра','Дополнения','Фотография','Получение'];
const titles = ['Для какого повода торт?','Выберите любимую начинку','Какой вес вам подойдёт?','Выберите оформление','Какие цвета вам нравятся?','Добавьте детали','Поделитесь фотографией','Когда вы хотите получить торт?'];
const keys = ['occasion','flavor','weight','style','palette','extras'];
const choices = [occasions,Object.keys(prices.flavors),weights,Object.keys(prices.styles),Object.keys(palettes),Object.keys(prices.extras)];
const state = {step:0, config:{occasion:'',flavor:'',weight:0,style:'',palette:'',customColor:'',extras:[],inscription:'',date:'',time:'',method:'Самовывоз'}, file:null};
const main = $('#builder-main');
const aside = $('#builder-aside');
const designImage = () => styleImages[state.config.style] || 'vanilla.webp';

function radioOptions(entries, name) {
  const {config} = state;
  return entries.map(value => {
    const selected = config[name] === value || name === 'extras' && config.extras.includes(value);
    const label = name === 'weight' ? weightLabel(value,true) : value;
    const extra = name === 'flavor' ? ' · '+money(prices.flavors[value])+'/кг' : name === 'style' ? prices.styles[value] && ' · +'+money(prices.styles[value]) : name === 'extras' ? ' · +'+money(prices.extras[value]) : '';
    return `<label class="builder-choice"><input type="${name==='extras'?'checkbox':'radio'}" name="${name}" value="${esc(value)}" ${selected?'checked':''}>
      ${name==='palette'?'<i aria-hidden="true" style="--swatch:'+palettes[value]+'"></i>':''}<span>${esc(label)}${extra || ''}</span></label>`;
  }).join('');
}

function slotOptions(entries, value, placeholder = '') {
  return (placeholder ? '<option value="">'+placeholder+'</option>' : '') + entries.map(entry =>
    '<option'+(value===entry?' selected':'')+'>'+esc(entry)+'</option>').join('');
}

function bodyForStep() {
  const {step,config} = state;
  if (step < 6) {
    const options = `<div class="builder-choices" role="group" aria-labelledby="step-title">${radioOptions(choices[step],keys[step])}</div>`;
    if (step === 4) return options + `<div class="form-grid builder-fields" id="custom-color" ${config.palette==='Собственный цвет'?'':'hidden'}><label class="wide">Опишите свой цвет<input name="customColor" maxlength="60" value="${esc(config.customColor)}" placeholder="Например, нежно-персиковый"></label></div>`;
    if (step === 5) return options + `<div class="form-grid builder-fields" id="inscription" ${config.extras.includes('Надпись')?'':'hidden'}><label class="wide">Текст надписи<input name="inscription" maxlength="80" value="${esc(config.inscription)}" placeholder="Например, «С днём рождения!»"></label></div>`;
    return options;
  }
  if (step === 6) return '<p class="price-note">По желанию добавьте пример оформления.</p><div id="builder-file"></div>';
  return `<div class="form-grid"><label>Дата<input type="date" name="date" min="${today()}" value="${esc(config.date)}"></label>
    <label>Время<select name="time">${slotOptions(slots,config.time,'Выберите интервал')}</select></label>
    <label class="wide">Способ получения<select name="method">${slotOptions(methods,config.method)}</select></label></div>
    <p class="price-note builder-fields">Дата и время предварительные. Доступность подтвердим при согласовании.</p>`;
}

function drawAside() {
  const {config,file} = state;
  const rows = [['Повод',config.occasion],['Начинка',config.flavor],['Вес',config.weight ? weightLabel(config.weight,true) : ''],['Оформление',config.style],
    ['Палитра',config.palette === 'Собственный цвет' ? config.customColor || config.palette : config.palette],['Дополнения',config.extras.join(', ')],
    ['Надпись',config.extras.includes('Надпись') ? config.inscription : ''],['Референс',file?.name],['Дата',config.date && validDate(config.date) ? formattedDate(config.date) : ''],['Время',config.time],['Получение',config.method]];
  const chosen = rows.filter(([,value]) => value);
  const total = cakePrice(config);
  const amount = config.flavor && config.weight ? money(total) : '—';
  const current = $('strong',aside)?.textContent;
  aside.innerHTML = `<h3>Ваш торт</h3><figure>${photo(designImage(),'Пример оформления торта','loading="lazy"')}<figcaption>Пример оформления</figcaption></figure>
    <dl>${chosen.map(([name,value]) => '<div><dt>'+name+'</dt><dd>'+esc(value)+'</dd></div>').join('')}</dl>
    <div class="estimate"><span>Предварительная стоимость</span><strong>${amount}</strong></div>
    <p class="price-note">Стоимость предварительная. Окончательную цену согласуем с вами после обсуждения деталей.</p>
    ${config.method === 'Доставка' && prices.delivery === null ? '<p class="price-note">Тариф доставки уточняется.</p>' : ''}`;
  if (current && current !== amount && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('strong',aside).animate([{opacity:.5, transform:'translateY(3px)'},{opacity:1, transform:'translateY(0)'}],{duration:190});
  }
  if (current !== amount) $('#builder-announcement').textContent = amount === '—' ? '' : 'Предварительная стоимость: '+amount;
}

function drawStep(focus = false) {
  const {step,file} = state;
  main.innerHTML = `<div class="progress-label"><span>Шаг ${step+1} из 8</span><span>${labels[step]}</span></div>
    <div class="progress-track" role="progressbar" aria-label="Шаг конструктора" aria-valuemin="1" aria-valuemax="8" aria-valuenow="${step+1}"><span style="width:${(step+1)*12.5}%"></span></div>
    <div class="builder-panel"><h3 id="step-title" tabindex="-1">${titles[step]}</h3>${bodyForStep()}<p class="builder-error" id="builder-error" role="alert"></p>
    <div class="builder-actions">${step>0?'<button type="button" class="button outline" data-step="-1">Назад</button>':'<span></span>'}<button type="button" class="button" data-step="1">${step===7?'Заказать мой торт':'Продолжить'}</button></div></div>`;
  if (step === 6) setFilebox($('#builder-file'),{id:'builder-upload', file, label:'Загрузить фото', onChange: current => {state.file = current; drawAside();}});
  if (focus) $('#step-title').focus({preventScroll:true});
}

function stepProblem() {
  const {step,config} = state;
  if (step < 5 && !config[keys[step]]) return 'Выберите один из вариантов.';
  if (step === 4 && config.palette === 'Собственный цвет' && !config.customColor.trim()) return 'Опишите свой цвет.';
  if (step === 5 && config.extras.includes('Надпись') && !config.inscription.trim()) return 'Введите текст надписи.';
  if (step === 7 && !validDate(config.date)) return 'Выберите сегодняшнюю или более позднюю дату.';
  if (step === 7 && !config.time) return 'Выберите время получения.';
  return '';
}

export function initializeBuilder(onSubmit) {
  const announcer = document.createElement('p');
  announcer.id = 'builder-announcement';
  announcer.className = 'sr';
  announcer.setAttribute('role','status');
  aside.after(announcer);
  drawStep();
  drawAside();
  main.addEventListener('input', event => {
    const input = event.target;
    const {name,value,checked} = input;
    if (!Object.hasOwn(state.config,name)) return;
    const {config} = state;
    if (name === 'extras') {
      config.extras = checked ? [...config.extras,value] : config.extras.filter(extra => extra!==value);
      $('#inscription').hidden = !config.extras.includes('Надпись');
    } else {
      config[name] = name === 'weight' ? Number(value) : value;
      if (name === 'palette') $('#custom-color').hidden = value !== 'Собственный цвет';
    }
    $('#builder-error').textContent = '';
    drawAside();
  });
  main.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    const direction = Number(button.dataset.step);
    const problem = direction === 1 ? stepProblem() : '';
    if (problem) { $('#builder-error').textContent = problem; return; }
    if (direction === 1 && state.step === 7) {
      const {config,file} = state;
      const output = {...config, customColor:config.palette === 'Собственный цвет' ? config.customColor.trim() : '', inscription:config.extras.includes('Надпись') ? config.inscription.trim() : ''};
      onSubmit(output,file,designImage());
      return;
    }
    state.step += direction;
    drawStep(true);
  });
}
