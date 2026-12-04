import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {generate,simulate,dayKey} from './src/puzzle.mjs';
const url='http://127.0.0.1:4174/';
const windowsChrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const path=process.env.CHROME_PATH||(existsSync(windowsChrome)?windowsChrome:undefined);
const preview=spawn(process.execPath,['preview.mjs'],{env:{...process.env,PORT:'4174'},stdio:'inherit'});
const testDate=new Date('2026-12-04T12:00:00Z');
const day=dayKey(testDate);
const puzzle=generate(day);
function solution(chosen=[],waiting=[0,1,2,3,4]){
  if(!waiting.length)return simulate(puzzle,chosen).ok?chosen:null;
  for(const move of waiting){
    const result=solution([...chosen,move],waiting.filter(x=>x!==move));
    if(result)return result;
  }
  return null;
}
function shutterRoute(chosen=[],waiting=[0,1,2,3,4]){
  if(!waiting.length)return puzzle.blocked.includes(simulate(puzzle,chosen).path.at(-1))?chosen:null;
  for(const move of waiting){
    const result=shutterRoute([...chosen,move],waiting.filter(x=>x!==move));
    if(result)return result;
  }
  return null;
}
let browser;
try{
  for(let i=0;i<40;i++){
    try{if((await fetch(url)).ok)break;}catch{}
    if(i===39)throw new Error('Preview did not start');
    await new Promise(r=>setTimeout(r,125));
  }
  browser=await chromium.launch({executablePath:path,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const out=process.env.SMOKE_OUTPUT;
  if(out)mkdirSync(out,{recursive:true});
  const errors=[];
  for(const [width,height] of [[320,512],[390,640],[1000,800]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,permissions:['clipboard-read','clipboard-write']});
    const page=await context.newPage();
    await page.clock.setFixedTime(testDate);
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(url);
    await page.getByRole('button',{name:"Play today's puzzle",exact:true}).click();
    await page.locator('#map.in-3d canvas').waitFor();
    const action=await page.locator('#dispatch').boundingBox();
    assert(action.y+action.height<=height,'Send is visible without scrolling at '+width);
    assert.equal(await page.locator('#board [role=img]').count(),25);
    const c=await page.locator('canvas').boundingBox();
    assert(c.width>=width-26||width===1000);
    if(out)await page.screenshot({path:out+'/desk-'+width+'.png'});
    if(width===390){
      const click=async order=>{for(const i of order)await page.locator('#card-'+i).click()};
      const collision=shutterRoute();
      assert(collision,'The test board must offer a route into a shutter');
      await click(collision);
      await page.locator('#dispatch').click();
      assert.equal(await page.locator('#status').textContent(),'On its way…');
      await page.locator('#status.error').waitFor();
      assert.match(await page.locator('#status').textContent(),/shuttered block/);
      const stopped=page.locator('#board .closed.failed.last');
      assert.equal(await stopped.count(),1);
      if(out)await page.screenshot({path:out+'/shutter-390.png'});
      await page.locator('#reset').click();
      const begun=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).startedAt,'dead-letter:'+day);
      assert.equal(begun,testDate.valueOf());
      await page.clock.setFixedTime(new Date(begun+45000));
      await page.reload();
      await page.locator('#map.in-3d canvas').waitFor();
      assert.equal(await page.getByRole('button',{name:"Play today's puzzle"}).isVisible(),false);
      await click(solution());
      await page.locator('#dispatch').click();
      await page.getByRole('button',{name:'Copy result'}).waitFor();
      assert.equal(await page.locator('#status').textContent(),'Delivered before lights out.');
      const timed=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),'dead-letter:'+day);
      assert.equal(timed.elapsedMs,45000-timed.animationMs);
      assert(timed.animationMs>0,'The failed animation time must be excluded');
      assert.equal(await page.locator('#result-time').textContent(),'2 tries, '+Math.floor(timed.elapsedMs/1000)+'s');
      if(out)await page.screenshot({path:out+'/delivered-390.png'});
      await page.getByRole('button',{name:'Copy result'}).click();
      assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Delivered in 2 tries/);
      await page.reload();
      await page.getByRole('button',{name:'Copy result'}).waitFor();
      await page.getByLabel('Settings',{exact:true}).click();
      await page.getByRole('button',{name:'Flat map'}).click();
      assert.equal(await page.locator('#map.in-3d').count(),0);
      await page.reload();
      await page.getByLabel('Settings',{exact:true}).click();
      await page.getByRole('button',{name:'3D desk'}).waitFor();
      await page.getByRole('button',{name:'3D desk'}).click();
      await page.keyboard.press('Escape');
      await page.locator('#map.in-3d canvas').waitFor();
    }
    await context.close();
  }
  const fallback=await browser.newPage({viewport:{width:320,height:512}});
  await fallback.clock.setFixedTime(testDate);
  await fallback.addInitScript(()=>{const raw=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind.startsWith('webgl')?null:raw.call(this,kind,...args);};});
  await fallback.goto(url);
  await fallback.getByRole('button',{name:"Play today's puzzle",exact:true}).click();
  assert.equal(await fallback.locator('#map.in-3d').count(),0);
  for(const i of solution())await fallback.locator('#card-'+i).click();
  await fallback.locator('#dispatch').click();
  await fallback.getByRole('button',{name:'Copy result'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('WebGL: 320px, 390px, 1000px; failure, animated delivery, persistence, clipboard, and no-WebGL completion passed.');
}finally{
  if(browser)await browser.close();
  preview.kill();
}
