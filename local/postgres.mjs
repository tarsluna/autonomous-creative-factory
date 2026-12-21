import fs from 'node:fs'
import {randomBytes} from 'node:crypto'
import PG from 'embedded-postgres'
import pg from 'pg'
import path from 'node:path'
process.umask(0o077)
const root=path.resolve('donnees')
fs.mkdirSync(root,{recursive:true})
const pass=root+'/db.local'
if(!fs.existsSync(pass))fs.writeFileSync(pass,randomBytes(24).toString('hex'),{mode:0o600})
const port=Number(process.env.PORT_BASE||54870),password=fs.readFileSync(pass,'utf8')
const db=new PG({databaseDir:root+'/base',user:'studio',password,authMethod:'scram-sha-256',port,persistent:true,postgresFlags:['-h','127.0.0.1','-c','shared_buffers=24MB','-c','max_connections=30','-c','min_wal_size=32MB','-c','max_wal_size=80MB'],onLog:()=>{},onError:()=>{}})
if(!fs.existsSync(root+'/base/PG_VERSION'))await db.initialise()
await db.start()
const stop=async()=>{await db.stop();process.exit(0)}
process.on('SIGINT',stop);process.on('SIGTERM',stop)
const client=new pg.Client({host:'127.0.0.1',user:'studio',database:'postgres',port,password})
await client.connect()
try{
 await client.query("CREATE TABLE IF NOT EXISTS profiles(id uuid PRIMARY KEY,role text,is_active boolean default true);CREATE TABLE IF NOT EXISTS os_skills(nom text primary key, contenu text,version int,actif boolean default true,fichiers jsonb);INSERT INTO profiles(id,role) VALUES ('00000000-0000-4000-8000-000000000001','admin') ON CONFLICT DO NOTHING;")
 for(const name of fs.readdirSync('db').filter(x=>x.endsWith('.sql')).sort()){
 console.log(name)
 await client.query(fs.readFileSync('db/'+name,'utf8'))
 }
 console.log('Base locale prête.')
} catch(e){console.error(e.message);await client.end();await stop()}
await client.end()
setInterval(()=>{},1<<30)
