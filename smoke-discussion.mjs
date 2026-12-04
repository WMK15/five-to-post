import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {dayKey,generate,simulate} from './src/puzzle.mjs';
const windowsChrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath=process.env.CHROME_PATH||(existsSync(windowsChrome)?windowsChrome:undefined);
const url='http://127.0.0.1:4176/', date=dayKey(), puzzle=generate(date);
const target='https://www.reddit.com/r/DeadLetterPlaytest/comments/example/';
const preview=spawn(process.execPath,['preview.mjs'],{env:{...process.env,PORT:'4176'},stdio:'inherit'});
function solve(a=[],b=[0,1,2,3,4]){
  return b.length ? b.reduce((acc,i)=>acc||solve([...a,i],b.filter(x=>x!==i)),null) : (simulate(puzzle,a).ok?a:null);
}
let browser;
try{
  for(let i=0;i<40;i++){
    try{if((await fetch(url)).ok)break;}catch{}
    if(i===39)throw new Error('Preview not running');
    await new Promise(r=>setTimeout(r,125));
  }
  browser=await chromium.launch({executablePath,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const [width,height,granted] of [[320,400,true],[320,400,false],[390,410,true],[732,512,true]]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',permissions:granted?['clipboard-read','clipboard-write']:[]});
    await page.addInitScript(({granted})=>{
      window.devvit={context:{postId:'t3_game'}};
      window.testNavigation=[];
      addEventListener('message',(event)=>{if(event.data?.navigateToUrl?.url)window.testNavigation.push(event.data.navigateToUrl.url);});
      if(!granted)Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('denied');}}});
    },{granted});
    let hits=0;
    await page.route('**/api/discussion',async(route)=>{
      const body=route.request().postDataJSON();
      assert.equal(body.date,date);assert.equal(simulate(puzzle,body.order).ok,true);
      if(++hits===1)await route.fulfill({status:202,json:{pending:true}});
      else await route.fulfill({json:{url:target}});
    });
    await page.goto(url);
    await page.getByRole('button',{name:"Play today's puzzle",exact:true}).click();
    await page.locator('#map.in-3d canvas').waitFor();
    async function fits(){
      const box=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));
      assert.equal(box.w,width);
      assert.ok(box.h<=height,'Vertical overflow: '+JSON.stringify({width,height,box}));
    }
    await fits();
    if(width===732){
      const board=await page.locator('#map').boundingBox();
      assert(board.width>400&&board.height>400,'Desktop board should use the available post space');
      if(process.env.DL_TEST_SNAPSHOT)await page.screenshot({path:process.env.DL_TEST_SNAPSHOT});
    }
    for(const i of solve())await page.locator('#card-'+i).click();
    await page.getByRole('button',{name:'Send letter',exact:true}).click();
    const discuss=page.getByRole('button',{name:"Copy result & discuss",exact:true});
    await discuss.waitFor();
    const score=page.getByRole("heading",{name:/^1 try, .*s$/});
    await score.waitFor();
    assert.equal(await score.evaluate(el=>document.activeElement===el),true);
    assert(await score.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))>=28);
    assert.equal(await page.locator(".moves").isVisible(),false);
    await fits();
    await discuss.click();
    if(granted){
      await page.getByText('Result copied. Paste it in the discussion.',{exact:true}).waitFor();
      await page.waitForFunction(()=>window.testNavigation.length===1);
      assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Delivered in 1 try, \d+s\./);
    }else{
      await page.locator('#slip').waitFor();
      await fits();
      assert.match(await page.locator('#slip').inputValue(),/Delivered in 1 try, \d+s\./);
      await page.getByRole('link',{name:'Open the discussion'}).click();
      await page.waitForFunction(()=>window.testNavigation.length===1);
    }
    assert.deepEqual(await page.evaluate(()=>window.testNavigation),[target]);
    await page.close();
  }
  console.log('Reddit bridge simulation: pending thread, single navigation, clipboard and manual fallback passed.');
}finally{
  if(browser)await browser.close();
  preview.kill();
}
