import dotenv from 'dotenv';
import express from 'express';
import { AlokasiController } from './controllers/alokasiController';
import { AlokasiRepository } from './repositories/alokasiRepository';

dotenv.config();

const app = express();
app.use(express.json());

const repository = new AlokasiRepository();
const controller = new AlokasiController(repository);

app.get('/api/health', controller.ringkasanKesehatan);
app.get('/api/subnets', controller.daftarSubnet);
app.post('/api/subnets', controller.buatSubnet);
app.get('/api/alokasi', controller.daftarAlokasi);
app.post('/api/alokasi', controller.buatAlokasi);
app.patch('/api/alokasi/:id/status', controller.ubahStatus);
app.delete('/api/alokasi/:id', controller.hapusAlokasi);

const port = Number(process.env.PORT ?? 3020);

async function jalankan(): Promise<void> {
  const mode = await repository.inisialisasi();
  app.listen(port, () => {
    console.log(`Server IPAM berjalan di port ${port} dengan mode penyimpanan ${mode}`);
  });
}

jalankan().catch((err) => {
  console.error('Gagal memulai server IPAM:', err);
  process.exit(1);
});
