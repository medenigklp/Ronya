/* ============================================================
   RONYA — YEDEK: bu cihazdaki bütün Ronya verisini tek bir ZIP
   dosyasına koyar ve geri yükler.
   - localStorage (soru bankası ilerlemesi, ayarlar, özel sorular, notların yerel kopyası…)
   - IndexedDB (Sesli ders kayıtları: kendi sesin, yüz videoları, fotoğraf, müzik; Notlar sayfaları)
   İkili veriler (ses, video, fotoğraf) ZIP içinde ayrı dosya olarak durur.
   Gerekli: araclar/jszip.min.js (JSZip)
   ============================================================ */
(function () {
  'use strict';
  var BILINEN_DB = ['sesliDers', 'ronya-notlar'];
  var SURUM = 1;
  var SON_YEDEK = 'ronya_son_yedek';

  /* ---------- IndexedDB yardımcıları ---------- */
  function dbAdlari() {
    var bilinen = BILINEN_DB.slice();
    if (!window.indexedDB) return Promise.resolve([]);
    if (typeof indexedDB.databases !== 'function') return Promise.resolve(bilinen);
    return indexedDB.databases().then(function (l) {
      (l || []).forEach(function (d) { if (d && d.name && bilinen.indexOf(d.name) < 0) bilinen.push(d.name); });
      return bilinen;
    }, function () { return bilinen; });
  }
  function dbAc(ad, surum, yukselt) {
    return new Promise(function (ok, hata) {
      var r;
      try { r = surum ? indexedDB.open(ad, surum) : indexedDB.open(ad); } catch (e) { hata(e); return; }
      r.onupgradeneeded = function (e) {
        // Yalnız geri yüklerken depo eklemek için; yedek alırken yeni veritabanı açmayalım
        if (yukselt) yukselt(r.result, e);
        else if (e.oldVersion === 0) { try { r.transaction.abort(); } catch (x) {} }
      };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { hata(r.error); };
      r.onblocked = function () { hata(new Error('Veritabanı başka bir sekmede açık; Ronya\'nın diğer sekmelerini kapatıp yeniden dene.')); };
    });
  }
  function depoOku(db, depoAd) {
    return new Promise(function (ok, hata) {
      var tx = db.transaction(depoAd, 'readonly'), st = tx.objectStore(depoAd), kayitlar = [];
      var bilgi = { ad: depoAd, keyPath: st.keyPath, autoIncrement: st.autoIncrement, indexler: [] };
      Array.prototype.forEach.call(st.indexNames, function (n) { var ix = st.index(n); bilgi.indexler.push({ ad: n, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry }); });
      var c = st.openCursor();
      c.onsuccess = function () { var cur = c.result; if (cur) { kayitlar.push({ k: cur.primaryKey, v: cur.value }); cur.continue(); } };
      tx.oncomplete = function () { bilgi.kayitlar = kayitlar; ok(bilgi); };
      tx.onerror = function () { hata(tx.error); };
    });
  }

  /* ---------- ikili veriyi ZIP dosyalarına ayırma ---------- */
  function ayristir(deger, dosyalar) {
    if (deger === null || typeof deger !== 'object') return deger;
    if (deger instanceof Date) return { __tarih: deger.toISOString() };
    if (typeof Blob !== 'undefined' && deger instanceof Blob) {
      var y1 = 'veri/' + (dosyalar.length + 1) + '.bin'; dosyalar.push({ yol: y1, veri: deger });
      return { __blob: y1, tur: deger.type || '', ad: deger.name || null };
    }
    if (deger instanceof ArrayBuffer) {
      var y2 = 'veri/' + (dosyalar.length + 1) + '.bin'; dosyalar.push({ yol: y2, veri: deger });
      return { __tampon: y2 };
    }
    if (ArrayBuffer.isView(deger)) {
      var y3 = 'veri/' + (dosyalar.length + 1) + '.bin';
      dosyalar.push({ yol: y3, veri: new Uint8Array(deger.buffer, deger.byteOffset, deger.byteLength).slice() });
      return { __dizi: y3, cins: deger.constructor.name };
    }
    if (Array.isArray(deger)) return deger.map(function (x) { return ayristir(x, dosyalar); });
    if (deger instanceof Map) return { __map: Array.from(deger.entries()).map(function (e) { return [ayristir(e[0], dosyalar), ayristir(e[1], dosyalar)]; }) };
    var o = {};
    Object.keys(deger).forEach(function (k) { o[k] = ayristir(deger[k], dosyalar); });
    return o;
  }
  function birlestir(deger, zip) {
    if (deger === null || typeof deger !== 'object') return Promise.resolve(deger);
    if (Array.isArray(deger)) return Promise.all(deger.map(function (x) { return birlestir(x, zip); }));
    if (deger.__tarih) return Promise.resolve(new Date(deger.__tarih));
    if (deger.__blob) return zip.file(deger.__blob).async('uint8array').then(function (u) {
      return deger.ad && typeof File !== 'undefined' ? new File([u], deger.ad, { type: deger.tur }) : new Blob([u], { type: deger.tur });
    });
    if (deger.__tampon) return zip.file(deger.__tampon).async('arraybuffer');
    if (deger.__dizi) return zip.file(deger.__dizi).async('arraybuffer').then(function (b) {
      var C = window[deger.cins]; return typeof C === 'function' ? new C(b) : new Uint8Array(b);
    });
    if (deger.__map) return Promise.all(deger.__map.map(function (e) { return Promise.all([birlestir(e[0], zip), birlestir(e[1], zip)]); })).then(function (l) { return new Map(l); });
    var anahtarlar = Object.keys(deger);
    return Promise.all(anahtarlar.map(function (k) { return birlestir(deger[k], zip); })).then(function (l) {
      var o = {}; anahtarlar.forEach(function (k, i) { o[k] = l[i]; }); return o;
    });
  }

  /* ---------- yedek al ---------- */
  function yedekAl(ilerleme) {
    ilerleme = ilerleme || function () {};
    var dosyalar = [], ozet = { surum: SURUM, tarih: new Date().toISOString(), kaynak: location.origin + location.pathname.replace(/[^/]*$/, ''), localStorage: {}, veritabanlari: [] };
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); ozet.localStorage[k] = localStorage.getItem(k); }
    ilerleme('Kayıtlar okunuyor…');
    return dbAdlari().then(function (adlar) {
      return adlar.reduce(function (zincir, ad) {
        return zincir.then(function () {
          return dbAc(ad).then(function (db) {
            var depolar = Array.prototype.slice.call(db.objectStoreNames);
            return Promise.all(depolar.map(function (d) { return depoOku(db, d); })).then(function (l) {
              ozet.veritabanlari.push({ ad: ad, surum: db.version, depolar: l.map(function (b) { b.kayitlar = b.kayitlar.map(function (r) { return { k: ayristir(r.k, dosyalar), v: ayristir(r.v, dosyalar) }; }); return b; }) });
              db.close();
            });
          }, function () { /* bu cihazda yok */ });
        });
      }, Promise.resolve());
    }).then(function () {
      ilerleme('Yedek dosyası hazırlanıyor…');
      var zip = new JSZip();
      zip.file('yedek.json', JSON.stringify(ozet));
      zip.file('OKU-BENI.txt', 'Ronya Kimya yedeği (' + ozet.tarih + ').\nGeri yüklemek için Ronya > Araçlar > Yedekle ve geri yükle sayfasında bu dosyayı seç.\n');
      dosyalar.forEach(function (f) { zip.file(f.yol, f.veri); });
      return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, function (m) { ilerleme('Yedek dosyası hazırlanıyor… %' + Math.round(m.percent)); });
    }).then(function (blob) {
      var say = { anahtar: Object.keys(ozet.localStorage).length, kayit: 0, ikili: dosyalar.length };
      ozet.veritabanlari.forEach(function (d) { d.depolar.forEach(function (s) { say.kayit += s.kayitlar.length; }); });
      return { blob: blob, ad: 'ronya-yedek-' + ozet.tarih.slice(0, 10) + '.zip', sayilar: say };
    });
  }

  /* ---------- geri yükle ---------- */
  function geriYukle(dosya, ilerleme) {
    ilerleme = ilerleme || function () {};
    var zip, ozet, say = { anahtar: 0, kayit: 0 };
    ilerleme('Yedek okunuyor…');
    return JSZip.loadAsync(dosya).then(function (z) {
      zip = z;
      var j = zip.file('yedek.json');
      if (!j) throw new Error('Bu dosya bir Ronya yedeği değil (yedek.json yok).');
      return j.async('string');
    }).then(function (metin) {
      ozet = JSON.parse(metin);
      if (!ozet || typeof ozet.localStorage !== 'object') throw new Error('Yedek dosyası okunamadı.');
      Object.keys(ozet.localStorage).forEach(function (k) {
        try { localStorage.setItem(k, ozet.localStorage[k]); say.anahtar++; } catch (e) { /* yer yok */ }
      });
      return (ozet.veritabanlari || []).reduce(function (zincir, d) {
        return zincir.then(function () { ilerleme(d.ad + ' geri yükleniyor…'); return dbYukle(d, zip, say); });
      }, Promise.resolve());
    }).then(function () { return { tarih: ozet.tarih, sayilar: say }; });
  }
  function dbYukle(d, zip, say) {
    // Veritabanı yoksa yedekteki depolarla oluşturulur (sürüm 1, uygulamanın açtığı sürüm).
    // Var olan veritabanının sürümü değiştirilmez: uygulama kendi sürümüyle açmaya devam edebilsin.
    return dbAc(d.ad, undefined, function (db) { d.depolar.forEach(function (s) { depoOlustur(db, s); }); }).then(function (db) {
      return d.depolar.filter(function (s) { return db.objectStoreNames.contains(s.ad); }).reduce(function (zincir, s) {
        return zincir.then(function () {
          return Promise.all(s.kayitlar.map(function (r) { return Promise.all([birlestir(r.k, zip), birlestir(r.v, zip)]); })).then(function (kayitlar) {
            return new Promise(function (ok, hata) {
              var tx = db.transaction(s.ad, 'readwrite'), st = tx.objectStore(s.ad);
              kayitlar.forEach(function (r) { if (st.keyPath === null) st.put(r[1], r[0]); else st.put(r[1]); say.kayit++; });
              tx.oncomplete = function () { ok(); };
              tx.onerror = function () { hata(tx.error); };
            });
          });
        });
      }, Promise.resolve()).then(function () { db.close(); });
    });
  }
  function depoOlustur(db, s) {
    if (db.objectStoreNames.contains(s.ad)) return;
    var opt = {}; if (s.keyPath !== null && s.keyPath !== undefined) opt.keyPath = s.keyPath; if (s.autoIncrement) opt.autoIncrement = true;
    var st = db.createObjectStore(s.ad, opt);
    (s.indexler || []).forEach(function (ix) { try { st.createIndex(ix.ad, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry }); } catch (e) {} });
  }

  /* ---------- kalıcı depolama ve kullanım ---------- */
  function kalici(iste) {
    var s = navigator.storage;
    if (!s || !s.persisted) return Promise.resolve(null);
    return s.persisted().then(function (p) { return p || !iste || !s.persist ? p : s.persist(); }).catch(function () { return null; });
  }
  function kullanim() {
    var s = navigator.storage;
    if (!s || !s.estimate) return Promise.resolve(null);
    return s.estimate().catch(function () { return null; });
  }
  function sonYedek(t) {
    try { if (t) localStorage.setItem(SON_YEDEK, t); return localStorage.getItem(SON_YEDEK); } catch (e) { return null; }
  }

  window.RonyaYedek = { yedekAl: yedekAl, geriYukle: geriYukle, kalici: kalici, kullanim: kullanim, sonYedek: sonYedek };
})();
