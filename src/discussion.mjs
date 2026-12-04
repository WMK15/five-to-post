import { dayKey,generate,simulate } from './puzzle.mjs';

const slipDate = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
export function solveTime(ms) {
  if(!Number.isFinite(ms)||ms<0)return '';
  const sec=Math.max(1,Math.floor(ms/1000));
  return sec<60?sec+'s':Math.floor(sec/60)+'m '+sec%60+'s';
}
export function dispatchSlip(date,attempts,elapsedMs) {
  const duration=solveTime(elapsedMs);
  const returns=attempts-1;
  const mark='\u21A9\uFE0F';
  const trail=(returns>7?mark+' \u00D7'+returns+' ':mark.repeat(returns))+'\u{1F4EC}';
  return 'Five to Post, '+slipDate.format(new Date(date+'T00:00:00Z'))+'\nDelivered in '+attempts+' '+(attempts===1?'try':'tries')+(duration?', '+duration:'')+'.\n'+trail;
}

export function discussionUrl(subreddit, postId) {
  if(!/^[a-z0-9_]{2,40}$/i.test(subreddit??'')||!/^t3_[a-z0-9]+$/i.test(postId??''))return null;
  return 'https://www.reddit.com/r/'+subreddit+'/comments/'+postId.slice(3)+'/';
}

export function validateDispatch(body,now=new Date()) {
  const [date,order]=[body?.date,body?.order];
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
  const today=dayKey(now), yesterday=dayKey(new Date(now.getTime()-86400000));
  if(date!==today&&date!==yesterday)return null;
  if(!Array.isArray(order)||order.length!==5||!order.every(i=>Number.isInteger(i)&&i>=0&&i<5))return null;
  return simulate(generate(date),order).ok?{date,isToday:date===today}:null;
}


const postTitle=(brand,date)=>brand+' \u00b7 '+date+' dispatch';
const acceptedTitle=(title,date)=>title===postTitle('Five to Post',date)||title===postTitle('Dead Letter',date);

// Look only in the current subreddit. Never reuse a global legacy cache key,
// because that ID may belong to a different installation using this app.
async function recoverThread({reddit,subreddit,appName,date}){
  if(!appName)return null;
  try {
    const recent=await reddit.getNewPosts({subredditName:subreddit,limit:25}).all();
    return recent.find(post=>
      (!post.subredditName||post.subredditName.toLowerCase()===subreddit.toLowerCase())&&
      acceptedTitle(post.title,date)&&post.authorName?.toLowerCase()===appName.toLowerCase()
    )?.id??null;
  } catch {return null;}
}

// Dependency-injected so that concurrent finishes, rollout and migration can be tested.
export async function findOrCreateDiscussion({subreddit,postId,date,isToday,reddit,redis,appName,now=new Date()}) {
  const playUrl=discussionUrl(subreddit,postId);
  if(!playUrl)return {status:403};
  const key='dead-letter:thread:'+subreddit.toLowerCase()+':'+date;
  const found=discussionUrl(subreddit,await redis.get(key));
  if(found)return {status:200,url:found};
  if(!isToday){
    const id=await recoverThread({reddit,subreddit,appName,date});
    const url=discussionUrl(subreddit,id);
    if(!url)return {status:404};
    await redis.set(key,id);
    return {status:200,url};
  }
  const lock=await redis.set(key+':posting','1',{nx:true,expiration:new Date(now.getTime()+90000)});
  if(lock!=='OK')return {status:202};
  let id=await recoverThread({reddit,subreddit,appName,date});
  if(!id) {
    const post=await reddit.submitPost({
      title:postTitle('Five to Post',date),subredditName:subreddit,sendreplies:false,
      text:'[Play Five to Post]('+playUrl+')\n\nHow many dispatches did it take? Which shutter caught you out?\n\nPaste your dispatch slip below. Please put routes and solutions behind a spoiler tag.',
    });
    id=post.id;
  }
  const url=discussionUrl(subreddit,id);
  if(!url)throw new Error('Reddit did not return a discussion post');
  await redis.set(key,id);
  return {status:200,url};
}
