/* ==========================================================================
   RONYA NOTLAR — Notion benzeri not uygulaması (notlar.html)
   Sayfalar ve alt sayfalar, blok düzenleyici (/ menüsü, markdown kısayolları),
   yapılacaklar, tablo, resim, not kutusu, şablonlar, arama, favoriler, çöp kutusu,
   yedek al / yükle, Markdown olarak indir. Veriler cihazda (IndexedDB) saklanır.
   ========================================================================== */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const belge = $('belge'), baslikEl = $('baslik'), arac = $('arac');

  /* ------------------------------------------------------------ yardımcılar */
  const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sade = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u').replace(/\s+/g, ' ');
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const tarihYaz = (d) => d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear();
  const ls = {
    oku(k, v) { try { const x = JSON.parse(localStorage.getItem(k)); return x == null ? v : x; } catch (e) { return v; } },
    yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* yer yok */ } }
  };
  let bilgiZaman = null;
  function bilgi(metin) {
    let el = document.querySelector('.bilgi-satiri');
    if (!el) { el = document.createElement('div'); el.className = 'bilgi-satiri'; document.body.appendChild(el); }
    el.textContent = metin;
    el.classList.remove('gizli');
    clearTimeout(bilgiZaman);
    bilgiZaman = setTimeout(() => el.classList.add('gizli'), 2600);
  }
  const metinOf = (html) => {
    const d = document.createElement('div');
    d.innerHTML = (html || '').replace(/<(\/(?:p|div|li|h[1-6]|td|th|blockquote|pre|figure)|br)\b/gi, ' <$1');
    d.querySelectorAll('.alt-sayfa,.not-ikon').forEach((x) => x.remove());
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  };

  /* ------------------------------------------------------------ depolama */
  const DB_AD = 'ronya-notlar', DEPO = 'sayfalar', LS_YEDEK = 'ronya-notlar-yerel';
  let db = null;
  function dbAc() {
    return new Promise((ok, red) => {
      if (!window.indexedDB) return red(new Error('IndexedDB yok'));
      let r;
      try { r = indexedDB.open(DB_AD, 1); } catch (e) { return red(e); }
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(DEPO)) r.result.createObjectStore(DEPO, { keyPath: 'id' }); };
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = () => red(r.error);
      r.onblocked = () => red(new Error('engellendi'));
    });
  }
  function hepsiniOku() {
    if (!db) return Promise.resolve(ls.oku(LS_YEDEK, []));
    return new Promise((ok, red) => {
      const q = db.transaction(DEPO).objectStore(DEPO).getAll();
      q.onsuccess = () => ok(q.result || []);
      q.onerror = () => red(q.error);
    });
  }
  function dbYaz(s) {
    if (!db) { ls.yaz(LS_YEDEK, [...sayfalar.values()]); return Promise.resolve(); }
    return new Promise((ok, red) => {
      const tx = db.transaction(DEPO, 'readwrite');
      tx.objectStore(DEPO).put(s);
      tx.oncomplete = () => ok();
      tx.onerror = () => red(tx.error);
    });
  }
  function dbSil(id) {
    if (!db) { ls.yaz(LS_YEDEK, [...sayfalar.values()]); return Promise.resolve(); }
    return new Promise((ok, red) => {
      const tx = db.transaction(DEPO, 'readwrite');
      tx.objectStore(DEPO).delete(id);
      tx.oncomplete = () => ok();
      tx.onerror = () => red(tx.error);
    });
  }
  let kaliciIstendi = false;
  function kaliciIste() {
    if (kaliciIstendi) return;
    kaliciIstendi = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  }

  /* ------------------------------------------------------------ durum */
  const sayfalar = new Map();
  let aktifId = null;
  const acikDallar = new Set(ls.oku('ronya-notlar-acik', []));
  const dallariKaydet = () => ls.yaz('ronya-notlar-acik', [...acikDallar]);
  const canli = (s) => s && !s.silindi;
  const cocuklar = (id) => [...sayfalar.values()].filter((s) => s.ust === id && canli(s)).sort((a, b) => a.sira - b.sira || a.olustur - b.olustur);
  const torunlar = (id) => { const out = []; const yur = (x) => { cocuklar(x).forEach((c) => { out.push(c); yur(c.id); }); }; yur(id); return out; };
  const tumTorunlar = (id) => { const out = []; const yur = (x) => { [...sayfalar.values()].filter((s) => s.ust === x).forEach((c) => { out.push(c); yur(c.id); }); }; yur(id); return out; };
  const sonSira = (ust) => cocuklar(ust).reduce((m, s) => Math.max(m, s.sira || 0), 0);
  function atalar(id) {
    const out = [];
    let s = sayfalar.get(id), guvenlik = 0;
    while (s && guvenlik++ < 50) { out.unshift(s); s = s.ust ? sayfalar.get(s.ust) : null; }
    return out;
  }
  const ad = (s) => (s && s.baslik) || 'Başlıksız';
  const altSayfaHTML = (s) => '<div class="alt-sayfa" contenteditable="false" data-id="' + s.id + '"><span class="as-ikon">' + esc(s.ikon || '📄') + '</span><span class="as-ad">' + esc(ad(s)) + '</span></div>';

  function sayfaOlustur(ust, veri) {
    const s = Object.assign({ id: yeniId(), baslik: '', ikon: '📄', ust: ust || null, sira: sonSira(ust || null) + 1, icerik: '<p><br></p>',
      favori: false, silindi: null, kapak: null, olustur: Date.now(), guncel: Date.now() }, veri || {});
    sayfalar.set(s.id, s);
    dbYaz(s);
    if (ust && sayfalar.has(ust)) {
      acikDallar.add(ust); dallariKaydet();
      if (ust === aktifId) {
        belgeyeSonaEkle(altSayfaHTML(s));
        hemenKaydet();
      } else {
        const p = sayfalar.get(ust);
        p.icerik = (p.icerik || '') + altSayfaHTML(s) + '<p><br></p>';
        p.guncel = Date.now();
        dbYaz(p);
      }
    }
    return s;
  }

  /* ------------------------------------------------------------ şablonlar */
  const SABLON = {
    ders: { ad: 'Ders planı', ikon: '📚', baslik: 'Ders planı', icerik:
      '<h2>Genel bilgiler</h2><div class="tablo-kap"><table><tbody>' +
      '<tr><th>Sınıf</th><td><br></td></tr><tr><th>Ders</th><td>Kimya</td></tr><tr><th>Tema / ünite</th><td><br></td></tr>' +
      '<tr><th>Konu</th><td><br></td></tr><tr><th>Süre</th><td>40 dk</td></tr><tr><th>Tarih</th><td>' + tarihYaz(new Date()) + '</td></tr></tbody></table></div>' +
      '<h2>Öğrenme çıktıları</h2><ul><li><br></li><li><br></li></ul>' +
      '<h2>Materyaller</h2><ul class="yapilacak"><li>Akıllı tahta sunumu</li><li>Deney malzemeleri</li><li>Çalışma kâğıdı</li></ul>' +
      '<h2>Ders akışı</h2><ol><li>Giriş: dikkat çekme ve ön bilgiler (5 dk)</li><li>Konu anlatımı ve örnekler (20 dk)</li><li>Etkinlik ya da deney (10 dk)</li><li>Değerlendirme ve özet (5 dk)</li></ol>' +
      '<h2>Ödev</h2><p><br></p>' +
      '<div class="not-kutu"><span class="not-ikon" contenteditable="false">💡</span><div class="not-metin"><p>Dersten sonra: ne iyi gitti, bir dahaki sefere neyi değiştireyim?</p></div></div><p><br></p>' },
    hafta: { ad: 'Haftalık plan', ikon: '🗓️', baslik: 'Haftalık plan', icerik:
      ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Hafta sonu'].map((g) => '<h3>' + g + '</h3><ul class="yapilacak"><li><br></li></ul>').join('') + '<p><br></p>' },
    yapilacak: { ad: 'Yapılacaklar', ikon: '✅', baslik: 'Yapılacaklar', icerik:
      '<h2>Bugün</h2><ul class="yapilacak"><li><br></li><li><br></li><li><br></li></ul><h2>Bu hafta</h2><ul class="yapilacak"><li><br></li><li><br></li></ul><h2>Sonra</h2><ul class="yapilacak"><li><br></li></ul><p><br></p>' },
    toplanti: { ad: 'Toplantı notu', ikon: '📝', baslik: 'Toplantı notu', icerik:
      '<div class="tablo-kap"><table><tbody><tr><th>Tarih</th><td>' + tarihYaz(new Date()) + '</td></tr><tr><th>Katılanlar</th><td><br></td></tr><tr><th>Yer</th><td><br></td></tr></tbody></table></div>' +
      '<h2>Gündem</h2><ol><li><br></li></ol><h2>Konuşulanlar</h2><ul><li><br></li></ul><h2>Kararlar</h2><ul><li><br></li></ul><h2>Yapılacaklar</h2><ul class="yapilacak"><li><br></li></ul><p><br></p>' },
    ogrenci: { ad: 'Öğrenci takibi', ikon: '🧑‍🎓', baslik: 'Öğrenci takibi', icerik:
      '<div class="tablo-kap"><table><tbody><tr><th>Öğrenci</th><th>Konu</th><th>Durum</th><th>Not</th></tr>' +
      '<tr><td><br></td><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td><td><br></td></tr></tbody></table></div>' +
      '<h2>Genel notlar</h2><p><br></p>' }
  };
  function sablonlariCiz() {
    const bos = belgeBosMu();
    const el = $('sablonlar');
    el.classList.toggle('gizli', !bos);
    if (!bos) return;
    el.innerHTML = '<span>Boş sayfayla başla ya da bir şablon seç:</span>' +
      Object.keys(SABLON).map((k) => '<button type="button" data-sablon="' + k + '">' + SABLON[k].ikon + ' ' + SABLON[k].ad + '</button>').join('');
  }
  $('sablonlar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sablon]');
    if (!b) return;
    hemenKaydet();
    const t = SABLON[b.dataset.sablon], s = sayfalar.get(aktifId);
    if (!t || !s) return;
    s.baslik = s.baslik || t.baslik;
    s.ikon = t.ikon;
    s.icerik = t.icerik;
    s.guncel = Date.now();
    dbYaz(s);
    sayfaCiz();
    belge.focus();
  });
  function hosgeldinSayfasi() {
    return sayfaOlustur(null, { hosgeldin: true, baslik: 'Notlar\'a hoş geldin', ikon: '👋', icerik:
      '<p>Bu sayfayı düzenleyebilir ya da silebilirsin. Birkaç ipucu:</p>' +
      '<ul class="yapilacak"><li>Boş bir satıra <b>/</b> yaz: başlık, liste, tablo, resim, alt sayfa gibi blokları seç.</li>' +
      '<li><b>#</b> ve boşluk büyük başlık, <b>##</b> ve boşluk orta başlık yapar.</li>' +
      '<li><b>[]</b> ve boşluk yapılacaklar kutusu açar. Kutuya dokununca işaretlenir.</li>' +
      '<li><b>-</b> ve boşluk madde listesi, <b>1.</b> ve boşluk numaralı liste başlatır.</li>' +
      '<li>Sol menüde bir sayfanın yanındaki <b>+</b> ile alt sayfa eklenir.</li>' +
      '<li>Arada bir <b>Yedek al</b>: notların bu cihazda saklanıyor.</li></ul>' +
      '<div class="not-kutu"><span class="not-ikon" contenteditable="false">💡</span><div class="not-metin"><p>Yeni sayfa açınca hazır şablonlardan birini seçebilirsin: ders planı, haftalık plan, yapılacaklar, toplantı notu, öğrenci takibi.</p></div></div><p><br></p>' });
  }

  /* ------------------------------------------------------------ kenar çubuğu */
  const OK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  function satirHTML(s, derinlik, favoriMi) {
    const cs = favoriMi ? [] : cocuklar(s.id), acik = acikDallar.has(s.id);
    let h = '<li><div class="satir' + (s.id === aktifId ? ' aktif' : '') + '" data-id="' + s.id + '">' +
      '<button class="s-ac' + (cs.length ? (acik ? ' acik' : '') : ' bos') + '" type="button" data-ac="' + s.id + '" aria-label="Aç kapa">' + OK_SVG + '</button>' +
      '<button class="s-git" type="button" data-git="' + s.id + '"><span class="s-ikon">' + esc(s.ikon || '📄') + '</span><span class="s-ad">' + esc(ad(s)) + '</span></button>' +
      (favoriMi ? '' : '<button class="s-ekle" type="button" data-ekle="' + s.id + '" aria-label="Alt sayfa ekle">+</button>') + '</div>';
    if (cs.length && acik && derinlik < 12) h += '<ul>' + cs.map((c) => satirHTML(c, derinlik + 1)).join('') + '</ul>';
    return h + '</li>';
  }
  function agacCiz() {
    $('agac').innerHTML = cocuklar(null).map((s) => satirHTML(s, 0)).join('') || '<li class="yan-not" style="padding:4px 10px">Henüz sayfa yok.</li>';
    const fav = [...sayfalar.values()].filter((s) => canli(s) && s.favori).sort((a, b) => sade(ad(a)).localeCompare(sade(ad(b))));
    $('favoriKutu').classList.toggle('gizli', !fav.length);
    $('favoriler').innerHTML = fav.map((s) => satirHTML(s, 0, true)).join('');
    const cop = [...sayfalar.values()].filter((s) => s.silindi && !(s.ust && sayfalar.get(s.ust) && sayfalar.get(s.ust).silindi)).length;
    $('copSay').textContent = cop ? '(' + cop + ')' : '';
  }
  function yanAc(acik) { $('uyg').classList.toggle('yan-acik', acik); }
  $('menuAc').addEventListener('click', () => {
    hemenKaydet();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    yanAc(true);
  });
  $('yanKapat').addEventListener('click', () => yanAc(false));
  $('perde').addEventListener('click', () => yanAc(false));
  $('yan').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ac) {
      const id = b.dataset.ac;
      if (acikDallar.has(id)) acikDallar.delete(id); else acikDallar.add(id);
      dallariKaydet(); agacCiz();
    } else if (b.dataset.git) {
      ac(b.dataset.git);
      if (matchMedia('(max-width:860px)').matches) yanAc(false);
    } else if (b.dataset.ekle) {
      hemenKaydet();
      const s = sayfaOlustur(b.dataset.ekle);
      ac(s.id, true);
      if (matchMedia('(max-width:860px)').matches) yanAc(false);
    }
  });
  function yeniSayfaAc() {
    hemenKaydet();
    const s = sayfaOlustur(null);
    ac(s.id, true);
    if (matchMedia('(max-width:860px)').matches) yanAc(false);
  }
  $('yeniBtn').addEventListener('click', yeniSayfaAc);
  $('yeniBtn2').addEventListener('click', yeniSayfaAc);
  $('ilkSayfaBtn').addEventListener('click', yeniSayfaAc);

  /* ------------------------------------------------------------ sayfa gösterimi */
  function yolCiz() {
    const z = atalar(aktifId);
    $('yol').innerHTML = z.map((s, i) => '<button type="button" data-git="' + s.id + '">' + esc((s.ikon ? s.ikon + ' ' : '') + ad(s)) + '</button>' + (i < z.length - 1 ? '<i>/</i>' : '')).join('');
  }
  $('yol').addEventListener('click', (e) => { const b = e.target.closest('button[data-git]'); if (b && b.dataset.git !== aktifId) ac(b.dataset.git); });

  function belgeBosMu() {
    const t = belge.textContent.replace(/​/g, '').trim();
    return !t && !belge.querySelector('img,table,hr,.alt-sayfa,.not-kutu,ul,ol');
  }
  function altSayfaEtiketleri() {
    belge.querySelectorAll('.alt-sayfa').forEach((el) => {
      const s = sayfalar.get(el.dataset.id);
      el.setAttribute('contenteditable', 'false');
      if (!s || s.silindi) { el.classList.add('silinmis'); el.querySelector('.as-ad') && (el.querySelector('.as-ad').textContent = (s ? ad(s) : 'Silinmiş sayfa') + ' (silindi)'); return; }
      el.classList.remove('silinmis');
      el.innerHTML = '<span class="as-ikon">' + esc(s.ikon || '📄') + '</span><span class="as-ad">' + esc(ad(s)) + '</span>';
    });
  }
  const BLOK_ETIKET = /^(P|DIV|H1|H2|H3|H4|H5|H6|UL|OL|LI|BLOCKQUOTE|PRE|TABLE|HR|FIGURE)$/;
  function seciliKaydet() {
    const s = sec();
    if (!s || !s.rangeCount || !belge.contains(s.anchorNode)) return null;
    const r = s.getRangeAt(0);
    return [r.startContainer, r.startOffset, r.endContainer, r.endOffset];
  }
  function seciliGeri(k, yedek) {
    const s = sec();
    if (k && belge.contains(k[0]) && belge.contains(k[2])) {
      try {
        const r = document.createRange();
        r.setStart(k[0], Math.min(k[1], k[0].nodeType === 3 ? k[0].length : k[0].childNodes.length));
        r.setEnd(k[2], Math.min(k[3], k[2].nodeType === 3 ? k[2].length : k[2].childNodes.length));
        s.removeAllRanges(); s.addRange(r);
        return;
      } catch (e) { }
    }
    if (yedek && belge.contains(yedek)) imleciBasaKoy(yedek);
  }
  /* paragrafın içine düşmüş liste, başlık gibi blokları dışarı çıkar (tarayıcı komutları ve yapıştırma bunu yapabiliyor) */
  function icIceDuzelt() {
    const kotu = belge.querySelectorAll('p > ul, p > ol, p > p, p > div, p > h1, p > h2, p > h3, p > blockquote, p > pre, p > table, p > hr, p > figure');
    if (!kotu.length) return;
    const k = seciliKaydet();
    const disler = [...new Set([...kotu].map((x) => x.parentNode))].filter((p) => ![...kotu].some((x) => x !== p && x.contains(p)));
    disler.forEach((p) => {
      const parcalar = [];
      let satir = null;
      [...p.childNodes].forEach((c) => {
        if (c.nodeType === 1 && BLOK_ETIKET.test(c.tagName)) { satir = null; parcalar.push(c); return; }
        if (c.nodeType === 3 && !c.textContent.trim() && !(k && (k[0] === c || k[2] === c))) return;
        if (!satir) { satir = document.createElement('p'); parcalar.push(satir); }
        satir.appendChild(c);
      });
      parcalar.forEach((x) => p.parentNode.insertBefore(x, p));
      p.remove();
    });
    seciliGeri(k);
    if (belge.querySelector('p > ul, p > ol, p > p, p > div, p > h1, p > h2, p > h3, p > blockquote, p > pre')) icIceDuzelt();
  }
  function belgeyiDuzenle() {
    /* üst seviyedeki çıplak metin ve satır sonlarını paragraf yap; tablo, ayırıcı gibi bloklardan sonra yazılabilir satır bırak */
    const kayitliSecim = seciliKaydet();
    [...belge.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        if (n.textContent.trim()) { const p = document.createElement('p'); belge.insertBefore(p, n); p.appendChild(n); } else n.remove();
      } else if (n.nodeType === 1 && n.tagName === 'BR') { const p = document.createElement('p'); p.innerHTML = '<br>'; belge.replaceChild(p, n); }
      else if (n.nodeType === 1 && n.tagName === 'TABLE') { const k = document.createElement('div'); k.className = 'tablo-kap'; belge.insertBefore(k, n); k.appendChild(n); }
    });
    belge.querySelectorAll('.not-kutu .not-ikon').forEach((x) => x.setAttribute('contenteditable', 'false'));
    /* not kutusunun metni hep paragraflardan oluşsun: Enter kutuyu ikiye bölmesin */
    belge.querySelectorAll('.not-metin').forEach((nm) => {
      let satir = null;
      [...nm.childNodes].forEach((c) => {
        const blokMu = c.nodeType === 1 && BLOK_ETIKET.test(c.tagName);
        if (blokMu) { satir = null; return; }
        if (c.nodeType === 3 && !c.textContent.trim() && !satir) { c.remove(); return; }
        if (!satir) { satir = document.createElement('p'); nm.insertBefore(satir, c); }
        satir.appendChild(c);
      });
      if (!nm.firstElementChild) nm.innerHTML = '<p><br></p>';
    });
    icIceDuzelt();
    const son = belge.lastElementChild;
    if (!son || /^(HR|FIGURE|TABLE|PRE|BLOCKQUOTE)$/.test(son.tagName) || son.matches('.tablo-kap,.alt-sayfa,.not-kutu,ul,ol,h1,h2,h3')) {
      const p = document.createElement('p'); p.innerHTML = '<br>'; belge.appendChild(p);
    }
    if (kayitliSecim) seciliGeri(kayitliSecim);
  }
  function sayfaCiz() {
    const s = sayfalar.get(aktifId);
    const var_ = !!s && canli(s);
    $('sayfaAlani').classList.toggle('gizli', !var_);
    $('bosEkran').classList.toggle('gizli', var_);
    $('sayfaMenuBtn').classList.toggle('gizli', !var_);
    if (!var_) { $('yol').innerHTML = ''; agacCiz(); document.title = 'Notlar | Ronya Kimya'; return; }
    baslikEl.textContent = s.baslik || '';
    const ib = $('ikonBtn');
    if (s.ikon) { ib.textContent = s.ikon; ib.className = 'ikon-dugme'; }
    else { ib.innerHTML = '☺ Simge ekle'; ib.className = 'ikon-dugme ikon-yok'; }
    const k = $('kapak');
    k.className = 'kapak' + (s.kapak ? ' ' + s.kapak : '') + (s.kapak ? '' : ' gizli');
    $('sayfaAlani').classList.toggle('kapakli', !!s.kapak);
    belge.innerHTML = s.icerik || '<p><br></p>';
    belgeyiDuzenle();
    altSayfaEtiketleri();
    sablonlariCiz();
    document.title = ad(s) + ' | Notlar';
    $('kayit').textContent = '';
    yolCiz();
    agacCiz();
  }
  function ac(id, yeniMi) {
    if (!sayfalar.has(id)) return;
    if (aktifId && aktifId !== id) hemenKaydet();
    aktifId = id;
    ls.yaz('ronya-notlar-son', id);
    atalar(id).slice(0, -1).forEach((a) => acikDallar.add(a.id));
    dallariKaydet();
    const hedef = '#/s/' + id;
    if (location.hash !== hedef) history.pushState(null, '', hedef);
    sayfaCiz();
    window.scrollTo(0, 0);
    if (yeniMi) setTimeout(() => { baslikEl.focus(); }, 60);
  }
  window.addEventListener('popstate', () => {
    const m = /#\/s\/([\w-]+)/.exec(location.hash);
    if (m && sayfalar.has(m[1]) && canli(sayfalar.get(m[1])) && m[1] !== aktifId) { hemenKaydet(); aktifId = m[1]; ls.yaz('ronya-notlar-son', aktifId); sayfaCiz(); }
  });

  /* ------------------------------------------------------------ kaydetme */
  let kayitZaman = null;
  function temizIcerik() {
    const k = belge.cloneNode(true);
    k.querySelectorAll('.ipucu').forEach((x) => { x.classList.remove('ipucu'); x.removeAttribute('data-ph'); if (!x.className) x.removeAttribute('class'); });
    k.querySelectorAll('img.secili').forEach((x) => x.classList.remove('secili'));
    k.querySelectorAll('.secili-blok').forEach((x) => x.classList.remove('secili-blok'));
    return k.innerHTML;
  }
  function degisti() {
    $('kayit').textContent = 'Kaydediliyor…';
    clearTimeout(kayitZaman);
    kayitZaman = setTimeout(hemenKaydet, 600);
  }
  function hemenKaydet() {
    clearTimeout(kayitZaman);
    kayitZaman = null;
    const s = sayfalar.get(aktifId);
    if (!s || s.silindi || $('sayfaAlani').classList.contains('gizli')) return;
    const yeniBaslik = baslikEl.textContent.replace(/\s+/g, ' ').trim(), yeniIcerik = temizIcerik();
    if (yeniBaslik === s.baslik && yeniIcerik === s.icerik) { if ($('kayit').textContent === 'Kaydediliyor…') $('kayit').textContent = 'Kaydedildi'; return; }
    s.baslik = yeniBaslik;
    s.icerik = yeniIcerik;
    s.guncel = Date.now();
    kaliciIste();
    dbYaz(s).then(() => { $('kayit').textContent = 'Kaydedildi'; }, () => { $('kayit').textContent = 'Kaydedilemedi'; bilgi('Kaydedilemedi: cihazda yer kalmamış olabilir.'); });
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hemenKaydet(); });
  window.addEventListener('pagehide', hemenKaydet);

  /* başlık */
  baslikEl.addEventListener('input', () => {
    const s = sayfalar.get(aktifId);
    if (!s) return;
    const t = baslikEl.textContent.replace(/\s+/g, ' ').trim();
    document.querySelectorAll('.satir[data-id="' + s.id + '"] .s-ad').forEach((x) => { x.textContent = t || 'Başlıksız'; });
    const sonYol = $('yol').lastElementChild;
    if (sonYol) sonYol.textContent = (s.ikon ? s.ikon + ' ' : '') + (t || 'Başlıksız');
    if (!baslikEl.textContent && baslikEl.innerHTML) baslikEl.innerHTML = '';
    degisti();
  });
  baslikEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); imleciBasaKoy(belge); }
  });
  baslikEl.addEventListener('paste', (e) => {
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    document.execCommand('insertText', false, t);
  });

  /* ------------------------------------------------------------ seçim ve bloklar */
  const sec = () => window.getSelection();
  function imlecBelgede() {
    const s = sec();
    return s && s.rangeCount && belge.contains(s.anchorNode);
  }
  function aktifBlok() {
    const s = sec();
    if (!s || !s.rangeCount) return null;
    let n = s.anchorNode;
    if (n === belge) return belge.children[Math.min(s.anchorOffset, belge.children.length - 1)] || null;
    if (!belge.contains(n)) return null;
    /* imlecin içinde bulunduğu en içteki blok (paragraf, başlık, liste maddesi, tablo hücresi) */
    while (n && n !== belge) {
      if (n.nodeType === 1 && /^(P|DIV|H1|H2|H3|H4|H5|H6|LI|TD|TH|BLOCKQUOTE|PRE|FIGURE)$/.test(n.tagName) && !n.classList.contains('not-kutu') && !n.classList.contains('tablo-kap')) return n;
      n = n.parentNode;
    }
    return null;
  }
  const ustBlok = (b) => (b ? (b.parentNode === belge ? b : b.closest('#belge > *')) : null);
  function imlectenOnce(blok) {
    const s = sec();
    if (!s || !s.rangeCount || !blok) return '';
    const r = document.createRange();
    try { r.setStart(blok, 0); r.setEnd(s.anchorNode, s.anchorOffset); } catch (e) { return ''; }
    return r.toString();
  }
  function imleciBasaKoy(el) {
    el.focus();
    const r = document.createRange();
    let hedef = el;
    while (hedef.firstChild && hedef.firstChild.nodeType === 1 && !/^(BR|IMG|HR)$/.test(hedef.firstChild.tagName) && hedef.firstChild.getAttribute('contenteditable') !== 'false') hedef = hedef.firstChild;
    r.setStart(hedef, 0); r.collapse(true);
    const s = sec(); s.removeAllRanges(); s.addRange(r);
  }
  function imleciSonaKoy(el) {
    const r = document.createRange();
    r.selectNodeContents(el); r.collapse(false);
    const s = sec(); s.removeAllRanges(); s.addRange(r);
  }
  function geriSil(n) {
    const s = sec();
    for (let i = 0; i < n; i++) s.modify('extend', 'backward', 'character');
    document.execCommand('delete');
  }
  function belgeyeSonaEkle(html) {
    belge.insertAdjacentHTML('beforeend', html);
    belgeyiDuzenle();
  }
  function blokSonrasinaEkle(blok, html, imlecSona) {
    const ust = blok && blok.parentNode === belge ? blok : (blok ? blok.closest('#belge > *') : null);
    const sablon = document.createElement('template');
    sablon.innerHTML = html;
    const ilk = sablon.content.firstElementChild;
    const bos = ust && (ust.tagName === 'P' || (ust.tagName === 'DIV' && !ust.className)) && !ust.textContent.trim() && !ust.querySelector('img');
    if (ust && ust.parentNode === belge) {
      if (bos) belge.replaceChild(sablon.content, ust); else belge.insertBefore(sablon.content, ust.nextSibling);
    } else belge.appendChild(sablon.content);
    belgeyiDuzenle();
    if (imlecSona !== false && ilk) {
      let sonraki = ilk.nextElementSibling;
      if (!sonraki || sonraki.getAttribute('contenteditable') === 'false') { const p = document.createElement('p'); p.innerHTML = '<br>'; belge.insertBefore(p, ilk.nextSibling); sonraki = p; }
      imleciBasaKoy(sonraki);
    }
    degisti();
    return ilk;
  }
  /* ---- listeler: tarayıcı komutları paragrafın içine liste koyduğu için elle yapılır ---- */
  const listeUyar = (l, tur) => !!l && l.tagName === (tur === 'ol' ? 'OL' : 'UL') && l.classList.contains('yapilacak') === (tur === 'todo');
  const listeTuru = (l) => (l.tagName === 'OL' ? 'ol' : l.classList.contains('yapilacak') ? 'todo' : 'ul');
  function yeniListe(tur) {
    const l = document.createElement(tur === 'ol' ? 'ol' : 'ul');
    if (tur === 'todo') l.className = 'yapilacak';
    return l;
  }
  function listeYap(blok, tur) {
    /* blok: P, DIV ya da not kutusu metni içindeki paragraf. Yerine tek maddelik liste koyar, komşu aynı tür listeyle birleştirir. */
    const k = seciliKaydet();
    const li = document.createElement('li');
    while (blok.firstChild) li.appendChild(blok.firstChild);
    if (!li.firstChild) li.innerHTML = '<br>';
    const onceki = blok.previousElementSibling, sonraki = blok.nextElementSibling;
    let liste;
    if (listeUyar(onceki, tur)) { liste = onceki; liste.appendChild(li); blok.remove(); }
    else { liste = yeniListe(tur); liste.appendChild(li); blok.replaceWith(liste); }
    if (listeUyar(sonraki, tur)) { while (sonraki.firstChild) liste.appendChild(sonraki.firstChild); sonraki.remove(); }
    seciliGeri(k, li);
    return li;
  }
  function listeTuruDegistir(liste, tur) {
    let hedef = liste;
    const etiket = tur === 'ol' ? 'OL' : 'UL';
    if (liste.tagName !== etiket) {
      const k = seciliKaydet();
      hedef = document.createElement(etiket.toLowerCase());
      while (liste.firstChild) hedef.appendChild(liste.firstChild);
      liste.replaceWith(hedef);
      seciliGeri(k);
    }
    hedef.classList.toggle('yapilacak', tur === 'todo');
    if (!hedef.className) hedef.removeAttribute('class');
    if (tur !== 'todo') [...hedef.children].forEach((x) => x.removeAttribute('data-ok'));
    return hedef;
  }
  function listedenCik(li) {
    /* maddeyi paragrafa çevirir, liste o noktadan ikiye bölünür */
    while (li.parentNode.parentNode && li.parentNode.parentNode.tagName === 'LI') girintiAzalt(li, true);
    const liste = li.parentNode, ust = liste.parentNode;
    const k = seciliKaydet();
    const p = document.createElement('p');
    const altlar = [];
    [...li.childNodes].forEach((c) => { if (c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)) altlar.push(c); else p.appendChild(c); });
    if (!p.textContent && !p.querySelector('img,br')) p.innerHTML = '<br>';
    const sonrakiler = [];
    for (let n = li.nextElementSibling; n; n = n.nextElementSibling) sonrakiler.push(n);
    const ref = liste.nextSibling;
    ust.insertBefore(p, ref);
    altlar.forEach((a) => ust.insertBefore(a, ref));
    if (sonrakiler.length) { const yeni = liste.cloneNode(false); sonrakiler.forEach((x) => yeni.appendChild(x)); ust.insertBefore(yeni, ref); }
    li.remove();
    p.removeAttribute('data-ok');
    if (!liste.children.length) liste.remove();
    seciliGeri(k, p);
    return p;
  }
  function girinti(li) {
    const onceki = li.previousElementSibling;
    if (!onceki || onceki.tagName !== 'LI') return false;
    const liste = li.parentNode;
    const k = seciliKaydet();
    let alt = onceki.lastElementChild;
    if (!alt || !/^(UL|OL)$/.test(alt.tagName)) { alt = liste.cloneNode(false); onceki.appendChild(alt); }
    alt.appendChild(li);
    seciliGeri(k, li);
    return true;
  }
  function girintiAzalt(li, sessiz) {
    const liste = li.parentNode, ustLi = liste.parentNode;
    if (!ustLi || ustLi.tagName !== 'LI') { if (!sessiz) listedenCik(li); return; }
    const k = seciliKaydet();
    const sonrakiler = [];
    for (let n = li.nextElementSibling; n; n = n.nextElementSibling) sonrakiler.push(n);
    if (sonrakiler.length) {
      let alt = li.lastElementChild;
      if (!alt || !/^(UL|OL)$/.test(alt.tagName)) { alt = liste.cloneNode(false); li.appendChild(alt); }
      sonrakiler.forEach((x) => alt.appendChild(x));
    }
    ustLi.after(li);
    if (!liste.children.length) liste.remove();
    seciliGeri(k, li);
  }
  function blokUygula(tur) {
    belge.focus();
    let blok = aktifBlok();
    const maddeyi = () => { const b = aktifBlok(); return b && b.closest ? b.closest('li') : null; };
    switch (tur) {
      case 'p': case 'h1': case 'h2': case 'h3': case 'quote': case 'code': {
        const li = maddeyi();
        if (li) listedenCik(li);
        const b2 = aktifBlok();
        const etiket = ({ quote: 'blockquote', code: 'pre' }[tur] || tur);
        if (b2 && b2.tagName.toLowerCase() !== etiket) document.execCommand('formatBlock', false, '<' + etiket + '>');
        break;
      }
      case 'ul': case 'ol': case 'todo': {
        const li = maddeyi();
        if (li) { listeTuruDegistir(li.parentNode, tur); break; }
        let b = aktifBlok();
        if (!b) break;
        if (/^(TD|TH|FIGURE)$/.test(b.tagName)) break;
        if (/^(H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE)$/.test(b.tagName)) { document.execCommand('formatBlock', false, '<p>'); b = aktifBlok(); }
        if (b && b.classList.contains('not-metin')) { const p = document.createElement('p'); while (b.firstChild) p.appendChild(b.firstChild); b.appendChild(p); b = p; }
        if (b && (b.tagName === 'P' || (b.tagName === 'DIV' && !b.className))) listeYap(b, tur);
        break;
      }
      case 'callout': {
        const html = '<div class="not-kutu"><span class="not-ikon" contenteditable="false">💡</span><div class="not-metin"><p><br></p></div></div>';
        const kutu = blokSonrasinaEkle(blok, html, false);
        if (kutu) imleciBasaKoy(kutu.querySelector('.not-metin p'));
        break;
      }
      case 'hr': blokSonrasinaEkle(blok, '<hr>'); break;
      case 'table': {
        const satir = (h) => '<tr>' + [0, 1, 2].map(() => '<' + h + '><br></' + h + '>').join('') + '</tr>';
        const k = blokSonrasinaEkle(blok, '<div class="tablo-kap"><table><tbody>' + satir('th') + satir('td') + satir('td') + '</tbody></table></div>', false);
        if (k) imleciBasaKoy(k.querySelector('th'));
        break;
      }
      case 'img': resimSecBlok = blok; $('resimDosya').value = ''; $('resimDosya').click(); break;
      case 'page': {
        const b = blok && blok.parentNode === belge ? blok : (blok && blok.closest ? blok.closest('#belge > *') : null);
        const s = sayfaOlustur(aktifId, {});
        /* sayfaOlustur bağlantıyı sayfanın sonuna ekler: imlecin olduğu yere taşı */
        const el = belge.querySelector('.alt-sayfa[data-id="' + s.id + '"]');
        if (el && b && b !== el && b.parentNode === belge) {
          if ((b.tagName === 'P' || (b.tagName === 'DIV' && !b.className)) && !b.textContent.trim() && !b.querySelector('img')) belge.replaceChild(el, b);
          else b.after(el);
        }
        belgeyiDuzenle();
        hemenKaydet();
        ac(s.id, true);
        break;
      }
      case 'date': document.execCommand('insertText', false, tarihYaz(new Date())); break;
    }
    degisti();
    durumGuncelle();
  }

  /* ------------------------------------------------------------ / menüsü */
  const S = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
  const BLOKLAR = [
    { k: 'p', ad: 'Metin', ac: 'Düz paragraf', ara: 'metin yazi paragraf duz', i: 'T' },
    { k: 'h1', ad: 'Büyük başlık', ac: 'Bölüm başlığı', ara: 'baslik buyuk h1', i: 'H1' },
    { k: 'h2', ad: 'Orta başlık', ac: 'Alt bölüm başlığı', ara: 'baslik orta h2', i: 'H2' },
    { k: 'h3', ad: 'Küçük başlık', ac: 'Kısa başlık', ara: 'baslik kucuk h3', i: 'H3' },
    { k: 'todo', ad: 'Yapılacaklar', ac: 'İşaretlenebilir kutular', ara: 'yapilacak gorev kutu onay liste todo', i: '<svg ' + S + '><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.5l3 3 5-6"/></svg>' },
    { k: 'ul', ad: 'Madde listesi', ac: 'Noktalı liste', ara: 'madde liste nokta', i: '<svg ' + S + '><path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="18" r="1" fill="currentColor"/></svg>' },
    { k: 'ol', ad: 'Numaralı liste', ac: '1, 2, 3 diye sıralı', ara: 'numarali liste sirali', i: '1.' },
    { k: 'callout', ad: 'Not kutusu', ac: 'Dikkat çeken renkli kutu', ara: 'not kutu uyari bilgi dikkat callout', i: '💡' },
    { k: 'quote', ad: 'Alıntı', ac: 'Söz ya da tanım', ara: 'alinti soz tanim', i: '<svg ' + S + '><path d="M6 6v12M10 9h9M10 13h9M10 17h6"/></svg>' },
    { k: 'table', ad: 'Tablo', ac: 'Satır ve sütunlar', ara: 'tablo cizelge', i: '<svg ' + S + '><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10M15 10v10"/></svg>' },
    { k: 'img', ad: 'Resim', ac: 'Fotoğraf ya da görsel', ara: 'resim fotograf gorsel foto', i: '<svg ' + S + '><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.8"/><path d="M21 16l-5.5-5.5L5 20"/></svg>' },
    { k: 'page', ad: 'Alt sayfa', ac: 'Bu sayfanın içinde yeni sayfa', ara: 'sayfa alt yeni', i: '<svg ' + S + '><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>' },
    { k: 'hr', ad: 'Ayırıcı çizgi', ac: 'Bölümleri ayır', ara: 'ayirici cizgi', i: '<svg ' + S + '><path d="M4 12h16"/></svg>' },
    { k: 'code', ad: 'Kod ya da düz metin', ac: 'Eşit genişlikte yazı', ara: 'kod duz metin', i: '<svg ' + S + '><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>' },
    { k: 'date', ad: 'Bugünün tarihi', ac: tarihYaz(new Date()), ara: 'tarih bugun gun', i: '<svg ' + S + '><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>' }
  ];
  let menu = null;          /* { el, tur:'slash'|'blok', liste, secili, sorgu, uz } */
  function menuKapat() { if (menu) { menu.el.remove(); menu = null; } }
  function konumla(el, rect, ust) {
    const vv = window.visualViewport;
    const gorH = vv ? vv.height : window.innerHeight, gorY = vv ? vv.offsetTop : 0;
    el.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - el.offsetWidth - 8)) + 'px';
    const alta = rect.bottom + 6, ustune = rect.top - el.offsetHeight - 6;
    const sigarAlta = alta + el.offsetHeight <= gorY + gorH - 64;
    el.style.top = ((ust || !sigarAlta) && ustune > gorY + 8 ? ustune : Math.min(alta, gorY + gorH - el.offsetHeight - 64)) + 'px';
  }
  function imlecKutusu() {
    const s = sec();
    if (s && s.rangeCount) {
      const r = s.getRangeAt(0).cloneRange();
      r.collapse(true);
      const k = r.getClientRects()[0] || r.getBoundingClientRect();
      if (k && (k.top || k.left)) return k;
    }
    const b = aktifBlok();
    return b ? b.getBoundingClientRect() : belge.getBoundingClientRect();
  }
  function menuCiz() {
    if (!menu) return;
    const q = sade(menu.sorgu || '');
    menu.liste = BLOKLAR.filter((b) => !q || sade(b.ad).indexOf(q) >= 0 || b.ara.indexOf(q) >= 0);
    if (menu.secili >= menu.liste.length) menu.secili = 0;
    menu.el.innerHTML = '<div class="baslik">Blok ekle</div>' + (menu.liste.length ? menu.liste.map((b, i) =>
      '<button type="button" class="secenek' + (i === menu.secili ? ' secili' : '') + '" data-i="' + i + '"><span class="k">' + b.i + '</span><span><b>' + b.ad + '</b><small>' + esc(b.ac) + '</small></span></button>').join('')
      : '<div class="bos">Eşleşen blok yok</div>');
  }
  function menuAc(tur, uz) {
    menuKapat();
    const el = document.createElement('div');
    el.className = 'acilir';
    document.body.appendChild(el);
    menu = { el, tur, liste: [], secili: 0, sorgu: '', uz: uz || 0 };
    menuCiz();
    if (tur === 'blok') konumla(el, arac.getBoundingClientRect(), true);
    else konumla(el, imlecKutusu());
    el.addEventListener('pointerdown', (e) => e.preventDefault());
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (b) menuSec(+b.dataset.i);
    });
  }
  function menuSec(i) {
    if (!menu) return;
    const b = menu.liste[i];
    const slash = menu.tur === 'slash', n = 1 + (menu.sorgu || '').length;
    menuKapat();
    if (!b) return;
    if (slash) geriSil(n);
    blokUygula(b.k);
  }

  /* ------------------------------------------------------------ düzenleyici olayları */
  const KISAYOL = [[/^#[\s]$/, 'h1'], [/^##[\s]$/, 'h2'], [/^###[\s]$/, 'h3'], [/^[-*•][\s]$/, 'ul'], [/^1[.)][\s]$/, 'ol'],
    [/^\[\s?\][\s]$/, 'todo'], [/^>[\s]$/, 'quote'], [/^```[\s]?$/, 'code']];
  belge.addEventListener('input', (e) => {
    icIceDuzelt();
    const blok = aktifBlok();
    if (e.inputType === 'insertText' && blok) {
      const once = imlectenOnce(blok);
      if (e.data === '/' && (once === '/' || /[\s]\/$/.test(once))) { menuAc('slash', once.length); degisti(); return; }
      const hucrede = /^(TD|TH)$/.test(blok.tagName);
      if (!hucrede && (e.data === ' ' || e.data === ' ' || (e.data === '`' && once === '```'))) {
        for (const [re, tur] of KISAYOL) {
          if (re.test(once) && blok.textContent.length === once.length) {
            geriSil(once.length);
            blokUygula(tur);
            return;
          }
        }
      }
      if (e.data === '-' && once === '---' && blok.textContent === '---' && blok.parentNode === belge) {
        geriSil(3);
        blokUygula('hr');
        return;
      }
    }
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
      const li = blok && blok.tagName === 'LI' ? blok : null;
      if (li && li.parentNode.classList.contains('yapilacak') && !li.textContent.trim()) li.removeAttribute('data-ok');
    }
    if (menu && menu.tur === 'slash') {
      const once = imlectenOnce(blok);
      if (once.length < menu.uz || once.charAt(menu.uz - 1) !== '/') menuKapat();
      else {
        menu.sorgu = once.slice(menu.uz);
        if (/\s{2}/.test(menu.sorgu) || menu.sorgu.length > 24) menuKapat(); else { menuCiz(); if (!menu.liste.length && menu.sorgu.length > 3) menuKapat(); }
      }
    }
    if (!belge.firstChild) belge.innerHTML = '<p><br></p>';
    $('sablonlar').classList.add('gizli');
    durumGuncelle();
    degisti();
  });
  let menuEnterYutuldu = false;
  belge.addEventListener('keydown', (e) => {
    menuEnterYutuldu = false;
    const secili = belge.querySelector('.secili-blok');
    if (secili && e.key !== 'Backspace') secili.classList.remove('secili-blok');
    if (menu && (menu.tur === 'slash' || menu.tur === 'blok')) {
      if (e.key === 'ArrowDown') { e.preventDefault(); menu.secili = (menu.secili + 1) % Math.max(1, menu.liste.length); menuCiz(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); menu.secili = (menu.secili - 1 + menu.liste.length) % Math.max(1, menu.liste.length); menuCiz(); return; }
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); menuEnterYutuldu = true; menuSec(menu.secili); return; }
      if (e.key === 'Escape') { e.preventDefault(); menuKapat(); return; }
    }
    if (e.key === 'Tab') {
      const b = aktifBlok();
      const li = b && b.closest('li');
      if (li) { e.preventDefault(); if (e.shiftKey) girintiAzalt(li); else girinti(li); degisti(); }
      else if (b && /^(TD|TH)$/.test(b.tagName)) { e.preventDefault(); hucreGec(b, e.shiftKey ? -1 : 1); }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); baglantiEkle(); }
  });
  /* Enter ve geri silme beforeinput ile yakalanır: telefon klavyesinde de güvenilir çalışır */
  belge.addEventListener('beforeinput', (e) => {
    if (e.isComposing) return;
    const t = e.inputType;
    if (t === 'deleteContentBackward') { if (geriSilOzel()) e.preventDefault(); return; }
    const secili = belge.querySelector('.secili-blok');
    if (secili) secili.classList.remove('secili-blok');
    if (t === 'insertParagraph' && enterOzel()) e.preventDefault();
  });
  function imlectenSonra(blok) {
    const s = sec();
    const r = document.createRange();
    try { r.setStart(s.focusNode, s.focusOffset); r.setEnd(blok, blok.childNodes.length); } catch (e) { return 'x'; }
    return r.toString();
  }
  const altListedeMi = (li) => !!(li.parentNode.parentNode && li.parentNode.parentNode.tagName === 'LI');
  function geriSilOzel() {
    const s = sec();
    if (!s.rangeCount || !s.isCollapsed) return false;
    const b = aktifBlok();
    if (!b) return false;
    const li = b.closest('li');
    if (li && imlectenOnce(li) === '') {
      /* madde başında geri silme: alt maddeyse bir seviye çık, değilse paragraf olsun */
      if (altListedeMi(li)) girintiAzalt(li); else listedenCik(li);
      degisti(); durumGuncelle();
      return true;
    }
    if (imlectenOnce(b) !== '') return false;
    if (/^(H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE)$/.test(b.tagName)) { document.execCommand('formatBlock', false, '<p>'); degisti(); durumGuncelle(); return true; }
    const nm = b.closest('.not-metin');
    if (nm && imlectenOnce(nm) === '') {
      /* not kutusu başında geri silme: kutuyu kaldır, yazı paragraf olarak kalsın */
      const kutu = nm.closest('.not-kutu');
      if (!nm.textContent.trim() && !nm.querySelector('img')) {
        const p = document.createElement('p'); p.innerHTML = '<br>';
        kutu.replaceWith(p); imleciBasaKoy(p);
      } else {
        const k = seciliKaydet();
        [...nm.childNodes].forEach((c) => kutu.parentNode.insertBefore(c, kutu));
        kutu.remove();
        seciliGeri(k);
      }
      degisti(); durumGuncelle();
      return true;
    }
    /* önceki blok bir alt sayfa bağlantısıysa: ilk basışta seç, ikincide bağlantıyı kaldır (sayfa silinmez) */
    const onceki = b.parentNode === belge ? b.previousElementSibling : null;
    if (onceki && onceki.classList.contains('alt-sayfa')) {
      if (onceki.classList.contains('secili-blok')) {
        onceki.remove();
        degisti();
        bilgi('Bağlantı kaldırıldı. Sayfa sol menüde duruyor.');
      } else onceki.classList.add('secili-blok');
      return true;
    }
    const secili = belge.querySelector('.secili-blok');
    if (secili) secili.classList.remove('secili-blok');
    return false;
  }
  function enterOzel() {
    const s = sec();
    if (!s.rangeCount) return false;
    if (menu && (menu.tur === 'slash' || menu.tur === 'blok')) { menuSec(menu.secili); return true; }
    /* aynı Enter basışı keydown'da menü seçimi için kullanıldıysa (telefon klavyesi keydown'ı durdurmayabilir) */
    if (menuEnterYutuldu) { menuEnterYutuldu = false; return true; }
    const b = aktifBlok();
    if (!b) return false;
    const li = b.closest('li');
    if (li && s.isCollapsed && !li.textContent.replace(/​/g, '').trim() && !li.querySelector('img')) {
      /* boş maddede Enter: listeden çık (alt maddeyse bir seviye yukarı) */
      if (altListedeMi(li)) girintiAzalt(li); else listedenCik(li);
      degisti(); durumGuncelle();
      return true;
    }
    if (b.tagName === 'PRE') { document.execCommand('insertLineBreak'); degisti(); return true; }
    if (b.tagName === 'BLOCKQUOTE' && s.isCollapsed && imlectenSonra(b) === '') {
      const p = document.createElement('p'); p.innerHTML = '<br>';
      b.after(p); imleciBasaKoy(p); degisti(); durumGuncelle();
      return true;
    }
    return false;
  }
  function hucreGec(h, yon) {
    const tum = [...h.closest('table').querySelectorAll('th,td')];
    const i = tum.indexOf(h) + yon;
    if (i >= 0 && i < tum.length) imleciBasaKoy(tum[i]);
    else if (yon > 0) { tabloIslem('satir'); const t2 = [...h.closest('table').querySelectorAll('th,td')]; imleciBasaKoy(t2[t2.length - h.closest('tr').children.length]); }
  }
  /* dokunulabilir özel yerler: yapılacak kutusu, alt sayfa bağlantısı, not kutusu simgesi.
     Telefonda bunlara dokununca klavye açılmasın diye dokunma bitişinde yakalanır. */
  function ozelHedef(hedef, x) {
    if (!hedef || !hedef.closest) return null;
    const li = hedef.closest('ul.yapilacak > li');
    if (li && x - li.getBoundingClientRect().left < 32) return { tur: 'kutu', el: li };
    const as = hedef.closest('.alt-sayfa');
    if (as) return { tur: 'sayfa', el: as };
    const ni = hedef.closest('.not-ikon');
    if (ni) return { tur: 'ikon', el: ni };
    return null;
  }
  function ozelUygula(o) {
    if (o.tur === 'kutu') {
      if (o.el.getAttribute('data-ok') === '1') o.el.removeAttribute('data-ok'); else o.el.setAttribute('data-ok', '1');
      degisti();
    } else if (o.tur === 'sayfa') {
      const s = sayfalar.get(o.el.dataset.id);
      if (s && !s.silindi) ac(s.id); else bilgi('Bu sayfa çöp kutusunda.');
    } else if (o.tur === 'ikon') {
      const SIRA = [['💡', ''], ['⚠️', 'sa'], ['📌', 'bl'], ['✅', 'gr'], ['❗', 'rd'], ['ℹ️', 'bl']];
      const kutu = o.el.closest('.not-kutu');
      let i = SIRA.findIndex((x) => x[0] === o.el.textContent);
      i = (i + 1) % SIRA.length;
      o.el.textContent = SIRA[i][0];
      kutu.className = 'not-kutu' + (SIRA[i][1] ? ' ' + SIRA[i][1] : '');
      degisti();
    }
  }
  let dokunus = null;
  belge.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    dokunus = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, z: Date.now(), h: e.target } : null;
  }, { passive: true });
  belge.addEventListener('touchmove', (e) => {
    if (!dokunus) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - dokunus.x) > 10 || Math.abs(t.clientY - dokunus.y) > 10) dokunus = null;
  }, { passive: true });
  belge.addEventListener('touchend', (e) => {
    const d = dokunus;
    dokunus = null;
    if (!d || Date.now() - d.z > 700) return;
    const o = ozelHedef(d.h, d.x);
    if (o) { e.preventDefault(); ozelUygula(o); }
  }, { passive: false });
  belge.addEventListener('mousedown', (e) => { if (ozelHedef(e.target, e.clientX)) e.preventDefault(); });
  belge.addEventListener('click', (e) => {
    const o = ozelHedef(e.target, e.clientX);
    if (o) { e.preventDefault(); ozelUygula(o); return; }
    const a = e.target.closest('a[href]');
    if (a && (e.metaKey || e.ctrlKey)) { window.open(a.href, '_blank', 'noopener'); }
  });

  /* yapıştırma: yalnızca izin verilen biçimler */
  const IZIN = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', CODE: 'code', MARK: 'mark', A: 'a', BR: 'br', P: 'p', DIV: 'p',
    H1: 'h1', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', PRE: 'pre', HR: 'hr',
    TABLE: 'table', THEAD: 'tbody', TBODY: 'tbody', TR: 'tr', TD: 'td', TH: 'th', IMG: 'img', SUB: 'sub', SUP: 'sup' };
  function temizle(kaynak) {
    const out = document.createDocumentFragment();
    const yur = (n, hedef) => {
      n.childNodes.forEach((c) => {
        if (c.nodeType === 3) { hedef.appendChild(document.createTextNode(c.textContent)); return; }
        if (c.nodeType !== 1 || /^(SCRIPT|STYLE|META|LINK|TITLE|HEAD|NOSCRIPT|IFRAME|OBJECT|SVG|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(c.tagName)) return;
        const t = IZIN[c.tagName];
        if (!t) { yur(c, hedef); return; }
        const el = document.createElement(t);
        if (t === 'a') { const h = c.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:)/i.test(h)) el.setAttribute('href', h); else { yur(c, hedef); return; } }
        if (t === 'img') { const s = c.getAttribute('src') || ''; if (!/^(https:|data:image\/)/i.test(s)) return; el.setAttribute('src', s); el.setAttribute('alt', c.getAttribute('alt') || ''); }
        if (t === 'ul' && c.classList.contains('yapilacak')) el.className = 'yapilacak';
        if (t === 'li' && c.getAttribute('data-ok') === '1') el.setAttribute('data-ok', '1');
        hedef.appendChild(el);
        yur(c, el);
      });
    };
    yur(kaynak, out);
    const kap = document.createElement('div');
    kap.appendChild(out);
    kap.querySelectorAll('table').forEach((t) => { if (!t.parentNode.classList || !t.parentNode.classList.contains('tablo-kap')) { const k = document.createElement('div'); k.className = 'tablo-kap'; t.replaceWith(k); k.appendChild(t); } });
    return kap.innerHTML;
  }
  belge.addEventListener('paste', (e) => {
    const cd = e.clipboardData || window.clipboardData;
    if (!cd) return;
    const dosyalar = [...(cd.files || [])].filter((f) => /^image\//.test(f.type));
    if (dosyalar.length) { e.preventDefault(); resimEkle(dosyalar[0], aktifBlok()); return; }
    const html = cd.getData('text/html'), metin = cd.getData('text/plain');
    e.preventDefault();
    if (html) {
      const d = new DOMParser().parseFromString(html, 'text/html');
      const temiz = temizle(d.body);
      if (temiz.trim()) { document.execCommand('insertHTML', false, temiz); belgeyiDuzenle(); degisti(); return; }
    }
    if (!metin) return;
    if (/^https?:\/\/\S+$/.test(metin.trim()) && !sec().isCollapsed) { document.execCommand('createLink', false, metin.trim()); degisti(); return; }
    const satirlar = metin.replace(/\r\n?/g, '\n').split('\n');
    if (satirlar.length === 1) document.execCommand('insertText', false, metin);
    else document.execCommand('insertHTML', false, satirlar.map((s) => '<p>' + (esc(s) || '<br>') + '</p>').join(''));
    degisti();
  });

  /* ipucu yazısı ve araç çubuğu durumu */
  let ipucuEl = null;
  function durumGuncelle() {
    if (ipucuEl) { ipucuEl.classList.remove('ipucu'); ipucuEl.removeAttribute('data-ph'); if (!ipucuEl.className) ipucuEl.removeAttribute('class'); ipucuEl = null; }
    const odak = document.activeElement === belge && imlecBelgede();
    const b = odak ? aktifBlok() : null;
    const notMetin = b && b.classList && b.classList.contains('not-metin');
    if (b && !b.textContent && !b.querySelector('img,ul,ol') && /^(P|DIV|H1|H2|H3|LI)$/.test(b.tagName) && (notMetin || !(b.className && b.tagName === 'DIV'))) {
      const tekBos = belge.children.length === 1;
      b.setAttribute('data-ph', notMetin ? 'Not yaz' : /^H/.test(b.tagName) ? 'Başlık' : b.tagName === 'LI' ? (b.parentNode.classList.contains('yapilacak') ? 'Yapılacak' : 'Liste') : tekBos ? 'Yazmaya başla ya da / ile blok ekle' : '/ yazarak blok ekle');
      b.classList.add('ipucu');
      ipucuEl = b;
    }
    const tablo = b && b.closest && b.closest('td,th');
    arac.querySelectorAll('.tablo-d').forEach((x) => x.classList.toggle('gizli', !tablo));
    const a = odak && sec().anchorNode && (sec().anchorNode.nodeType === 1 ? sec().anchorNode : sec().anchorNode.parentNode).closest('a[href]');
    const ab = arac.querySelector('[data-k="linkac"]');
    if (ab) ab.classList.toggle('gizli', !a);
    ['bold', 'italic', 'underline', 'strikeThrough'].forEach((k) => {
      const d = arac.querySelector('[data-k="' + k + '"]');
      if (d) { let on = false; try { on = odak && document.queryCommandState(k); } catch (e) { } d.classList.toggle('aktif', on); }
    });
  }
  /* telefonda klavyenin üstündeki araç çubuğu imlecin olduğu satırı örtmesin */
  let gorunurZaman = 0;
  function imleciGorunurYap() {
    cancelAnimationFrame(gorunurZaman);
    gorunurZaman = requestAnimationFrame(() => {
      if (arac.classList.contains('gizli') || document.activeElement !== belge || !imlecBelgede()) return;
      const k = imlecKutusu();
      if (!k || (!k.top && !k.bottom)) return;
      const ust = arac.getBoundingClientRect().top;
      const fark = k.bottom + 14 - ust;
      if (fark > 0 && fark < window.innerHeight) window.scrollBy(0, fark);
    });
  }
  document.addEventListener('selectionchange', () => {
    if (menu && menu.tur === 'slash' && !imlecBelgede()) menuKapat();
    durumGuncelle();
    imleciGorunurYap();
  });

  /* ------------------------------------------------------------ resim */
  let resimSecBlok = null;
  $('resimDosya').addEventListener('change', function () {
    const f = this.files && this.files[0];
    if (f) resimEkle(f, resimSecBlok);
  });
  function resimEkle(dosya, blok) {
    const url = URL.createObjectURL(dosya);
    const img = new Image();
    img.onload = () => {
      const enb = 1600, oran = Math.min(1, enb / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * oran); c.height = Math.round(img.naturalHeight * oran);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const veri = c.toDataURL(/png$/i.test(dosya.type) && c.width * c.height < 600000 ? 'image/png' : 'image/jpeg', 0.85);
      URL.revokeObjectURL(url);
      belge.focus();
      blokSonrasinaEkle(blok, '<figure><img src="' + veri + '" alt=""></figure>');
    };
    img.onerror = () => { URL.revokeObjectURL(url); bilgi('Bu resim açılamadı (HEIC ise önce JPEG olarak paylaş).'); };
    img.src = url;
  }

  /* ------------------------------------------------------------ tablo işlemleri */
  function tabloIslem(ne) {
    const b = aktifBlok();
    const h = b && b.closest && b.closest('td,th');
    if (!h) return;
    const tr = h.parentNode, tablo = h.closest('table'), sutun = [...tr.children].indexOf(h);
    const satirlar = [...tablo.querySelectorAll('tr')];
    if (ne === 'satir') {
      const yeni = document.createElement('tr');
      for (let i = 0; i < tr.children.length; i++) { const td = document.createElement('td'); td.innerHTML = '<br>'; yeni.appendChild(td); }
      tr.after(yeni); imleciBasaKoy(yeni.children[Math.max(0, sutun)]);
    } else if (ne === 'sutun') {
      satirlar.forEach((r, ri) => { const ref = r.children[sutun]; const c = document.createElement(ref && ref.tagName === 'TH' ? 'th' : 'td'); c.innerHTML = '<br>'; if (ref) ref.after(c); else r.appendChild(c); });
      imleciBasaKoy(tr.children[sutun + 1]);
    } else if (ne === 'satirSil') {
      if (satirlar.length <= 1) { tablo.closest('.tablo-kap') ? tablo.closest('.tablo-kap').remove() : tablo.remove(); belgeyiDuzenle(); }
      else { const sonraki = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); imleciBasaKoy(sonraki.children[Math.min(sutun, sonraki.children.length - 1)]); }
    } else if (ne === 'sutunSil') {
      if (tr.children.length <= 1) { tablo.closest('.tablo-kap') ? tablo.closest('.tablo-kap').remove() : tablo.remove(); belgeyiDuzenle(); }
      else { satirlar.forEach((r) => { if (r.children[sutun]) r.children[sutun].remove(); }); imleciBasaKoy(tr.children[Math.min(sutun, tr.children.length - 1)]); }
    }
    degisti();
  }

  /* ------------------------------------------------------------ bağlantı */
  function baglantiEkle() {
    const s = sec();
    const kayitli = s.rangeCount ? s.getRangeAt(0).cloneRange() : null;
    pencere('Bağlantı ekle', '<input type="url" id="bagUrl" placeholder="https://…" inputmode="url" autocapitalize="off"><div style="display:flex;gap:10px;margin-top:12px"><button class="dugme ana" type="button" id="bagTamam">Ekle</button></div>', (p) => {
      const inp = p.querySelector('#bagUrl');
      setTimeout(() => inp.focus(), 50);
      const bitir = () => {
        let u = inp.value.trim();
        kapatPencere();
        if (!u) return;
        if (!/^(https?:|mailto:|tel:)/i.test(u)) u = 'https://' + u;
        belge.focus();
        if (kayitli) { s.removeAllRanges(); s.addRange(kayitli); }
        if (s.isCollapsed) document.execCommand('insertHTML', false, '<a href="' + esc(u) + '">' + esc(u) + '</a>&nbsp;');
        else document.execCommand('createLink', false, u);
        degisti();
      };
      p.querySelector('#bagTamam').addEventListener('click', bitir);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); bitir(); } });
    });
  }

  /* ------------------------------------------------------------ araç çubuğu */
  const ARACLAR = [
    { k: 'blok', i: '<svg ' + S + '><path d="M12 5v14M5 12h14"/></svg>', t: 'Blok ekle' },
    { k: 'todo', i: '<svg ' + S + '><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.5l3 3 5-6"/></svg>', t: 'Yapılacak' },
    { k: 'baslik', i: '<span style="font-family:var(--disp);font-weight:700">H</span>', t: 'Başlık' },
    { k: 'ul', i: BLOKLAR[5].i, t: 'Madde listesi' },
    { ayir: true },
    { k: 'bold', i: '<b style="font-size:18px">B</b>', t: 'Kalın' },
    { k: 'italic', i: '<i style="font-size:18px;font-family:Georgia,serif">I</i>', t: 'Eğik' },
    { k: 'underline', i: '<u style="font-size:17px">U</u>', t: 'Altı çizili' },
    { k: 'strikeThrough', i: '<s style="font-size:17px">S</s>', t: 'Üstü çizili' },
    { k: 'vurgu', i: '<span style="background:#FFE58F;border-radius:4px;padding:0 5px">A</span>', t: 'Vurgula' },
    { k: 'link', i: '<svg ' + S + '><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>', t: 'Bağlantı' },
    { k: 'linkac', i: '↗ Aç', t: 'Bağlantıyı aç', gizli: true },
    { ayir: true },
    { k: 'satir', i: '+ Satır', t: 'Satır ekle', tablo: true },
    { k: 'sutun', i: '+ Sütun', t: 'Sütun ekle', tablo: true },
    { k: 'satirSil', i: 'Satır sil', t: 'Satırı sil', tablo: true },
    { k: 'sutunSil', i: 'Sütun sil', t: 'Sütunu sil', tablo: true },
    { k: 'outdent', i: '<svg ' + S + '><path d="M20 6H10M20 12H10M20 18H10M7 9l-3 3 3 3"/></svg>', t: 'Girintiyi azalt' },
    { k: 'indent', i: '<svg ' + S + '><path d="M20 6H10M20 12H10M20 18H10M4 9l3 3-3 3"/></svg>', t: 'Girinti' },
    { k: 'undo', i: '<svg ' + S + '><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>', t: 'Geri al' },
    { k: 'redo', i: '<svg ' + S + '><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>', t: 'Yinele' },
    { k: 'kapat', i: '<svg ' + S + '><rect x="3" y="5" width="18" height="11" rx="2"/><path d="M7 9h.01M11 9h.01M15 9h.01M8 12.5h8M9 20l3 2 3-2"/></svg>', t: 'Klavyeyi kapat' }
  ];
  arac.innerHTML = ARACLAR.map((a) => a.ayir ? '<span class="ayir"></span>' :
    '<button type="button" data-k="' + a.k + '" title="' + a.t + '" aria-label="' + a.t + '" class="' + (a.tablo ? 'tablo-d gizli' : '') + (a.gizli ? ' gizli' : '') + '">' + a.i + '</button>').join('');
  arac.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  arac.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    const baslikta = document.activeElement === baslikEl;
    if (baslikta && !/^(kapat|undo|redo)$/.test(k)) imleciBasaKoy(belge);
    switch (k) {
      case 'blok': if (menu) menuKapat(); else menuAc('blok'); break;
      case 'todo': { const b2 = aktifBlok(); const l = b2 && b2.closest && b2.closest('ul.yapilacak'); if (l) blokUygula('p'); else blokUygula('todo'); break; }
      case 'ul': { const b2 = aktifBlok(); const l = b2 && b2.closest && b2.closest('ul:not(.yapilacak)'); if (l) blokUygula('p'); else blokUygula('ul'); break; }
      case 'baslik': { const b2 = aktifBlok(); const t = b2 && b2.tagName; blokUygula(t === 'H1' ? 'h2' : t === 'H2' ? 'h3' : t === 'H3' ? 'p' : 'h1'); break; }
      case 'bold': case 'italic': case 'underline': case 'strikeThrough': document.execCommand(k); degisti(); break;
      case 'vurgu': {
        let on = false;
        try { on = /255,\s*229,\s*143|ffe58f/i.test(document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor') || ''); } catch (er) { }
        document.execCommand('hiliteColor', false, on ? 'transparent' : '#FFE58F');
        degisti(); break;
      }
      case 'link': baglantiEkle(); break;
      case 'linkac': { const n = sec().anchorNode; const a = n && (n.nodeType === 1 ? n : n.parentNode).closest('a[href]'); if (a) window.open(a.href, '_blank', 'noopener'); break; }
      case 'satir': case 'sutun': case 'satirSil': case 'sutunSil': tabloIslem(k); break;
      case 'indent': case 'outdent': { const b2 = aktifBlok(); const li = b2 && b2.closest('li'); if (li) { if (k === 'indent') girinti(li); else girintiAzalt(li); degisti(); } break; }
      case 'undo': case 'redo': document.execCommand(k); degisti(); break;
      case 'kapat': menuKapat(); document.activeElement && document.activeElement.blur(); break;
    }
    durumGuncelle();
  });
  function aracKonum() {
    const vv = window.visualViewport;
    if (!vv) return;
    const alt = window.innerHeight - (vv.height + vv.offsetTop);
    arac.style.transform = alt > 1 ? 'translateY(' + (-alt) + 'px)' : '';
    imleciGorunurYap();
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', aracKonum); visualViewport.addEventListener('scroll', aracKonum); }
  let aracZaman = null;
  document.addEventListener('focusin', (e) => {
    if (e.target === belge || e.target === baslikEl) { clearTimeout(aracZaman); arac.classList.remove('gizli'); aracKonum(); }
  });
  document.addEventListener('focusout', (e) => {
    if (e.target === belge || e.target === baslikEl) {
      aracZaman = setTimeout(() => {
        if (document.activeElement !== belge && document.activeElement !== baslikEl) {
          arac.classList.add('gizli');
          if (menu && (menu.tur === 'slash' || menu.tur === 'blok')) menuKapat();
          hemenKaydet();
        }
      }, 150);
    }
  });
  window.addEventListener('scroll', () => { $('ust').classList.toggle('golgeli', window.scrollY > 4); }, { passive: true });

  /* ------------------------------------------------------------ pencereler */
  let acikPencere = null;
  function pencere(baslik, icerik, hazir) {
    kapatPencere();
    const t = document.querySelector('.bilgi-satiri');
    if (t) t.classList.add('gizli');
    const el = document.createElement('div');
    el.className = 'cekmece';
    el.innerHTML = '<div class="pano" role="dialog" aria-modal="true"><header><b>' + esc(baslik) + '</b><button type="button" data-kapat aria-label="Kapat">×</button></header><div class="icerik">' + icerik + '</div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-kapat]')) kapatPencere(); });
    acikPencere = el;
    if (hazir) hazir(el);
    return el;
  }
  function kapatPencere() { if (acikPencere) { acikPencere.remove(); acikPencere = null; } }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (acikPencere) kapatPencere(); else if (menu) menuKapat(); } });

  /* simge */
  const SIMGELER = ('📄 📝 📚 📖 📒 📕 📗 📘 🗂️ 📁 📌 📎 🔖 🗓️ 📅 ⏰ ✅ ☑️ ⭐ 🌟 💡 🎯 🏆 📈 📊 🧮 🧪 ⚗️ 🔬 🧬 ⚛️ 🔥 💧 🌱 🍀 ☀️ 🌙 ⚡ 🧠 💭 ❤️ 💼 🏫 👩‍🏫 👨‍🏫 🧑‍🎓 ✏️ 🖊️ 🎨 🎵 🎬 📷 💻 📱 ☕ 🍎 🏠 ✈️ 🛒 🎁 🔑 ⚙️ 🧾 💰 ❗ ❓').split(' ');
  $('ikonBtn').addEventListener('click', () => {
    const s = sayfalar.get(aktifId);
    if (!s) return;
    pencere('Simge seç', '<div class="ikonlar">' + SIMGELER.map((x) => '<button type="button" data-ikon="' + x + '">' + x + '</button>').join('') + '</div>' +
      '<div style="margin-top:12px"><button class="dugme" type="button" data-ikon="">Simgeyi kaldır</button></div>', (p) => {
      p.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ikon]');
        if (!b) return;
        s.ikon = b.dataset.ikon; s.guncel = Date.now();
        dbYaz(s); kapatPencere(); sayfaCiz();
      });
    });
  });

  /* sayfa menüsü */
  const MS = (d) => '<svg ' + S + '>' + d + '</svg>';
  $('sayfaMenuBtn').addEventListener('click', (e) => {
    const s = sayfalar.get(aktifId);
    if (!s) return;
    hemenKaydet();
    menuKapat();
    const ogeler = [
      ['favori', s.favori ? 'Favorilerden çıkar' : 'Favorilere ekle', MS('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>')],
      ['alt', 'Alt sayfa ekle', MS('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M12 11v6M9 14h6"/>')],
      ['kapak', 'Kapak rengi', MS('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/>')],
      ['tasi', 'Başka sayfanın içine taşı', MS('<path d="M5 12h14M13 6l6 6-6 6"/>')],
      ['yukari', 'Yukarı al', MS('<path d="M12 19V5M6 11l6-6 6 6"/>')],
      ['asagi', 'Aşağı al', MS('<path d="M12 5v14M6 13l6 6 6-6"/>')],
      ['kopya', 'Kopyasını oluştur', MS('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>')],
      ['md', 'Markdown olarak indir', MS('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>')],
      ['yazdir', 'Yazdır ya da PDF kaydet', MS('<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>')],
      ['sil', 'Çöp kutusuna taşı', MS('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'), true]
    ];
    const el = document.createElement('div');
    el.className = 'acilir';
    el.innerHTML = ogeler.map((o) => '<button type="button" class="secenek' + (o[3] ? ' tehlike' : '') + '" data-m="' + o[0] + '"><span class="k">' + o[2] + '</span><span><b>' + o[1] + '</b></span></button>').join('') +
      '<div class="bos" style="font-size:13px">Son değişiklik: ' + new Date(s.guncel).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + '</div>';
    document.body.appendChild(el);
    const r = e.currentTarget.getBoundingClientRect();
    el.style.top = (r.bottom + 6) + 'px';
    el.style.left = Math.max(8, r.right - el.offsetWidth) + 'px';
    menu = { el, tur: 'sayfa', liste: [] };
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-m]');
      if (!b) return;
      menuKapat();
      sayfaMenusu(b.dataset.m, s);
    });
  });
  document.addEventListener('pointerdown', (e) => {
    if (menu && !menu.el.contains(e.target) && !e.target.closest('#sayfaMenuBtn') && !e.target.closest('#arac') && !(menu.tur === 'slash' && belge.contains(e.target))) menuKapat();
  });
  function sayfaMenusu(m, s) {
    if (m === 'favori') { s.favori = !s.favori; dbYaz(s); agacCiz(); bilgi(s.favori ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı'); }
    else if (m === 'alt') { const c = sayfaOlustur(s.id); ac(c.id, true); }
    else if (m === 'kapak') {
      const R = [['', 'Kapak yok', '#fff'], ['or', 'Turuncu', '#F85300'], ['bl', 'Mavi', '#0B5C8A'], ['gr', 'Yeşil', '#1B6B4A'], ['pu', 'Mor', '#5B3A8C'], ['sa', 'Sarı', '#E0A100'], ['gri', 'Gri', '#B8AEA5']];
      pencere('Kapak rengi', '<div class="renkler">' + R.map((x) => '<button type="button" data-r="' + x[0] + '" title="' + x[1] + '" style="background:' + x[2] + '">' + (x[0] ? '' : '✕') + '</button>').join('') + '</div>', (p) => {
        p.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; s.kapak = b.dataset.r || null; dbYaz(s); kapatPencere(); sayfaCiz(); });
      });
    } else if (m === 'tasi') {
      const yasak = new Set([s.id, ...tumTorunlar(s.id).map((x) => x.id)]);
      const adaylar = [...sayfalar.values()].filter((x) => canli(x) && !yasak.has(x.id)).sort((a, b) => sade(ad(a)).localeCompare(sade(ad(b))));
      pencere('Nereye taşınsın?', '<input type="search" id="tasiAra" placeholder="Sayfa ara"><ul class="sonuclar" id="tasiListe"></ul>', (p) => {
        const ciz = (q) => {
          q = sade(q);
          p.querySelector('#tasiListe').innerHTML = (q ? '' : '<li><button type="button" data-hedef=""><span class="s-ikon">🏠</span><span><b>En üst seviye</b><small>Kenar çubuğunda ayrı bir sayfa olarak</small></span></button></li>') +
            adaylar.filter((x) => !q || sade(ad(x)).indexOf(q) >= 0).slice(0, 80).map((x) => '<li><button type="button" data-hedef="' + x.id + '"><span class="s-ikon">' + esc(x.ikon || '📄') + '</span><span><b>' + esc(ad(x)) + '</b><small>' + esc(atalar(x.id).slice(0, -1).map(ad).join(' / ') || 'En üst seviye') + '</small></span></button></li>').join('');
        };
        ciz('');
        p.querySelector('#tasiAra').addEventListener('input', (e) => ciz(e.target.value));
        p.addEventListener('click', (e) => {
          const b = e.target.closest('[data-hedef]');
          if (!b) return;
          const hedef = b.dataset.hedef || null;
          s.ust = hedef; s.sira = sonSira(hedef) + 1; s.guncel = Date.now();
          dbYaz(s);
          if (hedef) { acikDallar.add(hedef); dallariKaydet(); }
          kapatPencere(); sayfaCiz();
          bilgi('Taşındı: ' + (hedef ? ad(sayfalar.get(hedef)) : 'en üst seviye'));
        });
      });
    } else if (m === 'yukari' || m === 'asagi') {
      const kardes = cocuklar(s.ust), i = kardes.indexOf(s), j = m === 'yukari' ? i - 1 : i + 1;
      if (j < 0 || j >= kardes.length) { bilgi(m === 'yukari' ? 'Zaten en üstte' : 'Zaten en altta'); return; }
      kardes.forEach((k, n) => { k.sira = n + 1; });
      const t = kardes[i].sira; kardes[i].sira = kardes[j].sira; kardes[j].sira = t;
      kardes.forEach((k) => dbYaz(k));
      agacCiz();
    } else if (m === 'kopya') {
      const harita = new Map();
      const kopyala = (kaynak, ust) => {
        const yeni = Object.assign({}, kaynak, { id: yeniId(), ust: ust, olustur: Date.now(), guncel: Date.now(), favori: false, silindi: null });
        harita.set(kaynak.id, yeni.id);
        sayfalar.set(yeni.id, yeni);
        cocuklar(kaynak.id).forEach((c) => kopyala(c, yeni.id));
        return yeni;
      };
      const kok = kopyala(s, s.ust);
      kok.baslik = ad(s) + ' (kopya)';
      kok.sira = s.sira + 0.5;
      harita.forEach((yeniId_) => {
        const y = sayfalar.get(yeniId_);
        y.icerik = (y.icerik || '').replace(/data-id="([\w-]+)"/g, (t, eski) => harita.has(eski) ? 'data-id="' + harita.get(eski) + '"' : t);
        dbYaz(y);
      });
      if (cocuklar(kok.id).length) { acikDallar.add(kok.id); dallariKaydet(); }
      ac(kok.id);
      bilgi('Kopya oluşturuldu');
    } else if (m === 'md') {
      const metin = '# ' + (s.ikon ? s.ikon + ' ' : '') + ad(s) + '\n\n' + markdown(belge);
      indir(new Blob([metin], { type: 'text/markdown;charset=utf-8' }), dosyaAdi(ad(s)) + '.md');
    } else if (m === 'yazdir') { window.print(); }
    else if (m === 'sil') {
      const alt = torunlar(s.id).length;
      if (!confirm('"' + ad(s) + '"' + (alt ? ' ve ' + alt + ' alt sayfası' : '') + ' çöp kutusuna taşınsın mı?')) return;
      const t = Date.now();
      [s, ...torunlar(s.id)].forEach((x) => { x.silindi = t; dbYaz(x); });
      const sonraki = s.ust && canli(sayfalar.get(s.ust)) ? s.ust : (cocuklar(null)[0] || {}).id;
      aktifId = null;
      if (sonraki) ac(sonraki); else { history.replaceState(null, '', '#'); sayfaCiz(); }
      bilgi('Çöp kutusuna taşındı');
    }
  }
  const dosyaAdi = (s) => (s || 'not').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'not';
  function duzIndir(blob, adi) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = adi; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  /* telefonda paylaşım sayfası (Dosyalara Kaydet) daha güvenilir; olmazsa düz indirme */
  function indir(blob, adi) {
    let dosya = null;
    try { dosya = new File([blob], adi, { type: blob.type }); } catch (e) { }
    const dokunmatik = matchMedia('(hover: none) and (pointer: coarse)').matches;
    let paylasilir = false;
    try { paylasilir = !!(dosya && dokunmatik && navigator.canShare && navigator.canShare({ files: [dosya] })); } catch (e) { }
    if (paylasilir) {
      navigator.share({ files: [dosya], title: adi }).catch((e) => { if (!e || e.name !== 'AbortError') duzIndir(blob, adi); });
      return;
    }
    duzIndir(blob, adi);
  }

  /* Markdown dönüştürücü */
  function markdown(kok) {
    const satir = [];
    const ic = (n) => {
      let s = '';
      n.childNodes.forEach((c) => {
        if (c.nodeType === 3) { s += c.textContent.replace(/ /g, ' '); return; }
        if (c.nodeType !== 1) return;
        const t = ic(c);
        switch (c.tagName) {
          case 'B': case 'STRONG': s += t.trim() ? '**' + t + '**' : t; break;
          case 'I': case 'EM': s += t.trim() ? '*' + t + '*' : t; break;
          case 'S': case 'STRIKE': case 'DEL': s += '~~' + t + '~~'; break;
          case 'CODE': s += '`' + t + '`'; break;
          case 'A': s += '[' + t + '](' + c.getAttribute('href') + ')'; break;
          case 'BR': s += '\n'; break;
          case 'IMG': s += c.src && !/^data:/.test(c.src) ? '![](' + c.src + ')' : '[resim]'; break;
          default: s += t;
        }
      });
      return s;
    };
    const liste = (l, d) => {
      let n = 1;
      [...l.children].forEach((li) => {
        if (li.tagName !== 'LI') return;
        const altlar = [...li.children].filter((x) => /^(UL|OL)$/.test(x.tagName));
        const kopya = li.cloneNode(true);
        kopya.querySelectorAll('ul,ol').forEach((x) => x.remove());
        const on = l.classList.contains('yapilacak') ? '- [' + (li.getAttribute('data-ok') === '1' ? 'x' : ' ') + '] ' : l.tagName === 'OL' ? (n++) + '. ' : '- ';
        satir.push('  '.repeat(d) + on + ic(kopya).trim());
        altlar.forEach((a) => liste(a, d + 1));
      });
    };
    [...kok.children].forEach((b) => {
      const t = b.tagName;
      if (t === 'H1') satir.push('## ' + ic(b).trim(), '');
      else if (t === 'H2') satir.push('### ' + ic(b).trim(), '');
      else if (t === 'H3') satir.push('#### ' + ic(b).trim(), '');
      else if (t === 'UL' || t === 'OL') { liste(b, 0); satir.push(''); }
      else if (t === 'BLOCKQUOTE') satir.push(ic(b).split('\n').map((x) => '> ' + x).join('\n'), '');
      else if (t === 'PRE') satir.push('```', b.textContent, '```', '');
      else if (t === 'HR') satir.push('---', '');
      else if (b.classList.contains('not-kutu')) satir.push('> ' + (b.querySelector('.not-ikon') || {}).textContent + ' ' + ic(b.querySelector('.not-metin') || b).trim(), '');
      else if (b.classList.contains('alt-sayfa')) { const s = sayfalar.get(b.dataset.id); satir.push('📄 ' + (s ? ad(s) : 'Alt sayfa'), ''); }
      else if (b.classList.contains('tablo-kap') || t === 'TABLE') {
        const tablo = t === 'TABLE' ? b : b.querySelector('table');
        if (!tablo) return;
        const rows = [...tablo.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => ic(c).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim()));
        if (!rows.length) return;
        const w = Math.max(...rows.map((r) => r.length));
        rows.forEach((r, i) => { while (r.length < w) r.push(''); satir.push('| ' + r.join(' | ') + ' |'); if (i === 0) satir.push('|' + ' --- |'.repeat(w)); });
        satir.push('');
      } else if (t === 'FIGURE') { const im = b.querySelector('img'); satir.push(im && !/^data:/.test(im.src) ? '![](' + im.src + ')' : '[resim]', ''); }
      else { const x = ic(b).trim(); satir.push(x, ''); }
    });
    return satir.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* ------------------------------------------------------------ arama */
  $('araBtn').addEventListener('click', () => {
    hemenKaydet();
    yanAc(false);
    pencere('Ara', '<input type="search" id="araKutu" placeholder="Sayfa adı ya da içerik" autocapitalize="off"><ul class="sonuclar" id="araSonuc"></ul>', (p) => {
      const kutu = p.querySelector('#araKutu');
      setTimeout(() => kutu.focus(), 60);
      const ciz = () => {
        const q = sade(kutu.value.trim());
        const liste = [...sayfalar.values()].filter(canli);
        let sonuc;
        if (!q) sonuc = liste.sort((a, b) => b.guncel - a.guncel).slice(0, 8).map((s) => ({ s, oz: 'Son düzenlenen' }));
        else {
          sonuc = [];
          liste.forEach((s) => {
            const baslikVar = sade(ad(s)).indexOf(q) >= 0;
            const metin = metinOf(s.icerik), i = sade(metin).indexOf(q);
            if (baslikVar || i >= 0) {
              let oz = '';
              if (i >= 0) { const bas = Math.max(0, i - 40); oz = (bas ? '…' : '') + esc(metin.slice(bas, i)) + '<em>' + esc(metin.slice(i, i + q.length)) + '</em>' + esc(metin.slice(i + q.length, i + q.length + 80)) + '…'; }
              sonuc.push({ s, oz, puan: baslikVar ? 0 : 1 });
            }
          });
          sonuc.sort((a, b) => a.puan - b.puan || b.s.guncel - a.s.guncel);
        }
        p.querySelector('#araSonuc').innerHTML = sonuc.length ? sonuc.slice(0, 50).map((x) => '<li><button type="button" data-git="' + x.s.id + '"><span class="s-ikon">' + esc(x.s.ikon || '📄') + '</span><span><b>' + esc(ad(x.s)) + '</b><small>' + (x.oz || esc(atalar(x.s.id).slice(0, -1).map(ad).join(' / '))) + '</small></span></button></li>').join('')
          : '<li class="bos" style="padding:14px;color:var(--ink3)">Sonuç yok</li>';
      };
      ciz();
      kutu.addEventListener('input', ciz);
      p.addEventListener('click', (e) => { const b = e.target.closest('[data-git]'); if (b) { kapatPencere(); ac(b.dataset.git); } });
    });
  });

  /* ------------------------------------------------------------ çöp kutusu */
  $('copBtn').addEventListener('click', () => {
    yanAc(false);
    const ciz = (p) => {
      const liste = [...sayfalar.values()].filter((s) => s.silindi && !(s.ust && sayfalar.get(s.ust) && sayfalar.get(s.ust).silindi)).sort((a, b) => b.silindi - a.silindi);
      p.querySelector('.icerik').innerHTML = liste.length ? '<ul class="cop" style="list-style:none;margin:0;padding:0">' + liste.map((s) =>
        '<li><span>' + esc((s.ikon || '📄') + ' ' + ad(s)) + '</span><button type="button" data-geri="' + s.id + '">Geri al</button><button type="button" data-kalici="' + s.id + '" style="color:var(--rd)">Sil</button></li>').join('') + '</ul>' +
        '<div style="margin-top:14px"><button class="dugme tehlike" type="button" data-bosalt>Çöpü boşalt</button></div>'
        : '<p style="color:var(--ink3);margin:6px 2px">Çöp kutusu boş.</p>';
    };
    pencere('Çöp kutusu', '', (p) => {
      ciz(p);
      p.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.geri) {
          const s = sayfalar.get(b.dataset.geri), t = s.silindi;
          [s, ...tumTorunlar(s.id).filter((x) => x.silindi === t)].forEach((x) => { x.silindi = null; dbYaz(x); });
          if (s.ust && (!sayfalar.get(s.ust) || sayfalar.get(s.ust).silindi)) { s.ust = null; dbYaz(s); }
          ciz(p); agacCiz(); bilgi('Geri alındı');
        } else if (b.dataset.kalici) {
          const s = sayfalar.get(b.dataset.kalici);
          if (!confirm('"' + ad(s) + '" kalıcı olarak silinsin mi? Bu geri alınamaz.')) return;
          [s, ...tumTorunlar(s.id)].forEach((x) => { sayfalar.delete(x.id); dbSil(x.id); });
          ciz(p); agacCiz();
        } else if (b.hasAttribute('data-bosalt')) {
          if (!confirm('Çöp kutusundaki bütün sayfalar kalıcı olarak silinsin mi?')) return;
          [...sayfalar.values()].filter((s) => s.silindi).forEach((x) => { sayfalar.delete(x.id); dbSil(x.id); });
          ciz(p); agacCiz();
        }
      });
    });
  });

  /* ------------------------------------------------------------ yedek */
  $('yedekBtn').addEventListener('click', () => {
    hemenKaydet();
    const veri = { uygulama: 'ronya-notlar', surum: 1, tarih: new Date().toISOString(), sayfalar: [...sayfalar.values()] };
    const d = new Date(), gun = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    indir(new Blob([JSON.stringify(veri)], { type: 'application/json' }), 'ronya-notlar-yedek-' + gun + '.json');
    ls.yaz('ronya-notlar-son-yedek', Date.now());
    bilgi('Yedek indirildi (' + veri.sayfalar.filter(canli).length + ' sayfa)');
  });
  $('geriYukleBtn').addEventListener('click', () => { $('yedekDosya').value = ''; $('yedekDosya').click(); });
  $('yedekDosya').addEventListener('change', function () {
    const f = this.files && this.files[0];
    if (!f) return;
    f.text().then((t) => {
      let j;
      try { j = JSON.parse(t); } catch (e) { bilgi('Bu dosya bir Notlar yedeği değil.'); return; }
      if (!j || j.uygulama !== 'ronya-notlar' || !Array.isArray(j.sayfalar)) { bilgi('Bu dosya bir Notlar yedeği değil.'); return; }
      let yeni = 0, guncel = 0;
      /* hiç dokunulmamış hoş geldin sayfası yedekle birlikte ikilenmesin */
      [...sayfalar.values()].forEach((x) => {
        if (x.hosgeldin && x.guncel === x.olustur && !j.sayfalar.some((y) => y && y.id === x.id)) { sayfalar.delete(x.id); dbSil(x.id); if (aktifId === x.id) aktifId = null; }
      });
      j.sayfalar.forEach((s) => {
        if (!s || !s.id) return;
        const var_ = sayfalar.get(s.id);
        if (!var_) { sayfalar.set(s.id, s); dbYaz(s); yeni++; }
        else if ((s.guncel || 0) > (var_.guncel || 0)) { sayfalar.set(s.id, s); dbYaz(s); guncel++; }
      });
      if (!aktifId || !sayfalar.has(aktifId)) { const ilk = cocuklar(null)[0]; if (ilk) aktifId = ilk.id; }
      sayfaCiz();
      bilgi('Yedek yüklendi: ' + yeni + ' yeni, ' + guncel + ' güncellenen sayfa');
    });
  });

  /* ------------------------------------------------------------ başlat */
  function baslat(liste) {
    liste.forEach((s) => { if (s && s.id) sayfalar.set(s.id, s); });
    if (!sayfalar.size) hosgeldinSayfasi();
    const m = /#\/s\/([\w-]+)/.exec(location.hash);
    let id = m && sayfalar.has(m[1]) && canli(sayfalar.get(m[1])) ? m[1] : ls.oku('ronya-notlar-son', null);
    if (!id || !sayfalar.has(id) || !canli(sayfalar.get(id))) id = (cocuklar(null)[0] || {}).id;
    if (id) { aktifId = id; history.replaceState(null, '', '#/s/' + id); }
    sayfaCiz();
  }
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { }
  dbAc().then(hepsiniOku, () => { bilgi('Tarayıcı veritabanı açılamadı. Notlar yedek alanda saklanıyor.'); return ls.oku(LS_YEDEK, []); })
    .then(baslat, () => baslat(ls.oku(LS_YEDEK, [])));
})();
