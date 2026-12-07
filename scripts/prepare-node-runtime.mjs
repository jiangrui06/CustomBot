// Official portable Node LTS, scoped to the Windows desktop's managed engines.
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,mkdirSync,writeFileSync,mkdtempSync,renameSync,rmSync,readdirSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
export const NODE_VERSION='24.23.0';
const archive=`node-v${NODE_VERSION}-win-x64.zip`;
const archiveHash='7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772';
const binaryHash='1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function verifyNodeRuntime(dir){
  const manifest=JSON.parse(readFileSync(join(dir,'runtime.json'),'utf8'));
  if(manifest.version!==NODE_VERSION||manifest.platform!=='win32-x64'||hash(readFileSync(join(dir,'node.exe')))!==binaryHash)throw Error('Node runtime identity mismatch');
  for(const file of ['LICENSE','node_modules/npm/bin/npm-cli.js','node_modules/npm/package.json'])if(!existsSync(join(dir,file)))throw Error(`Missing Node runtime file: ${file}`);
  for(const [file,digest] of Object.entries(manifest.files??{}))if(hash(readFileSync(join(dir,file)))!==digest)throw Error(`Node runtime file changed: ${file}`);
  if(!Object.keys(manifest.files??{}).length)throw Error('Node runtime inventory missing');
}
async function main(){
  if(process.platform!=='win32'){console.log('Managed Node runtime: Windows x64 only');return;}
  const root=fileURLToPath(new URL('../',import.meta.url)),target=join(root,'dist-native/node-runtime/win32-x64');
  if(existsSync(target)){verifyNodeRuntime(target);console.log('Node runtime already staged');return;}
  const base=join(root,'dist-native/node-runtime');mkdirSync(base,{recursive:true});
  const work=mkdtempSync(join(base,'.staging-'));
  try{
    const response=await fetch(`https://nodejs.org/dist/v${NODE_VERSION}/${archive}`,{signal:AbortSignal.timeout(120000),redirect:'error'});
    if(!response.ok)throw Error(`Node download HTTP ${response.status}`);
    const bytes=Buffer.from(await response.arrayBuffer());if(hash(bytes)!==archiveHash)throw Error('Node archive checksum mismatch');
    const zip=join(work,archive);writeFileSync(zip,bytes);
    const result=spawnSync('tar.exe',['-xf',zip,'-C',work],{encoding:'utf8',windowsHide:true,timeout:60000});
    if(result.status!==0)throw Error(result.error?.message||result.stderr||'Node extraction failed');
    const source=join(work,`node-v${NODE_VERSION}-win-x64`);
    const files={};
    for(const entry of readdirSync(source,{recursive:true,withFileTypes:true}))if(entry.isFile()){
      const file=join(entry.parentPath,entry.name);files[relative(source,file)]=hash(readFileSync(file));
    }
    writeFileSync(join(source,'runtime.json'),JSON.stringify({version:NODE_VERSION,platform:'win32-x64',archiveHash,files},null,2));
    verifyNodeRuntime(source);renameSync(source,target);console.log(`Staged Node ${NODE_VERSION} with npm and upstream licenses`);
  }finally{rmSync(work,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
