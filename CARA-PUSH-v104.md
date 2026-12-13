# ExtinctDead v1.0.4 — visual Bandung Hujan Ink Noir (keystore tetap permanen v1.0.2)

ZIP ini berisi SEMUA file v1.0.4 yang berubah, sudah disusun persis seperti
struktur repo. Yang TIDAK berubah dan TIDAK ada di ZIP ini:
- Workflow `.github/workflows/build.yml` (tetap v1.0.2: APK + AAB)
- Signing di `app/build.gradle.kts` (tetap keystore permanen dari secret)
- `MainActivity.kt` (tidak ada perubahan Kotlin)
- `index.html` dan ikon launcher (tidak berubah dari v1.0.3)

Isi ZIP ini:
- `app/build.gradle.kts` — versionCode 5, versionName 1.0.4, signing TIDAK diubah
- `README.md` — bagian Update 1.0.4
- `app/src/main/assets/game.js` — muat PNG v1.0.4, fallback gambar lama
  kalau PNG gagal dimuat
- `app/src/main/assets/home.jpg`, `intro.webm` — sama seperti v1.0.3
  (disertakan supaya lengkap)
- `app/src/main/assets/img/` — 66 PNG hasil proses: pemain 4 arah x 3 frame,
  zombie z1/z2/z3 masing-masing 4 arah x 3 frame, 4 bangunan, Gedung Sate,
  3 tile, pohon/semak/batu, peti/kayu/api/bangku, sedan, angkot (nomor 21,
  plat B 1997), becak

## PENTING: pastikan v1.0.3 sudah ter-push dulu

v1.0.4 memakai `index.html` dan ikon dari v1.0.3. Kalau v1.0.3 belum pernah
di-push, repo masih memakai `index.html` lama dan game bisa error
(`introVid` / `perkPanel` tidak ada). Cek dulu di Termux:

```fish
cd ~/ExtinctDead
git log --oneline -5
grep -c introVid app/src/main/assets/index.html
```

- Kalau `git log` sudah ada commit "Update v1.0.3" dan `grep` keluar angka
  lebih dari 0: aman, lanjut ke bawah.
- Kalau belum: JANGAN push v1.0.4 dulu. Push dulu paket
  `extinctdead-v1.0.3-sync.zip` (caranya ada di `CARA-PUSH-v103.md`),
  baru lanjut ke v1.0.4.

## Push dari Termux (satu commit, satu build)

File ZIP ini ada di HP (unduh dari chat ke Download). Jalankan di Termux:

```fish
cd ~/ExtinctDead
git pull origin main
unzip -o ~/storage/downloads/extinctdead-v1.0.4-sync.zip -d ~/ExtinctDead
git status --short
git add app/build.gradle.kts README.md app/src/main/assets/game.js app/src/main/assets/home.jpg app/src/main/assets/intro.webm app/src/main/assets/img/
git commit -m "Update v1.0.4: visual Bandung Hujan Ink Noir"
git push origin main
```

Catatan:
- Kalau nama file ZIP di Download berbeda, sesuaikan path `unzip`-nya.
- `git status` harus menunjukkan 69 file (build.gradle.kts, README.md,
  game.js, dan 66 PNG di `img/`). `home.jpg` dan `intro.webm` tidak muncul
  karena isinya sama seperti v1.0.3 — itu normal.
- Setelah push, workflow v1.0.2 jalan otomatis dan menandatangani APK + AAB
  dengan keystore permanen yang sama seperti v1.0.2 — instal v1.0.4 bisa
  menimpa v1.0.3 langsung, tanpa uninstall.
- Cek di halaman run: log "Siapkan keystore" harus "Keystore permanen dari
  secret dipakai.", artefak `ExtinctDead-apk` + `ExtinctDead-aab-release`.
- Cek di HP setelah instal: di menu, buka console tidak bisa — cara cek
  gambar baru masuk atau tidak: pemain dan zombie sudah bergaya gambar
  (bukan coretan kode lama), bangunan dan Gedung Sate sudah bergaya baru.
  Kalau masih gaya lama, berarti ada PNG yang gagal dimuat (fallback aktif).
