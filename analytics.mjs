// Счётчики подключаются только после отдельного разрешения посетителя.
export function analytics(settings) {
  const ga = /^G-[A-Z0-9]+$/.test(settings.googleAnalytics) ? settings.googleAnalytics : '';
  const ym = /^\d+$/.test(settings.yandexMetrika) ? Number(settings.yandexMetrika) : 0;
  if (!ga && !ym) return null;
  let started = false;
  const addScript = src => {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.append(script);
  };
  const start = () => {
    if (started) return;
    started = true;
    if (ga) {
      window.dataLayer = window.dataLayer ?? [];
      function gtag() { window.dataLayer.push(arguments); }
      gtag('js',new Date());
      gtag('config',ga,{allow_google_signals:false,allow_ad_personalization_signals:false});
      addScript('https://www.googletagmanager.com/gtag/js?id='+ga);
    }
    if (ym) {
      window.ym = function () { (window.ym.a ??= []).push(arguments); };
      window.ym.l = Date.now();
      window.ym(ym,'init',{clickmap:false,trackLinks:false,accurateTrackBounce:true,webvisor:false});
      addScript('https://mc.yandex.ru/metrika/tag.js');
    }
  };
  const key = 'maison-vanille-analytics';
  const enabled = () => { try { return localStorage.getItem(key) === 'yes'; } catch { return started; } };
  if (enabled()) start();
  return button => {
    button.textContent = enabled() ? 'Отключить аналитику' : 'Разрешить аналитику';
    button.addEventListener('click',() => {
      if (enabled()) {
        try { localStorage.removeItem(key); } catch { /* Releasing the current page also stops the scripts. */ }
        location.reload();
        return;
      }
      try { localStorage.setItem(key,'yes'); } catch { /* Use session page only. */ }
      start();
      button.textContent = 'Отключить аналитику';
    });
  };
}
