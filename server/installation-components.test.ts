import {mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join} from "node:path";
import {afterEach,it,expect,vi} from "vitest";
import {installationComponents} from "./installation-components.ts";
const roots:string[]=[];
const root=()=>{const path=mkdtempSync(join(tmpdir(),"component-inventory-"));roots.push(path);return path;};
const touch=(path:string)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,"Never execute this fixture");return path;};
afterEach(()=>{vi.restoreAllMocks();for(const path of roots.splice(0))rmSync(path,{recursive:true,force:true});});
it("finds relocated versioned components without running any program",()=>{
 const dir=root(),file=touch(join(dir,"用户 安装","v2","tools","cli","agent.mjs"));
 expect(installationComponents(dir,["agent.mjs"]).selected).toBe(file);
});
it("does not guess between multiple relocated copies",()=>{
 const dir=root(),a=touch(join(dir,"v1/agent.mjs")),b=touch(join(dir,"v2/agent.mjs"));
 const result=installationComponents(dir,["agent.mjs"]);expect(result.matches).toEqual(expect.arrayContaining([a,b]));expect(result.selected).toBeUndefined();
 expect(installationComponents(dir,["agent.mjs"],[b]).selected).toBe(b);
});
it("reports packed content separately instead of claiming there is no runtime",()=>{
 const dir=root();touch(join(dir,"app.asar"));expect(installationComponents(dir,["agent.mjs"])).toMatchObject({packedArchive:true,matches:[],partial:false});
});
it("skips dependency caches and user data",()=>{
 const dir=root();for(const name of ["node_modules","cache","userdata","logs"]){touch(join(dir,name,"agent.mjs"));}
 expect(installationComponents(dir,["agent.mjs"]).matches).toEqual([]);
});
it("reports depth and entry limits as incomplete",()=>{
 const dir=root();touch(join(dir,"a/b/c/agent.mjs"));
 expect(installationComponents(dir,["agent.mjs"],[],{depth:0}).issues).toContain("limit");
 expect(installationComponents(dir,["agent.mjs"],[],{entries:0}).partial).toBe(true);
});
it("does not infer a unique relocated component from an incomplete inventory",()=>{
 const dir=root(),file=touch(join(dir,"agent.mjs"));touch(join(dir,"other/deeper/agent.mjs"));
 const result=installationComponents(dir,["agent.mjs"],[],{depth:0});
 expect(result).toMatchObject({matches:[file],partial:true});expect(result.selected).toBeUndefined();
 expect(installationComponents(dir,["agent.mjs"],[file],{depth:0}).selected).toBe(file);
});
it("does not follow directory junctions out of the selected installation",()=>{
 const dir=root(),outside=root();touch(join(outside,"agent.mjs"));symlinkSync(outside,join(dir,"linked"),process.platform==="win32"?"junction":"dir");
 expect(installationComponents(dir,["agent.mjs"]).matches).toEqual([]);
});
it("rejects a preferred path outside the installation",()=>{
 const dir=root(),file=touch(join(root(),"agent.mjs"));expect(installationComponents(dir,["agent.mjs"],[file])).toMatchObject({matches:[],partial:true,issues:["outside-root"]});
});
it("stops on the elapsed budget without claiming a complete inventory",()=>{
 const dir=root();touch(join(dir,"agent.mjs"));
 vi.spyOn(Date,"now").mockReturnValueOnce(0).mockReturnValue(201);
 expect(installationComponents(dir,["agent.mjs"])).toMatchObject({partial:true,selected:undefined,issues:["limit"]});
});
it("bounds a wide directory and allows a narrower retry",()=>{
 const dir=root();for(let i=0;i<120;i++)touch(join(dir,String(i),"agent.mjs"));
 const broad=installationComponents(dir,["agent.mjs"],[],{entries:20});expect(broad.partial).toBe(true);expect(broad.selected).toBeUndefined();
 const narrow=installationComponents(join(dir,"119"),["agent.mjs"]);expect(narrow.partial).toBe(false);expect(narrow.selected).toBe(join(dir,"119","agent.mjs"));
});
