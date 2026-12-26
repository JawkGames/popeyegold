# Popeye Gold

JawkGames/popeyegold, ana dal main. Klasik hazine toplama bulmaca-platform oyunu (Lode Runner benzeri, özgün bölüm ve görseller): Popeye liman iskelesinde tuğla katlarda koşar, merdiven tırmanır, halata tutunur, tüm altınları toplar. Yanındaki alt tuğlayı yumruklayıp geçici delik açar; korsanlar deliğe düşüp takılır, delik dolarsa ezilip üstte yeniden belirir. Tüm altın toplanınca gizli altın merdiven belirir, en üstten çıkınca bölüm biter. Mobil (Android, yatay); tarayıcı sürümü yalnız test içindir. Hedef yaş 13+. Bluto yok.

- Her değişiklikte `js/config.js` `C.surum` artırılır; `index.html` içindeki `?v=` değerleri de aynı sürüme getirilir. NOTLAR.md sürüm geçmişi güncellenir.
- Sözdizimi denetimi: `for f in js/*.js js/lang/*.js scripts/*.js; do node --check $f; done`.
- Bölüm denetimi: `node tools/check-levels.mjs` (her altına gidilebiliyor mu, her altından gizli merdivenle çıkılabiliyor mu; kazma yaklaşık modellenir). Yeni ya da değişen bölümde mutlaka çalıştır.
- Oyun içi deneme (sahte Phaser, bot): `node tools/sim.mjs <sn> <bölüm> [only] [nopir]`. `nopir`: korsansız, bölümün oyun motorunda bitirilebildiğini gösterir.
- Kurallar: `js/logic.js` (ızgara, karolar, adım, kazma, BFS), `js/game.js` (Phaser sahnesi: Popeye, korsanlar, delikler, altın, ıspanak), `js/levels.js` (20x12 haritalar, karo açıklaması logic.js başında), `js/config.js` (hızlar, süreler, puanlar, `enemySpeed`, temalar, `board(W)` yerleşim, `AD_CONFIG`).
- Ekran: yükseklik 720, en 960..1720. Üstte HUD, iki yanda dokunmatik sütun (`LAYOUT.side`), ortada oyun alanı (karo boyu `board(W).T`). Solda yön tablası `#dpad` (parmak kaydırılır), sağda iki kazma düğmesi `#digL` `#digR`. Klavye: oklar/WASD, Z/Q/J sol kaz, X/E/K sağ kaz, P duraklat, O tam ekran.
- Kodla çizim `js/art.js` (tuğla, çelik levha, merdiven, halat, liman manzarası, kapak). Karakterler Popeye Cube'un ChatGPT sayfaları (`assets/src/hero.png`, `items.png`), `python3 tools/sprites.py` ile kesilir. Simge: `python3 tools/ikon.py`.
- Sesler: SFX Kit (CC0) + kodla üretilen tuğla ufalanma / delik dolma / düşme (`js/audio.js` SYNTH). Liste ATTRIBUTIONS.md.
- Android: `scripts/hazirla.js` (paket com.jawk.popeyegold), `.github/workflows/derle.yml` (elle ya da `mobil` dalı). AdMob kimlikleri yalnız `AD_CONFIG` içinde.
