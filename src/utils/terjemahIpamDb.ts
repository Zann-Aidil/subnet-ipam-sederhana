import {
  BarisAlokasiDb,
  BarisSubnetDb,
  DetailAlokasiIp,
  DetailSubnetLantai,
} from '../types/ipam';
import { hitungRentangCidr, integerKeIp } from './ipv4Math';

export function terjemahkanBarisSubnet(baris: BarisSubnetDb): DetailSubnetLantai {
  const rentang = hitungRentangCidr(Number(baris.ip_jaringan_int), Number(baris.panjang_prefix));
  const terpakai = Number(baris.jumlah_terpakai ?? 0);
  const sisaIpBebas = Math.max(0, rentang.kapasitas_host - terpakai);
  const persentaseUtilisasi =
    rentang.kapasitas_host > 0
      ? Number(((terpakai / rentang.kapasitas_host) * 100).toFixed(2))
      : 0;

  return {
    id: baris.id,
    nomor_lantai: baris.nomor_lantai,
    nama_zona: baris.nama_zona,
    vlan_id: baris.vlan_id,
    ...rentang,
    ip_gateway: integerKeIp(Number(baris.gateway_int)),
    jumlah_terpakai: terpakai,
    sisa_ip_bebas: sisaIpBebas,
    persentase_utilisasi: persentaseUtilisasi,
  };
}

export function terjemahkanBarisAlokasi(baris: BarisAlokasiDb): DetailAlokasiIp {
  return {
    id: baris.id,
    subnet_id: baris.subnet_id,
    alamat_ip: integerKeIp(Number(baris.alamat_ip_int)),
    alamat_ip_int: Number(baris.alamat_ip_int),
    nama_perangkat: baris.nama_perangkat,
    mac_address: baris.mac_address,
    nama_switch: baris.nama_switch,
    nomor_port_switch: baris.nomor_port_switch,
    penanggung_jawab: baris.penanggung_jawab,
    status_alokasi: baris.status_alokasi,
    dicatat_pada: String(baris.dicatat_pada),
    nomor_lantai: baris.nomor_lantai ?? null,
    nama_zona: baris.nama_zona ?? null,
    vlan_id: baris.vlan_id ?? null,
  };
}
