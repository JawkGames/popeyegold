# Popeye Gold — notlar

## Kontroller
- Dokunmatik: solda yön tablası (basılı tut, parmağı kaydırarak yön değiştir), sağda sol / sağ kazma düğmesi.
- Klavye (test): oklar / WASD, Z Q J sol kaz, X E K sağ kaz, P / Esc duraklat, O tam ekran.

## Kurallar
- Kazma: Popeye'nin sol ya da sağ önündeki alt tuğla (üstü boş olmalı, çelik ve merdiven kazılmaz). Delik `C.holeOpen` (6.2 sn) açık kalır, `C.holeFill` (0.9 sn) içinde dolar; dolunca içindeki ezilir (Popeye ölür, korsan üstte yeniden belirir).
- Korsan deliğe düşünce `C.trap` (2.3 sn) takılı kalır, sonra tırmanıp çıkar. Takılı korsanın başı zemin gibidir.
- Korsan altın alabilir (`C.pickChance`), birkaç adım sonra ya da deliğe düşünce bırakır.
- Ispanak kutusu (haritada S): `C.power` sn korsanlara dokunmak onları uçurur.
- Tüm altın toplanınca gizli merdivenler (^) belirir; en üst sıradaki merdivenden yukarı basınca bölüm biter, +1 can (en çok 9).
- Ölünce bölüm baştan. Duraklat menüsünde "bölümü baştan başlat" (−1 can) var.
- Korsan hızı `enemySpeed(stage, lap)`: oyuncunun %50'si + bölüm başına %1.2, her turda +%8 (en çok %84). 10 bölüm bitince harita baştan, korsanlar daha hızlı.
- Bölüm seçimi: açılan bölümler kayıtta (`unlocked`), "Oyna" son açılan bölümden başlar.

## Puanlar (config.js `C.scores`)
| Olay | Puan |
|---|---|
| Altın | 250 |
| Korsan deliğe düştü | 75 |
| Korsan delikte ezildi | 150 |
| Ispanakla uçurulan korsan | 200 |
| Bölüm sonu | 1500 + 100 × (bölüm−1) + 500 × tur |

## Bölümler (js/levels.js)
1 İskele, 2 Tuğlanın altı, 3 Halatlar, 4 Kuyu, 5 Basamaklar, 6 Sahte tuğla, 7 Kale, 8 Merdiven ormanı, 9 Mahzen, 10 Halat köprü. Hepsi `tools/check-levels.mjs` ile denetlendi, korsansız botla oyun motorunda bitirildi.

## AdMob
Ana yayıncı hesabı (pub-7983529419004158).
| Birim | Kimlik |
|---|---|
| Uygulama | ca-app-pub-7983529419004158~8199977960 |
| Geçiş | ca-app-pub-7983529419004158/9293888589 |
| Ödüllü | ca-app-pub-7983529419004158/2947651288 |
| Ödüllü geçiş | ca-app-pub-7983529419004158/7517451683 |

## Sürüm geçmişi
- v0.03 (2026-12-26): tarayıcıda (raw.githack) ana ekranda kalma düzeltildi: test sunucusu görselleri başka kökenden verdiği için tuval kirleniyor, sahne açılmıyordu; sprite sayfaları artık CORS ile (`crossOrigin`) yükleniyor.
- v0.02: AdMob gerçek kimlikleri (ana hesap), 5. ve 8. bölüme ıspanak kutusu, 1. bölümde korsan üst kata alındı, korsanlar başta daha geç ve biraz daha yavaş.
- v0.01: ilk sürüm. Oyun mantığı Node'da sahte Phaser ve botla denendi (10 bölüm korsansız bitirildi, korsanlı 8'i bot tarafından bitirildi); tarayıcıda oynanarak denenmedi.
