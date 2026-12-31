/* ============================================================
   RONYA KİMYA — SERVICE WORKER v4 (İNTERNETSİZ ÇALIŞMA)
   - Kurulurken bütün sayfalar, betikler, yazı tipleri, 3D kütüphanesi ve
     soru bankası verisi önbelleğe alınır: okulda internet yokken de açılır.
   - Sayfa ve veri dosyaları AĞ ÖNCELİKLİ: internet varken her zaman en yeni
     hâli gelir (sunucuya "değişti mi?" diye sorulur), yoksa önbellekten.
   - Yazı tipleri ve sürümü sabit kütüphaneler ÖNBELLEK ÖNCELİKLİ (hiç değişmezler).
   - Önbellekte olmayan bir dosya internetten bir kez gelince o da saklanır.
   Yeni dosya eklersen aşağıdaki ONBELLEK listesine ekle ve CACHE sürümünü artır.
   ============================================================ */
var CACHE = 'ronya-v32';

var ONBELLEK = [
  'hazirlik/veri/paket-tus.js?v=1', 'hazirlik/veri/tus-konu-1.js?v=1', 'hazirlik/veri/tus-konu-2.js?v=1', 'hazirlik/veri/tus-konu-3.js?v=1', 'hazirlik/veri/tus-konu-4.js?v=1', 'hazirlik/veri/tus-uretec.js?v=1', 'hazirlik/veri/tus-yazili.js?v=1', 'hazirlik/veri/tus-denemeler.js?v=1', 'hazirlik/veri/paket-ib.js?v=1', 'hazirlik/veri/ib-konu-1.js?v=1', 'hazirlik/veri/ib-konu-2.js?v=1', 'hazirlik/veri/ib-konu-3.js?v=1', 'hazirlik/veri/ib-konu-4.js?v=1', 'hazirlik/veri/ib-uretec.js?v=1', 'hazirlik/veri/ib-yazili.js?v=1', 'hazirlik/veri/ib-denemeler.js?v=1', 'hazirlik/veri/paket-universite.js?v=1', 'hazirlik/veri/universite-denemeler.js?v=1', 'hazirlik/veri/universite-klasik.js?v=1', 'hazirlik/veri/universite-konu.js?v=1', 'hazirlik/veri/olimpiyat-denemeler.js?v=1', 'hazirlik/veri/olimpiyat-konu-1.js?v=1', 'hazirlik/veri/olimpiyat-konu-2.js?v=1', 'hazirlik/veri/olimpiyat-konu-3.js?v=1', 'hazirlik/veri/olimpiyat-yazili.js?v=1', 'hazirlik/veri/paket-olimpiyat.js?v=1', 'hazirlik/', 'hazirlik/index.html', 'hazirlik/paket.html', 'hazirlik/yazdir.html', 'hazirlik/motor.css?v=1', 'hazirlik/bicim.js?v=1', 'hazirlik/motor.js?v=1', 'hazirlik/uretec.js?v=1', 'hazirlik/lib/smiles-drawer.min.js', 'hazirlik/veri/konu-analitik.js?v=1', 'hazirlik/veri/konu-anorganik.js?v=1', 'hazirlik/veri/konu-fizikokimya.js?v=1', 'hazirlik/veri/konu-organik.js?v=1', 'hazirlik/veri/konu-temel.js?v=1', 'hazirlik/veri/oabt-denemeler.js?v=1', 'hazirlik/veri/paket-oabt.js?v=1',
  './', 'banka.html', 'denge.html', 'elektro.html', 'gaz-lab.html', 'index.html', 'indir.html', 'kcc.html',
  'laboratuvar.html', 'molekul-cizici.html', 'notlar.html', 'orbital.html', 'organik.html', 'pdf-kilit.html',
  'sekil.html', 'seri-kaplar.html', 'simulasyonlar.html', 'test.html', 'yedek.html', 'zip.html',
  'element_hikayeler.js', 'lab-3d.js', 'lab-arayuz.js', 'lab-deney-cizim.js', 'lab-deney.js', 'lab-deneyler.js',
  'lab-elektroliz.js', 'lab-gorev.js', 'lab-motor.js', 'ronya-cizim.js', 'ronya-eklenti.js', 'ronya-portal.js',
  'ronya-soru-editor.js', 'ronya-tema.js', 'ses.js', 'sesli-ders.js', 'sesli-kalem.js', 'sesli-ses.js',
  'sesli-studyo.js', 'sesli-sunum.js', 'sesli-video.js', 'storage.js', 'validation.js', 'lab-deney.css', 'lab.css',
  'araclar/arac.css', 'araclar/chart.umd.min.js', 'araclar/jszip.min.js', 'araclar/lame.min.js',
  'araclar/notlar.css', 'araclar/notlar.js', 'araclar/pdf-coz.js', 'araclar/yazitipi-tahta.css',
  'araclar/yazitipi.css', 'araclar/yedek.js', 'araclar/pdfjs/pdf.min.js',
  'araclar/yazitipi/bricolage-grotesque-latin-ext-opsz-normal.woff2',
  'araclar/yazitipi/bricolage-grotesque-latin-opsz-normal.woff2',
  'araclar/yazitipi/caveat-latin-ext-wght-normal.woff2', 'araclar/yazitipi/caveat-latin-wght-normal.woff2',
  'araclar/yazitipi/great-vibes-latin-400-normal.woff2', 'araclar/yazitipi/great-vibes-latin-ext-400-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-400-italic.woff2', 'araclar/yazitipi/ibm-plex-sans-latin-400-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-500-normal.woff2', 'araclar/yazitipi/ibm-plex-sans-latin-600-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-700-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-ext-400-italic.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-ext-400-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-ext-500-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-ext-600-normal.woff2',
  'araclar/yazitipi/ibm-plex-sans-latin-ext-700-normal.woff2', 'araclar/yazitipi/inter-latin-ext-wght-normal.woff2',
  'araclar/yazitipi/inter-latin-wght-normal.woff2', 'araclar/yazitipi/space-grotesk-latin-ext-wght-normal.woff2',
  'araclar/yazitipi/space-grotesk-latin-wght-normal.woff2', 'three/RoomEnvironment.js', 'three/three.core.js',
  'three/three.module.js', 'banka/s9.js?v=b5', 'banka/s10.js?v=b5', 'banka/s11.js?v=b5', 'banka/s12m.js?v=b5',
  'banka/s12e.js?v=b5', 'banka/konular.json?v=1', 'sesli/bulut.json', 'sesli/liste.json', 'sesli/benim-ses.js',
  'sesli/sesli-pdf.js', 'manifest.json', 'favicon.ico', 'icon.10.png', 'icon-192x192.png', 'apple-touch-icon.png',
  'GHS-pictogram-acid.svg.PNG', 'GHS-pictogram-bottle.svg.PNG', 'GHS-pictogram-exclam.svg.PNG',
  'GHS-pictogram-explos.svg.PNG', 'GHS-pictogram-flamme.svg.PNG', 'GHS-pictogram-pollu.svg.PNG',
  'GHS-pictogram-rad.svg.png', 'GHS-pictogram-rondflam.svg.PNG', 'GHS-pictogram-silhouette.svg.PNG',
  'GHS-pictogram-skull.svg.PNG', 'ghs/ghs01.svg', 'ghs/ghs02.svg', 'ghs/ghs03.svg', 'ghs/ghs04.svg', 'ghs/ghs05.svg',
  'ghs/ghs06.svg', 'ghs/ghs07.svg', 'ghs/ghs08.svg', 'ghs/ghs09.svg'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ONBELLEK.map(function (u) {
        return c.add(new Request(u, { cache: 'no-cache' })).catch(function () {});
      }));
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Hiç değişmeyen dosyalar: önce önbellek
var DEGISMEZ = /\/(araclar\/yazitipi\/|araclar\/pdfjs\/|three\/)|\/araclar\/(chart\.umd\.min|lame\.min|jszip\.min)\.js$/;

function onbellektenBul(req) {
  return caches.match(req).then(function (m) {
    return m || caches.match(req, { ignoreSearch: true }); // ?v=… sürüm ekleri farklı olsa da bul
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Videolar ve parça (Range) istekleri doğrudan sunucudan gelsin: 206 yanıtları
  // önbelleğe konamaz, Safari de önbellekten gelen tam yanıtla video oynatmaz.
  if (req.headers.has('range') || /\/videos\//.test(url.pathname)) return;
  if (url.origin !== self.location.origin) return; // dış sunucular (ses servisi, Google E-Tablo) olduğu gibi

  if (DEGISMEZ.test(url.pathname)) {
    e.respondWith(onbellektenBul(req).then(function (m) {
      return m || fetch(req).then(function (r) {
        if (r && r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
        return r;
      });
    }));
    return;
  }

  e.respondWith(
    fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(function (r) {
      if (r && r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
      return r;
    }).catch(function () {
      return onbellektenBul(req).then(function (m) {
        return m || (req.mode === 'navigate' ? caches.match('index.html') : undefined);
      });
    })
  );
});
