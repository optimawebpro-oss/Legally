(function () {
  var GA_ID = 'G-EYGDKV76XQ';
  var CONSENT_KEY = 'apogee_cookies_consent';

  function getConsent() {
    return localStorage.getItem(CONSENT_KEY);
  }

  function loadGA() {
    if (document.getElementById('ga-script')) return;
    var s = document.createElement('script');
    s.id = 'ga-script';
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA_ID, { anonymize_ip: true });
  }

  function showBanner() {
    if (document.getElementById('cookie-banner')) return;
    var banner = document.createElement('div');
    banner.id = 'cookie-banner';
    banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#0f172a;color:#e2e8f0;padding:16px 24px;display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap;font-family:Inter,sans-serif;font-size:0.88rem;box-shadow:0 -2px 16px rgba(0,0,0,0.3);';
    banner.innerHTML =
      '<span>Ce site utilise des cookies pour mesurer l\'audience via Google Analytics. ' +
      '<a href="confidentialite.html" style="color:#818cf8;text-decoration:underline;">En savoir plus</a></span>' +
      '<button id="cookie-accept" style="background:#818cf8;color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;font-size:0.88rem;font-weight:600;">Accepter</button>' +
      '<button id="cookie-refuse" style="background:transparent;color:#94a3b8;border:1px solid #334155;padding:8px 18px;border-radius:6px;cursor:pointer;font-size:0.88rem;">Refuser</button>';
    document.body.appendChild(banner);

    document.getElementById('cookie-accept').addEventListener('click', function () {
      localStorage.setItem(CONSENT_KEY, 'accepted');
      banner.remove();
      loadGA();
    });
    document.getElementById('cookie-refuse').addEventListener('click', function () {
      localStorage.setItem(CONSENT_KEY, 'refused');
      banner.remove();
    });
  }

  var consent = getConsent();
  if (consent === 'accepted') {
    loadGA();
  } else if (!consent) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', showBanner);
    } else {
      showBanner();
    }
  }
})();
