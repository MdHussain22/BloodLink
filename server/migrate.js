import {readFile} from 'node:fs/promises'
import {pool} from './config/db.js'
try {
 await pool.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'))
} finally {await pool.end()}
