import { Request, Response } from 'express';
import { AlokasiRepository, KesalahanValidasiIpam } from '../repositories/alokasiRepository';
import { StatusAlokasi } from '../types/ipam';

const STATUS_VALID: StatusAlokasi[] = ['aktif', 'dicadangkan', 'nonaktif'];

function tanganiKesalahan(res: Response, err: unknown): void {
  if (err instanceof KesalahanValidasiIpam) {
    res.status(err.statusCode).json({ ok: false, pesan: err.message });
    return;
  }
  if (err instanceof Error) {
    res.status(400).json({ ok: false, pesan: err.message });
    return;
  }
  res.status(500).json({ ok: false, pesan: 'Terjadi gangguan internal pada layanan IPAM' });
}

export class AlokasiController {
  constructor(private readonly repo: AlokasiRepository) {}

  ringkasanKesehatan = (_req: Request, res: Response): void => {
    res.json({
      ok: true,
      layanan: 'subnet-ipam-sederhana',
      penyimpanan: this.repo.sumberData(),
    });
  };

  daftarSubnet = async (_req: Request, res: Response): Promise<void> => {
    try {
      const data = await this.repo.ambilDaftarSubnet();
      res.json({ ok: true, jumlah: data.length, data });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };

  buatSubnet = async (req: Request, res: Response): Promise<void> => {
    try {
      const { nomor_lantai, nama_zona, vlan_id, notasi_cidr, ip_gateway } = req.body ?? {};
      if (!Number.isInteger(Number(nomor_lantai)) || !nama_zona || !Number.isInteger(Number(vlan_id)) || !notasi_cidr) {
        res.status(400).json({
          ok: false,
          pesan: 'Field nomor_lantai, nama_zona, vlan_id, dan notasi_cidr wajib diisi',
        });
        return;
      }
      const subnet = await this.repo.tambahSubnet({
        nomor_lantai: Number(nomor_lantai),
        nama_zona: String(nama_zona),
        vlan_id: Number(vlan_id),
        notasi_cidr: String(notasi_cidr),
        ip_gateway: ip_gateway ? String(ip_gateway) : undefined,
      });
      res.status(201).json({ ok: true, data: subnet });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };

  daftarAlokasi = async (req: Request, res: Response): Promise<void> => {
    try {
      const subnetId = req.query.subnet_id ? Number(req.query.subnet_id) : undefined;
      const statusQuery = req.query.status ? String(req.query.status) : undefined;
      if (statusQuery && !STATUS_VALID.includes(statusQuery as StatusAlokasi)) {
        res.status(400).json({ ok: false, pesan: 'Nilai filter status tidak valid' });
        return;
      }
      const data = await this.repo.ambilDaftarAlokasi(subnetId, statusQuery as StatusAlokasi | undefined);
      res.json({ ok: true, jumlah: data.length, data });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };

  buatAlokasi = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        subnet_id,
        alamat_ip,
        nama_perangkat,
        mac_address,
        nama_switch,
        nomor_port_switch,
        penanggung_jawab,
        status_alokasi,
      } = req.body ?? {};

      if (
        !subnet_id ||
        !alamat_ip ||
        !nama_perangkat ||
        !mac_address ||
        !nama_switch ||
        !nomor_port_switch ||
        !penanggung_jawab
      ) {
        res.status(400).json({
          ok: false,
          pesan: 'Data alokasi IP statis belum lengkap',
        });
        return;
      }

      if (status_alokasi && !STATUS_VALID.includes(status_alokasi)) {
        res.status(400).json({ ok: false, pesan: 'Status alokasi harus aktif, dicadangkan, atau nonaktif' });
        return;
      }

      const data = await this.repo.tambahAlokasi({
        subnet_id: Number(subnet_id),
        alamat_ip: String(alamat_ip),
        nama_perangkat: String(nama_perangkat),
        mac_address: String(mac_address),
        nama_switch: String(nama_switch),
        nomor_port_switch: Number(nomor_port_switch),
        penanggung_jawab: String(penanggung_jawab),
        status_alokasi,
      });
      res.status(201).json({ ok: true, data });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };

  ubahStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = Number(req.params.id);
      const { status_alokasi } = req.body ?? {};
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ ok: false, pesan: 'ID alokasi tidak valid' });
        return;
      }
      if (!STATUS_VALID.includes(status_alokasi)) {
        res.status(400).json({ ok: false, pesan: 'Status baru harus aktif, dicadangkan, atau nonaktif' });
        return;
      }
      const data = await this.repo.ubahStatusAlokasi(id, status_alokasi);
      res.json({ ok: true, data });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };

  hapusAlokasi = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ ok: false, pesan: 'ID alokasi tidak valid' });
        return;
      }
      await this.repo.hapusAlokasi(id);
      res.json({ ok: true, pesan: 'Data alokasi berhasil dihapus' });
    } catch (err) {
      tanganiKesalahan(res, err);
    }
  };
}
