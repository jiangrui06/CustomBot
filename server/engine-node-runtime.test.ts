import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,delimiter} from 'node:path';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {removeTempDir} from './testing/cleanup.ts';
import {bundledNodeEnvironment,bundledNodeRuntime,managedNodeForPrefix,registerManagedNodePrefix} from './engine-node-runtime.ts';
import {resolveCliSpawn} from './env-path.ts';
const dirs:string[]=[];
function fixture(){
  const resources=mkdtempSync(join(tmpdir(),'custombot-node-'));dirs.push(resources);
  const dir=join(resources,'node-runtime');mkdirSync(join(dir,'node_modules/npm/bin'),{recursive:true});
  writeFileSync(join(dir,'node.exe'),'fixture');writeFileSync(join(dir,'node_modules/npm/bin/npm-cli.js'),'fixture');
  writeFileSync(join(dir,'runtime.json'),JSON.stringify({version:'24.23.0',platform:'win32-x64'}));return {resources,dir};
}
afterEach(async()=>{vi.unstubAllEnvs();for(const dir of dirs.splice(0))await removeTempDir(dir);});
describe('scoped Windows engine runtime',()=>{
  it('requires a complete supported bundle and leaves other platforms alone',()=>{
    const f=fixture();expect(bundledNodeRuntime(f.resources,'win32')?.node).toBe(join(f.dir,'node.exe'));
    expect(bundledNodeRuntime(f.resources,'linux')).toBeNull();
    writeFileSync(join(f.dir,'runtime.json'),'{}');expect(bundledNodeRuntime(f.resources,'win32')).toBeNull();
  });
  it.skipIf(process.platform!=='win32')('changes child PATH only for the bundled executable, without mutating parent environment',()=>{
    const f=fixture();vi.stubEnv('OMB_RESOURCES_PATH',f.resources);
    const env={Path:'old-node'+delimiter+'tools',KEEP:'yes'};
    const child=bundledNodeEnvironment(join(f.dir,'node.exe'),env);
    expect(child.PATH).toBe(f.dir+delimiter+env.Path);expect(child.Path).toBeUndefined();expect(child.KEEP).toBe('yes');
    expect(env).toEqual({Path:'old-node'+delimiter+'tools',KEEP:'yes'});
    expect(bundledNodeEnvironment('other-node.exe',env)).toBe(env);
  });
  it.skipIf(process.platform!=='win32')('uses bundled Node for registered managed shims only, preserving external adjacent Node',()=>{
    const f=fixture();vi.stubEnv('OMB_RESOURCES_PATH',f.resources);
    const own=join(f.resources,'managed'),external=join(f.resources,'external');
    for(const dir of [own,external]){mkdirSync(dir);writeFileSync(join(dir,'node.exe'),'old');writeFileSync(join(dir,'tool.js'),'');writeFileSync(join(dir,'tool.cmd'),'@echo off\r\nnode "%~dp0\\tool.js" %*\r\n');}
    registerManagedNodePrefix(own);
    expect(managedNodeForPrefix(external)).toBeNull();
    expect(resolveCliSpawn(join(own,'tool.cmd'),[]).command).toBe(join(f.dir,'node.exe'));
    expect(resolveCliSpawn(join(external,'tool.cmd'),[]).command).toBe(join(external,'node.exe'));
  });
});
