// Inspect the same transforms used by the composition on an independent canvas.
// Each plot is relative to its own peak movement in this shot, not an audio meter.
const motionSamples=new WeakMap()
function layerSignals(s) {
  const stamp=JSON.stringify([s.ease,s.line,s.x,s.y,s.rotation,s.scale,s.opacity,project.captions])
  const cached=motionSamples.get(s)
  if(cached?.stamp===stamp)return cached.signals
  const cv=makeCanvas(9,16),c=cv.getContext('2d',{alpha:false})
  const keys=new Map(Object.entries(artwork).map(([name,img])=>[img,name]))
  const signals=Object.fromEntries(['type',...s.art,'details','paper'].map(k=>[k,[]]))
  const scene={...project,muted:[],scenes:project.scenes.map(x=>x===s?{...x,hidden:[]}:x)}
  let current,last={}
  function sample(name,w=70,h=70){
    if(!signals[name]||!c.globalAlpha)return
    const m=c.getTransform()
    const vector=[m.e,m.f,m.a*w/2,m.b*w/2,m.c*h/2,m.d*h/2,c.globalAlpha]
    ;(current[name]??=[]).push(vector)
  }
  c.drawImage=(img,...args)=>sample(keys.get(img),args.at(-2),args.at(-1))
  c.fillText=text=>sample('type',c.measureText(text).width,160)
  c.fillRect=(x,y,w,h)=>{if(w===1510)sample('paper',w,h)}
  c.fill=c.stroke=()=>sample('details')
  const n=48
  for(let j=0;j<=n;j++){
    current={}
    drawFrame(cv,mix(s.start,s.end-.0001,j/n),scene)
    for(const [name,levels] of Object.entries(signals)){
      const poses=current[name]||[],prev=last[name]||[]
      let movement=0
      for(const [i,v] of poses.entries()){
        if(!prev[i])continue
        let delta=0
        for(let k=0;k<v.length;k++)delta+=(v[k]-prev[i][k])**2
        movement+=Math.sqrt(delta)
      }
      levels.push(Math.log1p(60*movement/Math.max(1,poses.length)+Math.abs(poses.length-prev.length)))
    }
    last=current
  }
  for(const [name,v] of Object.entries(signals)){
    v[0]=v[1]
    const peak=Math.max(.08,...v)
    signals[name]=v.map((f,i)=>(2*f+(v[i-1]??f)+(v[i+1]??f))/(4*peak))
  }
  motionSamples.set(s,{stamp,signals})
  return signals
}

function traceMarkup(levels){
  const d=levels.map((a,i)=>(i?'L':'M')+(i*100/(levels.length-1)).toFixed(1)+' '+(16-14*a).toFixed(2)).join('')
  const chart='<svg aria-hidden="true" viewBox="0 0 100 18" preserveAspectRatio="none"><path class="trace-wash" d="'+d+'V18H0Z"/><path class="trace-line" d="'+d+'"/></svg>'
  return '<span class="activity" aria-hidden="true"><span class="track">'+chart+'</span><span class="played">'+chart+'</span></span>'
}

const layerTints=['#f4bc6e','#82beff','#a699ff','#62d7b2','#f18b91','#f4c477','#95d6fb','#de9fea','#97d688']
let liveRows=[],codeCursor=-1,layerCursor=-1
function layers(s){
  const list=[['type',s.title,icon('Type',16,'#fbc380')],...s.art.map(k=>[k,library[k],'<img src="'+thumb(k)+'" alt="">']),['details','Accents',icon('Sparkles',16,'#83bbff')],['paper','Film grain',icon('Layers',16,'#bba0ff')]]
  const signals=layerSignals(s)
  $('layerCount').textContent=list.length
  $('layerList').innerHTML=list.map(([k,name,img],i)=>{
    const hidden=s.hidden.includes(k)
    return '<button class="layer '+(hidden?'hidden':'')+'" data-layer="'+k+'" style="--tint:'+layerTints[i%layerTints.length]+'" aria-pressed="'+!hidden+'" title="Toggle '+esc(name)+'">'+img+'<span class="layer-name">'+esc(name)+'</span>'+traceMarkup(signals[k])+icon(hidden?'EyeOff':'Eye')+'</button>'
  }).join('')
  liveRows=all('.layer').map(row=>({row,plot:row.querySelector('.activity'),levels:signals[row.dataset.layer]}))
  layerCursor=-1
  for(const tile of all('.tile')){
    tile.classList.toggle('used',[...s.art,'paper'].includes(tile.dataset.key))
    tile.classList.toggle('selected',tile.dataset.key===s.art[0])
  }
}

function syntax(s){
  const rows=['<i>const</i> <u>scene'+num(idx+1)+'</u> = {']
  const val=x=>typeof x==='number'?'<em>'+Number(x.toFixed(3))+'</em>':'<mark>"'+esc(x)+'"</mark>'
  const field=(name,v)=>'  <u>'+name+'</u>: '+val(v)+','
  rows.push(field('start',s.start),field('end',s.end),field('title',s.title),'  <u>art</u>: [')
  for(const k of s.art)rows.push('    '+val(k)+',')
  rows.push('  ],',field('motion',s.motion),field('ease',s.ease),field('sound',s.sound),field('scale',s.scale),field('rotation',s.rotation),field('opacity',s.opacity),'}')
  $('source').innerHTML=rows.map((r,i)=>'<div class="code-line"><b>'+num(i+1)+'</b>'+r+'</div>').join('')
  codeCursor=-1
}

function followInspector(s,p,f){
  $('frameNumber').textContent=String(Math.min(FPS*LENGTH-1,f)).padStart(3,'0')
  const source=$('source'),stack=$('layerList')
  const line=Math.min(source.children.length-2,1+Math.floor(p*(source.children.length-2)))
  if(line!==codeCursor){
    source.children[codeCursor]?.classList.remove('active')
    source.children[line].classList.add('active')
    codeCursor=line
  }
  // Keep the focused declaration and its layer together as the playhead moves.
  const n=clamp(line-4,0,s.art.length+2)
  if(n!==layerCursor){
    liveRows[layerCursor]?.row.classList.remove('hot')
    const current=liveRows[n].row
    current.classList.add('hot')
    source.style.setProperty('--tint',current.style.getPropertyValue('--tint'))
    layerCursor=n
    for(const tile of all('.tile.selected'))tile.classList.remove('selected')
    document.querySelector('.tile[data-key="'+liveRows[n].row.dataset.layer+'"]')?.classList.add('selected')
  }
  const row=liveRows[0].row
  // The scroll position is a function of the shot time. Manual scroll is free on pause.
  if(plays||!stack.matches(':hover')){
    const y=clamp(p*(source.children.length-2)-3,0,liveRows.length-1)
    stack.scrollTop=(y+.5)*row.getBoundingClientRect().height-stack.clientHeight*.5
  }
  if(plays||!source.matches(':hover')){
    const step=source.children[0].getBoundingClientRect().height
    source.scrollTop=(p*(source.children.length-2)+1.5)*step-source.clientHeight*.5+4
  }
  stack.style.setProperty('--progress',(100*p).toFixed(2)+'%')
  for(const {levels,plot} of liveRows){
    const sample=p*(levels.length-1),a=Math.floor(sample)
    const v=mix(levels[a],levels[a+1]??levels[a],sample-a)
    plot.style.setProperty('--level',(16-14*v).toFixed(2)+'px')
  }
  $('sweep').setAttribute('width',10+p*200)
  document.querySelector('.cue.current')?.style.setProperty('--cue',p.toFixed(4))
}
