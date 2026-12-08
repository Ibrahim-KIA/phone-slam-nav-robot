import {readFile,writeFile,mkdir} from 'node:fs/promises';
const base=new URL('../',import.meta.url);
const read=p=>readFile(new URL(p,base),'utf8');
const [html,css,nav,iso,appRaw,scan,scene]=await Promise.all([
 'index.html','src/ui.css','src/nav.mjs','src/isometric.mjs','src/app.mjs','results/phone-scan.json','results/raycast-scene.json'
].map(read));
const inlineJson=s=>JSON.stringify(JSON.parse(s)).replaceAll('<','\\u003c');
const inlineModule=s=>s.replace(/^import[^\n]*\n/gm,'').replace(/^export /gm,'');
const app=inlineModule(appRaw)
 .replace(/^const fixture=await fetch[^\n]+$/m,()=>`const fixture=${inlineJson(scan)};`)
 .replace(/^const scene=await fetch[^\n]+$/m,()=>`const scene=${inlineJson(scene)};`);
if(app.includes('await fetch('))throw new Error('Unpackaged fixture fetch.');
const compiled=html
 .replace('<link rel="stylesheet" href="src/ui.css">',()=>`<style>${css}</style>`)
 .replace('<script type="module" src="src/app.mjs"></script>',()=>`<script type="module">\n${inlineModule(nav)}\n${inlineModule(iso)}\n${app}\n</script>`);
if(compiled.includes('src/app.mjs'))throw new Error('Packaging entry point unchanged.');
await mkdir(new URL('results/media/',base),{recursive:true});
await writeFile(new URL('results/media/DW-Drive-Lab-Offline.html',base),compiled);
