# Monitoring Mata Hana — Offline PWA (Khusus iPhone & Browser)

Versi **100% Pure HTML + CSS + Vanilla JavaScript** (0 library pihak ketiga, 0 `node_modules`, 0 CDN, 0 tracker). Seluruh data dan foto 9 dimensi disimpan **100% lokal di perangkat** memakai IndexedDB.

## Cara Test Lokal di Laptop Windows
Jalankan perintah ini di dalam folder `monitoring-mata-hana-pwa`:
```powershell
python -m http.server 8090
```
Lalu buka `http://localhost:8090` di browser.

## Cara Install Permanen ke iPhone (Gratis, Tanpa Mac, Tanpa Expired 7 Hari)
1. Upload isi folder `monitoring-mata-hana-pwa` ini ke **GitHub Pages** atau **Cloudflare Pages** (keduanya gratis & otomatis HTTPS).
   - *Yang di-upload hanya file aplikasi kosongnya (HTML/CSS/JS), bukan data anak.*
2. Buka link HTTPS-nya di **Safari iPhone**.
3. Tap tombol **Share (kotak panah ke atas)** → pilih **Add to Home Screen** → tap **Add**.
4. Buka dari ikon di layar utama iPhone — aplikasi kini berjalan layar penuh dan **100% offline**.
5. Untuk pengingat 4x sehari di iPhone: buka tab **Atur** → tap **Pasang 4 Pengingat ke Kalender iPhone (.ics)** → tap **Add All**.

