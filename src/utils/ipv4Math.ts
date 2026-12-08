import { RentangCidrTerjemahan } from '../types/ipam';

const POLA_MAC = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;

export function ipKeInteger(alamatIp: string): number {
  const bagian = alamatIp.trim().split('.');
  if (bagian.length !== 4) {
    throw new Error(`Format IPv4 tidak valid: ${alamatIp}`);
  }

  let hasil = 0;
  for (const segmen of bagian) {
    if (!/^\d+$/.test(segmen)) {
      throw new Error(`Oktet IPv4 harus berupa angka: ${alamatIp}`);
    }
    const nilai = Number(segmen);
    if (nilai < 0 || nilai > 255) {
      throw new Error(`Oktet IPv4 di luar batas 0 sampai 255: ${alamatIp}`);
    }
    hasil = ((hasil << 8) | nilai) >>> 0;
  }
  return hasil;
}

export function integerKeIp(angkaIp: number): string {
  if (!Number.isInteger(angkaIp) || angkaIp < 0 || angkaIp > 0xffffffff) {
    throw new Error(`Nilai integer IPv4 tidak valid: ${angkaIp}`);
  }
  return [
    (angkaIp >>> 24) & 255,
    (angkaIp >>> 16) & 255,
    (angkaIp >>> 8) & 255,
    angkaIp & 255,
  ].join('.');
}

export function normalisasiMac(mac: string): string {
  const bersih = mac.trim();
  if (!POLA_MAC.test(bersih)) {
    throw new Error(`Format MAC address tidak valid: ${mac}`);
  }
  return bersih.replace(/-/g, ':').toUpperCase();
}

export function uraiNotasiCidr(notasiCidr: string): { ipJaringanInt: number; panjangPrefix: number } {
  const bagian = notasiCidr.trim().split('/');
  if (bagian.length !== 2) {
    throw new Error(`Notasi CIDR harus berbentuk ip/prefix: ${notasiCidr}`);
  }

  const panjangPrefix = Number(bagian[1]);
  if (!Number.isInteger(panjangPrefix) || panjangPrefix < 16 || panjangPrefix > 30) {
    throw new Error(`Panjang prefix dibatasi antara /16 sampai /30 untuk alokasi gedung: ${bagian[1]}`);
  }

  const ipInt = ipKeInteger(bagian[0]);
  const maskInt = prefixKeMaskInt(panjangPrefix);
  return {
    ipJaringanInt: (ipInt & maskInt) >>> 0,
    panjangPrefix,
  };
}

export function prefixKeMaskInt(panjangPrefix: number): number {
  if (panjangPrefix === 0) {
    return 0;
  }
  return (0xffffffff << (32 - panjangPrefix)) >>> 0;
}

export function hitungRentangCidr(ipJaringanInt: number, panjangPrefix: number): RentangCidrTerjemahan {
  const maskInt = prefixKeMaskInt(panjangPrefix);
  const jaringanBersih = (ipJaringanInt & maskInt) >>> 0;
  const wildcard = (~maskInt) >>> 0;
  const broadcastInt = (jaringanBersih | wildcard) >>> 0;
  const hostAwalInt = (jaringanBersih + 1) >>> 0;
  const hostAkhirInt = (broadcastInt - 1) >>> 0;
  const kapasitasHost = Math.max(0, hostAkhirInt - hostAwalInt + 1);
  const ipJaringan = integerKeIp(jaringanBersih);

  return {
    notasi_cidr: `${ipJaringan}/${panjangPrefix}`,
    ip_jaringan: ipJaringan,
    panjang_prefix: panjangPrefix,
    subnet_mask: integerKeIp(maskInt),
    ip_broadcast: integerKeIp(broadcastInt),
    host_awal: integerKeIp(hostAwalInt),
    host_akhir: integerKeIp(hostAkhirInt),
    host_awal_int: hostAwalInt,
    host_akhir_int: hostAkhirInt,
    kapasitas_host: kapasitasHost,
  };
}

export function apakahIpDalamSubnet(alamatIpInt: number, ipJaringanInt: number, panjangPrefix: number): boolean {
  const rentang = hitungRentangCidr(ipJaringanInt, panjangPrefix);
  return alamatIpInt >= rentang.host_awal_int && alamatIpInt <= rentang.host_akhir_int;
}
