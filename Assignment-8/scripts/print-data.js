import { openDb } from '../src/db.js';
import { getReportData } from '../src/reportData.js';

console.log(JSON.stringify(getReportData(openDb()), null, 2));
