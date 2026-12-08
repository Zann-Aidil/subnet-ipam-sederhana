import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sumberTs = fs.readFileSync(path.join(__dirname, '..', 'src', 'utils', 'ipv4Math.ts'), 'utf8');

// Bersihkan anotasi tipe TypeScript sederhana agar berkas sumber bisa diuji langsung dengan node --test
const kodeJs = sumberTs
  .replace(/import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];\r?\n/, '')
  .replace(/export\s+function\s+/g, 'function ')
  .replace(/(\w+)\s*:\s*(string|number|boolean)(\s*[,)])/g, '$1$3')
  .replace(/\)\s*:\s*\{[^}]+\}\s*\{/g, ') {')
  .replace(/\)\s*:\s*[A-Za-z0-9_]+\s*\{/g, ') {');

const sandbox = { Math, Number, Error, RegExp };
vm.createContext(sandbox);
vm.runInContext(kodeJs, sandbox);

const {
  ipKeInteger,
  integerKeIp,
  normalisasiMac,
  uraiNotasiCidr,
  hitungRentangCidr,
  apakahIpDalamSubnet,
} = sandbox;

test('konversi IPv4 ke integer INET_ATON dan kembali ke string IP', () => {
  const angka = ipKeInteger('172.16.30.20');
  assert.equal(angka, 2886737428);
  assert.equal(integerKeIp(angka), '172.16.30.20');
});

test('menolak format IPv4 dengan oktet di luar batas', () => {
  assert.throws(() => ipKeInteger('172.16.300.1'), /di luar batas/);
  assert.throws(() => ipKeInteger('172.16.10'), /tidak valid/);
});

test('normalisasi MAC address tanda hubung menjadi huruf besar titik dua', () => {
  assert.equal(normalisasiMac('bc-24-11-8f-02-20'), 'BC:24:11:8F:02:20');
  assert.throws(() => normalisasiMac('BC:24:11:ZZ:02:20'), /tidak valid/);
});

test('mengurai notasi CIDR ke alamat jaringan bersih dan rentang host /26', () => {
  const { ipJaringanInt, panjangPrefix } = uraiNotasiCidr('172.16.10.14/26');
  const rentang = hitungRentangCidr(ipJaringanInt, panjangPrefix);
  assert.equal(rentang.notasi_cidr, '172.16.10.0/26');
  assert.equal(rentang.subnet_mask, '255.255.255.192');
  assert.equal(rentang.host_awal, '172.16.10.1');
  assert.equal(rentang.host_akhir, '172.16.10.62');
  assert.equal(rentang.ip_broadcast, '172.16.10.63');
  assert.equal(rentang.kapasitas_host, 62);
});

test('memeriksa keanggotaan alamat IP di dalam subnet lantai', () => {
  const jaringan = ipKeInteger('172.16.20.0');
  assert.equal(apakahIpDalamSubnet(ipKeInteger('172.16.20.126'), jaringan, 25), true);
  assert.equal(apakahIpDalamSubnet(ipKeInteger('172.16.20.127'), jaringan, 25), false);
  assert.equal(apakahIpDalamSubnet(ipKeInteger('172.16.20.0'), jaringan, 25), false);
});

test('menolak prefix CIDR di luar rentang /16 sampai /30', () => {
  assert.throws(() => uraiNotasiCidr('10.0.0.0/8'), /dibatasi antara \/16 sampai \/30/);
});
