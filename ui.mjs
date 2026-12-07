import {fileProblem} from './shared.mjs';

export const $ = (query, scope = document) => scope.querySelector(query);
export const $$ = (query, scope = document) => [...scope.querySelectorAll(query)];
export const esc = value => String(value ?? '').replace(/[&<>"']/g, mark => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[mark]));
export const icon = name => '<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#'+name+'"></use></svg>';
export const photo = (file, alt, extra = '') => '<img src="./assets/'+esc(file)+'" alt="'+esc(alt)+'" width="520" height="520" '+extra+'>';
export const dialogClose = (label = 'Закрыть') => '<button class="icon-button close-float" type="button" data-close aria-label="'+label+'">'+icon('close')+'</button>';

export function chips(node, entries, select) {
  node.innerHTML = Object.entries(entries).map(([id, label], index) =>
    '<button type="button" class="chip" data-id="'+esc(id)+'" aria-pressed="'+(index === 0)+'">'+esc(label)+'</button>').join('');
  node.addEventListener('click', event => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    $$('button', node).forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    select(button.dataset.id);
  });
}

let toastTimer;
export function toast(message) {
  const target = $('#toast');
  target.textContent = message;
  target.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => target.classList.remove('shown'), 2800);
}

export function setFilebox(node, {
  id, file, onChange, label = 'Прикрепить изображение',
}) {
  node.innerHTML = `<div class="filebox"><label for="${id}">${icon('upload')}${label}<input id="${id}" type="file" accept="image/jpeg,image/png,image/webp" aria-label="${label}" aria-describedby="${id}-hint"></label><p class="file-hint" id="${id}-hint">JPG, PNG или WebP до 5 МБ.</p><div class="file-preview"></div><p class="builder-error" role="status"></p></div>`;
  const input = $('input', node);
  const preview = $('.file-preview', node);
  const error = $('.builder-error', node);
  function draw(current) {
    preview.replaceChildren();
    if (!current) return;
    const img = document.createElement('img');
    img.alt = 'Предпросмотр прикреплённого изображения';
    const url = URL.createObjectURL(current);
    img.addEventListener('load', () => URL.revokeObjectURL(url), {once:true});
    img.addEventListener('error', () => URL.revokeObjectURL(url), {once:true});
    img.src = url;
    const name = document.createElement('span');
    name.textContent = current.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'text-button';
    remove.textContent = 'Удалить фото';
    remove.addEventListener('click', () => {
      onChange(null);
      input.value = '';
      error.textContent = '';
      draw(null);
      input.focus();
    });
    preview.append(img, name, remove);
  }
  input.addEventListener('change', () => {
    const current = input.files[0];
    if (!current) return;
    const problem = fileProblem(current);
    error.textContent = problem;
    if (problem) { input.value = ''; return; }
    onChange(current);
    draw(current);
  });
  draw(file);
}

export function formattedDate(date) {
  return date ? new Intl.DateTimeFormat('ru-RU', {dateStyle:'long', timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')) : '';
}

export function focusAfterRerender(node, query, key) {
  const next = $$(query, node).find(button => button.dataset.focus === key);
  (next && !next.disabled ? next : $('button:not([disabled]),select', node))?.focus();
}
