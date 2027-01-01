const keys={
  Drive:[
    ['W ↑','Throttle','Hold to accelerate in the selected gear.'],
    ['S ↓','Brake','Hold to slow down. Press the clutch before stopping.'],
    ['A ←','Steer left','Tap for a lane adjustment. Hold for a tight turn.'],
    ['D →','Steer right','Ease off as the car lines up with the road.'],
    ['Space','Handbrake','Tap for a slide. Hold with steering to keep rotating.'],
    ['Shift X','Clutch','Hold to disconnect the engine from the wheels.']
  ],
  Gears:[
    ['Shift+1','Launch','Select first. Press W as you release Shift.'],
    ['1–5','Select gear','Hold Shift and pick a gear. Release Shift smoothly.'],
    ['Q E','Down / up','Hold the clutch. Q shifts down and E shifts up.'],
    ['N','Neutral','Hold Shift and tap N to coast freely.'],
    ['B','Reverse','Stop, hold Shift and tap B. Use W to back up.'],
    ['F','Bite point','Hold F while releasing Shift to creep forward.'],
    ['I','Restart engine','Hold Shift and press I after a stall.'],
    ['W','Rev match','With the clutch down, tap W to reach the MATCH reading.']
  ],
  Drift:[
    ['W','Approach','Start about 38 m before the junction center at 150 km/h, 53 m at 200.'],
    ['A D','Turn in','Steer toward the exit while pulling the handbrake.'],
    ['Space','Rotate','Tap for a small slide. Hold for about a second to swing through a turn.'],
    ['A D','Line up','Release both controls near TURN 90° for a right-angle exit.'],
    ['W','Drive out','Accelerate as the rear tires grip again.'],
    ['S','Slow down','Brake before entering a bend to keep the grip.']
  ],
  Tools:[
    ['C','Camera','Cycle driving views. In reverse, switch between bumper and overhead views.'],
    ['M','Audio','Toggle engine and road sounds.'],
    ['V','Inspect','Stop and leave reverse to inspect your latest dent.'],
    ['R','Repair','Reset to the lane or restart the sprint.'],
    ['F3','Performance','Show or hide frame rate, memory and rendering statistics.'],
    ['Esc P','Pause','Return to driving with Escape or P.']
  ]
}
const aliases={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',ShiftRight:'Shift',Space:'Space'}
export function controlGuide(bike=false){
  const get=id=>document.getElementById(id)
  const tabs=get('topics'),tiles=get('keyTiles')
  let pages,current,selected
  function select(i){
    selected=i
    const [labels,title,hint]=pages[current][i]
    for(const [n,b] of [...tiles.children].entries())b.setAttribute('aria-pressed',n===i)
    get('demoTitle').textContent=title
    get('demoText').textContent=hint
    get('demoKeys').textContent=labels.split(' ')[0]
  }
  function show(name,i=0){
    current=name
    for(const b of tabs.children)b.setAttribute('aria-pressed',b.textContent===name)
    tiles.replaceChildren()
    pages[name].forEach(([labels,title],n)=>{
      const b=document.createElement('button')
      const key=document.createElement('kbd')
      key.textContent=labels
      b.append(key,title)
      b.onclick=()=>select(n)
      tiles.append(b)
    })
    select(i)
  }
  return {
    open(manual){
      pages={...keys}
      get('demoKeys').classList.remove('pressed')
      if(!manual){
        delete pages.Gears
        pages.Drive=keys.Drive.slice(0,5)
        pages.Drive[1]=['S ↓','Brake','Hold to stop. Keep holding to reverse.']
        pages.Drive.push(['S','Reverse','Hold S after stopping. W returns to forward drive.'])
      }
      if(matchMedia('(pointer:coarse)').matches){
        pages.Drive=[
          ['GAS','Throttle','Hold GAS to accelerate in the selected gear.'],
          ['BRAKE','Brake',manual?'Hold BRAKE and press CLUTCH before stopping.':'Hold BRAKE after stopping to reverse.'],
          ['‹ ›','Steer','Tap to adjust or hold through the corner.'],
          ['DRIFT','Slide','Steer and hold DRIFT. Release both near TURN 90° to change streets.']
        ]
        if(manual)pages.Gears=[
          ['1','Launch','Hold CLUTCH, tap 1 and press GAS as you release CLUTCH.'],
          ['1–5','Shift','Release GAS. Hold CLUTCH and tap the new gear.'],
          ['R','Reverse','Stop first. Hold CLUTCH and tap R.'],
          ['N','Neutral','Hold CLUTCH and tap N to coast.'],
          ['I','Restart','Hold CLUTCH and tap the stall message.']
        ]
      }
      if(bike){
        const touch=matchMedia('(pointer:coarse)').matches
        pages={
          Ride:[
            [touch?'GAS':'W ↑','Throttle','Accelerate up to the campus limit of 80 km/h.'],
            [touch?'BRAKE':'S ↓','Brake','Hold to slow down. Keep holding after stopping to back up.'],
            [touch?'‹':'A ←','Lean left','Ease off as you leave the corner.'],
            [touch?'›':'D →','Lean right','Slow down before tight turns.'],
            [touch?'DRIFT':'Space','Drift','Above 23 km/h on asphalt, steer and hold the drift button or Space.'],
            [touch?'GAS':'W','Hold a slide','Keep accelerating through the slide. Release drift and straighten to regain grip.']
          ],
          Camera:[
            [touch?'Tap':'C','Change view','Cycle between chase, helmet and wide chase.'],
            ['Drag','Look around','Drag across the scene to turn your view. Double tap to recenter.'],
            ...touch?[]:[['Q E','Look sideways','Hold Q to look left or E to look right.']]
          ],
          Tools:[
            [touch?'Map':'Esc','Fast travel','Open the campus map and choose a pin, destination or block.'],
            [touch?'Reset':'R','Reset bike','Return to your last selected start.'],
            [touch?'Audio':'M','Sound','Mute or restore the engine and ambient sounds.']
          ]
        }
      }
      tabs.replaceChildren()
      for(const name of Object.keys(pages)){
        const b=document.createElement('button')
        b.textContent=name
        b.onclick=()=>show(name)
        tabs.append(b)
      }
      show(bike?'Ride':'Drive')
    },
    key(code,down){
      const label=aliases[code]||code.replace(/^(Key|Digit)/,'')
      if(!down){get('demoKeys').classList.remove('pressed');return}
      const match=([keys])=>keys.split(' ').includes(label)||(keys==='1–5' && /^[1-5]$/.test(label))
      for(const name of new Set([current,...Object.keys(pages)])){
        let i=pages[name].findIndex(match)
        if(name===current && match(pages[name][selected]))i=selected
        if(i<0)continue
        if(name!==current)show(name,i)
        else select(i)
        get('demoKeys').textContent=label
        get('demoKeys').classList.add('pressed')
        return
      }
    }
  }
}
