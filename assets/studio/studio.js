const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)]
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function icon(name,size=16,color='currentColor'){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="'+color+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
}
all('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
const params=[['x','Position X',-540,540,'px'],['y','Position Y',-960,960,'px'],['scale','Scale',50,150,'%'],['rotation','Rotation',-90,90,'°'],['opacity','Opacity',0,100,'%']]
const tones=['#bd9af6','#f4b579','#70ccf6','#8fdea5','#f19298','#efcf7b','#77c8ef','#d7adff','#94e3c4']
const tracks=[
 ['art','Scenes','Clapperboard','#cbff38'],['type','Typography','Type','#e6b773'],['details','Motion','Spline','#af9eeb'],
 ['voice','Voiceover','Mic','#66dcb9'],['sfx','Sound FX','AudioLines','#f99581'],['music','Music','Music2','#8eb7ff']
]
const audioKeys=['voice','sfx','music']
let project=makeProject(),clock=story.poster,idx=-1,word=-2,plays=false,loop=true,rate=1,timeOrigin=0,startTime=0,raf=0,zoom=1,dragging=false,prevFrame=-1
let clips={},sounds={},timer,context,audioDB,ready=false
const stateKey='matchcut-'+story.id
try{project=JSON.parse(localStorage.getItem(stateKey))||project}catch{}
function save(){
  try{localStorage.setItem(stateKey,JSON.stringify(project));$('save').title='Saved on this device'}
  catch{$('save').title='Session only';$('save').innerHTML=icon('FileJson')}
}
function notice(message){
  const el=$('toast');el.textContent=message;el.classList.add('visible')
  clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('visible'),3000)
}
const thumbs={}
function thumb(key){
  if(thumbs[key])return thumbs[key]
  const src=artwork[key],scale=Math.min(1,192/Math.max(src.width,src.height))
  const tile=makeCanvas(Math.round(src.width*scale),Math.round(src.height*scale))
  const g=tile.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,0,0,tile.width,tile.height)
  return thumbs[key]=tile.toDataURL()
}
const getScene=()=>project.scenes[idx]
const isMuted=key=>project.muted.includes(key)
function buildLibrary(){
  $('tiles').style.gridTemplateColumns='repeat('+clamp(Math.ceil(Math.sqrt(Object.keys(library).length*1.3)),3,7)+',minmax(0,1fr))'
  if(original.length>12)$('dots').style.display='none'
  $('tiles').innerHTML=Object.entries(library).map(([key,name])=>'<button class="tile" data-key="'+key+'" title="'+name+'" aria-label="'+name+'"><img src="'+thumb(key)+'" alt=""></button>').join('')
  $('search').oninput=()=>{
    let total=0
    for(const tile of all('.tile')){
      tile.hidden=!tile.title.toLowerCase().includes($('search').value.toLowerCase())
      if(!tile.hidden)total++
    }
    $('assetCount').textContent=total
  }
}
function buildScript(){
  $('lines').innerHTML=project.scenes.map((s,i)=>'<button class="cue" data-seek="'+s.start+'"><span class="meta"><b>'+num(Math.floor(s.start/60))+':'+(s.start%60).toFixed(2).padStart(5,'0')+'</b><em style="--tone:'+tones[i%tones.length]+'">'+esc(s.emotion)+'</em></span><span class="words">'+s.line.trim().split(/\s+/).map(w=>'<span class="token">'+esc(w)+'</span>').join(' ')+'</span></button>').join('')
  $('dots').innerHTML=project.scenes.map(s=>'<button data-seek="'+s.start+'" title="'+esc(s.name)+'" aria-label="'+esc(s.name)+'"></button>').join('')
}
function controls(){
  $('settings').innerHTML=params.map(([k,name,min,max])=>'<label><span>'+name+'</span><input type="range" min="'+min+'" max="'+max+'" data-transform="'+k+'" aria-label="'+name+'"><output></output></label>').join('')
  $('ease').innerHTML=['Linear','Expo','Back','Smooth'].map(e=>'<button data-ease="'+e+'">'+e+'</button>').join('')
  $('palette').innerHTML=project.colors.map((v,i)=>'<input aria-label="Palette color '+(i+1)+'" title="Edit '+v+'" type="color" value="'+v+'" data-color="'+i+'">').join('')
  $('projectName').textContent=project.name
  $('projectName').title=project.name
  document.title='MatchCut Studio — '+project.name
  document.querySelector('[data-act=cc]').classList.toggle('enabled',project.captions)
  if(idx>=0){curve(getScene());transformUI(getScene())}
}
function range(r,v){
  r.value=v;r.style.setProperty('--v',100*(v-r.min)/(r.max-r.min)+'%')
}
function transformUI(s){
  all('[data-transform]').forEach((r,i)=>{
    const v=s[r.dataset.transform];range(r,v);r.nextElementSibling.textContent=v+params[i][4]
  })
}
function curve(s){
  const path=Array.from({length:101},(_,k)=>(k?'L':'M')+(10+k*2)+','+(94-easing(s.ease,k/100)*76)).join('')
  $('future').setAttribute('d',path)
  $('graph').setAttribute('d',path);$('area').setAttribute('d',path+'L210 106H10Z')
  for(const el of all('[data-ease]'))el.classList.toggle('selected',el.dataset.ease===s.ease)
}
function keepVisible(container,node,center=false){
  const h=container.getBoundingClientRect(),n=node.getBoundingClientRect()
  if(n.top<h.top||n.bottom>h.bottom||center)container.scrollTop+=n.top-h.top-(h.height-n.height)/2
}
function updateScene(i){
  idx=i;word=-2
  const s=getScene()
  const cues=all('.cue')
  cues.forEach((el,j)=>{el.classList.toggle('current',i===j)})
  keepVisible($('lines'),cues[i],true)
  all('#dots button').forEach((el,j)=>el.classList.toggle('current',i===j))
  all('.clip').forEach(el=>el.classList.toggle('on',+el.dataset.scene===i))
  $('stageTitle').innerHTML='<span>'+num(i+1)+' / '+num(original.length)+'</span>'+esc(s.name)
  layers(s);syntax(s);curve(s);transformUI(s);previews()
  $('source').scrollTop=0
}
let showcasing=false
function revealDesk(t){
  all('.lane').forEach((lane,i)=>{
    const position=clamp((t-i*.11)/2.95)
    lane.style.clipPath=position===1?'':'inset(0 '+(100*(1-position)**2)+'% 0 0)'
  })
  all('.tile').forEach((tile,i)=>{
    const progress=clamp((t-.05*i)/.43)
    tile.style.transform=progress===1?'':'scale('+easing('Back',progress)+')'
    tile.style.opacity=progress
  })
}
function showcase(on){
  showcasing=on
  $('showcase').classList.toggle('enabled',on)
  if(on){setZoom(1);seek(0);setPlay(true)}
  else{revealDesk(5);setPlay(false)}
}
function draw(force=false){
  const f=Math.floor(clock*FPS+.00001)
  // A cue may start between frames. A direct jump must select that cue.
  const i=indexAt(clock,project.scenes)
  if(!force&&prevFrame===f&&i===idx)return
  prevFrame=f
  if(i!==idx)updateScene(i)
  const s=getScene(),p=clamp((clock-s.start)/(s.end-s.start)),current=cursorWord(s,clock)
  if(word!==current||force){
    word=current
    all('.spoken').forEach(el=>el.classList.remove('spoken'))
    all('.current .token')[word]?.classList.add('spoken')
  }
  followInspector(s,p,f)
  $('clock').textContent=stamp(clock,true)
  $('head').style.left=clock*100/LENGTH+'%'
  if(zoom>1&&!dragging){
    const view=$('view'),x=view.clientWidth*zoom*clock/LENGTH
    if(x<view.scrollLeft||x>view.scrollLeft+view.clientWidth-1)view.scrollLeft=x-view.clientWidth*.18
  }
  const px=10+200*p,py=94-76*easing(s.ease,p)
  const ratio=(220*$('curve').clientHeight)/(106*Math.max(1,$('curve').clientWidth))
  $('point').setAttribute('transform','translate('+px+' '+py+') scale('+ratio+' 1)')
  $('cursor').setAttribute('x1',10+200*p);$('cursor').setAttribute('x2',10+200*p)
  if(showcasing&&clock<=4.2)revealDesk(clock)
  $('pct').textContent=Math.round(p*100)+'%'
  $('preview').style.setProperty('--drift',Math.round(12*(1-easing('Expo',p*3)))+'px')
  $('preview').style.setProperty('--approach',Math.round(9*easing('Smooth',(p-.78)/.22))+'px')
  meterFrame(f)
  drawFrame($('film'),Math.max(s.start,f/FPS),project)
}
function updateLayerSignals(){layers(getScene());draw(true)}
function refresh(){idx=-1;buildScript();controls();buildTimeline();draw(true)}
function syncAudio(){
  for(const src of Object.values(sounds)){try{src.stop()}catch{}}
  sounds={}
  if(!plays)return
  context??=new AudioContext({sampleRate:48000})
  if(context.state==='suspended')context.resume()
  const when=context.currentTime
  playbackAnchor=when
  for(const [key,clip] of Object.entries(clips)){
    if(clock>=clip.buffer.duration)continue
    const src=context.createBufferSource()
    src.buffer=clip.buffer;src.playbackRate.value=rate
    src.control=context.createGain()
    src.control.gain.value=gainOf(key)
    src.connect(src.control).connect(context.destination)
    src.start(when,clock);sounds[key]=src
  }
}
function seek(t){
  firstStart=false
  clock=clamp(t,0,LENGTH);timeOrigin=performance.now();startTime=clock
  if(showcasing&&clock>4.2)revealDesk(5)
  syncAudio();draw(true)
}
let playbackAnchor=0
function tick(now){
  if(!plays)return
  clock=Math.max(0,startTime+(context?context.currentTime-playbackAnchor:(now-timeOrigin)/1000)*rate)
  if(clock>=LENGTH){
    if(!loop){setPlay(false);seek(LENGTH);return}
    seek(clock%LENGTH)
  }
  draw();raf=requestAnimationFrame(tick)
}
function setPlay(on){
  if(!ready)return
  if(!on&&showcasing){showcasing=false;revealDesk(5);$('showcase').classList.remove('enabled')}
  plays=on;cancelAnimationFrame(raf)
  const b=$('play')
  b.innerHTML=icon(on?'Pause':'Play');b.ariaLabel=on?'Pause':'Play';b.title=b.ariaLabel+' (Space)'
  if(on){
    if(clock>=LENGTH||firstStart)clock=0
    firstStart=false
    startTime=clock;timeOrigin=performance.now();raf=requestAnimationFrame(tick)
  }
  syncAudio()
}
function toggle(arr,value){const i=arr.indexOf(value);if(i===-1)arr.push(value);else arr.splice(i,1)}
function setZoom(z){
  zoom=clamp(z,1,5)
  $('rail').style.width=(zoom*100)+'%';range($('zoom'),zoom)
  $('view').scrollLeft=$('view').clientWidth*(zoom*clock/LENGTH-.5)
}
$('zoom').oninput=e=>setZoom(+e.target.value)
const scrub=e=>{const rect=$('rail').getBoundingClientRect();seek((e.clientX-rect.left)*LENGTH/rect.width)}
$('rail').onpointerdown=e=>{setPlay(false);dragging=true;$('rail').setPointerCapture(e.pointerId);scrub(e)}
$('rail').onpointermove=e=>{if(dragging)scrub(e)}
$('rail').onlostpointercapture=()=>dragging=false
$('film').onclick=()=>setPlay(!plays)
// The picture remains unobstructed until the viewer reaches for its controls.
let monitorTimer
const monitor=$('preview')
function showMonitorTools(){
  clearTimeout(monitorTimer)
  monitor.classList.add('tools-visible')
  monitorTimer=setTimeout(()=>{
    if(!monitor.querySelector('header:hover,footer:hover'))monitor.classList.remove('tools-visible')
  },1600)
}
monitor.addEventListener('pointermove',showMonitorTools)
monitor.addEventListener('pointerdown',showMonitorTools)
monitor.addEventListener('pointerleave',()=>monitor.classList.remove('tools-visible'))
function modal(title,body){
  setPlay(false)
  // Escape may queue the old dialog's close event after the next dialog opens.
  // Preserve the transform controls before replacing the dialog contents.
  if($('body').contains($('settings')))document.querySelector('.settings-home').append($('settings'))
  $('body').querySelectorAll('audio').forEach(el=>el.pause())
  $('modalTitle').textContent=title;$('body').innerHTML=body
  $('dialog').showModal();$('body').scrollTop=0
}
const dismiss=()=>$('dialog').close()
const btn=(act,label,primary=false)=>'<button class="btn '+(primary?'primary':'')+'" data-act="'+act+'">'+label+'</button>'
const choice=(act,sym,title,subtitle)=>'<button class="choice" data-act="'+act+'">'+icon(sym,20)+'<span>'+esc(title)+'<small>'+esc(subtitle)+'</small></span></button>'
function inspect(key){
  const s=getScene()
  modal(library[key],'<img alt="" src="'+(artwork[key].src||artwork[key].toDataURL())+'"><p>Used in these scenes</p><div class="row">'+project.scenes.map((scene,i)=>scene.art.includes(key)||key==='paper'?'<button data-seek="'+scene.start+'" class="btn">'+num(i+1)+' · '+esc(scene.name)+'</button>':'').join('')+'</div>')
}
function editScript(){
  modal('Voiceover script','<p>Adjust delivery and silence after each line. Rewritten lines appear as timed captions over the existing artwork.</p><form id="edit">'+project.scenes.map((s,i)=>'<div class="speech"><h3>'+num(i+1)+' · '+esc(s.name)+' &nbsp; <small>'+s.start.toFixed(2)+' – '+s.end.toFixed(2)+' s</small></h3><textarea required maxlength="180" aria-label="Spoken line '+(i+1)+'">'+esc(s.line)+'</textarea><label>Delivery<input required maxlength="44" value="'+esc(s.emotion)+'"></label><label>Pause after (s)<input type="number" required min="0" step=".01" max="'+(s.end-s.start-.3).toFixed(2)+'" value="'+s.rest+'"></label></div>').join('')+'<div class="row sticky"><button type="button" data-act="dismiss" class="btn">Cancel</button><button type="submit" class="btn primary">Save script</button></div></form>')
  $('edit').onsubmit=e=>{
    e.preventDefault()
    const fields=all('.speech')
    if(fields.some(row=>!row.querySelector('textarea').value.trim()))return
    const changed=fields.some((row,i)=>row.querySelector('textarea').value.trim()!==project.scenes[i].line)
    fields.forEach((row,i)=>{
      const [line,direction,rest]=row.querySelectorAll('textarea,input')
      Object.assign(project.scenes[i],{line:line.value.trim(),emotion:direction.value.trim(),rest:+rest.value})
    })
    if(changed)project.captions=true
    stillFrames.length=0
    save();refresh();dismiss()
  }
}
function voicePanel(){
  modal('Voice directions','<textarea id="voiceText" aria-label="Tagged script" rows="10" readonly>'+esc(voiceText(project.scenes))+'</textarea><div class="row">'+btn('copy','Copy script',true)+btn('script','Edit lines')+btn('add-voice','Add MP3')+'</div><pre>'+esc(directions(project.scenes))+'</pre>')
}
async function copyText(){
  try{await navigator.clipboard.writeText(voiceText(project.scenes));if($('voiceText'))$('voiceText').select();else notice('Voice script copied')}
  catch{voicePanel();$('voiceText').select()}
}
function download(data,name,mime='text/plain'){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function upload(kind){
  const field=document.createElement('input');field.type='file';field.accept=kind==='script'?'.txt':'.mp3,.wav,.m4a,.aac,.ogg'
  field.onchange=async()=>{
    const file=field.files[0];if(!file)return
    try{
      if(kind==='script'){
        pasteScript(await file.text());return
      }
      const data=await file.arrayBuffer()
      await loadAudio(kind,file.name,data)
      try{await persist(kind,{name:file.name,data})}catch{notice('Audio will only be available in this session')}
      dismiss();seek(0);buildTimeline()
      if(clips[kind].buffer.duration>LENGTH+.05)notice('Audio will end at '+LENGTH+' seconds.')
    }catch{modal('Import failed','<p>Check the file format and try a different file.</p>'+btn('import','Choose another file'))}
  }
  field.click()
}
function pasteScript(text=''){
  modal('Import script','<p>Paste one line per scene. Start a line with an optional [emotion]. This replaces matching voice lines and captions while keeping the artwork and timing.</p><textarea id="importText" rows="12" placeholder="[curious] Ready for takeoff?">'+esc(text)+'</textarea><div id="importWarning"></div><div class="row">'+btn('upload-script','Open .txt')+btn('map','Review lines',true)+'</div>')
}
function mapLines(){
  const lines=$('importText').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
  if(lines.length>original.length||!lines.length||lines.some(l=>l.length>224)){ $('importWarning').textContent='Use up to '+original.length+' lines with up to 180 spoken characters per line.';return}
  editScript()
  lines.forEach((line,i)=>{
    const [text,emotion]=all('.speech')[i].querySelectorAll('textarea,input')
    const tag=line.match(/^\[([^\]]+)\]/)
    if(tag)emotion.value=tag[1]
    text.value=line.replace(/^\[[^\]]+\]\s*/,'').replace(/\s*\[short pause\]$/i,'')
  })
}
function persist(k,value){
  return new Promise((resolve,reject)=>{
    const tx=audioDB.transaction('audio','readwrite'),store=tx.objectStore('audio')
    if(value)store.put(value,k);else store.delete(k)
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)
  })
}
async function loadAudio(k,name,data,timing=null){
  context??=new AudioContext({sampleRate:48000})
  const buffer=await context.decodeAudioData(data.slice(0))
  fillAudio(k,buffer,name,false,timing)
  if(isMuted(k)){toggle(project.muted,k);save()}
}
async function recover(){
  const result=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result)
    req.onerror=req.onblocked=()=>reject(req.error)
  })
  try{
    if(!window.indexedDB)return
    const req=indexedDB.open(stateKey,1)
    req.onupgradeneeded=()=>req.result.createObjectStore('audio')
    audioDB=await result(req)
    const store=audioDB.transaction('audio').objectStore('audio')
    const decoder=new OfflineAudioContext(2,1,48000)
    await Promise.all(audioKeys.map(async k=>{
      const file=await result(store.get(k))
      if(!file)return
      const buf=await decoder.decodeAudioData(file.data)
      fillAudio(k,buf,file.name,false,file.timing)
    }))
  }catch{notice('Some local recordings could not be restored. Check the mixer before export.')}
}
function adjust(){
  modal('Transform · '+getScene().name,'<div id="sliders"></div><div class="row">'+btn('reset','Reset motion')+btn('dismiss','Done',true)+'</div>')
  $('sliders').append($('settings'))
  $('dialog').addEventListener('close',()=>{
    if(!$('dialog').open)document.querySelector('.settings-home').append($('settings'))
  },{once:true})
}
function imports(){
  modal('Import media','<p>Add a voice track or change the words in this '+LENGTH+'-second project.</p>'+choice('paste','FileText','Script','Paste text or open a .txt file')+audioKeys.map((k,i)=>choice('add-'+k,tracks[i+3][2],tracks[i+3][1],clips[k]?'Replace '+clips[k].name:'Add an audio file')).join(''))
}
function exportsPanel(){
  modal('Export project',choice('video','Video','Video · MP4','1080 × 1920 · 30 fps · '+LENGTH+' seconds · '+(audioKeys.some(k=>gainOf(k)>0&&!clips[k].empty)?'Includes active audio':'Silent'))+choice('txt','FileText','Voice script','Tagged text for voice generation')+choice('timing','Timer','Voice direction','Line timing and silence windows')+choice('json','FileJson','Project data','Scene settings and script, without media files'))
}
function rename(){
  modal('Project name','<form id="rename"><input required maxlength="70" aria-label="Project name" value="'+esc(project.name)+'"><div class="row"><button class="btn primary" type="submit">Rename</button></div></form>')
  $('rename').onsubmit=e=>{e.preventDefault();project.name=e.target.elements[0].value.trim()||project.name;controls();save();dismiss()}
}
const menus={
  File:[['rename','Rename'],['demo','Showcase'],['import','Import'],['export','Export'],['help','Shortcuts']],
  Edit:[['script','Edit script'],['copy','Copy voiceover'],['reset','Reset motion'],['show','Show all layers']],
  View:[['focus','Focus stage','F'],['fullscreen','Fullscreen'],['cc','Toggle captions','C'],['fit','Fit timeline']],
  Help:[['help','Keyboard shortcuts'],['guide','Using the studio']],
  Speed:[.5,.75,1,1.25,1.5,2].map(v=>['rate-'+v,v+'×'])
}
menus.Studio=[...menus.File.slice(0,4),...menus.Edit,...menus.View,...menus.Help]
function popup(el){
  const m=$('menu'),r=el.getBoundingClientRect()
  m.innerHTML=menus[el.dataset.menu].map(([k,n,key])=>'<button data-act="'+k+'">'+n+'<kbd>'+(key||'')+'</kbd></button>').join('')
  m.hidden=false
  m.style.left=Math.min(innerWidth-m.offsetWidth-8,r.left)+'px'
  m.style.maxHeight=(innerHeight-16)+'px';m.style.overflowY='auto'
  m.style.top=Math.max(8,r.bottom+m.offsetHeight>innerHeight?r.top-m.offsetHeight-4:r.bottom+4)+'px'
}
function action(k){
  const s=getScene()
  const acts={
    mixReset:()=>{masterMuted=false;solo=null;for(const k of audioKeys){project.levels[k]=100;if(isMuted(k))toggle(project.muted,k)}soundList()},
    master:()=>{masterMuted=!masterMuted;updateMix()},adjust,
    demo:()=>showcase(!showcasing),play:()=>setPlay(!plays),start:()=>seek(0),end:()=>{setPlay(false);seek(LENGTH)},
    back:()=>{setPlay(false);seek((Math.round(clock*FPS)-1)/FPS)},forward:()=>{setPlay(false);seek((Math.round(clock*FPS)+1)/FPS)},
    prev:()=>seek(project.scenes[Math.max(0,idx-1)].start),next:()=>seek(project.scenes[(idx+1)%original.length].start),
    loop:()=>{loop=!loop;$('loop').classList.toggle('enabled',loop);$('loop').setAttribute('aria-pressed',loop)},
    more:()=>setZoom(zoom+.5),less:()=>setZoom(zoom-.5),fit:()=>setZoom(1),
    cc:()=>{project.captions=!project.captions;controls();save();draw(true);refreshPosters()},
    focus:()=>{document.body.classList.toggle('focus');showMonitorTools()},
    fullscreen:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Use F11 to enter fullscreen')}},
    search:()=>{const f=$('search');f.hidden=!f.hidden;f.value='';f.oninput();if(!f.hidden)f.focus()},
    show:()=>{s.hidden=[];layers(s);save();draw(true);refreshPosters()},
    reset:()=>{for(const [k] of params)s[k]=original[idx][k];s.ease=original[idx].ease;save();updateScene(idx);draw(true);refreshPosters()},
    colors:()=>{project.colors=[...palette];controls();save();draw(true);refreshPosters()},
    code:()=>modal('Scene.js · '+s.name,'<pre>'+esc(JSON.stringify(s,null,2))+'</pre>'),
    help:()=>modal('Keyboard shortcuts','<pre>Space        Play / Pause\n←  →         Step one frame\nShift ←  →   Change scene\nHome / End   Jump to start / end\nF            Focus stage\nC            Toggle captions\nEsc          Close</pre>'),
    guide:()=>modal('Using MatchCut Studio','<p>Click Showcase to play from the beginning as tracks fill in. Jump through the cut with the scene cards or scrub the timeline.</p><p>Choose a line to replay it. The thumbnail grid shows every asset. Click one for the scenes that use it.</p><p>Motion, Layers and Code stay visible together. The lime curve tracks easing. Each layer graph shows relative movement across the shot. Highlighted code follows the scene data, and F shows the current frame. Transform adjusts framing. Palette changes apply throughout.</p><p>In the mixer, S solos a track and M mutes it. Click a track name to replace the original recording. Audio plays from zero. Word highlights estimate the pace within each line.</p><p>Export MP4 in Chrome or Edge. Export includes audible tracks and the current motion settings. Changing the script changes captions. New illustrations and choreography require a new composition.</p>'),
    script:editScript,voice:voicePanel,copy:copyText,rename,dismiss,import:imports,export:exportsPanel,
    paste:()=>pasteScript(),map:mapLines,'upload-script':()=>upload('script'),video:()=>renderMP4(),
    txt:()=>download(voiceText(project.scenes),'Voice.txt'),
    timing:()=>download(directions(project.scenes),'Voice direction.txt'),
    json:()=>download(JSON.stringify(project,null,2),'MatchCut Studio.json','application/json')
  }
  if(acts[k])acts[k]()
  else if(k.startsWith('rate-')){rate=+k.slice(5);$('speed').textContent=rate+'×';seek(clock)}
  else if(k.startsWith('add-'))upload(k.slice(4))
  else if(k.startsWith('remove-'))resetChannel(k.slice(7))
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button'),menu=$('menu')
  const old=menu.hidden;menu.hidden=true
  if(!el||!ready)return
  const d=el.dataset,s=getScene()
  if(d.menu){if(old||menu.dataset.last!==d.menu)popup(el);menu.dataset.last=d.menu}
  else if(d.act)action(d.act)
  else if(d.seek!==undefined){dismiss();seek(+d.seek)}
  else if(d.key)inspect(d.key)
  else if(d.audio)trackDialog(d.audio)
  else if(d.solo){solo=solo===d.solo?null:d.solo;updateMix()}
  else if(d.layer){toggle(s.hidden,d.layer);layers(s);draw(true);save();refreshPosters()}
  else if(d.ease){s.ease=d.ease;curve(s);syntax(s);layers(s);draw(true);save();refreshPosters()}
  else if(d.track){
    toggle(project.muted,d.track)
    if(audioKeys.includes(d.track))updateMix()
    else{buildTimeline();save();refreshPosters();draw(true)}
  }
})
document.addEventListener('input',e=>{
  const d=e.target.dataset,s=getScene()
  if(d.level){
    const val=+e.target.value
    project.levels[d.level]=val
    range(e.target,val);e.target.nextElementSibling.textContent=decibels(val)
    updateMix();return
  }
  if(d.transform){s[d.transform]=+e.target.value;transformUI(s);syntax(s)
    $('dialog').addEventListener('close',updateLayerSignals,{once:true})
  }
  else if(d.color){project.colors[d.color]=e.target.value}
  else return
  save();draw(true);refreshPosters()
})
document.addEventListener('keydown',e=>{
  if(!ready||$('dialog').open)return
  if(e.key==='Escape'){$('menu').hidden=true;document.body.classList.remove('focus');return}
  if(e.target.matches('textarea,input:not([type=range])')||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.target.type==='range'&&e.key.startsWith('Arrow'))return
  const key=({' ':'play',Home:'start',End:'end',m:'master',ArrowLeft:e.shiftKey?'prev':'back',ArrowRight:e.shiftKey?'next':'forward',f:'focus',c:'cc'})[e.key]
  if(key){e.preventDefault();action(key)}
})
// Match the resized view to the current shot, including when paused.
const followLayout=new ResizeObserver(()=>{
  if(!ready)return
  const spokenLine=document.querySelector('.cue.current')
  if(spokenLine)keepVisible($('lines'),spokenLine,true)
  if(zoom>1)setZoom(zoom)
  if(!plays)draw(true)
})
followLayout.observe($('lines'))
window.studioReady=Promise.all([prepareArt(),prepareAudio().then(recover)]).then(()=>{
  $('duration').textContent=stamp(LENGTH,true)
  $('assetCount').textContent=Object.keys(library).length
  buildLibrary();refresh();ready=true;draw(true)
  // Prepare other shots in spare time so the first viewing is as smooth as a replay.
  const work=project.scenes.slice()
  const warm=()=>{
    const next=work.shift()
    if(next)layerSignals(next)
    if(work.length)requestIdleCallback(warm)
  }
  if(window.requestIdleCallback)requestIdleCallback(warm)
}).catch(err=>{notice('Could not load this project. Check your image and audio formats in a current desktop browser.');console.error(err)})
