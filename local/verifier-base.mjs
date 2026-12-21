import fs from 'node:fs'
import pg from 'pg'
const client=new pg.Client({host:'127.0.0.1',user:'studio',database:'postgres',port:Number(process.env.PORT_BASE||54870),password:fs.readFileSync('donnees/db.local','utf8'),connectionTimeoutMillis:1000})
try{await client.connect();await client.query('SELECT id FROM usine_creations LIMIT 1')}catch{process.exitCode=1}finally{await client.end()}
