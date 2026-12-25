// A short virtual shutter reduces strobing on the fast pans. Still frames stay sharp.
const shutterRanges=original.slice(1).map(s=>[s.start,s.start+.44,3])
function shutterFrame(target,buffer,time,settings){
  const count=shutterRanges.find(([a,b])=>time>=a&&time<b)?.[2]||1
  if(count===1){drawFrame(target,time,settings);return}
  const c=target.getContext('2d',{alpha:false})
  for(let i=0;i<count;i++){
    const u=i/(count-1)-.5
    const t=clamp(time+u*(count>3?.42:.29)/FPS,0,LENGTH)
    drawFrame(buffer,t,settings)
    c.globalAlpha=1/(i+1);c.drawImage(buffer,0,0)
  }
  c.globalAlpha=1
}
// Encode from the same fixed clock as the player. No network or screen capture.
async function renderMP4(){
  const settings=structuredClone(project)
  const active=Object.keys(clips).filter(k=>gainOf(k)>0&&!clips[k].empty)
  const volumes=Object.fromEntries(active.map(k=>[k,gainOf(k)]))
  modal('Exporting MP4','<p id="status">Preparing frames…</p><progress max="'+TOTAL+'" value="0" id="progress"></progress><div class="row">'+btn('dismiss','Cancel')+'</div>')
  const status=$('status'),progress=$('progress'),width=1080,height=1920
  const cv=makeCanvas(width,height),buffer=makeCanvas(width,height)
  let failure,video,audio
  const error=e=>failure=e
  try{
    if(!window.VideoEncoder)throw Error('This browser does not support video encoding. Open your HTML file in Chrome or Edge.')
    const cfg={codec:'avc1.640028',width,height,bitrate:15000000,framerate:FPS,latencyMode:'quality',hardwareAcceleration:'prefer-software'}
    if(!(await VideoEncoder.isConfigSupported(cfg)).supported)cfg.hardwareAcceleration='no-preference'
    if(!(await VideoEncoder.isConfigSupported(cfg)).supported)throw Error('H.264 video encoding is unavailable in this browser.')
    const options={target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width,height,frameRate:FPS},fastStart:'in-memory',firstTimestampBehavior:'offset'}
    const aconfig={codec:'mp4a.40.2',numberOfChannels:2,sampleRate:48000,bitrate:192000}
    if(active.length){
      if(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(aconfig)).supported)throw Error('This browser cannot encode AAC. Open in Chrome on Windows or macOS, or mute the audio lanes for silent export.')
      options.audio={codec:'aac',sampleRate:48000,numberOfChannels:2}
    }
    const mux=new Mp4Muxer.Muxer(options)
    video=new VideoEncoder({output:(frame,meta)=>mux.addVideoChunk(frame,meta),error})
    video.configure(cfg)
    if(active.length){
      const mix=new OfflineAudioContext(2,Math.round(48000*LENGTH),48000)
      for(const k of active){
        const src=mix.createBufferSource(),level=mix.createGain()
        level.gain.value=volumes[k]
        src.buffer=clips[k].buffer;src.connect(level).connect(mix.destination);src.start()
      }
      const signal=await mix.startRendering()
      audio=new AudioEncoder({output:(buf,meta)=>mux.addAudioChunk(buf,meta),error})
      audio.configure(aconfig)
      for(let at=0;at<signal.length;at+=1024){
        const frames=Math.min(1024,signal.length-at),data=new Float32Array(frames*2)
        for(let ch=0;ch<2;ch++)data.set(signal.getChannelData(ch).subarray(at,at+frames),ch*frames)
        const sample=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:frames,numberOfChannels:2,timestamp:Math.round(at*1e6/48000),data})
        audio.encode(sample);sample.close()
      }
      await audio.flush()
    }
    for(let frame=0;frame<TOTAL;frame++){
      if(!$('dialog').open||!progress.isConnected)return
      if(failure)throw failure
      shutterFrame(cv,buffer,frame/FPS,settings)
      const sample=new VideoFrame(cv,{timestamp:Math.round(frame*1e6/FPS),duration:Math.round(1e6/FPS)})
      video.encode(sample,{keyFrame:frame%60===0});sample.close()
      if(frame%6===0||video.encodeQueueSize>8){
        progress.value=frame
        status.textContent='Rendering frame '+(frame+1)+' of '+TOTAL
        do{await new Promise(r=>setTimeout(r,5))}while(video.encodeQueueSize>8&&!failure)
      }
    }
    await video.flush()
    if(failure)throw failure
    mux.finalize()
    if(!$('dialog').open||!progress.isConnected)return
    download(mux.target.buffer,settings.name.replace(/[^a-zA-Z0-9 _-]/g,'')+'.mp4','video/mp4')
    dismiss();notice('MP4 exported')
  }catch(err){
    if(progress.isConnected&&$('dialog').open)modal('Export unavailable','<p>'+esc(err.message)+'</p>'+btn('dismiss','Close'))
    console.error(err)
  }finally{
    if(video&&video.state!=='closed')video.close()
    if(audio&&audio.state!=='closed')audio.close()
  }
}
