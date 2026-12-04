import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchSlip,discussionUrl,findOrCreateDiscussion,validateDispatch} from '../src/discussion.mjs';
import {generate,simulate} from '../src/puzzle.mjs';
const now=new Date('2026-12-08T03:00:00Z');
const date='2026-12-08';
const subreddit='DeadLetterPlaytest', postId='t3_game';
const opts={subreddit,postId,date,isToday:true,now,appName:'dead-letter-demo'};
function solve(day) {
  const spec=generate(day);
  const visit=(a,b)=>!b.length?(simulate(spec,a).ok?a:null):b.reduce((result,i)=>result||visit([...a,i],b.filter(n=>i!==n)),null);
  return visit([],[0,1,2,3,4]);
}
function mocks(){
  const db=new Map(), posts=[];
  return {db,posts,reddit:{
    getNewPosts({subredditName}){return {all:async()=>posts.filter(p=>!p.subredditName||p.subredditName.toLowerCase()===subredditName.toLowerCase())};},
    async submitPost(post){const made={...post,id:'t3_thread'+posts.length,authorName:'dead-letter-demo'};posts.push(made);return made;},
  },redis:{
    async get(k){return db.get(k);},
    async set(k,v,opts){if(opts?.nx&&db.has(k))return null;db.set(k,v);return 'OK';},
  }};
}
test('Accepts a solved board and rejects wrong, malformed, or stale dispatches',()=>{
  assert.deepEqual(validateDispatch({date,order:solve(date)},now),{date,isToday:true});
  assert.equal(validateDispatch({date,order:[0,1,2,3,4]},now),null);
  assert.equal(validateDispatch({date,order:['0',1,2,3,4]},now),null);
  assert.equal(validateDispatch({date:'2026-12-06',order:solve('2026-12-06')},now),null);
  assert.deepEqual(validateDispatch({date:'2026-12-07',order:solve('2026-12-07')},now),{date:'2026-12-07',isToday:false});
});
test('Concurrent players create at most one dated thread; later arrivals get the same link',async()=>{
  const m=mocks();
  const replies=await Promise.all([findOrCreateDiscussion({...opts,...m}),findOrCreateDiscussion({...opts,...m})]);
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,202]);
  assert.equal(m.posts.length,1);
  assert.equal(m.posts[0].title,'Five to Post · '+date+' dispatch');
  assert.match(m.posts[0].text,/How many dispatches did it take\?/);
  assert.match(m.posts[0].text,/comments\/game\//);
  assert.deepEqual(await findOrCreateDiscussion({...opts,...m}),{status:200,url:discussionUrl(subreddit,'t3_thread0')});
});
test('Existing threads survive midnight and new old threads cannot be created',async()=>{
  const m=mocks();
  assert.deepEqual(await findOrCreateDiscussion({...opts,...m,isToday:false}),{status:404});
  await findOrCreateDiscussion({...opts,...m});
  assert.equal((await findOrCreateDiscussion({...opts,...m,isToday:false})).status,200);
  assert.equal(m.posts.length,1);
});
test('A post created before an interrupted save is reused, not duplicated',async()=>{
  const m=mocks();
  m.posts.push({title:'Dead Letter · '+date+' dispatch',authorName:'dead-letter-demo',id:'t3_previous'});
  assert.deepEqual(await findOrCreateDiscussion({...opts,...m}),{status:200,url:discussionUrl(subreddit,'t3_previous')});
  assert.equal(m.posts.length,1);
  assert.equal(discussionUrl('evil.example/?x','t3_game'),null);
  assert.equal(dispatchSlip(date,2),'Five to Post, 8 Dec 2026\nDelivered in 2 tries.\n\u21A9\uFE0F\u{1F4EC}');
});


test('Subreddit-scoped caches and locks cannot link another installation to a thread',async()=>{
  const m=mocks(), oldSub='DeadLetterPlaytest', newSub='FiveToPost';
  m.posts.push({title:'Dead Letter \u00b7 '+date+' dispatch',subredditName:oldSub,authorName:'dead-letter-demo',id:'t3_old'});
  m.db.set('dead-letter:thread:'+date,'t3_old');
  m.db.set('dead-letter:thread:'+date+':posting','1');
  const migrated=await findOrCreateDiscussion({...opts,...m,subreddit:oldSub,isToday:false});
  assert.deepEqual(migrated,{status:200,url:discussionUrl(oldSub,'t3_old')});
  const fresh=await findOrCreateDiscussion({...opts,...m,subreddit:newSub});
  assert.equal(fresh.status,200);
  assert.match(fresh.url,/\/r\/FiveToPost\/comments\/thread1\//);
  assert.equal(m.posts[1].title,'Five to Post \u00b7 '+date+' dispatch');
  assert.equal(m.posts[1].subredditName,newSub);
  assert.match(m.posts[1].text,/\[Play Five to Post\]/);
  assert.equal((await findOrCreateDiscussion({...opts,...m,subreddit:oldSub})).url,migrated.url);
  assert.equal((await findOrCreateDiscussion({...opts,...m,subreddit:newSub.toUpperCase()})).url.toLowerCase(),fresh.url.toLowerCase());
  assert.equal(m.posts.length,2);
});
