/* ==========================================================================
   RONYA KİMYA — PDF KİLİT AÇICI (araclar/pdf-coz.js)
   Şifreli PDF'in kilidini telefonda açar; dosya hiçbir sunucuya gitmez.
   Desteklenen: PDF standart güvenliği (RC4 40 ve 128 bit, AES-128, AES-256 R5 ve R6),
   nesne akışları ve çapraz başvuru akışları. Şifresini bilmediğin bir PDF'i açmaz:
   açılış şifresi varsa o şifre (ya da sahip şifresi) gerekir; yalnızca yazdırma ve
   kopyalama kısıtı varsa şifresiz açılır.
   Çıktı: aynı içerikli, şifresiz, nesne akışı kullanmayan yeni bir PDF (metin seçilebilir kalır).

   Kullanım:
     PdfCoz.incele(bytes)          -> Promise<{ sifreli, tur, sifreGerekli, izinler }>
     PdfCoz.coz(bytes, sifre)      -> Promise<{ veri: Uint8Array, nesne: sayı }>
     Yanlış şifrede hata.kod === 'SIFRE'
   ========================================================================== */
(function (kok) {
  'use strict';

  /* ---------------------------------------------------------------- bayt araçları */
  function bin(u) {
    var s = '', N = 0x8000;
    for (var i = 0; i < u.length; i += N) s += String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, i + N)));
    return s;
  }
  function bayt(str) {
    var a = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) a[i] = str.charCodeAt(i) & 255;
    return a;
  }
  function birlestir(parcalar) {
    var n = 0, i;
    for (i = 0; i < parcalar.length; i++) n += parcalar[i].length;
    var out = new Uint8Array(n), o = 0;
    for (i = 0; i < parcalar.length; i++) { out.set(parcalar[i], o); o += parcalar[i].length; }
    return out;
  }
  function esit(a, b, n) {
    if (a.length < n || b.length < n) return false;
    for (var i = 0; i < n; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function hata(mesaj, kod) { var e = new Error(mesaj); e.kod = kod || 'PDF'; return e; }

  /* ---------------------------------------------------------------- MD5 */
  var MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var MD5_K = [];
  for (var _k = 0; _k < 64; _k++) MD5_K[_k] = Math.floor(Math.abs(Math.sin(_k + 1)) * 4294967296) | 0;
  function md5(veri) {
    var n = veri.length, uz = ((n + 8) >>> 6 << 6) + 64;
    var b = new Uint8Array(uz);
    b.set(veri);
    b[n] = 0x80;
    var dv = new DataView(b.buffer);
    dv.setUint32(uz - 8, (n * 8) >>> 0, true);
    dv.setUint32(uz - 4, Math.floor(n / 536870912), true);
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476, M = new Int32Array(16);
    for (var o = 0; o < uz; o += 64) {
      for (var j = 0; j < 16; j++) M[j] = dv.getInt32(o + j * 4, true);
      var A = a0, B = b0, C = c0, D = d0;
      for (var i = 0; i < 64; i++) {
        var F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) & 15; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) & 15; }
        else { F = C ^ (B | ~D); g = (7 * i) & 15; }
        F = (F + A + MD5_K[i] + M[g]) | 0;
        A = D; D = C; C = B;
        B = (B + ((F << MD5_S[i]) | (F >>> (32 - MD5_S[i])))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var out = new Uint8Array(16), dv2 = new DataView(out.buffer);
    dv2.setInt32(0, a0, true); dv2.setInt32(4, b0, true); dv2.setInt32(8, c0, true); dv2.setInt32(12, d0, true);
    return out;
  }

  /* ---------------------------------------------------------------- RC4 */
  function rc4(anahtar, veri) {
    var S = new Uint8Array(256), i, j = 0, t, L = anahtar.length;
    for (i = 0; i < 256; i++) S[i] = i;
    for (i = 0; i < 256; i++) { j = (j + S[i] + anahtar[i % L]) & 255; t = S[i]; S[i] = S[j]; S[j] = t; }
    var out = new Uint8Array(veri.length);
    i = 0; j = 0;
    for (var k = 0; k < veri.length; k++) {
      i = (i + 1) & 255; j = (j + S[i]) & 255;
      t = S[i]; S[i] = S[j]; S[j] = t;
      out[k] = veri[k] ^ S[(S[i] + S[j]) & 255];
    }
    return out;
  }

  /* ---------------------------------------------------------------- AES (128 ve 256 bit) */
  var SBOX = new Uint8Array(256), ISBOX = new Uint8Array(256);
  function xt(a) { return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff; }
  function carp(a, b) { var p = 0; while (b) { if (b & 1) p ^= a; a = xt(a); b >>= 1; } return p; }
  (function () {
    var p = 1, q = 1;
    do {
      p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;
      if (q & 0x80) q ^= 0x09;
      var r = function (x, s) { return ((x << s) | (x >> (8 - s))) & 0xff; };
      var x = q ^ r(q, 1) ^ r(q, 2) ^ r(q, 3) ^ r(q, 4);
      SBOX[p] = (x ^ 0x63) & 0xff;
    } while (p !== 1);
    SBOX[0] = 0x63;
    for (var i = 0; i < 256; i++) ISBOX[SBOX[i]] = i;
  })();
  var M2 = new Uint8Array(256), M3 = new Uint8Array(256), M9 = new Uint8Array(256), M11 = new Uint8Array(256),
    M13 = new Uint8Array(256), M14 = new Uint8Array(256);
  for (var _m = 0; _m < 256; _m++) {
    M2[_m] = carp(_m, 2); M3[_m] = carp(_m, 3); M9[_m] = carp(_m, 9);
    M11[_m] = carp(_m, 11); M13[_m] = carp(_m, 13); M14[_m] = carp(_m, 14);
  }
  function aesAnahtar(k) {
    var Nk = k.length / 4, Nr = Nk + 6, W = new Uint8Array(16 * (Nr + 1)), rcon = 1;
    W.set(k);
    for (var i = Nk; i < 4 * (Nr + 1); i++) {
      var t0 = W[4 * i - 4], t1 = W[4 * i - 3], t2 = W[4 * i - 2], t3 = W[4 * i - 1];
      if (i % Nk === 0) {
        var tt = t0;
        t0 = SBOX[t1] ^ rcon; t1 = SBOX[t2]; t2 = SBOX[t3]; t3 = SBOX[tt];
        rcon = xt(rcon);
      } else if (Nk > 6 && i % Nk === 4) {
        t0 = SBOX[t0]; t1 = SBOX[t1]; t2 = SBOX[t2]; t3 = SBOX[t3];
      }
      W[4 * i] = W[4 * (i - Nk)] ^ t0; W[4 * i + 1] = W[4 * (i - Nk) + 1] ^ t1;
      W[4 * i + 2] = W[4 * (i - Nk) + 2] ^ t2; W[4 * i + 3] = W[4 * (i - Nk) + 3] ^ t3;
    }
    return { W: W, Nr: Nr, s: new Uint8Array(16), t: new Uint8Array(16) };
  }
  function aesSifreleBlok(ks, a, ao, b, bo) {
    var W = ks.W, Nr = ks.Nr, s = ks.s, t = ks.t, c, r, i;
    for (i = 0; i < 16; i++) s[i] = a[ao + i] ^ W[i];
    for (var tur = 1; tur <= Nr; tur++) {
      for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) t[r + 4 * c] = SBOX[s[r + 4 * ((c + r) & 3)]];
      if (tur !== Nr) {
        for (c = 0; c < 4; c++) {
          var a0 = t[4 * c], a1 = t[4 * c + 1], a2 = t[4 * c + 2], a3 = t[4 * c + 3];
          s[4 * c] = M2[a0] ^ M3[a1] ^ a2 ^ a3;
          s[4 * c + 1] = a0 ^ M2[a1] ^ M3[a2] ^ a3;
          s[4 * c + 2] = a0 ^ a1 ^ M2[a2] ^ M3[a3];
          s[4 * c + 3] = M3[a0] ^ a1 ^ a2 ^ M2[a3];
        }
      } else s.set(t);
      for (i = 0; i < 16; i++) s[i] ^= W[16 * tur + i];
    }
    for (i = 0; i < 16; i++) b[bo + i] = s[i];
  }
  function aesCozBlok(ks, a, ao, b, bo) {
    var W = ks.W, Nr = ks.Nr, s = ks.s, t = ks.t, c, r, i;
    for (i = 0; i < 16; i++) s[i] = a[ao + i] ^ W[16 * Nr + i];
    for (var tur = Nr - 1; tur >= 0; tur--) {
      for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) t[r + 4 * c] = ISBOX[s[r + 4 * ((c - r + 4) & 3)]];
      for (i = 0; i < 16; i++) t[i] ^= W[16 * tur + i];
      if (tur > 0) {
        for (c = 0; c < 4; c++) {
          var a0 = t[4 * c], a1 = t[4 * c + 1], a2 = t[4 * c + 2], a3 = t[4 * c + 3];
          s[4 * c] = M14[a0] ^ M11[a1] ^ M13[a2] ^ M9[a3];
          s[4 * c + 1] = M9[a0] ^ M14[a1] ^ M11[a2] ^ M13[a3];
          s[4 * c + 2] = M13[a0] ^ M9[a1] ^ M14[a2] ^ M11[a3];
          s[4 * c + 3] = M11[a0] ^ M13[a1] ^ M9[a2] ^ M14[a3];
        }
      } else s.set(t);
    }
    for (i = 0; i < 16; i++) b[bo + i] = s[i];
  }
  /* CBC şifre çözme. iv verilmezse verinin ilk 16 baytı iv'dir (PDF biçimi); dolgu (PKCS#7) atılır. */
  function aesCbcCoz(anahtar, veri, iv, dolguVar) {
    var ks = aesAnahtar(anahtar), bas = 0;
    if (!iv) {
      if (veri.length < 16) return new Uint8Array(0);
      iv = veri.subarray(0, 16); bas = 16;
    }
    var n = Math.floor((veri.length - bas) / 16) * 16;
    var out = new Uint8Array(n), onceki = iv;
    for (var o = 0; o < n; o += 16) {
      aesCozBlok(ks, veri, bas + o, out, o);
      for (var i = 0; i < 16; i++) out[o + i] ^= onceki[i];
      onceki = veri.subarray(bas + o, bas + o + 16);
    }
    if (dolguVar !== false && n) {
      var p = out[n - 1];
      if (p >= 1 && p <= 16) {
        var dogru = true;
        for (var j = n - p; j < n; j++) if (out[j] !== p) { dogru = false; break; }
        if (dogru) return out.subarray(0, n - p);
      }
    }
    return out;
  }
  function aesCbcSifrele(anahtar, veri, iv) {           /* dolgusuz; veri 16'nın katı */
    var ks = aesAnahtar(anahtar), out = new Uint8Array(veri.length), onceki = iv, blok = new Uint8Array(16);
    for (var o = 0; o < veri.length; o += 16) {
      for (var i = 0; i < 16; i++) blok[i] = veri[o + i] ^ onceki[i];
      aesSifreleBlok(ks, blok, 0, out, o);
      onceki = out.subarray(o, o + 16);
    }
    return out;
  }

  /* ---------------------------------------------------------------- SHA-2 (tarayıcının kendi şifreleme kitaplığı) */
  function sha(ad, veri) {
    var c = (kok.crypto && kok.crypto.subtle) ? kok.crypto : (typeof crypto !== 'undefined' ? crypto : null);
    if (!c || !c.subtle) return Promise.reject(hata('Bu tarayıcı AES-256 şifreli PDF için gereken özelliği desteklemiyor.', 'DESTEK'));
    return c.subtle.digest(ad, veri).then(function (b) { return new Uint8Array(b); });
  }

  /* ---------------------------------------------------------------- akış açma (FlateDecode) */
  function inflate(veri) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(hata('Tarayıcı sıkıştırılmış PDF akışlarını açamıyor (iOS 16.4 ve sonrası gerekir).', 'DESTEK'));
    var ds = new DecompressionStream('deflate');
    var yaz = ds.writable.getWriter();
    yaz.write(veri).catch(function () {});
    yaz.close().catch(function () {});
    var oku = ds.readable.getReader(), parcalar = [];
    function adim() {
      return oku.read().then(function (r) {
        if (r.done) return birlestir(parcalar);
        parcalar.push(r.value);
        return adim();
      }, function (e) {
        if (parcalar.length) return birlestir(parcalar);    /* sonda bozuk bayt varsa elde edileni kullan */
        throw e;
      });
    }
    return adim();
  }
  function pngTahmin(veri, parms) {
    var P = sayi(sozluk(parms, 'Predictor'), 1);
    if (P < 10) return veri;
    var renk = sayi(sozluk(parms, 'Colors'), 1), bit = sayi(sozluk(parms, 'BitsPerComponent'), 8), sut = sayi(sozluk(parms, 'Columns'), 1);
    var bpp = Math.max(1, (renk * bit) >> 3), sat = Math.ceil(renk * bit * sut / 8);
    var adet = Math.floor(veri.length / (sat + 1)), out = new Uint8Array(adet * sat), onc = new Uint8Array(sat);
    for (var r = 0; r < adet; r++) {
      var tip = veri[r * (sat + 1)], p = r * (sat + 1) + 1, cur = out.subarray(r * sat, r * sat + sat);
      for (var i = 0; i < sat; i++) {
        var x = veri[p + i], a = i >= bpp ? cur[i - bpp] : 0, b = onc[i], c = i >= bpp ? onc[i - bpp] : 0, v;
        if (tip === 0) v = x;
        else if (tip === 1) v = x + a;
        else if (tip === 2) v = x + b;
        else if (tip === 3) v = x + ((a + b) >> 1);
        else { var pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
        cur[i] = v & 255;
      }
      onc = cur;
    }
    return out;
  }
  /* yalnızca FlateDecode (+ tahmin) ile sıkıştırılmış akışlar için (nesne ve çapraz başvuru akışları) */
  function akisAc(dict, veri) {
    var f = sozluk(dict, 'Filter'), p = sozluk(dict, 'DecodeParms');
    var fl = !f ? [] : f.t === 'arr' ? f.v : [f], pl = !p ? [] : p.t === 'arr' ? p.v : [p];
    var zincir = Promise.resolve(veri);
    fl.forEach(function (ff, i) {
      var ad = adCoz(ff.v || '');
      if (ad === 'Crypt') return;
      if (ad !== 'FlateDecode' && ad !== 'Fl') { zincir = Promise.reject(hata('Desteklenmeyen akış süzgeci: ' + ad)); return; }
      var parm = pl[i] && pl[i].t === 'dict' ? pl[i] : null;
      zincir = zincir.then(inflate).then(function (d) { return parm ? pngTahmin(d, parm) : d; });
    });
    return zincir;
  }

  /* ---------------------------------------------------------------- PDF sözdizimi */
  var BOS = new Uint8Array(256);
  [0, 9, 10, 12, 13, 32].forEach(function (c) { BOS[c] = 1; });
  var AYR = new Uint8Array(256);
  '()<>[]{}/%'.split('').forEach(function (c) { AYR[c.charCodeAt(0)] = 1; });

  function Okuyucu(s, i) { this.s = s; this.i = i || 0; }
  Okuyucu.prototype.bosluk = function () {
    var s = this.s, i = this.i, n = s.length;
    while (i < n) {
      var c = s.charCodeAt(i);
      if (c === 37) { while (i < n && s.charCodeAt(i) !== 10 && s.charCodeAt(i) !== 13) i++; }
      else if (BOS[c]) i++;
      else break;
    }
    this.i = i;
  };
  Okuyucu.prototype.kelime = function () {
    var s = this.s, i = this.i, n = s.length;
    while (i < n) { var c = s.charCodeAt(i); if (BOS[c] || AYR[c]) break; i++; }
    var k = s.slice(this.i, i);
    this.i = i;
    return k;
  };
  Okuyucu.prototype.nesne = function (derinlik) {
    derinlik = (derinlik || 0) + 1;
    if (derinlik > 200) throw hata('Çok derin PDF nesnesi');
    this.bosluk();
    var s = this.s, c = s[this.i];
    if (this.i >= s.length) throw hata('PDF beklenmedik biçimde bitti');
    if (c === '<') {
      if (s[this.i + 1] === '<') {
        this.i += 2;
        var cift = [];
        for (;;) {
          this.bosluk();
          if (s[this.i] === '>' && s[this.i + 1] === '>') { this.i += 2; break; }
          if (this.i >= s.length) throw hata('Sözlük kapanmadı');
          var k = this.nesne(derinlik);
          if (k.t !== 'name') continue;                 /* bozuk anahtarı atla */
          this.bosluk();
          if (s[this.i] === '>' && s[this.i + 1] === '>') { cift.push([k.v, { t: 'null' }]); continue; }
          cift.push([k.v, this.nesne(derinlik)]);
        }
        return { t: 'dict', v: cift };
      }
      this.i++;
      var hx = [], tek = -1;
      while (this.i < s.length && s[this.i] !== '>') {
        var h = parseInt(s[this.i], 16);
        this.i++;
        if (isNaN(h)) continue;
        if (tek < 0) tek = h; else { hx.push(tek * 16 + h); tek = -1; }
      }
      if (tek >= 0) hx.push(tek * 16);
      this.i++;
      return { t: 'str', b: Uint8Array.from(hx) };
    }
    if (c === '[') {
      this.i++;
      var dz = [];
      for (;;) {
        this.bosluk();
        if (s[this.i] === ']') { this.i++; break; }
        if (this.i >= s.length) throw hata('Dizi kapanmadı');
        dz.push(this.nesne(derinlik));
      }
      return { t: 'arr', v: dz };
    }
    if (c === '(') {
      this.i++;
      var out = [], d = 1, n = s.length;
      while (this.i < n) {
        var ch = s.charCodeAt(this.i++);
        if (ch === 92) {
          var e = s[this.i++];
          if (e === 'n') out.push(10);
          else if (e === 'r') out.push(13);
          else if (e === 't') out.push(9);
          else if (e === 'b') out.push(8);
          else if (e === 'f') out.push(12);
          else if (e === '\r') { if (s[this.i] === '\n') this.i++; }
          else if (e === '\n') { /* satır devamı */ }
          else if (e >= '0' && e <= '7') {
            var o = e.charCodeAt(0) - 48;
            for (var q = 0; q < 2 && s[this.i] >= '0' && s[this.i] <= '7'; q++) o = o * 8 + (s.charCodeAt(this.i++) - 48);
            out.push(o & 255);
          } else if (e !== undefined) out.push(e.charCodeAt(0) & 255);
        } else if (ch === 40) { d++; out.push(ch); }
        else if (ch === 41) { d--; if (d === 0) break; out.push(ch); }
        else out.push(ch);
      }
      return { t: 'str', b: Uint8Array.from(out) };
    }
    if (c === '/') {
      var bas = this.i;
      this.i++;
      this.kelime();
      return { t: 'name', v: s.slice(bas, this.i) };
    }
    var tok = this.kelime();
    if (tok === '') { this.i++; return { t: 'null' }; }   /* tanınmayan ayırıcı */
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(tok)) {
      if (/^\d+$/.test(tok)) {
        var kayit = this.i;
        this.bosluk();
        var t2 = this.kelime();
        if (/^\d+$/.test(t2)) {
          this.bosluk();
          if (s[this.i] === 'R') {
            var sonra = s.charCodeAt(this.i + 1);
            if (isNaN(sonra) || BOS[sonra] || AYR[sonra]) { this.i++; return { t: 'ref', n: +tok, g: +t2 }; }
          }
        }
        this.i = kayit;
      }
      return { t: 'num', s: tok };
    }
    if (tok === 'true' || tok === 'false') return { t: 'bool', v: tok === 'true' };
    if (tok === 'null') return { t: 'null' };
    return { t: 'kw', s: tok };
  };

  function adCoz(v) {                      /* '/Ad#20x' -> 'Ad x' */
    return v.replace(/^\//, '').replace(/#([0-9a-fA-F]{2})/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
  }
  function sozluk(d, anahtar) {
    if (!d) return null;
    if (d.t === 'stream') d = d.dict;
    if (d.t !== 'dict') return null;
    for (var i = d.v.length - 1; i >= 0; i--) if (adCoz(d.v[i][0]) === anahtar) return d.v[i][1];
    return null;
  }
  function sayi(o, vars) {
    if (!o || o.t !== 'num') return vars;
    var v = parseFloat(o.s);
    return isNaN(v) ? vars : v;
  }

  /* ---------------------------------------------------------------- belge: çapraz başvuru, nesne okuma */
  function Belge(veri) {
    this.veri = veri;
    this.s = bin(veri);
    var h = this.s.indexOf('%PDF-');
    this.basOfs = h > 0 ? h : 0;
    var m = /%PDF-(\d\.\d)/.exec(this.s.slice(0, 1100));
    this.surum = m ? m[1] : '1.7';
    this.tablo = new Map();
    this.trailer = null;
    this.onbellek = new Map();
    this.akisOnbellek = new Map();
    this.sifre = null;                      /* şifre çözme bilgisi */
  }
  Belge.prototype.hazirla = function () {
    var self = this;
    return this.xrefOku().catch(function () { return self.tara(); }).then(function () {
      if (!self.trailer || !sozluk(self.trailer, 'Root')) return self.tara();
    });
  };
  Belge.prototype.trailerEkle = function (d) {
    if (!this.trailer) { this.trailer = { t: 'dict', v: d.v.slice() }; return; }
    var self = this;
    d.v.forEach(function (kv) { if (!sozluk(self.trailer, adCoz(kv[0]))) self.trailer.v.push(kv); });
  };
  Belge.prototype.xrefOku = function () {
    var s = this.s, self = this;
    var sx = s.lastIndexOf('startxref');
    if (sx < 0) return Promise.reject(hata('startxref yok'));
    var ok = new Okuyucu(s, sx + 9);
    ok.bosluk();
    var ofs = parseInt(ok.kelime(), 10);
    if (isNaN(ofs)) return Promise.reject(hata('startxref bozuk'));
    var gorulen = {};
    function bolum(ofs) {
      if (ofs == null || isNaN(ofs) || gorulen[ofs]) return Promise.resolve();
      gorulen[ofs] = 1;
      var o = self.ofsDuzelt(ofs, /^\s*(xref|\d+\s+\d+\s+obj)/);
      if (o < 0) return Promise.reject(hata('çapraz başvuru bulunamadı'));
      var r = new Okuyucu(s, o);
      r.bosluk();
      if (s.startsWith('xref', r.i)) {
        r.i += 4;
        for (;;) {
          r.bosluk();
          if (s.startsWith('trailer', r.i)) { r.i += 7; break; }
          var bas = parseInt(r.kelime(), 10); r.bosluk();
          var adet = parseInt(r.kelime(), 10);
          if (isNaN(bas) || isNaN(adet)) throw hata('xref tablosu bozuk');
          for (var k = 0; k < adet; k++) {
            r.bosluk(); var of = r.kelime(); r.bosluk(); var gg = r.kelime(); r.bosluk(); var tp = r.kelime();
            var no = bas + k;
            if (!self.tablo.has(no)) self.tablo.set(no, tp === 'n' ? { tip: 1, ofs: parseInt(of, 10), g: parseInt(gg, 10) } : { tip: 0 });
          }
        }
        var tr = r.nesne();
        if (tr.t !== 'dict') throw hata('trailer bozuk');
        self.trailerEkle(tr);
        var ek = sozluk(tr, 'XRefStm');
        var sonraki = sozluk(tr, 'Prev');
        return (ek ? self.xrefAkisi(sayi(ek)).then(function () {}) : Promise.resolve()).then(function () {
          return bolum(sonraki ? sayi(sonraki) : null);
        });
      }
      return self.xrefAkisi(o, true).then(function (d) {
        self.trailerEkle(d);
        var p = sozluk(d, 'Prev');
        return bolum(p ? sayi(p) : null);
      });
    }
    return bolum(ofs);
  };
  /* bazı dosyalarda konumlar başlık öncesindeki baytlar kadar kayık olur */
  Belge.prototype.ofsDuzelt = function (ofs, desen) {
    var s = this.s;
    var adaylar = [ofs, ofs + this.basOfs];
    for (var i = 0; i < adaylar.length; i++) {
      var o = adaylar[i];
      if (o >= 0 && o < s.length && desen.test(s.substr(o, 40))) return o;
    }
    return -1;
  };
  Belge.prototype.xrefAkisi = function (ofs, kesin) {
    var self = this;
    var o = kesin ? ofs : this.ofsDuzelt(ofs, /^\s*\d+\s+\d+\s+obj/);
    if (o < 0) return Promise.reject(hata('xref akışı bulunamadı'));
    var r = new Okuyucu(this.s, o);
    r.bosluk(); r.kelime(); r.bosluk(); r.kelime(); r.bosluk();
    if (!this.s.startsWith('obj', r.i)) return Promise.reject(hata('xref akışı bozuk'));
    r.i += 3;
    var d = r.nesne();
    var akis = this.akisVerisi(d, r, null);
    if (!akis) return Promise.reject(hata('xref akışı verisi yok'));
    return akisAc(d, akis.veri).then(function (v) {
      var W = sozluk(d, 'W'), w = W && W.t === 'arr' ? W.v.map(function (x) { return sayi(x, 0); }) : [1, 2, 1];
      var I = sozluk(d, 'Index'), idx = I && I.t === 'arr' ? I.v.map(function (x) { return sayi(x, 0); }) : [0, sayi(sozluk(d, 'Size'), 0)];
      var kayit = w[0] + w[1] + w[2], p = 0;
      function oku(n) { var x = 0; for (var i = 0; i < n; i++) x = x * 256 + v[p++]; return x; }
      for (var k = 0; k + 1 < idx.length; k += 2) {
        for (var j = 0; j < idx[k + 1]; j++) {
          if (p + kayit > v.length) break;
          var tip = w[0] ? oku(w[0]) : 1, a = oku(w[1]), b = oku(w[2]), no = idx[k] + j;
          if (self.tablo.has(no)) continue;
          if (tip === 1) self.tablo.set(no, { tip: 1, ofs: a, g: b });
          else if (tip === 2) self.tablo.set(no, { tip: 2, akis: a, indeks: b });
          else self.tablo.set(no, { tip: 0 });
        }
      }
      return d;
    });
  };
  /* akış verisinin sınırları: /Length doğruysa onu, değilse endstream'i kullanır */
  Belge.prototype.akisVerisi = function (dict, r, uzunlukCoz) {
    var s = this.s;
    r.bosluk();
    if (!s.startsWith('stream', r.i)) return null;
    var bas = r.i + 6;
    if (s[bas] === '\r' && s[bas + 1] === '\n') bas += 2;
    else if (s[bas] === '\n' || s[bas] === '\r') bas += 1;
    var L = sozluk(dict, 'Length'), uz = null;
    if (L && L.t === 'num') uz = parseInt(L.s, 10);
    else if (L && L.t === 'ref' && uzunlukCoz) uz = uzunlukCoz(L);
    var bitis = -1;
    if (uz != null && !isNaN(uz) && bas + uz <= s.length && /^[\r\n\s]*endstream/.test(s.substr(bas + uz, 30))) bitis = bas + uz;
    if (bitis < 0) {
      var e = s.indexOf('endstream', bas);
      if (e < 0) e = s.length;
      var j = e;
      if (s[j - 1] === '\n') j--;
      if (s[j - 1] === '\r') j--;
      bitis = Math.max(bas, j);
    }
    return { bas: bas, bitis: bitis, veri: this.veri.subarray(bas, bitis) };
  };
  /* tablo kurulamazsa: bütün dosyayı baştan sona tara */
  Belge.prototype.tara = function () {
    var s = this.s, re = /(\d+)\s+(\d+)\s+obj(?![A-Za-z])|trailer(?![A-Za-z])/g, m, self = this;
    this.tablo = new Map();
    this.trailer = null;
    var trailerlar = [];
    while ((m = re.exec(s))) {
      if (m[0] === 'trailer') {
        try { var r0 = new Okuyucu(s, re.lastIndex), tr = r0.nesne(); if (tr.t === 'dict') trailerlar.push(tr); re.lastIndex = r0.i; } catch (e) {}
        continue;
      }
      var r = new Okuyucu(s, re.lastIndex), o;
      try { o = r.nesne(); } catch (e) { continue; }
      var n = +m[1];
      this.tablo.set(n, { tip: 1, ofs: m.index, g: +m[2] });
      if (o.t === 'dict') {
        var a = this.akisVerisi(o, r, null);
        if (a) {
          var tip = adCoz((sozluk(o, 'Type') || {}).v || '');
          if (tip === 'XRef') trailerlar.push(o);
          if (tip === 'ObjStm') (this.nesneAkislari = this.nesneAkislari || []).push(n);
          var e = s.indexOf('endstream', a.bitis);
          re.lastIndex = e >= 0 ? e + 9 : a.bitis;
          continue;
        }
      }
      re.lastIndex = r.i;
    }
    for (var i = trailerlar.length - 1; i >= 0; i--) this.trailerEkle(trailerlar[i]);
    /* nesne akışlarındaki nesneler: tablo tipi 2 olarak eklenir (şifre çözüldükten sonra okunur) */
    this.taranmis = true;
    if (!this.trailer || !sozluk(this.trailer, 'Root')) {
      /* trailer yoksa Catalog nesnesini ara */
      var kat = null;
      this.tablo.forEach(function (k, n) {
        if (kat) return;
        try {
          var r = new Okuyucu(s, k.ofs); r.bosluk(); r.kelime(); r.bosluk(); r.kelime(); r.bosluk(); r.i += 3;
          var o = r.nesne();
          if (adCoz((sozluk(o, 'Type') || {}).v || '') === 'Catalog') kat = n;
        } catch (e) {}
      });
      if (kat == null) throw hata('Bu dosya okunabilir bir PDF değil.');
      this.trailer = { t: 'dict', v: [['/Root', { t: 'ref', n: kat, g: this.tablo.get(kat).g }]] };
    }
    return Promise.resolve();
  };
  Belge.prototype.uzunluk = function (ref) {
    var k = this.tablo.get(ref.n);
    if (!k || k.tip !== 1) return null;
    try {
      var r = new Okuyucu(this.s, this.ofsDuzelt(k.ofs, /^\s*\d+\s+\d+\s+obj/));
      r.bosluk(); r.kelime(); r.bosluk(); r.kelime(); r.bosluk(); r.i += 3;
      var o = r.nesne();
      return o.t === 'num' ? parseInt(o.s, 10) : null;
    } catch (e) { return null; }
  };
  /* ham nesne (şifresi çözülmemiş): { o, n, g, akista } */
  Belge.prototype.ham = function (n) {
    var self = this;
    if (this.onbellek.has(n)) return Promise.resolve(this.onbellek.get(n));
    var k = this.tablo.get(n);
    if (!k || k.tip === 0) return Promise.resolve(null);
    if (k.tip === 1) {
      var o = this.ofsDuzelt(k.ofs, /^\s*\d+\s+\d+\s+obj/);
      if (o < 0) return Promise.resolve(null);
      var r = new Okuyucu(this.s, o);
      r.bosluk(); r.kelime(); r.bosluk(); var g = parseInt(r.kelime(), 10); r.bosluk();
      if (!this.s.startsWith('obj', r.i)) return Promise.resolve(null);
      r.i += 3;
      var nesne;
      try { nesne = r.nesne(); } catch (e) { return Promise.resolve(null); }
      if (nesne.t === 'dict') {
        var a = this.akisVerisi(nesne, r, function (ref) { return self.uzunluk(ref); });
        if (a) nesne = { t: 'stream', dict: nesne, veri: a.veri };
      }
      var sonuc = { o: nesne, n: n, g: isNaN(g) ? k.g : g, akista: false };
      this.onbellek.set(n, sonuc);
      return Promise.resolve(sonuc);
    }
    /* tip 2: nesne akışının içinde */
    return this.nesneAkisi(k.akis).then(function (ak) {
      if (!ak || !ak.konum.has(n)) return null;
      var r = new Okuyucu(ak.s, ak.konum.get(n));
      var nesne;
      try { nesne = r.nesne(); } catch (e) { return null; }
      var sonuc = { o: nesne, n: n, g: 0, akista: true };
      self.onbellek.set(n, sonuc);
      return sonuc;
    });
  };
  Belge.prototype.nesneAkisi = function (n) {
    var self = this;
    if (this.akisOnbellek.has(n)) return this.akisOnbellek.get(n);
    var p = this.ham(n).then(function (h) {
      if (!h || h.o.t !== 'stream') return null;
      var veri = self.akisCoz(h.o.dict, h.o.veri, h.n, h.g);
      return akisAc(h.o.dict, veri).then(function (v) {
        var s = bin(v), r = new Okuyucu(s, 0), N = sayi(sozluk(h.o.dict, 'N'), 0), ilk = sayi(sozluk(h.o.dict, 'First'), 0);
        var konum = new Map();
        for (var i = 0; i < N; i++) {
          r.bosluk(); var no = parseInt(r.kelime(), 10); r.bosluk(); var of = parseInt(r.kelime(), 10);
          if (!isNaN(no) && !isNaN(of)) konum.set(no, ilk + of);
        }
        return { s: s, konum: konum };
      });
    });
    this.akisOnbellek.set(n, p);
    return p;
  };

  /* ---------------------------------------------------------------- şifre: anahtar türetme */
  var DOLGU = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08,
    0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);
  var W1254 = { 'Ğ': 0xD0, 'ğ': 0xF0, 'İ': 0xDD, 'ı': 0xFD, 'Ş': 0xDE, 'ş': 0xFE, '€': 0x80 };
  function sifreKodlari(sifre) {             /* R2-R4: şifrenin olası bayt karşılıkları */
    var latin = [], tr = [], uyumlu = true;
    for (var i = 0; i < sifre.length; i++) {
      var c = sifre.charCodeAt(i);
      if (c < 256) { latin.push(c); tr.push(c); }
      else { uyumlu = false; latin.push(63); tr.push(W1254[sifre[i]] || 63); }
    }
    var liste = [Uint8Array.from(tr)];
    if (!uyumlu) liste.push(Uint8Array.from(latin));
    var u = new TextEncoder().encode(sifre);
    if (u.length !== tr.length) liste.push(u);
    return liste;
  }
  function doldur(pw) {
    var p = new Uint8Array(32);
    var n = Math.min(32, pw.length);
    p.set(pw.subarray(0, n));
    p.set(DOLGU.subarray(0, 32 - n), n);
    return p;
  }
  function int32le(x) { var b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, x, true); return b; }

  function SifreBilgisi(enc, id0) {
    this.enc = enc;
    this.V = sayi(sozluk(enc, 'V'), 0);
    this.R = sayi(sozluk(enc, 'R'), 2);
    this.L = sayi(sozluk(enc, 'Length'), 40);
    if (this.L < 40) this.L *= 8;                 /* bazı yazıcılar baytla yazar */
    var o = sozluk(enc, 'O'), u = sozluk(enc, 'U');
    this.O = o && o.b ? o.b : new Uint8Array(32);
    this.U = u && u.b ? u.b : new Uint8Array(32);
    var oe = sozluk(enc, 'OE'), ue = sozluk(enc, 'UE');
    this.OE = oe && oe.b; this.UE = ue && ue.b;
    this.P = sayi(sozluk(enc, 'P'), -4) | 0;
    this.id0 = id0 || new Uint8Array(0);
    var em = sozluk(enc, 'EncryptMetadata');
    this.metaSifreli = !(em && em.t === 'bool' && em.v === false);
    var filtre = adCoz((sozluk(enc, 'Filter') || {}).v || 'Standard');
    if (filtre !== 'Standard') throw hata('Bu PDF ' + filtre + ' güvenliğiyle korunuyor (sertifika ya da DRM). Bu tür kilit telefonda açılamaz.', 'TUR');
    /* akış ve dizi yöntemleri */
    this.stm = this.str = 'V2';
    if (this.V >= 4) {
      var cf = sozluk(enc, 'CF');
      var yontem = function (ad) {
        ad = adCoz((ad || {}).v || 'Identity');
        if (ad === 'Identity') return 'Identity';
        var d = sozluk(cf, ad);
        var cfm = adCoz((sozluk(d, 'CFM') || {}).v || 'None');
        return cfm === 'AESV2' ? 'AESV2' : cfm === 'AESV3' ? 'AESV3' : cfm === 'V2' ? 'V2' : 'Identity';
      };
      this.stm = yontem(sozluk(enc, 'StmF'));
      this.str = yontem(sozluk(enc, 'StrF'));
      if (this.V === 4) {
        var d0 = cf && cf.t === 'dict' && cf.v.length ? cf.v[0][1] : null;
        var len = sayi(sozluk(d0, 'Length'), 0);
        if (len) this.L = len < 40 ? len * 8 : len;
        if (this.stm === 'AESV2' || this.str === 'AESV2') this.L = 128;
      }
    }
    this.n = Math.max(5, Math.min(16, Math.round(this.L / 8)));
    if (this.R === 2) this.n = 5;
    this.anahtar = null;
  }
  SifreBilgisi.prototype.tur = function () {
    if (this.R >= 5) return 'AES-256';
    if (this.stm === 'AESV2' || this.str === 'AESV2') return 'AES-128';
    return 'RC4 ' + (this.n * 8) + ' bit';
  };
  SifreBilgisi.prototype.izinler = function () {
    var P = this.P;
    return {
      yazdir: !!(P & 4), degistir: !!(P & 8), kopyala: !!(P & 16), notEkle: !!(P & 32),
      formDoldur: !!(P & 256), erisim: !!(P & 512), birlestir: !!(P & 1024), yuksekYazdir: !!(P & 2048)
    };
  };
  /* R2-R4: kullanıcı şifresiyle (32 bayt dolgulu) dosya anahtarı */
  SifreBilgisi.prototype.anahtar24 = function (dolgulu) {
    var parcalar = [dolgulu, this.O.subarray(0, 32), int32le(this.P), this.id0];
    if (this.R >= 4 && !this.metaSifreli) parcalar.push(new Uint8Array([255, 255, 255, 255]));
    var h = md5(birlestir(parcalar));
    if (this.R >= 3) for (var i = 0; i < 50; i++) h = md5(h.subarray(0, this.n));
    return h.subarray(0, this.n);
  };
  SifreBilgisi.prototype.kullaniciDogrula24 = function (k) {
    if (this.R === 2) return esit(rc4(k, DOLGU), this.U, 32);
    var x = md5(birlestir([DOLGU, this.id0]));
    x = rc4(k, x);
    for (var i = 1; i <= 19; i++) {
      var ki = new Uint8Array(k.length);
      for (var j = 0; j < k.length; j++) ki[j] = k[j] ^ i;
      x = rc4(ki, x);
    }
    return esit(x, this.U, 16);
  };
  SifreBilgisi.prototype.dene24 = function (pw) {
    var k = this.anahtar24(doldur(pw));
    if (this.kullaniciDogrula24(k)) return k;
    /* sahip şifresi olarak dene: O'dan kullanıcı şifresini çıkar */
    var h = md5(doldur(pw));
    if (this.R >= 3) for (var i = 0; i < 50; i++) h = md5(h);
    var rk = h.subarray(0, this.n), x = this.O.subarray(0, 32);
    if (this.R === 2) x = rc4(rk, x);
    else {
      for (var t = 19; t >= 0; t--) {
        var ki = new Uint8Array(rk.length);
        for (var j = 0; j < rk.length; j++) ki[j] = rk[j] ^ t;
        x = rc4(ki, x);
      }
    }
    k = this.anahtar24(x);
    return this.kullaniciDogrula24(k) ? k : null;
  };
  /* R5-R6 */
  SifreBilgisi.prototype.ozet6 = function (pw, tuz, ek) {
    var self = this;
    var giris = birlestir([pw, tuz, ek]);
    return sha('SHA-256', giris).then(function (K) {
      if (self.R === 5) return K;
      var i = 0;
      function tur(K) {
        var tek = birlestir([pw, K, ek]), K1 = new Uint8Array(tek.length * 64);
        for (var j = 0; j < 64; j++) K1.set(tek, j * tek.length);
        var E = aesCbcSifrele(K.subarray(0, 16), K1, K.subarray(16, 32));
        var top = 0;
        for (var q = 0; q < 16; q++) top += E[q];
        var ad = ['SHA-256', 'SHA-384', 'SHA-512'][top % 3];
        return sha(ad, E).then(function (Kn) {
          i++;
          if (i >= 64 && E[E.length - 1] <= i - 32) return Kn.subarray(0, 32);
          return tur(Kn);
        });
      }
      return tur(K);
    });
  };
  SifreBilgisi.prototype.dene6 = function (sifre) {
    var self = this;
    var pw = new TextEncoder().encode((sifre || '').normalize ? (sifre || '').normalize('NFKC') : (sifre || ''));
    if (pw.length > 127) pw = pw.subarray(0, 127);
    var U = this.U, O = this.O, bos = new Uint8Array(0), sifir = new Uint8Array(16);
    return this.ozet6(pw, U.subarray(32, 40), bos).then(function (h) {
      if (esit(h, U, 32)) {
        return self.ozet6(pw, U.subarray(40, 48), bos).then(function (ik) {
          return self.UE ? aesCbcCoz(ik, self.UE, sifir, false) : null;
        });
      }
      return self.ozet6(pw, O.subarray(32, 40), U.subarray(0, 48)).then(function (h2) {
        if (!esit(h2, O, 32)) return null;
        return self.ozet6(pw, O.subarray(40, 48), U.subarray(0, 48)).then(function (ik) {
          return self.OE ? aesCbcCoz(ik, self.OE, sifir, false) : null;
        });
      });
    });
  };
  SifreBilgisi.prototype.dene = function (sifre) {
    var self = this;
    if (this.R >= 5) return this.dene6(sifre).then(function (k) { if (k) self.anahtar = k; return !!k; });
    var adaylar = sifreKodlari(sifre || '');
    for (var i = 0; i < adaylar.length; i++) {
      var k = this.dene24(adaylar[i]);
      if (k) { this.anahtar = k; return Promise.resolve(true); }
    }
    return Promise.resolve(false);
  };
  SifreBilgisi.prototype.nesneAnahtari = function (n, g, aes) {
    if (this.R >= 5) return this.anahtar;
    var ek = new Uint8Array([n & 255, (n >> 8) & 255, (n >> 16) & 255, g & 255, (g >> 8) & 255]);
    var parcalar = [this.anahtar, ek];
    if (aes) parcalar.push(new Uint8Array([0x73, 0x41, 0x6C, 0x54]));
    return md5(birlestir(parcalar)).subarray(0, Math.min(this.n + 5, 16));
  };
  SifreBilgisi.prototype.coz = function (veri, n, g, yontem) {
    if (yontem === 'Identity' || !veri.length) return veri;
    if (yontem === 'AESV3') return aesCbcCoz(this.anahtar, veri, null, true);
    if (yontem === 'AESV2') return aesCbcCoz(this.nesneAnahtari(n, g, true), veri, null, true);
    return rc4(this.nesneAnahtari(n, g, false), veri);
  };

  Belge.prototype.akisCoz = function (dict, veri, n, g) {
    if (!this.sifre) return veri;
    var tip = adCoz((sozluk(dict, 'Type') || {}).v || '');
    if (tip === 'XRef') return veri;
    if (tip === 'Metadata' && !this.sifre.metaSifreli) return veri;
    /* akışın kendi şifre süzgeci (Crypt) varsa */
    var f = sozluk(dict, 'Filter'), fl = !f ? [] : f.t === 'arr' ? f.v : [f];
    for (var i = 0; i < fl.length; i++) {
      if (adCoz(fl[i].v || '') === 'Crypt') {
        var p = sozluk(dict, 'DecodeParms'), pl = !p ? [] : p.t === 'arr' ? p.v : [p];
        var ad = adCoz((sozluk(pl[i], 'Name') || {}).v || 'Identity');
        if (ad === 'Identity') return veri;
      }
    }
    return this.sifre.coz(veri, n, g, this.sifre.stm);
  };
  Belge.prototype.dizgileriCoz = function (o, n, g) {
    var self = this;
    if (!o) return o;
    if (o.t === 'str') return { t: 'str', b: self.sifre.coz(o.b, n, g, self.sifre.str) };
    if (o.t === 'arr') return { t: 'arr', v: o.v.map(function (x) { return self.dizgileriCoz(x, n, g); }) };
    if (o.t === 'dict') return { t: 'dict', v: o.v.map(function (kv) { return [kv[0], self.dizgileriCoz(kv[1], n, g)]; }) };
    return o;
  };

  /* ---------------------------------------------------------------- şifre çözülmüş nesne */
  Belge.prototype.nesne = function (n, encN) {
    var self = this;
    return this.ham(n).then(function (h) {
      if (!h) return null;
      var o = h.o;
      if (!self.sifre || h.akista || n === encN) return o;
      if (o.t === 'stream') {
        var tip = adCoz((sozluk(o.dict, 'Type') || {}).v || '');
        if (tip === 'XRef') return o;
        var dict = self.dizgileriCoz(o.dict, h.n, h.g);
        return { t: 'stream', dict: dict, veri: self.akisCoz(o.dict, o.veri, h.n, h.g) };
      }
      return self.dizgileriCoz(o, h.n, h.g);
    });
  };

  /* ---------------------------------------------------------------- yazıcı */
  function hex(b) {
    var s = '<', H = '0123456789ABCDEF';
    for (var i = 0; i < b.length; i++) s += H[b[i] >> 4] + H[b[i] & 15];
    return s + '>';
  }
  function yaz(o, yeniNo) {
    switch (o.t) {
      case 'num': return o.s;
      case 'bool': return o.v ? 'true' : 'false';
      case 'null': return 'null';
      case 'name': return o.v;
      case 'str': return hex(o.b);
      case 'kw': return 'null';
      case 'ref': { var y = yeniNo(o); return y ? y + ' 0 R' : 'null'; }
      case 'arr': return '[' + o.v.map(function (x) { return yaz(x, yeniNo); }).join(' ') + ']';
      case 'dict': return '<<' + o.v.map(function (kv) { return kv[0] + ' ' + yaz(kv[1], yeniNo); }).join(' ') + '>>';
    }
    return 'null';
  }
  function akisSozlugu(dict, uz) {
    /* /Length güncellenir, şifre süzgeci (Crypt) çıkarılır */
    var f = sozluk(dict, 'Filter'), p = sozluk(dict, 'DecodeParms');
    var fl = !f ? [] : f.t === 'arr' ? f.v.slice() : [f], pl = !p ? [] : p.t === 'arr' ? p.v.slice() : [p];
    var cikar = [];
    fl.forEach(function (x, i) { if (adCoz(x.v || '') === 'Crypt') cikar.push(i); });
    var v = dict.v.filter(function (kv) {
      var k = adCoz(kv[0]);
      return k !== 'Length' && (!cikar.length || (k !== 'Filter' && k !== 'DecodeParms'));
    });
    if (cikar.length) {
      fl = fl.filter(function (_, i) { return cikar.indexOf(i) < 0; });
      pl = pl.filter(function (_, i) { return cikar.indexOf(i) < 0; });
      if (fl.length) v.push(['/Filter', fl.length === 1 ? fl[0] : { t: 'arr', v: fl }]);
      if (pl.length && pl.some(function (x) { return x.t !== 'null'; })) v.push(['/DecodeParms', pl.length === 1 ? pl[0] : { t: 'arr', v: pl }]);
    }
    v.push(['/Length', { t: 'num', s: String(uz) }]);
    return { t: 'dict', v: v };
  }

  /* ---------------------------------------------------------------- dışa açık işlevler */
  function ac(veri) {
    var b = new Belge(veri instanceof Uint8Array ? veri : new Uint8Array(veri));
    if (b.s.indexOf('%PDF') < 0 || b.s.indexOf('%PDF') > 1024) return Promise.reject(hata('Bu dosya PDF değil.', 'PDF'));
    return b.hazirla().then(function () {
      var enc = sozluk(b.trailer, 'Encrypt');
      if (!enc || enc.t === 'null') return b;
      var idd = sozluk(b.trailer, 'ID'), id0 = idd && idd.t === 'arr' && idd.v[0] && idd.v[0].b ? idd.v[0].b : null;
      var encYol = enc.t === 'ref' ? b.ham(enc.n).then(function (h) { b.encN = enc.n; return h ? h.o : null; }) : Promise.resolve(enc);
      return encYol.then(function (e) {
        if (!e || e.t !== 'dict') throw hata('Şifreleme bilgisi okunamadı.');
        b.sifre = new SifreBilgisi(e, id0);
        return b;
      });
    });
  }
  /* tarama ile açılan dosyalarda nesne akışlarının içindekiler tabloya sonradan eklenir (şifre anahtarı gerekir) */
  function akislariKaydet(b) {
    if (!b.nesneAkislari || !b.nesneAkislari.length) return Promise.resolve(b);
    return Promise.all(b.nesneAkislari.map(function (n) {
      return b.nesneAkisi(n).then(function (ak) {
        if (!ak) return;
        ak.konum.forEach(function (_, no) {
          var k = b.tablo.get(no);
          if (!k || k.tip === 0) b.tablo.set(no, { tip: 2, akis: n, indeks: 0 });
        });
      }, function () {});
    })).then(function () { return b; });
  }

  function incele(veri) {
    return ac(veri).then(function (b) {
      if (!b.sifre) return { sifreli: false };
      return b.sifre.dene('').then(function (ok) {
        return { sifreli: true, tur: b.sifre.tur(), sifreGerekli: !ok, izinler: b.sifre.izinler() };
      });
    });
  }

  function coz(veri, sifre, ilerleme) {
    return ac(veri).then(function (b) {
      var hazir = !b.sifre ? Promise.resolve(true)
        : b.sifre.dene('').then(function (ok) { return ok || (sifre ? b.sifre.dene(sifre) : false); });
      return hazir.then(function (ok) {
        if (!ok) throw hata(sifre ? 'Şifre yanlış.' : 'Bu PDF şifreyle açılıyor.', 'SIFRE');
        return akislariKaydet(b).then(function () { return yeniPdf(b, ilerleme); });
      });
    });
  }

  function yeniPdf(b, ilerleme) {
    var encN = b.encN;
    var trailer = b.trailer;
    var kokler = [];
    ['Root', 'Info'].forEach(function (k) { var r = sozluk(trailer, k); if (r && r.t === 'ref') kokler.push([k, r]); });
    var yeni = new Map(), sira = [], nesneler = new Map();
    function no(ref) {
      if (!yeni.has(ref.n)) { yeni.set(ref.n, sira.length + 1); sira.push(ref.n); }
      return yeni.get(ref.n);
    }
    kokler.forEach(function (kr) { no(kr[1]); });
    function topla(o, liste) {
      if (!o) return;
      if (o.t === 'ref') { if (b.tablo.has(o.n)) liste.push(o); return; }
      if (o.t === 'arr') o.v.forEach(function (x) { topla(x, liste); });
      else if (o.t === 'dict') o.v.forEach(function (kv) { topla(kv[1], liste); });
      else if (o.t === 'stream') topla(o.dict, liste);
    }
    var i = 0;
    function dongu() {
      if (i >= sira.length) return Promise.resolve();
      var eski = sira[i++];
      return b.nesne(eski, encN).then(function (o) {
        if (o == null) o = { t: 'null' };
        nesneler.set(eski, o);
        var refler = [];
        topla(o, refler);
        refler.forEach(function (r) { if (r.n !== encN) no(r); });
        if (ilerleme && i % 50 === 0) ilerleme(i, sira.length);
        return i % 200 === 0 ? new Promise(function (ok) { setTimeout(ok, 0); }).then(dongu) : dongu();
      });
    }
    return dongu().then(function () {
      var cevir = function (r) { return r.n === encN ? 0 : (yeni.get(r.n) || 0); };
      var parcalar = [], ofs = [], konum = 0;
      function ekle(x) { var u = typeof x === 'string' ? bayt(x) : x; parcalar.push(u); konum += u.length; }
      ekle('%PDF-' + b.surum + '\n%\xE2\xE3\xCF\xD3\n');
      sira.forEach(function (eski, k) {
        var o = nesneler.get(eski);
        ofs[k + 1] = konum;
        ekle((k + 1) + ' 0 obj\n');
        if (o.t === 'stream') {
          ekle(yaz(akisSozlugu(o.dict, o.veri.length), cevir) + '\nstream\n');
          ekle(o.veri);
          ekle('\nendstream\nendobj\n');
        } else ekle(yaz(o, cevir) + '\nendobj\n');
      });
      var xref = konum, N = sira.length + 1, satir = ['xref\n0 ' + N + '\n0000000000 65535 f \n'];
      for (var k = 1; k < N; k++) satir.push(('0000000000' + ofs[k]).slice(-10) + ' 00000 n \n');
      ekle(satir.join(''));
      var tv = [['/Size', { t: 'num', s: String(N) }]];
      kokler.forEach(function (kr) { tv.push(['/' + kr[0], kr[1]]); });
      var idd = sozluk(trailer, 'ID');
      if (idd && idd.t === 'arr') tv.push(['/ID', idd]);
      ekle('trailer\n' + yaz({ t: 'dict', v: tv }, cevir) + '\nstartxref\n' + xref + '\n%%EOF\n');
      return { veri: birlestir(parcalar), nesne: sira.length, sifreliydi: !!b.sifre };
    });
  }

  var PdfCoz = { incele: incele, coz: coz, _test: { md5: md5, rc4: rc4, aesCbcCoz: aesCbcCoz, aesCbcSifrele: aesCbcSifrele, aesAnahtar: aesAnahtar, aesSifreleBlok: aesSifreleBlok } };
  if (typeof module !== 'undefined' && module.exports) module.exports = PdfCoz;
  else kok.PdfCoz = PdfCoz;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
