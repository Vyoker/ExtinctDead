# Extinct Dead

RPG survival roguelike zombie apocalypse, gaya visual & mekanik ala Don't Starve.
Native Android (Kotlin) + game three.js di WebView.

## Fitur
- Dunia acak tiap run, siklus siang/malam, lapar / darah / kewarasan
- Tebang, tambang, panen, buka peti, crafting, api unggun, masak daging
- Zombie: walker, runner, brute (makin banyak tiap hari & malam)
- Roguelike: mati = mulai dari nol, jiwa disimpan dan dipakai beli Berkah Jiwa
- Mutator acak tiap run (Bulan Darah, Paceklik, Kabut Mayat)

## Fix 3 (versionCode 7, versionName tetap 1.0.4)
- versionCode naik 6 -> 7 karena fix1 (code 6) sudah terinstal di HP,
  supaya HP pasti menerima update ini.
- Bercak putih di bangunan: latar dihapus pakai flood-fill dari tepi
  (bukan ambang global) + "layar" putih di sela antar gedung dihapus
  eksplisit; jendela putih di dalam gedung tetap utuh. Asap/kabut di sisi
  gedung ikut hilang.
- Gubuk/warung tidak lagi terasa terbang: semua sprite ditempel ke BAWAH
  kanvas (kaki/dasar menyentuh tepi bawah) dan `loadImgInto` menggambar
  bayangan tanah (elips gelap) di dasar tekstur sebelum PNG — kecuali
  tile dan api.
- Zombie lebih besar: frame zombie diisi penuh sampai tinggi 102/108
  (pemain 103/108) + skala walker 1 -> 1.12, runner 0.92 -> 1.02
  (brute tetap 1.45). HP/speed/damage tidak berubah.
- Pose diam: saat tidak bergerak, pemain dan zombie memakai frame 1
  (paling tegak, kaki rapat), bukan frame 0 yang mengangkat kaki.

## Fix 2 (versionCode tetap 6, versionName tetap 1.0.4)
- Teks versi di menu diubah dari "Versi 1.0.3" menjadi "Versi 1.0.4"
  (`index.html`), supaya build yang terinstal bisa dibedakan dari menu.
- Strip status PNG kini selalu tampil: timer 3 detik dimulai walau tidak
  ada satu pun callback gambar yang kembali, dan kalau masih ada file
  yang menggantung teksnya "PNG v1.0.4: X ok, Y gagal, Z belum dimuat"
  (merah).

## Perbaikan 1.0.4 (hotfix, versionCode 6, versionName tetap 1.0.4)
- Perbaiki bug render v1.0.4 (code 5): pemain hilang, gedung jadi kotak
  hitam, tanah gelap tanpa tekstur di HP. Penyebab: (1) WebView memblokir
  pemuatan gambar file:// lewat JavaScript, (2) pemuat PNG menghapus
  gambar procedural lama sebelum gambar baru dipastikan valid, jadi
  fallback ikut hilang.
- `MainActivity.kt`: tambah `allowFileAccessFromFileURLs = true` dan
  `allowUniversalAccessFromFileURLs = true` di WebSettings.
- `game.js` (`loadImgInto`): gambar baru dicek valid dulu
  (`complete` + `naturalWidth/Height > 0`) dan digambar ke canvas
  offscreen; canvas tekstur baru disentuh setelah gambar dipastikan
  bagus. Kalau gagal, gambar procedural lama tetap tampil.
- Status pemuatan PNG kini tampil di layar game (atas, tidak menghalangi
  tombol): "PNG v1.0.4: 66 ok, 0 gagal" (hijau) atau "PNG gagal (n): ..."
  (merah, nama file pertama).
- versionCode naik 5 -> 6 supaya APK baru diterima HP sebagai update
  yang menimpa APK v1.0.4 code 5 yang rusak; versionName tetap 1.0.4.
- Signing tetap keystore permanen v1.0.2 (tidak berubah).

## Update 1.0.4
- Visual overhaul "Bandung Hujan Ink Noir" (mirip Project Zomboid, gaya
  sendiri): semua sprite digambar ulang — pemain, 3 zombie, 4 bangunan,
  Gedung Sate, pohon/batu/semak, peti/kayu/api unggun/bangku, sedan,
  angkot, becak, dan tile tanah/jalan/trotoar.
- Sprite lama yang digambar lewat kode (`cv()`) tetap ada sebagai
  fallback: kalau ada PNG yang gagal dimuat, gambar lama yang tampil,
  game tidak blank.
- Angkot punya easter egg: nomor 21 dan plat B 1997.
- Becak rusak kini muncul di pinggir jalan dan bisa digeledah.
- Signing tetap keystore permanen v1.0.2 (tidak berubah).

## Update 1.0.3
- Intro splash: video `intro.webm` diputar di tengah layar dengan latar hitam
  sebelum game masuk, tidak bisa dilewati; tombol back dikunci selama intro.
  Kalau video gagal diputar, game tetap lanjut ke menu setelah beberapa detik.
- Menu ala Project Zomboid: homescreen `home.jpg` jadi latar penuh, menu teks
  sederhana di kiri: Mulai Bertahan, Berkah Jiwa, Keluar. Berkah Jiwa membuka
  panel di kanan; statistik di kiri bawah, versi di kanan bawah.
- Cahaya obor: area terang di sekitar karakter ~2,3x lebih lebar; sprite di
  sekitar karakter ikut terang dengan nuansa hangat (sebelumnya hanya lingkaran
  yang melebar). Api unggun memakai efek yang sama.
- Ikon aplikasi: logo Extinct Dead jadi ikon launcher.
- Signing tetap keystore permanen v1.0.2 (tidak berubah).

## Update 1.0.2
- Workflow build baru: APK + AAB dalam satu run
- Keystore permanen dari GitHub Secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`,
  `KEY_ALIAS`, `KEY_PASSWORD`) — tanda tangan stabil, update berikutnya
  tidak perlu uninstall. Bila secret belum terisi, build jatuh ke keystore
  debug (tetap hijau, tanda tangan beda tiap run).
- Artefak run: `ExtinctDead-apk` (debug + release) dan `ExtinctDead-aab-release`
  (AAB untuk upload Play Store). Tag `v*` juga merilis AAB ke GitHub Release.
- Catatan: v1.0.0 / v1.0.1 masih ditandatangani debug, jadi instal pertama
  v1.0.2 harus uninstall dulu. Sesudah itu update bisa menimpa langsung.

## Update 1.0.1
- Peta berganti jadi kota Bandung: jalan raya, trotoar, taman Gasibu, 50+ bangunan
  (ruko, kantor, apartemen, rumah), mobil dan angkot mogok, pohon, kursi taman, batu
- Gedung Sate ikonik di utara taman, lengkap dengan tusuk sate di puncak menara
- Karakter (pemain dan zombie) beranimasi 4 arah: kiri, kanan, atas, bawah
- Bangunan jadi transparan saat pemain berada di belakangnya
- Mobil bisa digeledah untuk besi, makanan, dan perban

## Build
Push ke GitHub, lalu buka tab Actions: workflow **Build APK + AAB** jalan otomatis
dan menghasilkan artifact `ExtinctDead-apk` dan `ExtinctDead-aab-release`.
Tag `v1.0.0` juga membuat Release.

## Kontrol
Joystick kiri = gerak. Tombol Serang (tahan) = serang / tebang / panen / masak.
Tombol Buat = crafting. Ketuk item makanan/perban di bawah layar untuk memakainya.

