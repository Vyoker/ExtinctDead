# Extinct Dead

Arena brawler isometrik untuk Android. Pintu lift terbuka, penjaga bersenjata
sudah menunggu di ruangan sempit, dan satu-satunya jalan keluar adalah
melewati mereka.

**v2.0.0** adalah perombakan total dari versi survival sebelumnya
(versi lama diarsipkan di branch `arsip/v1.0.4`). Package dan keystore
tetap sama, jadi APK v2.0.0 bisa dipasang menimpa versi lama.

## Cara main

- Joystick kiri: bergerak
- Tombol **PUKUL**: menghajar, arah otomatis ke musuh terdekat
- Kena pukul membuat musuh terpental; tiga pukulan menjatuhkan satu penjaga

## Teknologi

- Kotlin native sebagai host WebView fullscreen
- Three.js untuk render 3D real-time
- Model low-poly dibuat di Blender, diekspor sebagai GLB
  (`app/src/main/assets/models/`)
- Build APK + AAB lewat GitHub Actions

## Arsitektur zona

Dunia dibagi zona-zona modular yang dimuat satu per satu. Zona pertama
adalah ruangan lift di lantai 1. Arah pengembangannya: gedung multi-lantai,
lalu jalan dan blok kota per distrik, menuju open world bertahap yang tetap
ringan di HP.

## Lisensi

Lihat berkas `LICENSE`.
