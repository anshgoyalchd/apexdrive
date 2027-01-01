import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {hardwareService} from './hardware.js'
const hardware=hardwareService()
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js'}
// Serve only the local reference catalog and named faces. Keep the full
// image collection, feature caches and research tools out of the bundle.
if(existsSync(new URL('.survey/catalog.json',import.meta.url)))files['/tour/catalog.json']='.survey/catalog.json'
createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  if(path==='/api/hardware')return hardware.handler(req,res)
  const match=/^\/tour\/(\d{2})\/([frblud])\.jpg$/.exec(path)
  const file=match?'.survey/cube/'+match[1]+'/'+match[2]+'.jpg':Object.hasOwn(files,path)&&files[path]
  if(!file || typeof file!=='string'){res.writeHead(404);res.end();return}
  const mime={css:'text/css',js:'text/javascript',html:'text/html',json:'application/json',jpg:'image/jpeg'}
  try{
    const body=await readFile(new URL(file,import.meta.url))
    const type=mime[file.split('.').pop()]
    res.writeHead(200,{'Content-Type':match?type:type+'; charset=utf-8',
      'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':match?'private, max-age=3600':'no-cache'})
    res.end(body)
  }catch{
    res.writeHead(404);res.end()
  }
}).on('close',hardware.stop).listen(4173,'127.0.0.1',()=>console.log('Apex Drive at http://127.0.0.1:4173'))
