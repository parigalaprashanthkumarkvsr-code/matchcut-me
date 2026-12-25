// Coordinates in the composition are always 1080 × 1920. All motion is a
// function of the scene clock, including every speck of paper and every wipe.
function drawFrame(surface,time,edit){
  const c=surface.getContext('2d',{alpha:false})
  const w=1080,h=1920,rad=Math.PI/180
  const [paper,red,ink,blue,gold]=edit.colors
  const muted=k=>edit.muted.includes(k)
  const i=indexAt(time,edit.scenes),s=edit.scenes[i]
  const local=time-s.start,bridge=Math.min(.44,(s.end-s.start)*.39)
  const wipe=i?easing('Smooth',local/bridge):1
  c.save();c.scale(surface.width/w,surface.height/h)
  c.imageSmoothingQuality=surface.width>600?'high':'medium'
  c.fillStyle=ink;c.fillRect(0,0,w,h)
  function move(x,y,angle,scale=1){
    c.save();c.translate(x,y);c.rotate(angle*rad);c.scale(scale,scale)
  }
  function circle(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function band(x,y,bw,bh,fill,r=0){
    c.fillStyle=fill;c.beginPath();c.roundRect(x-bw/2,y-bh/2,bw,bh,r);c.fill()
  }
  function sparkle(x,y,diameter,angle,col){
    move(x,y,angle,diameter)
    c.fillStyle=col;c.beginPath();c.moveTo(0,-1)
    for(let a=0;a<4;a++){c.quadraticCurveTo(.045,-.055,.77,0);c.rotate(Math.PI/2)}
    c.closePath();c.fill();c.restore()
  }
  function letters(text,x,y,font,width,col,tilt=0){
    if(!text)return
    move(x,y,tilt);c.font=font;c.textAlign='center';c.textBaseline='alphabetic'
    const m=c.measureText(text),z=Math.min(1,width/Math.max(1,m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight))
    c.scale(z,z);c.fillStyle=col
    c.fillText(text,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
    c.restore()
  }
  function paint(j){
    const a=edit.scenes[j],mode=a.layout
    const t=time-a.start,d=a.end-a.start,p=t/d
    const q=n=>easing(a.ease,(t+(j===0?.14:0)-n)/Math.min(.58,d*.46))
    const bob=Math.sin(t*3.5+j*2),sway=Math.cos(t*2.7+j)
    const active=k=>!muted(k)&&!a.hidden.includes(k)
    const details=active('details'),frame=mode==='card'||mode==='poster',flight=mode==='flight'
    const stamp=mode==='stamp',orbit=mode==='orbit',port=mode==='window',type=mode==='type'
    const photo=(key,x,y,width,maxH,angle,z=1,shadow=false)=>{
      if(!key||!active('art')||!active(key)||z<=0)return
      const pic=artwork[key],ratio=Math.min(width/pic.width,maxH/pic.height)
      const pw=pic.width*ratio,ph=pic.height*ratio
      move(x,y,angle,z)
      if(shadow){
        const px=surface.width/w
        c.shadowColor='#0f142457';c.shadowBlur=28*px;c.shadowOffsetY=24*px;c.shadowOffsetX=-10*px
      }
      c.drawImage(pic,-pw/2,-ph/2,pw,ph);c.restore()
    }
    c.save()
    c.fillStyle=ink;c.fillRect(0,0,w,h)
    if(active('art')&&active(a.background)){
      const bg=artwork[a.background]
      const z=Math.max(w/bg.width,h/bg.height)*(1.1+.05*p)
      move(540+22*sway,960+17*bob,0,z)
      c.drawImage(bg,-bg.width/2,-bg.height/2,bg.width,bg.height);c.restore()
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,ink+'63');g.addColorStop(.58,ink+'00');g.addColorStop(1,ink+'24')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
    move(540+a.x,960+a.y,a.rotation,a.scale/100);c.translate(-540,-960);c.globalAlpha=a.opacity/100
    const landing=q(.015),settle=q(.085),lead=q(0)
    const cx=540+(flight?385*(p-.5):32*sway)
    const cy=(port?613:flight?1120:orbit?1100:stamp?1155:1128)+bob*29+(flight?198*(.5-p):0)
    const turn=flight?-7+bob*6:stamp?14-13*p:orbit?9*sway:frame?6*sway:-9+6*bob
    const angle=mode==='card'?-5+p*4:mode==='poster'?3-5*p:flight?-7+3*p:stamp?-4:0
    if(frame&&details){
      move(540,956+(1-landing)*940,angle,.91+.04*p)
      c.shadowColor='#09172d6b';c.shadowBlur=surface.width*.05;c.shadowOffsetY=surface.width*.035
      band(0,0,1000,1570,paper,4);c.shadowColor='transparent'
      if(mode==='poster'){
        band(0,155,920,880,blue)
        circle(10,163,321+10*bob,gold)
      }else{
        band(0,0,946,1516,ink);band(0,0,937,1506,paper)
        move(0,-773,3);band(0,0,305,84,gold+'cb');c.restore()
      }
      c.restore()
    }
    if(details&&(port||orbit||stamp||type)){
      move(cx,port?cy:type?938:cy,43*p,Math.max(.01,landing))
      if(stamp){
        c.fillStyle=red;c.beginPath()
        for(let n=0;n<48;n++){
          const r=n%2?421:485
          c.lineTo(r*Math.cos(n*Math.PI/24),r*Math.sin(n*Math.PI/24))
        }
        c.closePath();c.fill()
      }else if(type){
        circle(0,0,491,red)
      }else{
        circle(0,0,port?470:408,paper)
        circle(0,0,port?445:393,port?blue:gold)
        c.strokeStyle=port?gold:ink;c.lineWidth=5;c.setLineDash([10,24])
        c.beginPath();c.arc(0,0,port?414:368,0,Math.PI*2);c.stroke()
      }
      c.restore()
    }
    if(flight&&details){
      move(cx,cy,0)
      c.strokeStyle=paper;c.lineWidth=10;c.lineCap='round';c.setLineDash([22,29]);c.lineDashOffset=-285*t
      c.beginPath();c.moveTo(-125,60);c.bezierCurveTo(-850,680,-160,-555,-1020,108);c.stroke()
      c.restore()
    }
    const props=a.art.slice(a.hero?1:0,-1)
    function support(k,b){
      const phase=b*1.57+2.58+p*1.17
      const side=b%2?1:-1
      const z=.14+.86*Math.max(0,q(Math.min(.26,.065+b*.05)))
      const x=orbit?540+Math.cos(phase)*404:540+side*(420+47*Math.sin(t*2.4+b))
      const y=orbit?cy+Math.sin(phase)*414:(port?606:1010)+[357,-243,-275,378][b]+side*(p-.5)*260
      const span=flight?(b===1?326:480):orbit?274:frame?248:338
      photo(k,x+side*(1-z)*400,y+(flight&&b===1?70:0),span,span,side*(18*p-8)+sway*7,z,true)
    }
    props.forEach((k,b)=>{if(b%2)support(k,b)})
    if(active('type')){
      const title=a.title.toUpperCase()
      const lines=title.split('\n')
      if(lines.length===1&&title.length>10&&title.includes(' ')){
        const parts=title.split(' ')
        const cut=parts.map((_,b)=>parts.slice(0,b).join(' ').length)
          .reduce((n,v)=>v&&Math.abs(v-title.length/2)<Math.abs(n-title.length/2)?v:n,0)
        if(cut)lines.splice(0,1,title.slice(0,cut),title.slice(cut+1))
      }
      const two=lines.length>1
      const ty=port?1398:type?920:frame?478:stamp?407:468
      const size=(type?356:frame?228:297)/(two?1.52:1)
      const main=frame&&details?ink:paper
      move(540,ty+155*(1-lead),angle+(1-lead)*11,.88+.09*lead+.055*p)
      if(a.kicker){
        const upper=frame?-164:two?-243:stamp?-227:-209
        letters(a.kicker,0,upper,'italic '+(frame?'117':'155')+'px Serif',795,frame&&details?red:gold,-3)
      }
      for(let line=0;line<Math.min(2,lines.length);line++){
        const text=lines[line]
        const yy=(two?(line-.5)*.98*size:0)+(line?1-settle:1-lead)*60
        const font=size+'px Anton'
        letters(text,3,yy+9,font,frame?818:948,frame&&details?red+'6f':ink+'60')
        letters(text,0,yy,font,frame?818:948,main)
      }
      if(details&&!frame&&!port&&!type){
        move(79, two?211:176,-2,1)
        c.strokeStyle=red;c.lineWidth=16;c.lineCap='round'
        c.beginPath();c.moveTo(-383,8);c.quadraticCurveTo(-210,-25,-383+710*clamp(settle),-4);c.stroke()
        c.restore()
      }
      c.restore()
    }
    if(a.hero){
      const z=stamp?1+(1-landing)*1.45:.57+.43*settle+.06*p
      const x=flight?cx-(1-landing)*970:cx
      const y=cy+(type?410:0)+(1-settle)*(flight?100:stamp?-120:575)
      photo(a.hero,x,y,type?431:frame?812:flight?1020:orbit?737:942,type?394:stamp?801:frame?778:824,turn-22*(1-landing),z,true)
    }
    props.forEach((k,b)=>{if(!(b%2))support(k,b)})
    if(details){
      for(let b=0;b<4;b++){
        const x=[159,882,974,122][b],y=[812,1497,759,1407][b]+bob*(b+1)*9
        sparkle(x,y,(36+17*Math.cos(t*6+b*4))*clamp(settle),t*36+44*b,b%2?gold:frame?red:paper)
      }
    }
    if(active('type')&&a.note){
      move(540,1631+18*sway,2*sway,Math.max(.01,q(Math.min(.27,d*.2))))
      const msg=a.note.toUpperCase()
      c.font='700 42px Mono'
      const span=Math.min(908,c.measureText(msg).width+105)
      band(0,0,span,93,frame?ink:gold,6)
      letters(msg,0,0,c.font,span-48,frame?paper:ink)
      c.restore()
    }
    c.restore()
    if(active('paper')){
      const step=Math.floor(time*12)
      c.save();c.globalAlpha=.079;c.translate(-((step*73)%255),-((step*131)%255))
      c.fillStyle=c.createPattern(artwork.paper,'repeat');c.fillRect(0,0,1510,2250);c.restore()
    }
    if((edit.captions||a.line!==original[j].line)&&active('type')){
      const words=a.line.split(/\s+/),now=cursorWord(a,time)
      const message=words.slice(5*Math.floor(now/5),5*Math.floor(now/5)+5).join(' ')
      c.font='750 53px Public'
      const width=Math.min(971,c.measureText(message).width+79)
      band(540,1770,width,97,'#0e1219e6',20)
      letters(message,540,1770,c.font,width-56,paper)
    }
    c.restore()
  }
  if(wipe<1){
    paint(i-1)
    c.save()
    const edge=(1-wipe)
    if(s.transition==='iris'){
      const r=1160*wipe
      circle(540,960,r+28*Math.sin(wipe*Math.PI),gold)
      c.beginPath();c.arc(540,960,r,0,Math.PI*2);c.clip()
    }else if(s.transition==='flash'){
      if(wipe>.5)paint(i)
      c.globalAlpha=Math.sin(wipe*Math.PI);c.fillStyle=paper;c.fillRect(0,0,w,h)
      c.restore();c.restore();return
    }else if(s.transition==='paper'){
      const y=2220*edge-131
      c.beginPath();c.moveTo(0,h+201)
      for(let n=0;n<=54;n++)c.lineTo(n*20,y+n*4+Math.sin(38*n)*9)
      c.lineTo(w,h+201);c.closePath();c.lineWidth=42;c.strokeStyle=paper;c.stroke();c.clip()
      c.translate(0,165*edge)
    }else if(s.transition==='rise')c.translate(0,h*edge)
    else if(s.transition==='pan')c.translate(-w*edge,0)
    else c.translate(w*edge,0)
    paint(i);c.restore()
  }else paint(i)
  c.restore()
}
