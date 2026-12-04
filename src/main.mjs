import { makeDeskAudio } from './sound.mjs';
import { arrows, dayKey, generate, simulate } from './puzzle.mjs';
import { dispatchSlip, solveTime } from './discussion.mjs';
import { context as redditContext, navigateTo, showToast } from '@devvit/web/client';
const $=id=>document.getElementById(id);
const onReddit=Boolean(redditContext?.postId);
if(onReddit)document.documentElement.dataset.surface='reddit';
let openingDiscussion=false;
const date=dayKey(), puzzle=generate(date);
const key='dead-letter:'+date;
const deskAudio=makeDeskAudio();
let soundOn=true;
try{soundOn=localStorage.getItem('dead-letter:sound')!=='off';}catch{}
function showSound(){
  $('sound').hidden=!deskAudio.supported;
  $('sound').textContent=soundOn?'Sound on':'Sound off';
  $('sound').setAttribute('aria-pressed',String(soundOn));
  deskAudio.setEnabled(soundOn);
}
const settings=$('settings');
function syncSettings(){settings.hidden=$('view').hidden&&$('sound').hidden;}
showSound();syncSettings();
document.addEventListener('pointerdown',event=>{
  if(settings.open&&!settings.contains(event.target))settings.open=false;
});
settings.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&settings.open){event.preventDefault();settings.open=false;settings.querySelector('summary').focus();}
});
$('sound').onclick=()=>{
  soundOn=!soundOn;
  try{localStorage.setItem('dead-letter:sound',soundOn?'on':'off');}catch{}
  showSound();
  if(soundOn){deskAudio.activate();deskAudio.cue('stamp');}
};
let order=[],message='',attempts=0,final=null,result=null,desk=null,flat=false,sending=false,deskLoading=true;
let startedAt=null, animationMs=0, elapsedMs;
try{
  const saved=JSON.parse(localStorage.getItem(key)??'null');
  if(saved && Number.isInteger(saved.attempts) && saved.attempts>=0) attempts=saved.attempts;
  if(Number.isSafeInteger(saved?.startedAt)&&saved.startedAt>=0&&saved.startedAt<=Date.now()){
    startedAt=saved.startedAt;
    if(Number.isSafeInteger(saved.animationMs)&&saved.animationMs>=0)animationMs=saved.animationMs;
    if(Array.isArray(saved.order)&&saved.order.length<=5&&new Set(saved.order).size===saved.order.length&&saved.order.every(i=>Number.isInteger(i)&&i>=0&&i<5))order=saved.order;
  }
  if(saved && Array.isArray(saved.solved) && simulate(puzzle,saved.solved).ok) {
    order=saved.solved; result=simulate(puzzle,order); final=result; message=result.message;
    if(Number.isSafeInteger(saved.elapsedMs)&&saved.elapsedMs>=0)elapsedMs=saved.elapsedMs;
  }
  flat=localStorage.getItem('dead-letter:view')==='flat';
}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify({attempts,solved:final&&order,startedAt,animationMs,elapsedMs,order}));}catch{}};
$('edition').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'}).format(new Date(date+'T00:00:00Z'));
const make=(tag,kind,label)=>{
  const el=document.createElement(tag); if(kind)el.className=kind; if(label)el.textContent=label;
  return el;
};
function hasStarted(){return startedAt!==null||Boolean(final);}
function update(focus,displayScene=true) {
  const shown=sending?null:result;
  const isFinal=Boolean(final)&&!sending, locked=Boolean(final)||sending;
  $('board').replaceChildren(...Array.from({length:25},(_,i)=>{
    const stamp=puzzle.stops.indexOf(i), sh=puzzle.blocked.includes(i);
    const type=i===puzzle.start?'start':i===puzzle.end?'end':stamp>=0?'stamp':sh?'closed':'blank';
    const label={start:'IN',end:'BOX',stamp:String(stamp+1),closed:'×',blank:''}[type];
    const cell=make('div','cell '+type,label);
    if(shown?.path.includes(i))cell.classList.add('route');
    if(shown?.path.at(-1)===i)cell.classList.add('last');
    cell.setAttribute('role','img');
    if(!isFinal && shown && shown.path.at(-1)===i) cell.classList.add('failed');
    cell.setAttribute('aria-label','Row '+(Math.floor(i/5)+1)+', column '+(i%5+1)+': '+({start:'start',end:'drop box',stamp:'postmark '+label,closed:'shutter',blank:'open'}[type])+(shown?.path.includes(i)?', travelled':''));
    return cell;
  }));
  $('track').replaceChildren(...Array.from({length:5},(_,j)=>{
    const card=puzzle.cards[order[j]];
    if(!card)return make('span','slot empty',String(j+1));
    const b=make('button','slot',arrows[card.dir]+card.count);b.type='button';b.disabled=locked;
    b.setAttribute('aria-label','Remove move '+(j+1)+': '+card.label+' '+card.count);
    b.id='slot-'+j;
    b.onclick=()=>{order.splice(j,1);result=null;message='';save();update('card-'+card.id);};return b;
  }));
  $('rack').replaceChildren(...puzzle.cards.map(card=>{
    const b=make('button','card',arrows[card.dir]+card.count);b.type='button';
    b.id='card-'+card.id; b.disabled=order.includes(card.id)||locked;
    b.setAttribute('aria-label',card.label+' '+card.count);
    b.onclick=()=>{order.push(card.id);result=null;message='';save();update(order.length===5?'dispatch':'slot-'+(order.length-1));};return b;
  }));
  $('status').textContent=sending?'On its way…':message||'Load the five moves in delivery order.';
  $('status').className=isFinal?'success':shown?'error':'';
  const duration=isFinal?solveTime(elapsedMs):'';
  $('console').classList.toggle('show-result',Boolean(duration));
  $('result-time').hidden=!duration;
  $('result-time').textContent=duration?attempts+' '+(attempts===1?'try':'tries')+', '+duration:'';
  $('dispatch').disabled=order.length!==5||locked||(deskLoading&&!flat);
  $('dispatch').hidden=isFinal;
  $('reset').disabled=!order.length||locked;
  $('reset').hidden=isFinal;
  $('reset').textContent=shown&&!isFinal?'Retry':'Clear';
  $('share').hidden=!isFinal;
  $('discuss').hidden=!isFinal||!onReddit;
  $('discuss').disabled=openingDiscussion;
  $('seal').hidden=!isFinal;
  $('view').disabled=sending;
  if(displayScene&&!flat)desk?.settle(shown);
  if(focus) $(focus)?.focus();
}
async function enable3D() {
  let deadline;
  try{
    const {createDesk}=await Promise.race([
      import('./desk.mjs'),
      new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('Desk could not load')),5000);})
    ]);
    desk=createDesk($('desk'),puzzle,(event)=>{
      event.preventDefault();
      desk?.dispose();desk=null;flat=true;layout();
    });
  }catch{
    desk?.dispose();desk=null;flat=true;
    $('desk').replaceChildren();
  }finally{
    clearTimeout(deadline);deskLoading=false;layout();
    $('dispatch').disabled=order.length!==5||Boolean(final)||sending;
  }
}
function layout() {
  const waitingForDesk=deskLoading&&!flat, started=hasStarted();
  $('map').dataset.started=String(started);
  $('desk-cover').hidden=started;
  $('play').disabled=waitingForDesk;
  $('console').hidden=!started;
  $('board').inert=!started;
  $('map').setAttribute('aria-busy',String(waitingForDesk));
  $('board').hidden=waitingForDesk;
  $('desk-loading').hidden=!waitingForDesk||!started;
  $('desk').hidden=flat||(!desk&&!deskLoading);
  $('map').classList.toggle('in-3d',!flat&&Boolean(desk));
  $('view').hidden=!desk;
  syncSettings();
  $('view').textContent=flat?'3D desk':'Flat map';
  if(!flat)desk?.settle(result);
}
$('view').onclick=()=>{
  flat=!flat;
  try{localStorage.setItem('dead-letter:view',flat?'flat':'3d');}catch{}
  layout();
};
$('play').onclick=()=>{
  if(hasStarted()||deskLoading&&!flat)return;
  startedAt=Date.now();save();layout();update('card-0');
};
$('dispatch').onclick=async()=>{
  if(!hasStarted()||sending||final||order.length!==5||(deskLoading&&!flat))return;
  const sentAt=Date.now();
  deskAudio.activate();
  result=simulate(puzzle,order); message=result.message; attempts++;
  if(result.ok){
    final=result;
    if(startedAt!==null)elapsedMs=Math.max(0,sentAt-startedAt-animationMs);
  }
  save();
  if(desk&&!flat){
    sending=true;update(undefined,false);
    const animationStart=performance.now();
    try{await desk.play(result,deskAudio.cue);}catch{}
    sending=false;
    if(!final){animationMs+=Math.round(performance.now()-animationStart);save();}
  }else{
    deskAudio.cue(result.ok?'drop':puzzle.blocked.includes(result.path.at(-1))?'shutter':'return');
  }
  deskAudio.cue(result.ok?'win':'fail');
  update(final?(solveTime(elapsedMs)?'result-time':onReddit?'discuss':'share'):'reset');
};
$('reset').onclick=()=>{
  if(sending||final)return;
  if(result&&!result.ok){deskAudio.activate();deskAudio.cue('retry');}
  order=[];result=null;message='';save();update('card-0');
};
async function copySlip(){
  try {await navigator.clipboard.writeText(dispatchSlip(date,attempts,elapsedMs));return true;}
  catch {return false;}
}
function revealSlip(){
  $('slip').hidden=false;
  $('slip').value=dispatchSlip(date,attempts,elapsedMs);
  $('slip').focus();
  $('slip').select();
}
$('share').onclick=async()=>{
  if(await copySlip()){message='Spoiler-free dispatch slip copied.';update('share');}
  else{message='Select and copy your dispatch slip.';update();revealSlip();}
};
$('discuss').onclick=async()=>{
  if(!onReddit||!final||openingDiscussion)return;
  openingDiscussion=true;
  // Request clipboard access during the original click rather than after the network response.
  const copiedPromise=copySlip();
  message='Opening the daily discussion…';update();
  try {
    for(let tries=0;tries<5;tries++){
      const response=await fetch('/api/discussion',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({date,order}),
      });
      if(response.status===202){
        await new Promise(resolve=>setTimeout(resolve,550));
        continue;
      }
      const data=await response.json();
      if(!response.ok||!/^https:\/\/www\.reddit\.com\/r\/[a-z0-9_]+\/comments\/[a-z0-9]+\/$/i.test(data.url??''))throw new Error(data.error||'Reddit could not open the discussion.');
      if(await copiedPromise){
        message='Result copied. Paste it in the discussion.';
        update();
        showToast('Result copied. Paste it in the discussion.');
        await new Promise(resolve=>setTimeout(resolve,650));
        navigateTo(data.url);
      }else{
        message='Copy your dispatch slip, then open the discussion.';
        const link=$('comments-link');
        link.href=data.url;
        link.hidden=false;
        link.onclick=(event)=>{event.preventDefault();navigateTo(data.url);};
        update();revealSlip();
      }
      return;
    }
    message='Today’s thread is opening. Try again in a moment.';
  }catch(error){
    message=error instanceof Error?error.message:'Reddit could not open the discussion.';
  }finally{
    openingDiscussion=false;update();
  }
};
layout();
update();
void enable3D();