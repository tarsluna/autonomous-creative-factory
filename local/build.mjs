import {build} from 'esbuild'
import fs from 'node:fs'
const nav=process.cwd()+'/local/navigation.tsx'
const result=await build({entryPoints:['local/ui.tsx'],bundle:true,jsx:'automatic',minify:true,metafile:true,outfile:'local/ui.js',define:{'process.env.NODE_ENV':'"production"'},alias:{'next/link':nav,'next/navigation':nav}})
const css=['src/app/admin/os.css','src/app/admin/client.css','src/app/admin/usine/usine.css','src/app/admin/usine/editeur.css','src/app/admin/usine/drama.css','src/app/admin/usine/marques.css'].map(p=>fs.readFileSync(p,'utf8')).join('\n')
fs.writeFileSync('local/style.css',`*,:before,:after{box-sizing:border-box;border:0 solid}html,body,#root{height:100%;margin:0;background:#000;color:white;font:15px/1.46 -apple-system,BlinkMacSystemFont,Arial,sans-serif}h1,h2,h3,h4,p,ol,ul,figure,pre,blockquote,fieldset,button{padding:0;margin:0}button,input,textarea,select{color:inherit;background:transparent;font:inherit}button{cursor:pointer}button:disabled{cursor:default}img,svg,video{display:block;max-width:100%}a{color:inherit;text-decoration:none}ul,ol{list-style:none}button svg{flex-shrink:0}.flex{display:flex}.min-w-0{min-width:0}.flex-1{flex:1}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.shrink-0{flex-shrink:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
`+css+`
#rail{width:242px;flex:none;background:var(--lv-bg);z-index:32;height:100dvh}.localNav{padding:10px 12px}.localTop{display:flex;align-items:center;font-weight:600;gap:8px}.os-nav-top b{font-size:17px;font-weight:620}.localNav a{font-size:14px}
@media(max-width:900px){#rail{position:fixed;left:0;top:0;box-shadow:0 0 0 100vmax #0009}}
`)
