// Console view. All frames, meters and thumbnails derive from the project clock.
const trackNames={voice:'Voiceover',sfx:'Sound FX',music:'Music'}
const stemNames={voice:'Narration',sfx:'Effects',music:'Music'}
const shotTimes=original.map(s=>mix(s.start,s.end,.52))
const scenesShort=original.map(s=>s.name)
const defaults={},stillFrames=[]
let masterMuted=false,solo=null,firstStart=true,stageUpdate
const decibels=x=>x?Math.round(200*Math.log10(x/100))/10+' dB':'−∞ dB'
function audible(k){return !masterMuted&&!isMuted(k)&&(!solo||solo===k)}
function gainOf(k){return audible(k)?(project.levels[k]??100)/100:0}
function snapshot(id){
  if(!stillFrames[id]){
    const cv=makeCanvas(288,512)
    drawFrame(cv,shotTimes[id],project)
    stillFrames[id]=cv
  }
  return stillFrames[id]
}
function previews(){
  const drawCard=(id,i)=>{
    const button=$(id),cv=button.querySelector('canvas')
    cv.getContext('2d').drawImage(snapshot(i),0,0)
    button.title=project.scenes[i].name
  }
  drawCard('prevCard',(idx+original.length-1)%original.length)
  drawCard('nextCard',(idx+1)%original.length)
  $('motionName').textContent=getScene().motion
  $('ambient').style.backgroundColor=['#2475c8','#2c7150','#356144','#5bb5ed','#c1db13','#176abf','#f85620','#257548','#4894e5'][idx%9]
}
function refreshPosters(){
  clearTimeout(stageUpdate)
  stageUpdate=setTimeout(()=>{
    stillFrames.length=0
    previews()
    for(const cv of all('[data-shot]'))paintThumbnail(cv)
  },65)
}
function paintThumbnail(cv){
  const ctx=cv.getContext('2d')
  const from=snapshot(+cv.dataset.shot)
  ctx.drawImage(from,0,0,288,512,0,0,cv.width,cv.height)
}
function fillAudio(key,buffer,name,builtin,timing=null){
  // Sample the rendered audio at 30 Hz. The same frames drive showcase recording.
  const data=buffer.getChannelData(0),len=Math.ceil(LENGTH*FPS),stride=buffer.sampleRate/FPS
  const peak=new Float32Array(len),bands=new Float32Array(len*28)
  let amp=0
  for(let j=0;j<len;j++){
    let max=0
    for(let i=Math.floor(j*stride);i<Math.min(data.length,(j+1)*stride);i+=2)max=Math.max(max,Math.abs(data[i]))
    amp=Math.max(max,amp*.76);peak[j]=amp
    // Short-window Goertzel analysis, logarithmic bands.
    const base=Math.floor(j*stride)
    for(let b=0;b<28;b++){
      const coeff=2*Math.cos(2*Math.PI*75*(138**(b/27))/buffer.sampleRate)
      let prev=0,prev2=0
      for(let h=0;h<1024&&base+h<data.length;h++){
        const cur=coeff*prev-prev2+data[base+h]
        prev2=prev;prev=cur
      }
      bands[j*28+b]=Math.sqrt(Math.max(0,prev*prev+prev2*prev2-coeff*prev*prev2))/512
    }
  }
  clips[key]={buffer,name,peak,bands,builtin,timing}
  if(builtin)defaults[key]=clips[key]
}
async function prepareAudio(){
  const offline=new OfflineAudioContext(2,1,48000)
  await Promise.all(audioKeys.map(async k=>{
    if(!story.audio[k]){
      const fx=k==='sfx'&&story.effects
      const silent=offline.createBuffer(1,Math.round(48000*LENGTH),48000)
      if(fx)makeEffects(silent)
      fillAudio(k,silent,fx?'Paper, air and clicks':'Empty track',true)
      clips[k].empty=!fx
      return
    }
    const bin=atob(story.audio[k].split(',')[1])
    const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0))
    const buf=await offline.decodeAudioData(bytes.buffer)
    fillAudio(k,buf,stemNames[k],true)
  }))
}
function meterFrame(f){
  f=clamp(f,0,Math.ceil(LENGTH*FPS)-1)
  const ctx=$('spectrum').getContext('2d')
  ctx.clearRect(0,0,264,56)
  const sum=new Float32Array(28)
  for(const key of audioKeys){
    const clip=clips[key]
    if(!clip)continue
    const vol=gainOf(key)
    const m=$('vu-'+key)
    if(m){
      const amplitude=Math.max(0,1+Math.log10(Math.max(.001,vol*clip.peak[f]))*.48)
      m.style.setProperty('--peak',Math.round(amplitude*100)+'%')
    }
    for(let b=0;b<28;b++)sum[b]+=vol*clip.bands[f*28+b]
  }
  for(let b=0;b<28;b++){
    const h=3+49*clamp((20*Math.log10(sum[b]+.0001)+68)/51)
    ctx.fillStyle=masterMuted?'#60636c':b<12?'#83e2c2':b<21?'#c9ff5b':'#e4ff95'
    ctx.beginPath();ctx.roundRect(3+b*9.3,(56-h)/2,5.6,h,3);ctx.fill()
  }
}
function soundList(){
  $('sound').innerHTML=audioKeys.map(k=>{
    const [,name,sym,col]=tracks.find(t=>k===t[0])
    const val=project.levels[k]
    return '<div class="channel" style="--col:'+col+'" data-channel="'+k+'">'+
      '<button class="channel-title" data-audio="'+k+'" title="Inspect or replace '+esc(clips[k].name)+'">'+icon(sym,15,col)+name+'</button>'+
      '<div class="vu" id="vu-'+k+'"><i></i></div>'+
      '<button class="audition" data-solo="'+k+'" title="Solo '+name+'" aria-label="Solo '+name+'">S</button>'+
      '<button class="cut" data-track="'+k+'" title="Mute '+name+'" aria-label="Mute '+name+'">M</button>'+
      '<div class="fader"><input type="range" min="0" max="120" step="1" data-level="'+k+'" aria-label="'+name+' gain"><output>'+decibels(val)+'</output></div></div>'
  }).join('')
  for(const r of all('[data-level]'))range(r,project.levels[r.dataset.level])
  updateMix()
}
function updateMix(){
  for(const k of audioKeys){
    const channel=document.querySelector('[data-channel='+k+']')
    if(!channel)continue
    channel.classList.toggle('quiet',!audible(k))
    channel.querySelector('.cut').setAttribute('aria-pressed',isMuted(k))
    channel.querySelector('.audition').setAttribute('aria-pressed',solo===k)
    const track=document.querySelector('#keys [data-track='+k+']')
    track?.classList.toggle('dim',!audible(k))
    if(track)track.lastElementChild.outerHTML=icon(audible(k)?'Volume2':'VolumeX')
    document.querySelector('.lane[data-lane='+k+']')?.classList.toggle('dim',!audible(k))
    if(sounds[k]?.control)sounds[k].control.gain.setTargetAtTime(gainOf(k),context.currentTime,.008)
  }
  $('master').innerHTML=icon(masterMuted?'VolumeX':'Volume2')
  $('master').classList.toggle('enabled',masterMuted)
  $('master').ariaLabel=masterMuted?'Unmute all':'Mute all'
  meterFrame(Math.floor(clock*FPS))
  save()
}
function waveStrip(k,col){
  const ch=clips[k].buffer.getChannelData(0),n=640,step=clips[k].buffer.sampleRate*LENGTH/n
  const bars=[]
  for(let i=0;i<n;i++){
    let a=0
    for(let p=Math.floor(i*step);p<(i+1)*step&&p<ch.length;p+=3)a=Math.max(a,Math.abs(ch[p]))
    const h=clamp((a*(k==='voice'?1.52:k==='sfx'?4:3.75))**.65,.022,1)*12
    bars.push('M'+(3*i+1)+' '+(14-h).toFixed(1)+'v'+(2*h).toFixed(1))
  }
  return '<svg class="wave" viewBox="0 0 1920 28" preserveAspectRatio="none"><path d="'+bars.join('')+'" stroke="'+col+'" stroke-width="1.82" stroke-linecap="round"/></svg>'
}
function buildTimeline(){
  const rows=tracks.filter(([k])=>k!=='scenes')
  $('keys').innerHTML=rows.map(([k,name,sym,col],i)=>'<button data-track="'+k+'" class="'+(isMuted(k)?'dim':'')+'" title="Toggle '+name+'" style="--col:'+col+'">'+icon(sym)+name+icon(i>=3?'Volume2':isMuted(k)?'EyeOff':'Eye')+'</button>').join('')
  $('ticks').innerHTML=Array.from({length:11},(_,j)=>'<span style="left:'+j*10+'%">'+Number((j*LENGTH/10).toFixed(1))+'s</span>').join('')
  const segment=(k,s,id)=>{
    let inside=''
    if(k==='art')inside='<canvas width="90" height="160" data-shot="'+id+'"></canvas><span><small>'+num(id+1)+'</small>'+esc(scenesShort[id])+'</span>'
    if(k==='type')inside=icon('Type',12)+'<span>'+esc(s.title)+'</span>'
    if(k==='details')inside='<i></i><span>'+esc(s.motion)+'</span><i></i>'
    return '<div data-scene="'+id+'" class="clip '+(id===idx?'on':'')+'" title="'+esc(s.name)+' · '+s.start.toFixed(2)+'s" style="left:'+s.start*100/LENGTH+'%;width:calc('+(s.end-s.start)*100/LENGTH+'% - 3px)">'+inside+'</div>'
  }
  $('lanes').innerHTML=rows.map(([k,name,sym,col],i)=>{
    const contents=i<3?project.scenes.map((s,j)=>segment(k,s,j)).join(''):waveStrip(k,col)
    return '<div class="lane '+(isMuted(k)?'dim':'')+'" data-lane="'+k+'" title="'+name+'" style="--col:'+col+'">'+contents+'</div>'
  }).join('')
  all('[data-shot]').forEach(paintThumbnail)
  soundList()
}
function resetChannel(key){
  clips[key]=defaults[key];project.levels[key]=100
  if(isMuted(key))toggle(project.muted,key)
  persist(key,null).catch(()=>notice('Session change only'))
  buildTimeline();dismiss();seek(0)
}
function trackDialog(k){
  const clip=clips[k]
  let notes=''
  if(k==='voice')notes=choice('voice','FileText','Voice directions','Inspect the tagged script and the selected performance')
  modal(trackNames[k],'<p>'+esc(clip.name)+(clip.empty?'':' · '+clip.buffer.duration.toFixed(2)+' s')+'</p>'+choice('add-'+k,'FileAudio','Choose audio','MP3, WAV or M4A, starting at zero')+(!clip.builtin?btn('remove-'+k,'Restore original'):notes))
}
