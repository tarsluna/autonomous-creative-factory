import fs from 'node:fs'
process.env.DATABASE_URL='postgres://studio:'+fs.readFileSync('donnees/db.local','utf8')+'@127.0.0.1:'+(process.env.PORT_BASE||54870)+'/postgres'
process.env.USINE_FICHIERS=process.cwd()+'/donnees/fichiers'
process.env.USINE_BASE='postgres'
