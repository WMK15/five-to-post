import { createServer, getServerPort, reddit, redis, context } from '@devvit/web/server';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { discussionUrl, findOrCreateDiscussion, validateDispatch } from '../discussion.mjs';

const app = new Hono();
app.post('/api/discussion', async (c) => {
  if(!context.subredditName||!context.postId)return c.json({error:'Play from a Reddit post to join the discussion.'},403);
  let body;
  try {body=await c.req.json();} catch {return c.json({error:'Invalid dispatch.'},400);}
  const now=new Date(), verified=validateDispatch(body,now);
  if(!verified)return c.json({error:'Finish the current dispatch before sharing.'},400);
  try {
    const {status,url}=await findOrCreateDiscussion({
      ...verified,subreddit:context.subredditName,postId:context.postId,
      appName:context.appName,reddit,redis,now,
    });
    if(status===200)return c.json({url});
    if(status===202)return c.json({pending:true},202);
    return c.json({error:'That dispatch discussion is not available.'},status);
  } catch (error) {
    console.error('Unable to open daily discussion',error);
    return c.json({error:'Reddit could not open the discussion. You can still copy your result.'},503);
  }
});
app.post('/internal/menu/post-create', async (c) => {
  if (!context.subredditName) return c.json({showToast:'Open the menu in your playtest subreddit.'});
  const post = await reddit.submitCustomPost({
    title: 'Dead Letter: Midnight Dispatch',
    subredditName: context.subredditName,
    entry: 'default',
  });
  const postUrl=discussionUrl(context.subredditName,post.id);
  return postUrl ? c.json({navigateTo:postUrl}) : c.json({showToast:'The post was created. Check your subreddit.'});
});
serve({ fetch: app.fetch, createServer, port: getServerPort() });
