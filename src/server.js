import { createApp } from './app.js';
import { openDb } from './db.js';

const PORT = Number(process.env.PORT ?? 3000);

createApp({ db: openDb() }).listen(PORT, () => console.log(`listening on http://localhost:${PORT}`));
