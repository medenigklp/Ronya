/* ==========================================================================
   RONYA KİMYA — SORU EDİTÖRÜ (test.html → "Özel Soru Ekle" paneline eklenir)
   · Kimya yazımı ve sembol çubuğu: H2O → H₂O, Fe3+ → Fe³⁺, x², x₂, →, ⇌, Δ, °C …
   · 📐 Geometri ve 🧪 Fen şekli: kalemle çiz, soruya görsel olarak eklensin;
     çizim soruyla saklanır, sonra "Şekli düzenle" ile yeniden açılır
   · ✂ Kenarları kırp: soru görselinin fazlalığını (ör. "Diğer sayfaya geçiniz") kes
   · Canlı önizleme: öğrenci ekranında nasıl görüneceği
   · Kayıtlı soruyu düzenle (✏️)
   Gerekli: ronya-cizim.js (önce yüklenir). Eski kodun üstüne giydirilir;
   geri almak için test.html'deki iki <script> satırını silmek yeterli.
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var Z = { t: 0, b: 0, l: 0, r: 0 };
  var RZ = { spec: null, orig: null, trim: Object.assign({}, Z), editId: null, field: null, self: false };
  var SYMS = [['chem', 'H₂O', 'Kimyasal yazım: H2O → H₂O, Fe3+ → Fe³⁺'], ['sup', 'x²', 'Seçili yazıyı üst simge yap'], ['sub', 'x₂', 'Seçili yazıyı alt simge yap'],
    ['→'], ['⇌'], ['↑'], ['↓'], ['Δ'], ['°C'], ['·'], ['±'], ['×'], ['÷'], ['≤'], ['≥'], ['≈'], ['≠'], ['α'], ['β'], ['γ'], ['λ'], ['μ'], ['π'], ['ρ'], ['θ'], ['√'], ['½'], ['⁺'], ['⁻']];
  var LET = ['A', 'B', 'C', 'D', 'E'];
  function cz() { return window.RZ_CIZIM || null; }
  function img() { try { return yuklenenResimBase64; } catch (e) { return null; } }
  function setImg(u) { try { yuklenenResimBase64 = u; } catch (e) {} }
  function setTip(t) { try { yuklenenDosyaTipi = t; } catch (e) {} }

  function init() {
    var panel = document.querySelector('.ozel-soru-panel');
    if (!panel || panel.dataset.rz) return; panel.dataset.rz = '1';
    // şekil düğmeleri
    var up = panel.querySelector('.yukleme-alani');
    var figs = document.createElement('div'); figs.className = 'rz-figs';
    figs.innerHTML = '<button type="button" data-rz="geo"><b>📐 Geometri çiz</b><small>Kabaca çiz, düzgün şekle dönüşsün</small></button>' +
      '<button type="button" data-rz="fen"><b>🧪 Fen şekli</b><small>Deney düzeneği, eğik düzlem, devre</small></button>';
    if (up) up.insertAdjacentElement('afterend', figs); else panel.insertBefore(figs, panel.firstChild);
    // görsel önizlemesine düğmeler
    var pv = $('resim-onizleme');
    if (pv) { var pb = document.createElement('div'); pb.className = 'rz-pvb';
      pb.innerHTML = '<button type="button" data-rz="edit" hidden>✏️ Şekli düzenle</button><button type="button" data-rz="trim">✂ Kenarları kırp</button>'; pv.appendChild(pb); }
    // sembol çubuğu
    var ta = $('ozel-soru-metni');
    if (ta) { var tb = document.createElement('div'); tb.className = 'rz-tb'; tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', 'Kimya yazımı ve semboller');
      tb.innerHTML = SYMS.map(function (s) { return '<button type="button" data-sym="' + esc(s[0]) + '"' + (s[2] ? ' title="' + esc(s[2]) + '" class="w"' : '') + '>' + esc(s[1] || s[0]) + '</button>'; }).join('');
      ta.insertAdjacentElement('beforebegin', tb);
      var hint = document.createElement('div'); hint.className = 'rz-hint'; hint.textContent = 'H₂O düğmesi H2O, SO42-, Fe3+ gibi yazımları H₂O, SO₄²⁻, Fe³⁺ yapar. Şıklarda da çalışır.';
      tb.insertAdjacentElement('afterend', hint);
      RZ.field = ta; }
    // canlı önizleme
    var add = panel.querySelector('button[onclick="soruEkle()"]');
    var live = document.createElement('div'); live.className = 'rz-live'; live.id = 'rz-live';
    if (add) { add.insertAdjacentElement('beforebegin', live); add.id = 'rz-add'; }
    var cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'rz-cancel'; cancel.hidden = true; cancel.textContent = 'Düzenlemeyi bırak'; cancel.setAttribute('data-rz', 'cancel');
    if (add) add.insertAdjacentElement('afterend', cancel);

    panel.addEventListener('focusin', function (e) { var t = e.target; if (t && (t.id === 'ozel-soru-metni' || /^sik-[a-e]$/.test(t.id))) RZ.field = t; });
    panel.addEventListener('input', function (e) { if (e.target && (e.target.id === 'ozel-soru-metni' || /^sik-[a-e]$/.test(e.target.id))) live_(); });
    panel.addEventListener('pointerdown', function (e) { if (e.target.closest('.rz-tb button')) e.preventDefault(); });   // yazı alanındaki imleç kaybolmasın
    panel.addEventListener('click', function (e) {
      var s = e.target.closest('[data-sym]'); if (s) { sym(s.getAttribute('data-sym')); return; }
      var b = e.target.closest('[data-rz]'); if (!b) return; var a = b.getAttribute('data-rz');
      if (a === 'geo' || a === 'fen') return draw(a);
      if (a === 'edit') return draw(RZ.spec && RZ.spec.kind === 'fen' ? 'fen' : 'geo', true);
      if (a === 'trim') return trimOpen();
      if (a === 'cancel') return reset(true);
    });
    // fotoğraf ya da PDF'den gelen yeni görsel: şekil bilgisi ve kırpma sıfırlanır
    var oi = $('onizleme-img');
    if (oi && window.MutationObserver) new MutationObserver(function () { if (RZ.self) return; var u = img(); if (u && u !== RZ.lastSet) { RZ.spec = null; RZ.orig = u; RZ.trim = Object.assign({}, Z); } sync(); }).observe(oi, { attributes: true, attributeFilter: ['src'] });
    wrap('resimKaldir', function () { RZ.spec = null; RZ.orig = null; RZ.trim = Object.assign({}, Z); RZ.lastSet = null; sync(); });
    wrap('dogruSec', function () { live_(); });
    wrap('gosterEklenenSorular', listEdit);
    window.soruEkle = save;
    listEdit(); sync();
  }
  function wrap(n, after) { var f = window[n]; if (typeof f !== 'function' || f._rz) return; var w = function () { var r = f.apply(this, arguments); try { after(); } catch (e) { console.warn(e); } return r; }; w._rz = 1; window[n] = w; }

  /* ── semboller ve kimya yazımı ── */
  function sym(k) {
    var f = RZ.field || $('ozel-soru-metni'); if (!f) return; var C = cz();
    var a = f.selectionStart == null ? f.value.length : f.selectionStart, z = f.selectionEnd == null ? a : f.selectionEnd, v = f.value;
    if (k === 'chem') { if (!C) return; if (z > a) { var t = C.chemUni(v.slice(a, z)); f.value = v.slice(0, a) + t + v.slice(z); sel(f, a, a + t.length); } else { var n = C.chemUni(v); f.value = n; sel(f, n.length, n.length); } fire(f); return; }
    if (k === 'sup' || k === 'sub') { if (!C) return;
      if (z > a) { var u = C.rzUni(v.slice(a, z), k === 'sup'); f.value = v.slice(0, a) + u + v.slice(z); sel(f, a + u.length, a + u.length); }
      else if (a > 0) { var c = C.rzUni(v.charAt(a - 1), k === 'sup'); f.value = v.slice(0, a - 1) + c + v.slice(a); sel(f, a, a); }
      fire(f); return; }
    f.value = v.slice(0, a) + k + v.slice(z); sel(f, a + k.length, a + k.length); fire(f);
  }
  function sel(f, a, z) { try { f.focus(); f.setSelectionRange(a, z); } catch (e) {} }
  function fire(f) { try { f.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { live_(); } }

  /* ── şekil çiz ── */
  function draw(kind, edit) {
    var C = cz(); if (!C) return alert('Şekil çizici yüklenemedi. Sayfayı yenileyip tekrar dene.');
    var fn = kind === 'fen' ? C.fenOpen : C.geoOpen, sp = (RZ.spec && RZ.spec.kind === kind) ? RZ.spec : null;
    if (!edit && RZ.spec && RZ.spec.kind !== kind) sp = null;
    fn(sp, function (url, spec) { show(url); setTip('sekil'); RZ.spec = spec; RZ.orig = url; RZ.trim = Object.assign({}, Z); var k = $('kirpma-araclari'); if (k) k.style.display = 'none'; sync(); });
  }
  function show(url) { RZ.self = true; RZ.lastSet = url; setImg(url); var pv = $('resim-onizleme'), oi = $('onizleme-img'); if (pv) pv.style.display = 'block'; if (oi) oi.src = url; RZ.self = false; live_(); }
  function sync() { var e = document.querySelector('.rz-pvb [data-rz="edit"]'); if (e) { e.hidden = !RZ.spec; e.textContent = RZ.spec && RZ.spec.kind === 'fen' ? '🧪 Şekli düzenle' : '📐 Şekli düzenle'; } live_(); }

  /* ── kenarları kırp ── */
  function trimOpen() {
    var src = RZ.orig || img(); if (!src) return; var T = Object.assign({}, RZ.trim);
    var ov = document.createElement('div'); ov.className = 'rz-trim'; ov.id = 'rz-trim';
    ov.innerHTML = '<div class="rz-trimb" role="dialog" aria-label="Görseli kırp"><div class="rz-trimh"><b>✂ Kenarları kırp</b><span id="rz-tv"></span></div><p>Turuncu tutamakları sürükle: üstten, alttan, soldan, sağdan fazlalığı kes.</p>' +
      '<div class="rz-stage"><div class="rz-wrap"><img alt="" src="' + src + '"/><i class="rz-sh"></i><i class="rz-sh"></i><i class="rz-sh"></i><i class="rz-sh"></i>' +
      '<div class="rz-rect"><b data-e="t"><i></i></b><b data-e="b"><i></i></b><b data-e="l"><i></i></b><b data-e="r"><i></i></b></div></div></div>' +
      '<div class="rz-trimf"><button type="button" data-t="all">Tamamını göster</button><button type="button" data-t="no">Vazgeç</button><button type="button" class="pri" data-t="ok">Uygula</button></div></div>';
    document.body.appendChild(ov);
    var wrapEl = ov.querySelector('.rz-wrap');
    var lay = function () { var P = function (v) { return (v * 100) + '%'; }, sh = ov.querySelectorAll('.rz-sh');
      sh[0].style.cssText = 'left:0;top:0;width:100%;height:' + P(T.t); sh[1].style.cssText = 'left:0;bottom:0;width:100%;height:' + P(T.b);
      sh[2].style.cssText = 'left:0;top:' + P(T.t) + ';width:' + P(T.l) + ';bottom:' + P(T.b); sh[3].style.cssText = 'right:0;top:' + P(T.t) + ';width:' + P(T.r) + ';bottom:' + P(T.b);
      ov.querySelector('.rz-rect').style.cssText = 'left:' + P(T.l) + ';top:' + P(T.t) + ';right:' + P(T.r) + ';bottom:' + P(T.b);
      $('rz-tv').textContent = 'Genişlik %' + Math.round((1 - T.l - T.r) * 100) + ' · Yükseklik %' + Math.round((1 - T.t - T.b) * 100); };
    lay();
    wrapEl.addEventListener('pointerdown', function (e) { var h = e.target.closest('[data-e]'); if (!h) return; e.preventDefault();
      var ed = h.getAttribute('data-e'), r = wrapEl.getBoundingClientRect(), s = { x: e.clientX, y: e.clientY, T: Object.assign({}, T) }, MIN = 0.08;
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
      var cl = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
      var mv = function (ev) { var dx = (ev.clientX - s.x) / Math.max(1, r.width), dy = (ev.clientY - s.y) / Math.max(1, r.height), o = s.T;
        if (ed === 't') T.t = cl(o.t + dy, 0, 1 - T.b - MIN); else if (ed === 'b') T.b = cl(o.b - dy, 0, 1 - T.t - MIN); else if (ed === 'l') T.l = cl(o.l + dx, 0, 1 - T.r - MIN); else T.r = cl(o.r - dx, 0, 1 - T.l - MIN);
        ['t', 'b', 'l', 'r'].forEach(function (k) { if (T[k] < 0.004) T[k] = 0; }); lay(); };
      var up = function () { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); });
    ov.addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (!b) { if (e.target === ov) ov.remove(); return; } var a = b.getAttribute('data-t');
      if (a === 'all') { T = Object.assign({}, Z); lay(); return; }
      if (a === 'no') { ov.remove(); return; }
      ov.remove(); cut(src, T, function (u) { RZ.trim = T; show(u); sync(); }); });
  }
  function cut(src, T, done) { var im = new Image(); im.onload = function () { var W = im.naturalWidth, H = im.naturalHeight, none = !T.t && !T.b && !T.l && !T.r;
      if (none) return done(src);
      var sx = Math.round(T.l * W), sy = Math.round(T.t * H), sw = Math.max(2, Math.round((1 - T.l - T.r) * W)), sh = Math.max(2, Math.round((1 - T.t - T.b) * H));
      var c = document.createElement('canvas'); c.width = sw; c.height = sh; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sw, sh); g.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      done(/^data:image\/png/.test(src) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9)); }; im.src = src; }

  /* ── canlı önizleme ── */
  function live_() {
    var L = $('rz-live'); if (!L) return; var t = ($('ozel-soru-metni') || {}).value || '', u = img(), c = -1;
    try { c = seciliDogruCevap; } catch (e) {}
    var ops = LET.map(function (k, i) { var v = ($('sik-' + k.toLowerCase()) || {}).value || ''; return '<div class="rz-lo' + (i === c ? ' ok' : '') + '"><b>' + k + '</b><span>' + (v ? esc(v) : '<em>…</em>') + '</span></div>'; }).join('');
    if (!t.trim() && !u) { L.innerHTML = '<div class="rz-lh">Önizleme</div><p class="rz-le">Soru metnini yaz ya da görsel ekle; öğrenci ekranında nasıl görüneceği burada çıkar.</p>'; return; }
    L.innerHTML = '<div class="rz-lh">Önizleme <small>öğrenci ekranında böyle görünür</small></div><div class="rz-lq">' + (u ? '<img alt="Soru görseli" src="' + u + '"/>' : '') +
      (t.trim() ? '<div class="rz-lt">' + esc(t) + '</div>' : '') + '<div class="rz-los">' + ops + '</div></div>';
  }

  /* ── kaydet (yeni ya da düzenlenen) ── */
  function save() {
    var metin = ($('ozel-soru-metni').value || '').trim(), siklar = ['a', 'b', 'c', 'd', 'e'].map(function (k) { return ($('sik-' + k).value || '').trim(); });
    var u = img(), c = -1; try { c = seciliDogruCevap; } catch (e) {}
    if (!metin && !u) { alert('Lütfen soru metni yazın veya bir resim yükleyin!'); return; }
    if (siklar.some(function (s) { return !s; })) { alert('Lütfen tüm 5 şıkkı doldurun!'); return; }
    if (c === -1) { alert('Lütfen doğru cevabı seçin!'); return; }
    var L = localStorageGetir('ronya_ozel_sorular') || [], old = RZ.editId != null ? L.filter(function (s) { return s.id === RZ.editId; })[0] : null, konu = '';
    try { konu = aktifKonu; } catch (e) {}
    var tip = null; try { tip = yuklenenDosyaTipi; } catch (e) {}
    var q = { id: old ? old.id : Date.now(), soru: metin || '(Resimli Soru)', siklar: siklar, cevap: c, zorluk: 'ozel', resim: u, kaynak: tip || (old && old.kaynak) || 'elle', konu: old ? old.konu : konu, tarih: new Date().toLocaleDateString('tr-TR') };
    if (RZ.spec) q.sekil = RZ.spec;
    if (old) L = L.map(function (s) { return s.id === old.id ? q : s; }); else L.push(q);
    if (!localStorageKaydet('ronya_ozel_sorular', L)) { alert('Soru kaydedilemedi: cihazdaki yer dolmuş olabilir. Eski özel soruların birkaçını silip tekrar dene.'); return; }
    reset(false);
    try { gosterEklenenSorular(); } catch (e) {}
    try { pdfToastGoster(old ? '✓ Soru güncellendi!' : '✓ Soru başarıyla eklendi!'); } catch (e) {}
  }
  function reset(msg) {
    ['ozel-soru-metni', 'sik-a', 'sik-b', 'sik-c', 'sik-d', 'sik-e'].forEach(function (id) { var e = $(id); if (e) e.value = ''; });
    try { seciliDogruCevap = -1; } catch (e) {}
    document.querySelectorAll('.dogru-btn').forEach(function (b) { b.classList.remove('secili'); });
    try { resimKaldir(); } catch (e) {}
    RZ.editId = null; var a = $('rz-add'); if (a) a.textContent = '✓ Soruyu Ekle'; var cn = document.querySelector('.rz-cancel'); if (cn) cn.hidden = true;
    RZ.spec = null; RZ.orig = null; RZ.trim = Object.assign({}, Z); sync();
    if (msg) try { pdfToastGoster('Düzenleme bırakıldı'); } catch (e) {}
  }
  /* ── kayıtlı soruyu düzenle ── */
  function listEdit() {
    var L = localStorageGetir('ronya_ozel_sorular') || [], els = document.querySelectorAll('#eklenen-sorular .eklenen-soru');
    els.forEach(function (el, i) { var s = L[i]; if (!s || el.querySelector('.rz-ed')) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'rz-ed'; b.title = 'Soruyu düzenle'; b.setAttribute('aria-label', 'Soruyu düzenle'); b.textContent = '✏️';
      b.addEventListener('click', function () { load(s.id); }); var del = el.querySelector('.soru-sil'); if (del) el.insertBefore(b, del); else el.appendChild(b); });
  }
  function load(id) {
    var L = localStorageGetir('ronya_ozel_sorular') || [], s = L.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    $('ozel-soru-metni').value = s.soru === '(Resimli Soru)' ? '' : (s.soru || '');
    ['a', 'b', 'c', 'd', 'e'].forEach(function (k, i) { $('sik-' + k).value = (s.siklar || [])[i] || ''; });
    var bs = document.querySelectorAll('.dogru-btn'); if (bs[s.cevap]) { try { dogruSec(s.cevap, bs[s.cevap]); } catch (e) {} }
    if (s.resim) { show(s.resim); RZ.orig = s.resim; setTip(s.kaynak || 'elle'); } else { try { resimKaldir(); } catch (e) {} }
    RZ.spec = s.sekil || null; RZ.trim = Object.assign({}, Z); RZ.editId = s.id;
    var k = $('kirpma-araclari'); if (k) k.style.display = 'none';
    var a = $('rz-add'); if (a) a.textContent = '✓ Soruyu Güncelle'; var cn = document.querySelector('.rz-cancel'); if (cn) cn.hidden = false;
    sync(); var p = document.querySelector('.ozel-soru-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  var cssTxt =
    '#soru-metin{white-space:pre-wrap}' +
    '.rz-figs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 4px}' +
    '.rz-figs button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px 14px;border-radius:12px;border:1.5px solid var(--br,#E7E0D9);background:var(--sf,#fff);color:var(--tx,#14110F);text-align:left;cursor:pointer}' +
    '.rz-figs button b{font-size:15px;font-weight:700}.rz-figs button small{font-size:12px;color:var(--tx3,#7A726B);line-height:1.3}' +
    '.rz-figs button:hover{border-color:var(--ac,#F85300)}' +
    '.rz-pvb{display:flex;gap:8px;padding:8px;flex-wrap:wrap;background:var(--sf,#fff);border-top:1px solid var(--br,#E7E0D9)}' +
    '.rz-pvb button{flex:1 1 140px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--br,#E7E0D9);background:var(--sf,#fff);color:var(--tx,#14110F);font-weight:700;font-size:14px;cursor:pointer}' +
    '.rz-pvb button[hidden]{display:none}' +
    '.rz-tb{display:flex;gap:5px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.rz-tb::-webkit-scrollbar{display:none}' +
    '.rz-tb button{flex:0 0 auto;min-width:38px;height:36px;padding:0 9px;border-radius:9px;border:1px solid var(--br,#E7E0D9);background:var(--sf2,#F4EFEA);color:var(--tx,#14110F);font-size:15px;font-weight:600;cursor:pointer}' +
    '.rz-tb button.w{background:#FFF1E9;border-color:#FFD2B8;color:#A33700;font-weight:800}' +
    '.rz-hint{font-size:12px;color:var(--tx3,#7A726B);margin:0 0 6px}' +
    '.rz-live{margin:12px 0 10px;border:1px dashed var(--br2,#D9D0C7);border-radius:14px;padding:12px;background:var(--sf,#fff)}' +
    '.rz-lh{font-weight:800;font-size:14px;margin-bottom:8px;color:var(--tx,#14110F)}.rz-lh small{font-weight:500;color:var(--tx3,#7A726B);margin-left:6px}' +
    '.rz-le{font-size:13px;color:var(--tx3,#7A726B);margin:0}' +
    '.rz-lq img{display:block;max-width:100%;max-height:260px;margin:0 auto 10px;border-radius:8px;background:#fff}' +
    '.rz-lt{white-space:pre-wrap;font-size:15px;line-height:1.5;margin-bottom:10px;color:var(--tx,#14110F)}' +
    '.rz-los{display:flex;flex-direction:column;gap:6px}.rz-lo{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--br,#E7E0D9);font-size:14px}' +
    '.rz-lo b{width:26px;height:26px;border-radius:8px;background:var(--sf2,#F4EFEA);display:flex;align-items:center;justify-content:center;font-size:13px;flex:none}' +
    '.rz-lo.ok{border-color:#1B6B4A;background:#E8F3EE}.rz-lo.ok b{background:#1B6B4A;color:#fff}.rz-lo em{color:var(--tx3,#7A726B)}' +
    '.rz-cancel{width:100%;margin-top:8px;padding:10px;border-radius:10px;border:1.5px solid var(--br,#E7E0D9);background:transparent;color:var(--tx2,#5C554F);font-weight:600;cursor:pointer}.rz-cancel[hidden]{display:none}' +
    '.rz-ed{flex:none;width:34px;height:34px;border-radius:9px;border:1px solid var(--br,#E7E0D9);background:var(--sf,#fff);cursor:pointer;margin-right:6px;font-size:15px}' +
    '.rz-trim{position:fixed;inset:0;z-index:10010;background:rgba(20,17,15,.55);display:flex;align-items:flex-end;justify-content:center}' +
    '.rz-trimb{width:100%;max-width:760px;max-height:96vh;background:#fff;border-radius:20px 20px 0 0;display:flex;flex-direction:column;gap:8px;padding:14px 14px calc(14px + env(safe-area-inset-bottom));color:#14110F;font-family:"IBM Plex Sans","Segoe UI",system-ui,sans-serif}' +
    '.rz-trimh{display:flex;align-items:baseline;gap:10px}.rz-trimh b{font-size:17px;font-weight:800;flex:1}.rz-trimh span{font-size:13px;font-weight:600;color:#7A726B}' +
    '.rz-trimb p{margin:0;font-size:13px;color:#5C554F}' +
    '.rz-stage{flex:1;min-height:0;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:16px;background:#F4EFEA;border-radius:12px}' +
    '.rz-wrap{position:relative;display:inline-block;touch-action:none;-webkit-user-select:none;user-select:none}' +
    '.rz-wrap img{display:block;max-width:100%;max-height:62vh;pointer-events:none}' +
    '.rz-sh{position:absolute;background:rgba(20,17,15,.5);pointer-events:none}' +
    '.rz-rect{position:absolute;outline:2px solid #F85300;box-shadow:inset 0 0 0 1px rgba(255,255,255,.9)}' +
    '.rz-rect b{position:absolute;display:block;touch-action:none;z-index:2}' +
    '.rz-rect b[data-e="t"],.rz-rect b[data-e="b"]{left:0;right:0;height:32px;cursor:ns-resize}.rz-rect b[data-e="t"]{top:-16px}.rz-rect b[data-e="b"]{bottom:-16px}' +
    '.rz-rect b[data-e="l"],.rz-rect b[data-e="r"]{top:0;bottom:0;width:32px;cursor:ew-resize}.rz-rect b[data-e="l"]{left:-16px}.rz-rect b[data-e="r"]{right:-16px}' +
    '.rz-rect b i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#F85300;border-radius:99px;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.3)}' +
    '.rz-rect b[data-e="t"] i,.rz-rect b[data-e="b"] i{width:40px;height:8px}.rz-rect b[data-e="l"] i,.rz-rect b[data-e="r"] i{width:8px;height:40px}' +
    '.rz-trimf{display:flex;gap:8px}.rz-trimf button{flex:1;padding:12px 8px;border-radius:12px;border:none;background:#F4EFEA;color:#14110F;font-weight:700;font-size:14px;cursor:pointer;white-space:nowrap}' +
    '.rz-trimf button.pri{background:#F85300;color:#fff}' +
    '@media (min-width:760px){.rz-trim{align-items:center}.rz-trimb{border-radius:20px}}';
  /* Ronya temasının renk çeviricisi bu stilleri koyulaştırmasın: ayrı (adopted) stil sayfası */
  try { if (!document.adoptedStyleSheets || !('replaceSync' in CSSStyleSheet.prototype)) throw 0; var sh = new CSSStyleSheet(); sh.replaceSync(cssTxt); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sh]); }
  catch (e) { var css = document.createElement('style'); css.id = 'rk-tema-css'; css.setAttribute('data-rz', 'soru'); css.textContent = cssTxt; document.head.appendChild(css); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
