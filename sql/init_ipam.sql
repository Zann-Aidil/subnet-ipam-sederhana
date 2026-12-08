CREATE DATABASE IF NOT EXISTS db_ipam_gedung
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_ipam_gedung;

CREATE TABLE IF NOT EXISTS subnet_lantai (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nomor_lantai INT NOT NULL,
  nama_zona VARCHAR(100) NOT NULL,
  vlan_id INT NOT NULL,
  ip_jaringan_int INT UNSIGNED NOT NULL,
  panjang_prefix TINYINT UNSIGNED NOT NULL,
  gateway_int INT UNSIGNED NOT NULL,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_jaringan_prefix (ip_jaringan_int, panjang_prefix)
);

CREATE TABLE IF NOT EXISTS alokasi_ip (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subnet_id INT NOT NULL,
  alamat_ip_int INT UNSIGNED NOT NULL UNIQUE,
  nama_perangkat VARCHAR(100) NOT NULL,
  mac_address CHAR(17) NOT NULL UNIQUE,
  nama_switch VARCHAR(80) NOT NULL,
  nomor_port_switch INT UNSIGNED NOT NULL,
  penanggung_jawab VARCHAR(100) NOT NULL,
  status_alokasi ENUM('aktif', 'dicadangkan', 'nonaktif') NOT NULL DEFAULT 'aktif',
  dicatat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alokasi_subnet
    FOREIGN KEY (subnet_id) REFERENCES subnet_lantai(id)
    ON DELETE RESTRICT
);

INSERT INTO subnet_lantai (nomor_lantai, nama_zona, vlan_id, ip_jaringan_int, panjang_prefix, gateway_int)
VALUES
  (1, 'Lobi Utama dan Loket Layanan Akademik', 110, INET_ATON('172.16.10.0'), 26, INET_ATON('172.16.10.1')),
  (2, 'Ruang Dosen dan Administrasi Fakultas', 120, INET_ATON('172.16.20.0'), 25, INET_ATON('172.16.20.1')),
  (3, 'Laboratorium Jaringan dan Server Praktikum', 130, INET_ATON('172.16.30.0'), 24, INET_ATON('172.16.30.1')),
  (4, 'Ruang Rapat dan Akses Poin Aula', 140, INET_ATON('172.16.40.0'), 27, INET_ATON('172.16.40.1'));

INSERT INTO alokasi_ip (subnet_id, alamat_ip_int, nama_perangkat, mac_address, nama_switch, nomor_port_switch, penanggung_jawab, status_alokasi)
VALUES
  (1, INET_ATON('172.16.10.10'), 'PC-Loket-Akademik-01', '00:1A:2B:3C:4D:10', 'SW-L1-A', 3, 'Staf Akademik Lantai 1', 'aktif'),
  (1, INET_ATON('172.16.10.11'), 'Printer-LaserJet-Loket', '00:1A:2B:3C:4D:11', 'SW-L1-A', 4, 'Staf Akademik Lantai 1', 'aktif'),
  (2, INET_ATON('172.16.20.15'), 'NVR-CCTV-Koridor-L2', 'A4:5E:60:B2:19:01', 'SW-L2-UTAMA', 22, 'Teknisi Gedung', 'dicadangkan'),
  (3, INET_ATON('172.16.30.20'), 'Server-Proxmox-Lab01', 'BC:24:11:8F:02:20', 'SW-L3-CORE', 1, 'Asisten Lab Jaringan', 'aktif'),
  (3, INET_ATON('172.16.30.21'), 'NAS-Penyimpanan-Modul', 'BC:24:11:8F:02:21', 'SW-L3-CORE', 2, 'Asisten Lab Jaringan', 'aktif');
