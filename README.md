# Alp'in Formula 1 Sayı Yarışı

5 yaşındaki Alp için F1 yarış arabaları ve sayılarla Türkçe öğrenme oyunu.
Tek dosyalık web uygulaması — kurulum yok, reklam yok, veri toplamaz, çevrimdışı çalışır.

## Oyunlar (4 mod)

| Mod | Ne yapar |
|---|---|
| 🏎️ **Sayıyı Bul** | "7 numaralı arabayı bul!" — 3 araba arasından doğru numarayı seçer |
| 🔢 **Say ve Seç** | Arabalara dokunarak sayar (üzerlerinde numara yok), kaç tane olduğunu seçer |
| 🚦 **Sıradaki Sayı** | Ortadaki numarası eksik arabayı bulur (6, ?, 8 → 8) |
| 🏁 **Yarış** | Sıradaki sayı kapısına basar, "GAZ" tuşuyla ilerler, 5 kapıyı bitirince kupayı kazanır |

- Her doğru cevap 1 ⭐ — yıldızlar cihazda saklanır (sadece sayı, başka veri yok).
- Türkçe sesli yönlendirme (iPad'in Türkçe sesi varsa okur), hoparlör düğmesiyle kapatılabilir.
- Okuma bilmeyen çocuk için tasarlandı: büyük dokunma alanları, simgeler, sesli ipuçları.

## iPad'de nasıl açılır

### Yol 1 — aynı ağda kolayca (en hızlı)
1. Bilgisayarda bu klasörde bir sunucu başlat:
   ```
   cd f1-sayi-yarisi
   python -m http.server 8765
   ```
2. Bilgisayarın yerel IP'sini bul (ör. `192.168.1.20`).
3. iPad'de Safari'de aç: `http://192.168.1.20:8765/`
4. Paylaş → **Ana Ekrana Ekle**. Oyun tam ekran açılır ve ilk yüklemeden sonra
   çevrimdışı da çalışır (service worker dosyaları önbelleğe alır).
5. Sonraki seferlerde internete ihtiyaç yok; ana ekrandaki simgeye dokunmak yeterli.

### Yol 2 — gerçek bir barındırma (kalıcı)
Klasörü herhangi bir statik barındırmaya koy (GitHub Pages, Netlify Drop, Cloudflare Pages).
Adres iPad'de Safari'de açılır, Ana Ekrana Ekle yapılır. Sunucu gerekmez.

### Yol 3 — dosyayı doğrudan kopyala
`index.html`, `style.css`, `app.js` dosyalarını iPad'e (Dosyalar uygulaması) kopyala,
`index.html`'e dokun. (Service worker yok, bu yüzden bu yolda çevrimdışı önbellek
otomatik oluşmaz; aynı ağdaki sunucu veya barındırma daha iyidir.)

## Gizlilik / güvenlik
- Hesap yok, reklam yok, analitik yok, dış bağlantı yok, veri toplama yok.
- Tek saklanan şey: yıldız sayısı (`localStorage`, cihazda kalır).
- Çevrimdışı çalışır; internet bağlantısı istemez.

## Dosyalar
- `index.html` — sayfa kabuğu
- `style.css` — stiller
- `app.js` — tüm oyun mantığı (bağımlılık yok, vanilya JS)
- `sw.js` — çevrimdışı önbellek (service worker)
- `manifest.webmanifest`, `icon.svg` — Ana Ekrana Ekle desteği
