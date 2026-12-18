// Ana sayfa aramasının konu dizinini (banka/konular.json) soru bankası dosyalarından üretir.
// Soru bankasında konu ya da bölüm başlığı değişince yeniden çalıştır:
//   node banka/dizin-olustur.js
// (Ronya klasöründe çalıştırılır; banka/s9.js … s12e.js dosyalarını okur.)
const fs = require('fs'), path = require('path'), vm = require('vm');
const KOK = __dirname;
const SINIF = { '9': '9. Sınıf', '10': '10. Sınıf', '11': '11. Sınıf', '12m': '12. Sınıf (Maarif)', '12e': '12. Sınıf · AYT' };
const DOSYA = { '9': 's9.js', '10': 's10.js', '11': 's11.js', '12m': 's12m.js', '12e': 's12e.js' };
const VERI = {};
const ctx = { RB: { ekle: v => { VERI[v.sinif] = v; } }, window: {} };
vm.createContext(ctx);
for (const f of Object.values(DOSYA)) vm.runInContext(fs.readFileSync(path.join(KOK, f), 'utf8'), ctx, { filename: f });
const duz = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const dizin = [];
for (const sid of Object.keys(DOSYA)) {
  const v = VERI[sid]; if (!v) continue;
  for (const t of v.temalar) for (const k of t.konular) {
    const bolumler = [...String(k.anlatim || '').matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)].map(m => duz(m[1])).filter(Boolean);
    dizin.push({ id: k.id, s: SINIF[sid], t: duz(t.ad), a: duz(k.ad), o: duz(k.ozet), b: bolumler });
  }
}
fs.writeFileSync(path.join(KOK, 'konular.json'), JSON.stringify(dizin));
console.log(dizin.length + ' konu, ' + dizin.reduce((a, k) => a + k.b.length, 0) + ' bölüm başlığı → banka/konular.json');
