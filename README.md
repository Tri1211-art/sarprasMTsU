# Sarpras MTs Unggulan Minhajut Tholabah

Aplikasi pencatatan sarana dan prasarana. Tampilan di GitHub Pages, data di Google Sheets.

## 1. Siapkan server (Google)
1. Buat Google Sheets baru, buka **Ekstensi > Apps Script**.
2. Ganti isi `Code.gs` dengan `apps-script/Code.gs`, lalu simpan.
3. Jalankan fungsi `setup`, berikan izin, lalu salin kata sandi admin dari Log eksekusi.
4. **Deploy > Deployment baru > Aplikasi web**. Jalankan sebagai: **Saya**. Akses: **Siapa saja**.
5. Salin URL yang berakhiran `/exec`.

## 2. Pasang di GitHub
1. Isi URL tersebut di `config.js`.
2. Buat repository baru, unggah semua isi folder ini.
3. **Settings > Pages > Deploy from a branch**, pilih `main` dan `/ (root)`, lalu Save.

## Catatan
- Masuk sebagai `admin`, lalu segera ganti kata sandinya.
- Jangan unggah kata sandi atau data ke repository, dan jangan bagikan file Sheets.
- Setelah mengubah `Code.gs`: **Kelola deployment > Edit > Versi baru**.
