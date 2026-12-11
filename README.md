# Kids Learning Adventure

Aplikasi belajar untuk anak 3–7 tahun: suara hewan (15), huruf A–Z, angka 1–20, 3 mini game, Kuis Pintar, progress belajar, dan pengaturan suara.
Aplikasinya statis (HTML/CSS/JS tanpa build), jadi bisa langsung di-upload ke GitHub Pages.

## Struktur

```
index.html
css/style.css
js/config.js        konfigurasi (URL Google Sheets opsional, jumlah soal)
js/data.js          SEMUA konten + teks narasi (sumber tunggal)
js/app.js           router & halaman
js/games.js         mini game & kuis
js/audio.js         pemutar VO MP3 + suara hewan
js/sfx.js           efek suara tombol (Web Audio, tanpa file)
js/progress.js      progress & pengaturan (localStorage)
assets/audio/vo/        ← hasil tools/generate_vo.py (138 MP3)
assets/audio/animals/   ← hasil tools/download_animal_assets.py
assets/img/animals/     ← hasil tools/download_animal_assets.py
assets/credits.js       kredit foto & suara (otomatis)
tools/                  skrip satu kali di komputer Anda (Python 3.8+, tanpa pip)
apps-script/Code.gs     opsional: simpan progress ke Google Sheets
```

## 1. Buat narasi (VO) dengan ElevenLabs — sekali saja

1. Di ElevenLabs → Voice Library, cari **"Kak Ceria - Cute Kids Storyteller"** → *Add to My Voices*.
2. Salin `tools/.env.example` menjadi `tools/.env`, lalu isi `ELEVENLABS_API_KEY`.
3. Jalankan dari folder proyek:
   ```
   python tools/generate_vo.py --dry-run   # cek jumlah karakter (±8.200)
   python tools/generate_vo.py
   ```
File yang sudah ada dilewati. Untuk membuat ulang satu klip: `python tools/generate_vo.py --force --only letter-story-a`.

API key hanya ada di `tools/.env` dan **tidak pernah ikut ke frontend** (sudah masuk `.gitignore`). Aplikasi hanya memutar MP3 yang sudah tersimpan, tidak membuat narasi baru saat tombol ditekan.

## 2. Unduh foto & suara asli hewan

```
python tools/download_animal_assets.py
```
Foto diambil dari foto utama artikel Wikipedia (1024px). Suara asli diambil dari Wikimedia Commons, lalu dipotong maksimal 7 detik jika `ffmpeg` terpasang. Semua berlisensi bebas, dan kreditnya otomatis tampil di **Pengaturan → Kredit**.

Ada suara yang kurang pas? Cek kandidat lalu pilih:
```
python tools/download_animal_assets.py --list sapi
python tools/download_animal_assets.py --pick sapi=3
```
Atau isi `tools/asset_overrides.json`: `{ "sapi": { "photo_title": "Bali cattle", "sound_file": "File:Nama file.ogg" } }`

## 3. Coba di komputer

```
python -m http.server 8000
```
Lalu buka http://localhost:8000. Membuka `index.html` langsung dengan klik dua kali juga bisa.

## 4. Upload ke GitHub Pages

Upload semua file **kecuali `tools/.env`**, lalu aktifkan Settings → Pages.

## Opsional: progress ke Google Sheets

Ikuti petunjuk di `apps-script/Code.gs`, lalu tempel URL Web App ke `SHEETS_URL` di `js/config.js`. Tanpa itu, progress tetap tersimpan di perangkat (localStorage).

## Mengubah konten

Edit `js/data.js` (nama, deskripsi, kata contoh, teks narasi di bagian `"vo"`). Setelah itu, buat ulang klip yang berubah dengan `generate_vo.py --force --only <kunci>`.

## Catatan

- Jika file MP3 narasi belum ada, aplikasi memakai suara cadangan dari browser (bisa dimatikan di Pengaturan). Suara asli hewan **tidak pernah** diganti suara narator.
- Jika foto belum diunduh, kartu menampilkan emoji hewan.
