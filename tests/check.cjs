// Usage: node tests/check.cjs example.html [contact-sheet.png]
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright-core')

async function run(){
  const browser=await chromium.launch(process.env.MATCHCUT_BROWSER?
    {executablePath:process.env.MATCHCUT_BROWSER}:{channel:'chrome'})
  const issues=[]
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.on('pageerror',e=>issues.push(e.message))
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,150))})
    page.on('request',r=>{if(r.url().startsWith('http'))issues.push('External asset')})
    await page.goto(pathToFileURL(process.argv[2]).href)
    await page.evaluate(()=>window.studioReady)
    assert.deepEqual(issues,[])
    assert(await page.evaluate(()=>ready))
    const sheet=await page.evaluate(()=>{
      const sets=project.scenes
      const cv=makeCanvas(216,384),out=makeCanvas(Math.min(6,sets.length)*216,Math.ceil(sets.length/6)*384)
      sets.forEach((s,j)=>{
        seek(s.start)
        if(idx!==j)throw Error('Jump missed scene '+j)
        const mid=(s.start+s.end)/2
        drawFrame(cv,mid,project)
        out.getContext('2d').drawImage(cv,j%6*216,Math.floor(j/6)*384)
        drawFrame(cv,s.start+.12,project)
        drawFrame(cv,s.end-.01,project)
      })
      seek(0)
      return out.toDataURL().split(',')[1]
    })
    if(process.argv[3])fs.writeFileSync(process.argv[3],Buffer.from(sheet,'base64'),{flag:'wx'})
    for(const key of ['voice','import','export','adjust','code','guide','script','help','rename']){
      await page.evaluate(k=>action(k),key)
      assert(await page.locator('dialog').isVisible(),key)
      await page.keyboard.press('Escape')
    }
    await page.evaluate(()=>{
      action('demo')
      if(!plays)throw Error('Showcase did not start')
    })
    await page.waitForFunction(()=>clock>.1)
    await page.evaluate(()=>{setPlay(false);seek(0)})
    await page.evaluate(()=>{
      const s=getScene()
      s.scale=115
      editScript()
      document.querySelector('.speech textarea').value='A fresh caption.'
      document.querySelector('#edit').requestSubmit()
      if(!project.captions)throw Error('Line edit did not enable captions')
      action('cc')
      if(project.captions)throw Error('Captions failed to turn off')
      if(document.querySelector('[data-transform=scale]').value!=='115'||
         document.querySelector('[data-ease].selected')?.dataset.ease!==s.ease)
        throw Error('Lost transform controls after toggling captions')
      const cv=makeCanvas(180,320),g=cv.getContext('2d',{alpha:false})
      const labels=[],write=g.fillText.bind(g)
      g.fillText=(text,...args)=>{labels.push(text);write(text,...args)}
      drawFrame(cv,shotTimes[0],project)
      if(labels.includes('A fresh caption.'))throw Error('Hidden captions were rendered')
    })
    for(const [width,height] of [[1920,1080],[1366,768],[1280,800],[1024,768]]){
      await page.setViewportSize({width,height})
      const valid=await page.evaluate(()=>{
        const film=document.querySelector('#film').getBoundingClientRect()
        return Math.abs(film.width/film.height-9/16)<.01 && film.right<=innerWidth+1
      })
      assert(valid,'Preview bounds at '+width)
    }
    assert.deepEqual(issues,[])
    console.log('Checked all shots, nine dialogs, playback and four viewport sizes.')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
