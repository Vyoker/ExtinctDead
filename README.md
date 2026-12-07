# Extinct Dead

RPG survival roguelike zombie apocalypse, gaya visual & mekanik ala Don't Starve.
Native Android (Kotlin) + game three.js di WebView.

## Fitur
- Dunia acak tiap run, siklus siang/malam, lapar / darah / kewarasan
- Tebang, tambang, panen, buka peti, crafting, api unggun, masak daging
- Zombie: walker, runner, brute (makin banyak tiap hari & malam)
- Roguelike: mati = mulai dari nol, jiwa disimpan dan dipakai beli Berkah Jiwa
- Mutator acak tiap run (Bulan Darah, Paceklik, Kabut Mayat)

## Update 1.0.1
- Peta berganti jadi kota Bandung: jalan raya, trotoar, taman Gasibu, 50+ bangunan
  (ruko, kantor, apartemen, rumah), mobil dan angkot mogok, pohon, kursi taman, batu
- Gedung Sate ikonik di utara taman, lengkap dengan tusuk sate di puncak menara
- Karakter (pemain dan zombie) beranimasi 4 arah: kiri, kanan, atas, bawah
- Bangunan jadi transparan saat pemain berada di belakangnya
- Mobil bisa digeledah untuk besi, makanan, dan perban

## Build
Push ke GitHub, lalu buka tab Actions: workflow **Build APK** jalan otomatis
dan menghasilkan artifact `ExtinctDead-apk`. Tag `v1.0.0` juga membuat Release.

## Kontrol
Joystick kiri = gerak. Tombol Serang (tahan) = serang / tebang / panen / masak.
Tombol Buat = crafting. Ketuk item makanan/perban di bawah layar untuk memakainya.
