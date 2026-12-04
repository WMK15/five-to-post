import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const [html,css,result]=await Promise.all([
  readFile('index.html','utf8'),readFile('src/style.css','utf8'),
  build({entryPoints:['src/main.mjs'],bundle:true,write:false,format:'iife',minify:true,platform:'browser',target:['chrome109','safari16']})
]);
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
await writeFile('Play Five to Post.html',html
  .replace('<link rel="stylesheet" href="./src/style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./src/main.mjs"></script>',()=>'<script defer>'+script+'</script>')
  .replace('<script defer>','<script type="module">'));
