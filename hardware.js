import {cpus,freemem,totalmem} from 'node:os'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

export function allowedRequest(req){
  const host=req.headers.host
  const origin=req.headers.origin
  return req.method==='GET'&&['localhost:4173','127.0.0.1:4173'].includes(host)&&
    (!origin||origin==='http://'+host)&&
    (!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin')&&
    req.headers['x-apex-monitor']==='1'
}

export function cpuTotals(cores){
  let idle=0,total=0
  for(const {times} of cores){
    idle+=times.idle
    total+=times.user+times.nice+times.sys+times.irq+times.idle
  }
  return {idle,total}
}
export function cpuLoad(previous,current){
  const dt=current.total-previous.total,rest=current.idle-previous.idle
  return dt>0&&rest>=0&&rest<=dt?100*(1-rest/dt):null
}

// One worker for all tabs. No listener beyond the game's loopback server.
// Feed at most one outstanding request. No browser data enters PowerShell.
export function hardwareService(){
  let child=null,reading=false,expiry,deadline,nextStart=0,lastSample=0,previous=null
  let sensors={},lastReply=0,cached={}
  function stop(){
    clearTimeout(expiry);clearTimeout(deadline)
    const proc=child
    child=null;reading=false;sensors={};lastReply=0;previous=null;lastSample=0
    if(proc){proc.stdin.end();proc.kill()}
  }
  function start(){
    if(process.platform!=='win32'||Date.now()<nextStart)return
    const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
    const command="$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -Path './WindowsSensors.cs' -ReferencedAssemblies System.Management,System.Web.Extensions; [WindowsSensors]::Run()"
    const proc=spawn(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',command],
      {windowsHide:true,cwd:fileURLToPath(new URL('.',import.meta.url)),stdio:['pipe','pipe','ignore']})
    child=proc
    const fail=()=>{
      if(proc!==child)return
      nextStart=Date.now()+30000
      stop()
    }
    proc.once('error',fail);proc.once('exit',fail);proc.stdin.on('error',fail)
    createInterface({input:proc.stdout}).on('line',line=>{
      if(proc!==child)return
      try{
        sensors=JSON.parse(line.replace(/^\uFEFF/,''))
        lastReply=Date.now()
        reading=false;clearTimeout(deadline)
      }catch{fail()}
    })
  }
  function handler(req,res){
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    if(!allowedRequest(req)){res.writeHead(403);res.end();return}
    const now=Date.now()
    clearTimeout(expiry)
    expiry=setTimeout(stop,5500)
    if(now-lastSample>=900){
      const current=cpuTotals(cpus()),total=totalmem()
      const cpu=previous?cpuLoad(previous,current):null
      previous=current;lastSample=now
      if(!child)start()
      if(child&&!reading){
        reading=true
        deadline=setTimeout(()=>{nextStart=Date.now()+30000;stop()},10000)
        child.stdin.write('sample\n')
      }
      cached={cpu,ram:total-freemem(),total,...(now-lastReply<3400?sensors:{})}
    }
    res.writeHead(200,{'Content-Type':'application/json'})
    res.end(JSON.stringify(cached))
  }
  return {handler,stop}
}
