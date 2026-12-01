# FIGHT BAMBAM

Tarayıcıda çalışan, Türkçe 3D dövüş oyunu. Three.js (WebGL) ile yazıldı, kurulum gerektirmez.
Masaüstü (klavye/gamepad) ve mobil (dokunmatik) için ayrı arayüzleri vardır.

**Oyna:** https://duygusalbilal-cyber.github.io/fight-bambam/

## Özellikler
- 8 özgün, kurgusal dövüşçü: BAM, BAMBAM, DEMİR, RÜZGAR, ATLAS, KENJI, ELENA, TORO. Her birinin prosedürel olarak şekillendirilmiş 3D yüzü (göz çukurları, burun, elmacık, dudak, çene, göz küreleri, kaşlar), telli saçı/sakalı, kendine özgü vücut ölçüleri, istatistikleri ve özel hareketleri vardır.
- İsteyen oyuncu herhangi bir karaktere kendi fotoğrafını yükleyebilir; fotoğraf kırpılıp 3D kafaya yansıtılır, yüz hatları değiştirilmez.
- Türkçe tezahüratlar ("Vur! Vur!", "Şampiyon!", "Hadi!", "Bitir!", "Yürü!") ve kalabalık tepkileri, Web Audio ile gerçek zamanlı koro sentezi.
- Yumruk, tekme, güçlü yumruk/tekme, alçak saldırılar, aparkat, süpürme, hava saldırıları, blok, alçak blok, yan adım, atılma/geri çekilme, kombinasyonlar, sersemletme, karaktere özel özel saldırılar ve sinematik bitirici hareketler.
- Uzuv tabanlı isabet algılama, savrulma, duvara çarpma, yere düşme/kalkma, darbe donması, kamera sarsıntısı.
- 6 arena: Profesyonel Arena, Gece Şehir Çatısı, Modern Spor Salonu, Yeraltı Dövüş Kulübü, Açık Hava, Sinematik Özel Arena.
- 8 mod: İki kişilik, Yapay zekâya karşı, Hikâye, Turnuva, Antrenman, Rövanş, Zamana karşı, Hayatta kalma.
- Grafik kalitesi (Düşük/Orta/Yüksek/Ultra), 30/60/90/120 FPS sınırı, otomatik kalite düşürme.
- Türkçe anonslar ve gerçek zamanlı sentezlenen ses efektleri ile müzik.

## Fotoğrafları ekleme
**Oyun içinden:** Karakter Seçimi › 📷 Fotoğraf › yüzü ovale hizala › Kaydet. (Sadece o cihazda saklanır.)

**Depoya kalıcı olarak:** fotoğrafları `assets/faces/` klasörüne koy ve `assets/faces/faces.json` dosyasını şöyle doldur:
```json
{
  "p1": { "file": "p1.jpg", "name": "BAM", "crop": { "x": 0, "y": 40, "scale": 0.9, "rot": 0 } },
  "p2": { "file": "p2.jpg", "name": "BAMBAM", "crop": { "x": 0, "y": 40, "scale": 0.9, "rot": 0 } }
}
```

## Profesyonel seslendirme ekleme
Varsayılan olarak cihazın Türkçe konuşma sesi kullanılır. Kayıtlı ses dosyaları `audio/voice/` klasörüne konup `audio/voice/manifest.json` içinde eşlenirse otomatik olarak onlar çalınır:
```json
{ "ready": "hazir-misin.mp3", "fight": "dovus-baslasin.mp3", "winner": "kazanan-belli-oldu.mp3" }
```
Anahtarların tam listesi: `audio/audio.js` içindeki `LINES`.

## Kontroller (masaüstü)
| | 1. Oyuncu | 2. Oyuncu |
|---|---|---|
| Hareket / zıpla / eğil | W A S D | Ok tuşları |
| Yumruk / Tekme | F / G | J / K |
| Güçlü yumruk / Güçlü tekme | R / T | U / I |
| Blok | Q (veya geri) | L (veya geri) |
| Özel / Süper | E / C | O / P |
| Kaçınma | Boşluk | M |

Esc: duraklat. Tuşlar Ayarlar › Kontroller'den değiştirilebilir. Gamepad desteklenir.

## Yapı
```
index.html, style.css, game.js
core/        motor, kamera, ayarlar
characters/  model (rig), yüz projeksiyonu, dövüşçü durum makinesi, karakter listesi
animations/  pozlar ve hareket (kare) verileri
arenas/      6 arena
modes/       maç akışı ve 8 mod
ai/          rakip yapay zekâsı
controls/    klavye/gamepad
mobile/      dokunmatik kontroller ve mobil stil
desktop/     masaüstü stil
ui/          menüler ve HUD
fx/          parçacıklar, darbe izleri
audio/       ses motoru ve seslendirme
lib/three/   Three.js r170 (yerel kopya)
```
