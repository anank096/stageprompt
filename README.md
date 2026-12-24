# Stage Prompt 1.4.1 • Kode utama

Proyek ini berisi dashboard React, mesin timer, room, pesan, tampilan Viewer web, dan sumber server lokal Go. Nama acara dan perusahaan pada data awal sudah diganti dengan contoh netral. Tidak ada proyek Android, aplikasi TV, pembungkus desktop, atau kunci penandatanganan.

## Logo dan layar pembuka

Logo asli tersimpan di assets/stage-prompt.png. Ikon memakai bagian simbol S. Pada latar gelap, tulisan Stage ditampilkan putih agar terbaca. Versi diambil dari package.json. Layar pembuka ada di work/splash.html dan app/brand.css. Saat aplikasi utama dimulai, layar ini menutup sendiri setelah 2,4 detik. Klik atau tekan Esc untuk melewatinya. Pilih Settings → Lihat splash screen untuk menampilkan ulang hingga diklik. Tautan output tidak menampilkan layar pembuka.

Beberapa nama internal dipertahankan untuk kompatibilitas data lama, termasuk kunci penyimpanan, folder data server lokal, dan header jaringan. Untuk berpindah lokasi file atau alamat server, ekspor room lama sebagai JSON lalu impor di Stage Prompt.

## Membuka di Google AI Studio

Ekstrak ZIP. Masukkan isi folder ke repositori GitHub privat. Pastikan package.json dan build.mjs berada di tingkat paling atas. Di Google AI Studio, pilih Build, lalu tombol + (Add files) dan Import from GitHub. Pilih repositori tersebut sebagai aplikasi Web.

Contoh instruksi untuk AI Studio

> Jalankan npm ci, npm test dan npm run dev di direktori utama. Pertahankan desain gelap, fungsi Rooms, Controller, timer, pesan, dan Viewer web. Gunakan mode lokal untuk pratinjau. Jangan mengubah mode lokal, memublikasikan aplikasi atau menambahkan layanan berbayar tanpa persetujuan. Jelaskan rancangan mode online terpisah dengan akses Viewer hanya baca dan otorisasi per room.

## Menjalankan web

Gunakan Node.js 22 atau 24. Jalankan perintah berikut dari akar proyek.

```sh
npm ci
npm test
npm run dev
```

Buka http://localhost:3000 atau pratinjau yang diberikan lingkungan pengembangan. Port bisa diubah melalui PORT. Mulai ulang server pengembangan setelah mengedit sumber. Server pratinjau hanya menyajikan aset web dan menyimpan data di browser. Tidak perlu kunci Gemini. Tab dalam satu profil browser dan origin yang sama dapat berbagi data.

## Build dan server LAN opsional

Perintah npm run build membuat dist, StagePrompt.html dan salinan HTML di server untuk go:embed. Untuk menguji jaringan lokal pada komputer dengan Go 1.26.6, jalankan dari akar proyek.

```sh
npm run build
cd server
go test ./...
go run .
```

Server ini dirancang untuk jaringan lokal tepercaya pada port 8787. Simpan tautan operator secara privat. Jangan mengeksposnya ke internet. Mengimpor ke AI Studio tidak otomatis menyediakan layanan online untuk sinkronisasi antarperangkat. Kode utama antarmuka berada di app/StagePrompt.jsx, mesin timer di app/timer.js, pengelolaan room di app/rooms.js, sinkronisasi di app/useRoom.js, dan API lokal di server/main.go.
