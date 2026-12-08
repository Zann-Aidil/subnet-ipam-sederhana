# Subnet IPAM Sederhana

API manajemen alokasi alamat IP statis (IP Address Management) untuk jaringan gedung bertingkat. Catatan IP disimpan dalam bentuk integer tanpa tanda (`INET_ATON`) di MySQL agar pengecekan rentang subnet CIDR dan deteksi bentrok IP atau port switch bisa dijalankan langsung di sisi server.

## Teknologi yang Dipakai

- TypeScript dan Node.js (Express)
- MySQL 8 dengan cadangan penyimpanan memori lokal saat database tidak terhubung
- Docker dan phpMyAdmin
- Pengujian unit menggunakan `node:test` serta koleksi Postman

## Fitur Utama

- Pembagian subnet berdasarkan nomor lantai, zona ruangan, VLAN ID, dan notasi CIDR (`/16` sampai `/30`).
- Penerjemahan angka integer `ip_jaringan_int` dan `gateway_int` dari tabel `subnet_lantai` menjadi alamat jaringan, subnet mask, broadcast, host awal, host akhir, dan sisa IP bebas.
- Validasi otomatis sebelum penyimpanan data baru untuk mencegah alamat IP ganda, MAC address ganda, pemakaian IP gateway, atau bentrok nomor port pada switch yang sama.
- Pembaruan status alokasi (`aktif`, `dicadangkan`, `nonaktif`) dan penghapusan data perangkat.

## Daftar Endpoint

| Metode | Path | Kegunaan |
| :--- | :--- | :--- |
| GET | `/api/health` | Memeriksa status server dan mode penyimpanan (`mysql` atau `memory`) |
| GET | `/api/subnets` | Mengambil daftar subnet lantai beserta sisa kapasitas host |
| POST | `/api/subnets` | Menambahkan blok subnet baru dengan input notasi CIDR |
| GET | `/api/alokasi` | Mengambil daftar perangkat, mendukung filter `subnet_id` dan `status` |
| POST | `/api/alokasi` | Mencatat IP statis perangkat baru dengan cek bentrok |
| PATCH | `/api/alokasi/:id/status` | Mengubah status pemakaian IP perangkat |
| DELETE | `/api/alokasi/:id` | Menghapus catatan alokasi IP |

## Cara Menjalankan di Lokal

1. Jalankan MySQL dan phpMyAdmin lewat Docker bila ingin memakai database persisten:

```bash
docker compose up -d
```

2. Atau jalankan langsung tanpa Docker (otomatis memakai data awal di memori):

```bash
npm install
npm run build
npm start
```

3. Jalankan pengujian fungsi konversi IPv4 dan CIDR:

```bash
npm test
```

Koleksi uji API tersedia di `postman/ipam_sederhana.postman_collection.json`.

## Lisensi

Proyek ini dirilis di bawah lisensi MIT. Lihat berkas [LICENSE](LICENSE) untuk rincian lengkap.
