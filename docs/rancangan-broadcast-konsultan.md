# Broadcast, referral, dan dashboard konsultan

## Alur kerja

**Konsultan → Kampanye email → Buat broadcast**

1. Beri nama kampanye. Pilih kontak yang boleh menerima promosi. Sistem menampilkan jumlah penerima yang memenuhi syarat beserta alasan alamat lain dikeluarkan.
2. Tulis subjek dan isi email pertama, lalu pilih tanggal dan jam pengiriman. Tautan referral konsultan dipasang otomatis sebagai tombol. Konsultan dapat memilih tujuan Diagnosis organisasi, Diagnosis individu, Rekomendasi Program, atau Inquiry.
3. Aktifkan follow-up yang diperlukan. Tiap follow-up 1, 2, dan 3 memiliki subjek, isi, tanggal, dan jam sendiri. Langkah yang dimatikan dilewati. Editor menampilkan zona waktu yang dipakai, dengan WIB sebagai awal.
4. Tinjau jumlah penerima yang memenuhi syarat, pengirim, tautan, dan jadwal dalam satu pratinjau. Kirim uji ke alamat akun sendiri atau pilih **Jadwalkan broadcast**. Pratinjau tidak memulai pengiriman.

Draf tersimpan sehingga konsultan dapat meninggalkan formulir dan melanjutkan nanti. Setelah dijadwalkan, konsultan dapat menjeda kampanye, menjadwalkan ulang pesan yang masih menunggu, atau menghentikan rangkaian untuk satu kontak.

## Dashboard konsultan

Tampilan awal memisahkan pekerjaan yang perlu dilakukan dari metrik. Pada desktop, daftar pekerjaan dan badge urgensi berada di kiri, agenda di kanan. Pada ponsel, prioritas tampil pertama, dilanjutkan ringkasan dan daftar.

- **Prioritas saya** menampilkan klien yang membalas, referral baru yang sudah dapat ditangani, konsultasi terdekat, dan tugas lewat tenggat. Tiap baris memiliki satu tindakan utama.
- **Kampanye saya** menampilkan pesan terjadwal, dikirim, diterima server tujuan, gagal, ditolak, atau berhenti berlangganan. Status provider dicatat per kontak dan per langkah. Klik tautan dihitung terpisah dari pengisian yang berhasil.
- **Referral saya** menampilkan pengisian yang benar-benar tercatat. Tabel berisi nama jika boleh dibagikan, jalur masuk, kampanye asal jika diketahui, tahap saat ini, dan kapan diperbarui. Jika satu kontak mengisi beberapa formulir, profil menunjukkan riwayat semua jalur yang terhubung.
- **Peluang saya** memakai tahap CRM yang sama. Konsultan dapat membuka riwayat klien, melihat dokumen yang diizinkan, mencatat pertemuan, menyusun proposal, dan menyerahkan hasil kepada admin.

Contoh. Sari mengirim broadcast kepada 12 kontak yang menyetujui email. Sebuah perusahaan mengisi rekomendasi program dari tautan Sari, kemudian mengisi diagnosis dengan alamat email yang sama. Sari melihat satu peluang dengan dua pengisian. Jadwal follow-up untuk kontak itu dihentikan setelah pengisian terkait kampanye tercatat.

## Penugasan referral

Referral baru dapat langsung menjadi peluang konsultan jika atribusinya terverifikasi, pemilik kode masih anggota aktif AMS dengan perjanjian diterima, dan klien memberikan izin berbagi yang sesuai. Gunakan identitas associate AMS yang sudah terhubung dengan akun Portal Konsultan, serta lead yang sama berdasarkan email yang dinormalisasi. Catat kejadian penugasan di riwayat CRM.

Penugasan otomatis harus idempoten. Satu transaksi memeriksa lead, status, pemilik, dan penugasan terkini sebelum menulis workspace. Pengisian ulang pada lead yang sama menambah sumber atau aktivitas. Akun yang sudah ditangani orang lain, konflik dua pemilik kode, kode manual yang perlu ditinjau, dan referral diri sendiri tetap tersedia bagi admin untuk ditinjau. Kepemilikan juga mengikuti keputusan admin jika ada pengalihan yang disengaja.

Diagnosis organisasi dan rekomendasi dapat dibuka dari peluang bila konsultan menjadi penanggung jawab dan akses dokumennya diizinkan. Hasil diagnosis individu memakai izin berbagi laporan tersendiri dan tunduk pada masa berlaku hasil. Izin berbagi kontak atau kepemilikan kode sendiri tidak memberikan akses ke hasil personal.

## Pengiriman dan tindak lanjut

| Bagian | Perilaku |
| --- | --- |
| Identitas | Nama Konsultan `\| BinaHub` sebagai nama pengirim dengan `connects@binahub.id` melalui Resend. Alamat balasan berasal dari data konsultan yang terverifikasi atau alamat balasan resmi yang dirutekan ke konsultan. |
| Penerima | Gunakan kontak yang sudah memberi izin promosi. Periksa persetujuan dan penghentian langganan saat menjadwalkan dan sesaat sebelum mengirim. Izin kontak referral dan izin promosi adalah dua hal yang berbeda. |
| Tautan | Server membangun tautan dengan kode pemilik aktif dan identitas kampanye. Tautan publik tidak memuat email atau data diagnosis. Kunjungan tercatat, dan pengisian menjadi konversi setelah data berhasil disimpan. |
| Jadwal | Email pertama dan sampai tiga follow-up dijalankan oleh antrean server. Simpan tanggal sebagai waktu absolut dan tampilkan zona waktu di editor serta ringkasan. |
| Berhenti | Hentikan pesan berikutnya saat penerima berhenti berlangganan, menolak email, sudah melakukan konversi yang diminta, atau balasannya tercatat. Tombol **Catat balasan** menghentikan rangkaian dari portal. |
| Deteksi balasan | Resend saat ini terverifikasi untuk kirim. Untuk mencatat balasan tanpa tindakan konsultan, hubungkan kotak masuk atau rute balasan yang mengaitkan pesan masuk dengan kampanye dan penerima. Selama alur itu belum tersedia, panel harus menampilkan bahwa balasan perlu dicatat oleh konsultan. |
| Percobaan ulang | Satu kunci idempotensi per penerima dan langkah. Jika status pengiriman belum pasti, periksa riwayat provider sebelum mengirim ulang. Status terlambat, dijeda, gagal, atau dibatalkan harus terlihat. |

## Pengawasan admin

Tambahkan **Workspace Penjualan → Kampanye → Broadcast konsultan** sebagai halaman tersendiri. Daftar menunjukkan pemilik kampanye, tanggal, penerima yang memenuhi syarat, status kirim, pemicu follow-up, referral masuk, dan hasil penjualan. Admin dapat membuka catatan peristiwa, menjeda pengiriman, dan meninjau atribusi atau penugasan yang bermasalah. Kampanye Outbound BinaHub tetap memiliki daftar tersendiri.

Kampanye konsultan membutuhkan hak akses berdasarkan pemilik, antrean dan rekaman pengiriman per langkah, serta riwayat perubahan. Kanal pengiriman memakai Resend dan mekanisme penghentian langganan yang sudah ada. Panel **Referral saya** menggunakan riwayat referral yang sudah tersimpan. Angka broadcast baru diisi dari antrean, webhook, dan konversi yang terverifikasi.

## Kriteria siap digunakan

- Konsultan aktif membuat satu broadcast, mengatur follow-up opsional, melihat pratinjau dan hasil uji, lalu menjadwalkannya dari satu layar.
- Satu kontak menerima tiap langkah maksimal sekali, termasuk saat scheduler berjalan bersamaan atau proses dicoba ulang.
- Penghentian langganan, kegagalan permanen, balasan tercatat, dan konversi menghentikan langkah berikutnya.
- Referral terverifikasi dan diizinkan membuka peluang pada konsultan yang tepat. Penugasan yang sudah ada tidak berpindah diam-diam. Pengisian lanjutan terlihat di riwayat yang sama.
- Konsultan hanya melihat kampanye dan referral yang menjadi haknya. Admin dapat memeriksa kampanye konsultan dari halaman terpisah.
