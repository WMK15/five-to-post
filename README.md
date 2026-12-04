<h1><img src="docs/dead-letter-wordmark.svg" alt="Dead Letter" width="584"></h1>

Built for [Reddit’s Game of the Day Hackathon](https://redditgameofday2026.devpost.com/).

[Play on Reddit](https://www.reddit.com/r/dead_letter_demo_dev/comments/1ycgqc1/dead_letter_midnight_dispatch/) | [View the Devpost submission](https://devpost.com/software/dead-letter-vdoaqz)

The post goes out at midnight. You have one envelope and five direction cards.

Press **Play today's puzzle** to uncover the desk and start your clock. The timer keeps running through retries, but skips the envelope animations. It stops as soon as you send the winning route. Your time, tries, and unfinished order are saved in the same browser.

Use every card once. Hit postmarks 1 and 2 in order, then reach the drop box without crossing a shutter. Tap a loaded card to undo it. A failed dispatch marks where the route broke. Everyone gets the same puzzle for the UTC date; results are kept in that browser.

The default playfield is an orthographic Three.js sorting desk. Envelopes, shutters, postmark presses and the mail slot are modeled and animated. Select **Flat map** to use the same puzzle without WebGL. Reduced-motion settings skip the dispatch animation.

## Preview

With Node.js 24+, run `npm ci`, then `npm run preview` and open http://127.0.0.1:4173. No keys or account are needed for local play. Run `npm test` for puzzle checks. `npm run test:browser` also checks the 3D game, narrow viewports, delivery, sharing, persistence and fallback. It uses installed Windows Chrome, or set CHROME_PATH to an installed Chromium executable. Run `npm run export:offline` to produce a self-contained `Play Dead Letter.html` you can open in Chrome without a server.

## Playtest in Reddit

1. Run `npm ci` and `npm run build`.
2. Use your Reddit account with `npx devvit login`. Update the `name` in `devvit.json` if the demo name is already taken.
3. Run `npx devvit upload` to create the private test installation. Then run `npm run playtest` for its URL. For an approved alternate subreddit you moderate, use `npm run playtest -- r/YOUR_SUBREDDIT`.
4. Open the subreddit with the app installed and choose **Post Dead Letter** from the moderation menu. Verify the actual post on mobile and desktop, and copy the post URL.

For judging the subreddit needs to be public; Reddit's event guidance recommends fewer than 200 members. This does not require a public App Directory listing. See [Devvit playtesting](https://developers.reddit.com/docs/guides/tools/playtest) and [official event rules](https://redditgameofday2026.devpost.com/rules).

## Scope

The same deterministic generator powers the local preview and Reddit client. It accepts only puzzles with exactly one distinct route, counting identical direction cards as interchangeable. On Reddit, the finished board can take you straight to that date's discussion with a spoiler-free dispatch slip. The app creates at most one discussion for the day on demand, after it validates a solved route, and links back to the playable post. It never posts a score or comment for a player. There is no leaderboard, account sync, or runtime AI.

