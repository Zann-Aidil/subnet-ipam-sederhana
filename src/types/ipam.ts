export type StatusAlokasi = 'aktif' | 'dicadangkan' | 'nonaktif';

export interface BarisSubnetDb {
  id: number;
  nomor_lantai: number;
  nama_zona: string;
  vlan_id: number;
  ip_jaringan_int: number;
  panjang_prefix: number;
  gateway_int: number;
  jumlah_terpakai?: number;
}

export interface RentangCidrTerjemahan {
  notasi_cidr: string;
  ip_jaringan: string;
  panjang_prefix: number;
  subnet_mask: string;
  ip_broadcast: string;
  host_awal: string;
  host_akhir: string;
  host_awal_int: number;
  host_akhir_int: number;
  kapasitas_host: number;
}

export interface DetailSubnetLantai extends RentangCidrTerjemahan {
  id: number;
  nomor_lantai: number;
  nama_zona: string;
  vlan_id: number;
  ip_gateway: string;
  jumlah_terpakai: number;
  sisa_ip_bebas: number;
  persentase_utilisasi: number;
}

export interface BarisAlokasiDb {
  id: number;
  subnet_id: number;
  alamat_ip_int: number;
  nama_perangkat: string;
  mac_address: string;
  nama_switch: string;
  nomor_port_switch: number;
  penanggung_jawab: string;
  status_alokasi: StatusAlokasi;
  dicatat_pada: string;
  nomor_lantai?: number;
  nama_zona?: string;
  vlan_id?: number;
}

export interface DetailAlokasiIp {
  id: number;
  subnet_id: number;
  alamat_ip: string;
  alamat_ip_int: number;
  nama_perangkat: string;
  mac_address: string;
  nama_switch: string;
  nomor_port_switch: number;
  penanggung_jawab: string;
  status_alokasi: StatusAlokasi;
  dicatat_pada: string;
  nomor_lantai: number | null;
  nama_zona: string | null;
  vlan_id: number | null;
}

export interface InputSubnetBaru {
  nomor_lantai: number;
  nama_zona: string;
  vlan_id: number;
  notasi_cidr: string;
  ip_gateway?: string;
}

export interface InputAlokasiBaru {
  subnet_id: number;
  alamat_ip: string;
  nama_perangkat: string;
  mac_address: string;
  nama_switch: string;
  nomor_port_switch: number;
  penanggung_jawab: string;
  status_alokasi?: StatusAlokasi;
}
