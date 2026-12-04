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
  return 'Dead Letter, '+slipDate.format(new Date(date+'T00:00:00Z'))+'\nDelivered in '+attempts+' '+(attempts===1?'try':'tries')+(duration?', '+duration:'')+'.\n'+trail;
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

// Dependency-injected so that simultaneous finishes, rollover and missing threads can be tested locally.
export async function findOrCreateDiscussion({subreddit,postId,date,isToday,reddit,redis,appName,now=new Date()}) {
  const playUrl=discussionUrl(subreddit,postId);
  if(!playUrl)return {status:403};
  const key='dead-letter:thread:'+date;
  const found=discussionUrl(subreddit,await redis.get(key));
  if(found)return {status:200,url:found};
  if(!isToday)return {status:404};
  const lock=await redis.set(key+':posting','1',{nx:true,expiration:new Date(now.getTime()+90000)});
  if(lock!=='OK')return {status:202};
  const title='Dead Letter · '+date+' dispatch';
  let id;
  // Recover a previously created post if Reddit completed a request before the ID was saved.
  if(appName) {
    try {
      const recent=await reddit.getNewPosts({subredditName:subreddit,limit:25}).all();
      id=recent.find(post=>post.title===title&&post.authorName.toLowerCase()===appName.toLowerCase())?.id;
    } catch { /* First-time creation can still proceed if the listing is unavailable. */ }
  }
  if(!id) {
    const post=await reddit.submitPost({
      title,subredditName:subreddit,sendreplies:false,
      text:'[Play Dead Letter]('+playUrl+')\n\nHow many dispatches did it take? Which shutter caught you out?\n\nPaste your dispatch slip below. Please put routes and solutions behind a spoiler tag.',
    });
    id=post.id;
  }
  const url=discussionUrl(subreddit,id);
  if(!url)throw new Error('Reddit did not return a discussion post');
  await redis.set(key,id);
  return {status:200,url};
}
