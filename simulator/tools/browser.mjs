import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
const require=createRequire(import.meta.url);
const qa=new URL('../../../cloud-toolkit/qa/',import.meta.url);
const candidate=(name)=>new URL('node_modules/'+name,qa).pathname;
const mod=(name)=>(existsSync(candidate(name))?require(candidate(name)):require(name));
const {chromium,devices}=mod('@playwright/test');
export const AxeBuilder=mod('@axe-core/playwright').default;
export {devices};
export const address=port=>`http://127.0.0.1:${port||process.env.PORT||4179}`;
export const launch=()=>chromium.launch({
 headless:true,
 ...(process.env.DW_CHROMIUM?{executablePath:process.env.DW_CHROMIUM}:{}),
 args:['--no-sandbox','--disable-gpu']
});
