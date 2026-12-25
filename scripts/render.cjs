#!/usr/bin/env node
// Render a trusted, locally generated studio file in a fresh browser context.
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright-core')

async function main(){
  const [studio,out] = process.argv.slice(2)
  if (!studio || !/\.html$/i.test(studio) || !out || !/\.(mp4|png)$/i.test(out))
    throw Error('Usage: node scripts/render.cjs studio.html video.mp4 | dashboard.png')
  if (!fs.existsSync(studio) || fs.existsSync(out))
    throw Error('Input missing or destination already exists. Pick an unused filename.')
  const browser = await chromium.launch(process.env.MATCHCUT_BROWSER
    ? {executablePath:process.env.MATCHCUT_BROWSER} : {channel:'chrome'})
  try{
    const page = await browser.newPage({viewport:{width:1504,height:920},acceptDownloads:true})
    const url = pathToFileURL(path.resolve(studio)).href
    await page.route('**/*',route=>route.request().url()===url?route.continue():route.abort())
    page.on('pageerror',e=>console.error(e.message))
    await page.goto(url)
    await page.waitForFunction(()=>typeof ready==='boolean'&&ready,null,{timeout:60000})
    await page.evaluate(()=>document.fonts.ready.then(()=>draw(true)))
    fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true})
    if (/\.png$/i.test(out)){
      await page.screenshot({path:out})
    }else{
      await page.locator('[data-act=export]').first().click()
      const timeout=20*60*1000
      const done=Promise.race([
        page.waitForEvent('download',{timeout}),
        page.waitForFunction(()=>document.getElementById('modalTitle').textContent==='Export unavailable',null,{timeout})
          .then(async()=>{throw Error(await page.locator('#body p').innerText())})
      ])
      await page.locator('[data-act=video]').click()
      const download=await done
      await download.saveAs(out)
    }
    console.log('Wrote '+path.basename(out))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
