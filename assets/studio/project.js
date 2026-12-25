// The generated story is immutable. Each open studio works on a separate edit.
const FPS=30, TOTAL=story.frames, LENGTH=TOTAL/FPS
const original=story.scenes, palette=story.colors, library={...story.library,paper:'Film grain'}
const makeProject=()=>({name:story.name,scenes:structuredClone(original),colors:[...palette],
  muted:[],levels:{voice:100,music:100,sfx:100},captions:story.captions})
const indexAt=(t,scenes)=>Math.max(0,scenes.findLastIndex(s=>t>=s.start))
const num=n=>String(n).padStart(2,'0')
function stamp(t,frames=false){
  const n=Math.floor(t*FPS+.00001)
  return num(Math.floor(n/(60*FPS)))+':'+num(Math.floor(n/FPS)%60)+(frames?':'+num(n%FPS):'')
}
const voiceText=scenes=>scenes.map(s=>'['+s.emotion+'] '+s.line+(s.rest>=.26?' [short pause]':'')).join('\n')
const directions=scenes=>scenes.map(s=>s.start.toFixed(2)+'–'+(s.end-s.rest).toFixed(2)+' s   ['+s.emotion+'] '+s.line+'\n'+(s.end-s.rest).toFixed(2)+'–'+s.end.toFixed(2)+' s   Silence ('+s.rest.toFixed(2)+' s)').join('\n\n')
const mix=(a,b,k)=>a+(b-a)*k
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
function easing(mode,p){
  p=clamp(p)
  if(mode==='Linear')return p
  if(mode==='Expo')return p===1?1:1-2**(-9*p)
  if(mode==='Smooth')return p*p*(3-2*p)
  return 1+2.8*(p-1)**3+1.8*(p-1)**2
}
function cursorWord(s,t){
  const words=s.line.trim().split(/\s+/)
  const weights=words.map(w=>2+Math.sqrt(w.length)*2+(/[,.!?]$/.test(w)?2:0))
  let position=clamp((t-s.start)/Math.max(.05,s.end-s.start-s.rest))*weights.reduce((a,b)=>a+b)
  for(let i=0;i<weights.length;i++)if((position-=weights[i])<0)return i
  return words.length-1
}
function makeCanvas(width,height){
  const cv=document.createElement('canvas')
  cv.width=width;cv.height=height
  return cv
}
const artwork={}
async function prepareArt(){
  const cuts={
    letter:[0,60,418,330],mailbox:[437,0,350,417],plane:[808,46,446,348],
    typewriter:[0,438,414,376],glider:[420,448,409,360],stamp:[865,420,351,396],
    butterfly:[0,854,419,364],cloud:[420,864,415,329],seal:[842,838,406,402],
    sky:[0,0,625,1254],desk:[629,0,625,1254]
  }
  await Promise.all(Object.entries(story.images).map(async ([key,url])=>{
    const img=new Image();img.src=url;await img.decode()
    if(!key.startsWith('$')){artwork[key]=img;return}
    for(const [k,[x,y,w,h]] of Object.entries(cuts)){
      if(!(k in library)||(['sky','desk'].includes(k)!==(key==='$scenery')))continue
      const cv=makeCanvas(w,h)
      cv.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h)
      artwork[k]=cv
    }
  }))
  for(const [key,shapes] of Object.entries(story.vectors)){
    const cv=makeCanvas(1000,1000),g=cv.getContext('2d')
    for(const [color,path] of shapes){
      g.fillStyle=color;g.fill(new Path2D(path))
    }
    artwork[key]=cv
  }
  const grain=makeCanvas(256,256),c=grain.getContext('2d'),pixels=c.createImageData(256,256)
  let seed=7
  for(let i=0;i<pixels.data.length;i+=4){
    seed=16807*seed%2147483647
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=seed%256
    pixels.data[i+3]=255
  }
  c.putImageData(pixels,0,0);artwork.paper=grain
  await Promise.all(['160px Anton','italic 120px Serif','700 60px Public','600 24px Mono'].map(f=>document.fonts.load(f)))
}
// Seeded, non-musical foley. A soft paper sweep anticipates each cut, then
// a short filtered impact follows the landing of the new object.
function makeEffects(buffer){
  const data=buffer.getChannelData(0),rate=buffer.sampleRate
  let seed=121
  for(const [i,s] of original.entries()){
    const impact=s.layout==='stamp'||s.transition==='flash'
    const span=Math.min(s.layout==='flight'?.53:impact?.19:.32,(s.end-s.start)*.36)
    const brush=s.transition==='paper'?.68:s.layout==='flight'?.55:impact?.19:.32
    let low=0,air=0
    for(let n=0;n<rate*(span+.4);n++){
      const at=Math.round((s.start-(i?.065:0))*rate)+n
      if(at<0||at>=data.length)continue
      const t=n/rate, u=t-span*.9
      const noise=(seed=16807*seed%2147483647)/1073741824-1
      low+=.072*(noise-low);air+=.32*(noise-air)
      const sweep=Math.sin(Math.PI*clamp(t/span))**2
      const paper=(low+.13*air)*sweep*(.33+.1*Math.sin(115*t))
      const hit=u<0?0:Math.exp(-u*27)*(.25*Math.sin(6.283*u*(92+93*Math.exp(-u*63)))+.11*air)
      const tick=Math.exp(-Math.abs(u-.08)*195)*(noise-low)*.092
      data[at]+=brush*paper+hit*(impact?1.2:.52)+tick*(!i||s.layout==='window'?1.35:.37)
    }
  }
}
