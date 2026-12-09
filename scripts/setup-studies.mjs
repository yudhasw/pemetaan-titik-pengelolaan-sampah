import 'dotenv/config';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
try {
  const { setupStudyData } = await server.ssrLoadModule('/api/_lib/studies.ts');
  console.log(JSON.stringify(await setupStudyData()));
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Gagal menyiapkan tab studi.');
  process.exitCode = 1;
} finally {
  await server.close();
}
