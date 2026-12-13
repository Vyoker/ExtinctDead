# Cara Push v1.0.4 Fix (code 6) — ExtinctDead

Perbaikan bug render v1.0.4: pemuat PNG yang aman + izin file WebView di
`MainActivity.kt` + status PNG di layar game. versionName tetap 1.0.4,
versionCode naik 5 -> 6 supaya APK baru menimpa APK v1.0.4 code 5 yang
rusak di HP. Signing keystore permanen tidak berubah.

## 1. Cek dulu (di Termux)

```fish
cd ~/ExtinctDead
git pull origin main
git log --oneline -5
```

Pastikan commit v1.0.3 dan v1.0.4 sudah ada di log. Kalau v1.0.3 belum
pernah di-push, push ZIP v1.0.3 dulu sebelum yang ini.

## 2. Salin file ZIP ini ke folder repo

```fish
unzip -o ~/storage/downloads/extinctdead-v1.0.4-fix.zip -d ~/ExtinctDead
git status --short
```

`git status` harus menunjukkan file-file ini saja:
- `app/build.gradle.kts`
- `README.md`
- `app/src/main/assets/game.js`
- `app/src/main/java/com/extinctdead/MainActivity.kt`
- `CARA-PUSH-v104-fix.md` (file ini, tidak ikut commit tidak apa-apa)

File PNG di `app/src/main/assets/img/` sudah sama seperti v1.0.4,
jadi tidak muncul di `git status` — itu normal.

## 3. Commit dan push (satu commit)

```fish
git add app/build.gradle.kts README.md app/src/main/assets/game.js app/src/main/java/com/extinctdead/MainActivity.kt
git commit -m "Update v1.0.4: perbaiki pemuat PNG + izin file WebView"
git push origin main
```

## 4. Setelah push

Workflow v1.0.2 jalan otomatis dengan keystore permanen yang sama.
Tunggu run hijau, unduh `ExtinctDead-apk.zip`, instal APK release —
bisa menimpa v1.0.4 code 5 tanpa uninstall.

## 5. Yang dilaporkan balik setelah tes di HP

- Teks status di bagian atas layar game: "PNG v1.0.4: 66 ok, 0 gagal"
  (hijau) atau "PNG gagal (n): ..." (merah + nama file).
- Apakah pemain, gedung, pohon, mobil, dan tanah sudah kelihatan normal.
