import mysql, { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  BarisAlokasiDb,
  BarisSubnetDb,
  DetailAlokasiIp,
  DetailSubnetLantai,
  InputAlokasiBaru,
  InputSubnetBaru,
  StatusAlokasi,
} from '../types/ipam';
import {
  apakahIpDalamSubnet,
  hitungRentangCidr,
  ipKeInteger,
  normalisasiMac,
  uraiNotasiCidr,
} from '../utils/ipv4Math';
import { terjemahkanBarisAlokasi, terjemahkanBarisSubnet } from '../utils/terjemahIpamDb';

export class KesalahanValidasiIpam extends Error {
  statusCode: number;

  constructor(pesan: string, statusCode = 400) {
    super(pesan);
    this.statusCode = statusCode;
  }
}

export class AlokasiRepository {
  private pool: Pool | null = null;
  private memakaiMemori = false;
  private subnetMemori: BarisSubnetDb[] = [
    {
      id: 1,
      nomor_lantai: 1,
      nama_zona: 'Lobi Utama dan Loket Layanan Akademik',
      vlan_id: 110,
      ip_jaringan_int: ipKeInteger('172.16.10.0'),
      panjang_prefix: 26,
      gateway_int: ipKeInteger('172.16.10.1'),
    },
    {
      id: 2,
      nomor_lantai: 2,
      nama_zona: 'Ruang Dosen dan Administrasi Fakultas',
      vlan_id: 120,
      ip_jaringan_int: ipKeInteger('172.16.20.0'),
      panjang_prefix: 25,
      gateway_int: ipKeInteger('172.16.20.1'),
    },
    {
      id: 3,
      nomor_lantai: 3,
      nama_zona: 'Laboratorium Jaringan dan Server Praktikum',
      vlan_id: 130,
      ip_jaringan_int: ipKeInteger('172.16.30.0'),
      panjang_prefix: 24,
      gateway_int: ipKeInteger('172.16.30.1'),
    },
  ];
  private alokasiMemori: BarisAlokasiDb[] = [
    {
      id: 1,
      subnet_id: 1,
      alamat_ip_int: ipKeInteger('172.16.10.10'),
      nama_perangkat: 'PC-Loket-Akademik-01',
      mac_address: '00:1A:2B:3C:4D:10',
      nama_switch: 'SW-L1-A',
      nomor_port_switch: 3,
      penanggung_jawab: 'Staf Akademik Lantai 1',
      status_alokasi: 'aktif',
      dicatat_pada: '2026-10-12 08:15:00',
    },
    {
      id: 2,
      subnet_id: 3,
      alamat_ip_int: ipKeInteger('172.16.30.20'),
      nama_perangkat: 'Server-Proxmox-Lab01',
      mac_address: 'BC:24:11:8F:02:20',
      nama_switch: 'SW-L3-CORE',
      nomor_port_switch: 1,
      penanggung_jawab: 'Asisten Lab Jaringan',
      status_alokasi: 'aktif',
      dicatat_pada: '2026-10-12 09:00:00',
    },
  ];
  private nextSubnetId = 4;
  private nextAlokasiId = 3;

  async inisialisasi(): Promise<'mysql' | 'memory'> {
    const host = process.env.DB_HOST;
    if (!host) {
      this.memakaiMemori = true;
      return 'memory';
    }

    try {
      this.pool = mysql.createPool({
        host,
        port: Number(process.env.DB_PORT ?? 3306),
        user: process.env.DB_USER ?? 'root',
        password: process.env.DB_PASSWORD ?? '',
        database: process.env.DB_NAME ?? 'db_ipam_gedung',
        waitForConnections: true,
        connectionLimit: 5,
      });
      await this.pool.query('SELECT 1');
      this.memakaiMemori = false;
      return 'mysql';
    } catch {
      this.pool = null;
      this.memakaiMemori = true;
      return 'memory';
    }
  }

  sumberData(): 'mysql' | 'memory' {
    return this.memakaiMemori || !this.pool ? 'memory' : 'mysql';
  }

  async ambilDaftarSubnet(): Promise<DetailSubnetLantai[]> {
    if (this.memakaiMemori || !this.pool) {
      return this.subnetMemori.map((s) => {
        const jumlahTerpakai = this.alokasiMemori.filter(
          (a) => a.subnet_id === s.id && a.status_alokasi !== 'nonaktif'
        ).length;
        return terjemahkanBarisSubnet({ ...s, jumlah_terpakai: jumlahTerpakai });
      });
    }

    const [rows] = await this.pool.query<(BarisSubnetDb & RowDataPacket)[]>(`
      SELECT s.*,
        (SELECT COUNT(*) FROM alokasi_ip a WHERE a.subnet_id = s.id AND a.status_alokasi <> 'nonaktif') AS jumlah_terpakai
      FROM subnet_lantai s
      ORDER BY s.nomor_lantai ASC, s.vlan_id ASC
    `);
    return rows.map(terjemahkanBarisSubnet);
  }

  async tambahSubnet(input: InputSubnetBaru): Promise<DetailSubnetLantai> {
    const { ipJaringanInt, panjangPrefix } = uraiNotasiCidr(input.notasi_cidr);
    const rentang = hitungRentangCidr(ipJaringanInt, panjangPrefix);
    const gatewayInt = input.ip_gateway ? ipKeInteger(input.ip_gateway) : rentang.host_awal_int;

    if (!apakahIpDalamSubnet(gatewayInt, ipJaringanInt, panjangPrefix)) {
      throw new KesalahanValidasiIpam('IP gateway harus berada di dalam rentang host subnet');
    }

    if (this.memakaiMemori || !this.pool) {
      const duplikat = this.subnetMemori.some(
        (s) => s.ip_jaringan_int === ipJaringanInt && s.panjang_prefix === panjangPrefix
      );
      if (duplikat) {
        throw new KesalahanValidasiIpam('Subnet CIDR tersebut sudah terdaftar pada gedung', 409);
      }

      const baru: BarisSubnetDb = {
        id: this.nextSubnetId++,
        nomor_lantai: input.nomor_lantai,
        nama_zona: input.nama_zona.trim(),
        vlan_id: input.vlan_id,
        ip_jaringan_int: ipJaringanInt,
        panjang_prefix: panjangPrefix,
        gateway_int: gatewayInt,
        jumlah_terpakai: 0,
      };
      this.subnetMemori.push(baru);
      return terjemahkanBarisSubnet(baru);
    }

    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO subnet_lantai (nomor_lantai, nama_zona, vlan_id, ip_jaringan_int, panjang_prefix, gateway_int)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [input.nomor_lantai, input.nama_zona.trim(), input.vlan_id, ipJaringanInt, panjangPrefix, gatewayInt]
    );
    return terjemahkanBarisSubnet({
      id: result.insertId,
      nomor_lantai: input.nomor_lantai,
      nama_zona: input.nama_zona.trim(),
      vlan_id: input.vlan_id,
      ip_jaringan_int: ipJaringanInt,
      panjang_prefix: panjangPrefix,
      gateway_int: gatewayInt,
      jumlah_terpakai: 0,
    });
  }

  async ambilDaftarAlokasi(subnetId?: number, status?: StatusAlokasi): Promise<DetailAlokasiIp[]> {
    if (this.memakaiMemori || !this.pool) {
      return this.alokasiMemori
        .filter((a) => (subnetId ? a.subnet_id === subnetId : true))
        .filter((a) => (status ? a.status_alokasi === status : true))
        .map((a) => {
          const subnet = this.subnetMemori.find((s) => s.id === a.subnet_id);
          return terjemahkanBarisAlokasi({
            ...a,
            nomor_lantai: subnet?.nomor_lantai,
            nama_zona: subnet?.nama_zona,
            vlan_id: subnet?.vlan_id,
          });
        });
    }

    const syarat: string[] = [];
    const params: Array<number | string> = [];
    if (subnetId) {
      syarat.push('a.subnet_id = ?');
      params.push(subnetId);
    }
    if (status) {
      syarat.push('a.status_alokasi = ?');
      params.push(status);
    }
    const klausaWhere = syarat.length > 0 ? `WHERE ${syarat.join(' AND ')}` : '';
    const [rows] = await this.pool.query<(BarisAlokasiDb & RowDataPacket)[]>(
      `SELECT a.*, s.nomor_lantai, s.nama_zona, s.vlan_id
       FROM alokasi_ip a
       JOIN subnet_lantai s ON s.id = a.subnet_id
       ${klausaWhere}
       ORDER BY a.alamat_ip_int ASC`,
      params
    );
    return rows.map(terjemahkanBarisAlokasi);
  }

  async tambahAlokasi(input: InputAlokasiBaru): Promise<DetailAlokasiIp> {
    const ipInt = ipKeInteger(input.alamat_ip);
    const macBersih = normalisasiMac(input.mac_address);
    const status: StatusAlokasi = input.status_alokasi ?? 'aktif';

    const daftarSubnet = await this.ambilDaftarSubnet();
    const targetSubnet = daftarSubnet.find((s) => s.id === input.subnet_id);
    if (!targetSubnet) {
      throw new KesalahanValidasiIpam('Subnet tujuan tidak ditemukan', 404);
    }

    const ipJaringanInt = ipKeInteger(targetSubnet.ip_jaringan);
    if (!apakahIpDalamSubnet(ipInt, ipJaringanInt, targetSubnet.panjang_prefix)) {
      throw new KesalahanValidasiIpam(
        `Alamat IP ${input.alamat_ip} berada di luar rentang ${targetSubnet.host_awal} sampai ${targetSubnet.host_akhir}`
      );
    }

    if (ipInt === ipKeInteger(targetSubnet.ip_gateway)) {
      throw new KesalahanValidasiIpam('Alamat IP bentrok dengan gateway subnet lantai ini', 409);
    }

    if (this.memakaiMemori || !this.pool) {
      const bentrokIp = this.alokasiMemori.find((a) => a.alamat_ip_int === ipInt);
      if (bentrokIp) {
        throw new KesalahanValidasiIpam(
          `Alamat IP ${input.alamat_ip} sudah dipakai oleh ${bentrokIp.nama_perangkat}`,
          409
        );
      }

      const bentrokMac = this.alokasiMemori.find((a) => a.mac_address === macBersih);
      if (bentrokMac) {
        throw new KesalahanValidasiIpam(
          `MAC address ${macBersih} sudah terdaftar pada ${bentrokMac.nama_perangkat}`,
          409
        );
      }

      const bentrokPort = this.alokasiMemori.find(
        (a) =>
          a.nama_switch.toLowerCase() === input.nama_switch.trim().toLowerCase() &&
          a.nomor_port_switch === input.nomor_port_switch &&
          a.status_alokasi !== 'nonaktif'
      );
      if (bentrokPort) {
        throw new KesalahanValidasiIpam(
          `Port ${input.nomor_port_switch} pada switch ${input.nama_switch} sedang dipakai ${bentrokPort.nama_perangkat}`,
          409
        );
      }

      const baru: BarisAlokasiDb = {
        id: this.nextAlokasiId++,
        subnet_id: input.subnet_id,
        alamat_ip_int: ipInt,
        nama_perangkat: input.nama_perangkat.trim(),
        mac_address: macBersih,
        nama_switch: input.nama_switch.trim(),
        nomor_port_switch: input.nomor_port_switch,
        penanggung_jawab: input.penanggung_jawab.trim(),
        status_alokasi: status,
        dicatat_pada: new Date().toISOString().slice(0, 19).replace('T', ' '),
      };
      this.alokasiMemori.push(baru);
      return terjemahkanBarisAlokasi({
        ...baru,
        nomor_lantai: targetSubnet.nomor_lantai,
        nama_zona: targetSubnet.nama_zona,
        vlan_id: targetSubnet.vlan_id,
      });
    }

    const [cekBentrok] = await this.pool.query<(RowDataPacket & { nama_perangkat: string })[]>(
      `SELECT nama_perangkat FROM alokasi_ip WHERE alamat_ip_int = ? OR mac_address = ? LIMIT 1`,
      [ipInt, macBersih]
    );
    if (cekBentrok.length > 0) {
      throw new KesalahanValidasiIpam(
        `IP atau MAC address bentrok dengan perangkat ${cekBentrok[0].nama_perangkat}`,
        409
      );
    }

    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO alokasi_ip (subnet_id, alamat_ip_int, nama_perangkat, mac_address, nama_switch, nomor_port_switch, penanggung_jawab, status_alokasi)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.subnet_id,
        ipInt,
        input.nama_perangkat.trim(),
        macBersih,
        input.nama_switch.trim(),
        input.nomor_port_switch,
        input.penanggung_jawab.trim(),
        status,
      ]
    );

    const daftar = await this.ambilDaftarAlokasi(input.subnet_id);
    const ditemukan = daftar.find((item) => item.id === result.insertId);
    if (!ditemukan) {
      throw new KesalahanValidasiIpam('Gagal membaca kembali data alokasi yang baru disimpan', 500);
    }
    return ditemukan;
  }

  async ubahStatusAlokasi(id: number, statusBaru: StatusAlokasi): Promise<DetailAlokasiIp> {
    if (this.memakaiMemori || !this.pool) {
      const target = this.alokasiMemori.find((a) => a.id === id);
      if (!target) {
        throw new KesalahanValidasiIpam('Data alokasi IP tidak ditemukan', 404);
      }
      target.status_alokasi = statusBaru;
      const subnet = this.subnetMemori.find((s) => s.id === target.subnet_id);
      return terjemahkanBarisAlokasi({
        ...target,
        nomor_lantai: subnet?.nomor_lantai,
        nama_zona: subnet?.nama_zona,
        vlan_id: subnet?.vlan_id,
      });
    }

    const [result] = await this.pool.query<ResultSetHeader>(
      `UPDATE alokasi_ip SET status_alokasi = ? WHERE id = ?`,
      [statusBaru, id]
    );
    if (result.affectedRows === 0) {
      throw new KesalahanValidasiIpam('Data alokasi IP tidak ditemukan', 404);
    }
    const daftar = await this.ambilDaftarAlokasi();
    const ditemukan = daftar.find((item) => item.id === id);
    if (!ditemukan) {
      throw new KesalahanValidasiIpam('Data alokasi IP tidak ditemukan', 404);
    }
    return ditemukan;
  }

  async hapusAlokasi(id: number): Promise<void> {
    if (this.memakaiMemori || !this.pool) {
      const idx = this.alokasiMemori.findIndex((a) => a.id === id);
      if (idx === -1) {
        throw new KesalahanValidasiIpam('Data alokasi IP tidak ditemukan', 404);
      }
      this.alokasiMemori.splice(idx, 1);
      return;
    }

    const [result] = await this.pool.query<ResultSetHeader>(`DELETE FROM alokasi_ip WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      throw new KesalahanValidasiIpam('Data alokasi IP tidak ditemukan', 404);
    }
  }
}
