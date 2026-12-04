import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {dayKey,generate,simulate} from './src/puzzle.mjs';
const path='C:/Program Files/Google/Chrome/Application/chrome.exe';
const preview=spawn(process.execPath,['preview.mjs'],{env:{...process.env,PORT:'4177'},stdio:'inherit'});
const url='http://127.0.0.1:4177/';
const puzzle=generate(dayKey());
function solve(a=[],b=[0,1,2,3,4]){return b.length?b.reduce((result,i)=>result||solve([...a,i],b.filter(x=>x!==i)),null):simulate(puzzle,a).ok?a:null;}
let browser;
try{
  for(let i=0;i<40;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===39)throw new Error('Preview not running');await new Promise(r=>setTimeout(r,125));}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(existsSync(path)?path:undefined),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:390,height:512}});
  await page.addInitScript(()=>{
    window.cues=[];
    const pitches=new WeakMap();
    const set=AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime=function(value,...args){pitches.set(this,value);return set.call(this,value,...args);};
    for(const proto of [AudioBufferSourceNode.prototype,OscillatorNode.prototype]){
      const start=proto.start;
      proto.start=function(...args){window.cues.push(pitches.get(this.frequency)??"noise");return start.apply(this,args);};
    }
  });
  const cues=()=>page.evaluate(()=>window.cues.slice());
  const load=async(order)=>{for(const i of order)await page.locator("#card-"+i).click();};
  const send=()=>page.getByRole("button",{name:"Send letter"}).click();
  const settings=page.getByLabel("Settings",{exact:true});
  const mute=page.getByRole("button",{name:"Sound effects"});
  await page.goto(url);
  await page.getByRole('button',{name:"Play today's puzzle",exact:true}).click();
  await page.locator("#map.in-3d canvas").waitFor();
  assert.equal(await mute.isVisible(),false);
  assert.equal(await page.getByRole("button",{name:"Flat map"}).isVisible(),false);
  assert.deepEqual(await cues(),[]);
  const winner=solve();
  assert(winner);
  const wrong=[winner[1],winner[0],...winner.slice(2)];
  await load(wrong);
  assert.deepEqual(await cues(),[]);
  await send();
  await page.locator("#status.error").waitFor();
  const failed=await cues();
  assert.deepEqual(failed.slice(-3),[332,208,"noise"]);
  await page.getByRole("button",{name:"Retry",exact:true}).click();
  assert.deepEqual((await cues()).slice(failed.length),["noise","noise",480]);
  await settings.click();
  assert.equal(await mute.getAttribute("aria-pressed"),"true");
  await mute.click();
  await page.reload();
  await settings.click();
  assert.equal(await mute.getAttribute("aria-pressed"),"false");
  await page.getByRole("button",{name:"Flat map"}).click();
  await page.keyboard.press("Escape");
  assert.equal(await mute.isVisible(),false);
  assert.equal(await page.locator("#map").evaluate(el=>el.classList.contains("in-3d")),false);
  await load(wrong);
  await send();
  await page.locator("#status.error").waitFor();
  await page.getByRole("button",{name:"Retry",exact:true}).click();
  assert.deepEqual(await cues(),[]);
  await settings.click();
  await mute.click();
  await page.keyboard.press("Escape");
  const before=(await cues()).length;
  await load(winner);
  await send();
  await page.getByRole("button",{name:"Copy result"}).waitFor();
  const delivered=(await cues()).slice(before);
  assert.deepEqual(delivered.slice(-4),[659,1592,988,2384]);
  assert(!delivered.includes(332)&&!delivered.includes(480));
  console.log("Win, fail and Retry each play their own cue; settings are collapsed by default and mute persists.");
}finally{if(browser)await browser.close();preview.kill();}
