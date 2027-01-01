const finite=Number.isFinite
const na='N/A'
const gb=x=>finite(x)?(x/1073741824).toFixed(2):na
const unit=(x,u)=>finite(x)?Math.round(x)+u:na
function memory(used,total){
  if(!finite(used))return na
  return gb(used)+(total>0?' / '+gb(total):'')+' GiB'
}
export function readings(d){
  const cpuTemp=d.cpuTemp??d.coreMax
  const rows=[
    ['CPU',unit(d.cpu,'%'),d.cpu],
    [finite(d.cpuTemp)?'CPU package':finite(d.coreMax)?'Hottest core':'CPU temp',unit(cpuTemp,' °C')],
    ['RAM',memory(d.ram,d.total),d.total?d.ram/d.total*100:null],
    ['GPU',unit(d.gpu,'%'),d.gpu],
    ['GPU temp',unit(d.gpuTemp,' °C')],
    ['Dedicated',memory(d.dedicated,d.capacity),d.capacity?d.dedicated/d.capacity*100:null],
    ['Shared',memory(d.shared)],
    ['GPU power',unit(d.watts,' W')],
    ['GPU fan',unit(d.fan,' RPM')],
    ['Zone max',unit(d.zoneMax,' °C')]
  ]
  return rows
}

export function telemetry(panel){
  const local=['http://127.0.0.1:4173','http://localhost:4173'].includes(location.origin)
  const detail=document.getElementById('monitorDetail')
  const note=document.getElementById('hardwareNote')
  let next=0,request=null,latest=null,received=0,failed=false
  try{if(localStorage.getItem('apex.hardware')==='on')detail.value='hardware'}catch{}
  function stop(){
    request?.abort()
    request=null;latest=null;next=received=0;failed=false
  }
  function update(){
    stop()
    const enabled=detail.value==='hardware'
    panel.hidden=!enabled
    note.hidden=!enabled
    note.textContent=local?'System-wide usage. Zone max shows the hottest Windows thermal zone. CPU and GPU temperatures need supported sensors.':
      'Start the local game server on Windows and open http://127.0.0.1:4173 to include hardware readings.'
    panel.textContent=local?'Reading hardware…':'Hardware needs local server'
  }
  detail.onchange=()=>{
    update()
    try{localStorage.setItem('apex.hardware',detail.value==='hardware'?'on':'off')}catch{}
    if(detail.value==='hardware'&&document.getElementById('resourceToggle').getAttribute('aria-checked')==='false')
      document.getElementById('resourceToggle').click()
  }
  update()
  function poll(now){
    if(!local||request||now<next)return
    next=now+1000
    const token=request=new AbortController()
    const timeout=setTimeout(()=>token.abort(),3000)
    fetch('/api/hardware',{signal:token.signal,cache:'no-store',mode:'same-origin',credentials:'omit',
      headers:{'X-Apex-Monitor':'1'}})
      .then(res=>{if(!res.ok)throw Error();return res.json()})
      .then(data=>{
        if(token!==request)return
        if(!finite(data.total))throw Error()
        latest=data;received=performance.now();failed=false
      })
      .catch(()=>{if(token===request){failed=true;latest=null;next=performance.now()+5000}})
      .finally(()=>{clearTimeout(timeout);if(token===request)request=null})
  }
  const title=document.createElement('strong')
  const rows=readings({}).map(()=>{
    const row=document.createElement('div')
    row.append(document.createElement('span'),document.createElement('b'))
    return row
  })
  function refresh(now){
    if(panel.hidden||!local||document.hidden)return
    poll(now)
    if(!latest||now-received>3500){
      panel.textContent=failed?'Hardware offline · retrying':'Reading hardware…'
      return
    }
    if(!panel.contains(title))panel.replaceChildren(title,...rows)
    title.textContent=latest.gpuName||'System · GPU unavailable'
    readings(latest).forEach(([label,value,load],i)=>{
      const row=rows[i]
      row.firstChild.textContent=label
      row.lastChild.textContent=value
      row.style.setProperty('--load',(finite(load)?Math.min(100,Math.max(0,load)):0)+'%')
    })
  }
  return {refresh,stop}
}
