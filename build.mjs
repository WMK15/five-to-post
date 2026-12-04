import { copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
await mkdir('dist/client/src',{recursive:true});
await mkdir('dist/server',{recursive:true});
await copyFile('index.html','dist/client/index.html');
await copyFile('src/style.css','dist/client/src/style.css');
await Promise.all([
  build({
    entryPoints:['src/main.mjs'],
    outdir:'dist/client/src',
    outExtension:{'.js':'.mjs'},
    chunkNames:'chunks/[name]',
    bundle:true,
    splitting:true,
    format:'esm',
    platform:'browser',
    target:['chrome109','safari16'],
    minify:true,
  }),
  build({
    entryPoints:['src/server/index.mjs'],
    outfile:'dist/server/index.cjs',
    bundle:true,
    platform:'node',
    target:'node24',
    format:'cjs',
  }),
]);
