# ExtinctDead v1.0.3 — sinkron ke repo (keystore tetap permanen v1.0.2)

ZIP ini berisi SEMUA file v1.0.3 yang berubah, sudah disusun persis seperti
struktur repo. Yang TIDAK berubah dan TIDAK ada di ZIP ini:
- Workflow `.github/workflows/build.yml` (tetap v1.0.2: APK + AAB)
- Signing di `app/build.gradle.kts` (tetap keystore permanen dari secret)
- `MainActivity.kt` (back sudah memanggil `window.__back`, jadi kunci back
  saat intro jalan tanpa ubah Kotlin)

Isi ZIP ini:
- `app/build.gradle.kts` — versionCode 4, versionName 1.0.3, signing TIDAK diubah
- `README.md` — bagian Update 1.0.3
- `app/src/main/assets/game.js`, `index.html`, `home.jpg`, `intro.webm`
- `app/src/main/res/drawable-*/ic_launcher.png` (5 ukuran, 48-192 px)

## Push dari Termux (satu commit, satu build)

File ZIP ini ada di HP (unduh dari chat ke Download). Jalankan di Termux:

```fish
cd ~/ExtinctDead
git pull origin main
unzip -o ~/storage/downloads/extinctdead-v1.0.3-sync.zip -d ~/ExtinctDead
git status --short
git add app/build.gradle.kts README.md app/src/main/assets/game.js app/src/main/assets/index.html app/src/main/assets/home.jpg app/src/main/assets/intro.webm app/src/main/res/drawable-hdpi/ic_launcher.png app/src/main/res/drawable-mdpi/ic_launcher.png app/src/main/res/drawable-xhdpi/ic_launcher.png app/src/main/res/drawable-xxhdpi/ic_launcher.png app/src/main/res/drawable-xxxhdpi/ic_launcher.png
git commit -m "Update v1.0.3 : intro splash + menu Zomboid + cahaya obor + ikon"
git push origin main
```

Catatan:
- Kalau nama file ZIP di Download berbeda, sesuaikan path `unzip`-nya.
- `git status` harus menunjukkan hanya file-file di atas (11 file).
- Setelah push, workflow v1.0.2 jalan otomatis dan menandatangani APK + AAB
  dengan keystore permanen yang sama seperti v1.0.2 — instal v1.0.3 bisa
  menimpa v1.0.2 langsung, tanpa uninstall.
- Cek di halaman run: log "Siapkan keystore" harus "Keystore permanen dari
  secret dipakai.", artefak `ExtinctDead-apk` + `ExtinctDead-aab-release`.
