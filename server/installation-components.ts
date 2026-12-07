// Read-only bounded component discovery shared by desktop adapters. A matching
// filename is a candidate for an existing adapter, never proof of protocol/login.
import {existsSync, lstatSync, opendirSync, realpathSync} from "node:fs";
import {basename, isAbsolute, join, relative, resolve, sep} from "node:path";

export interface ComponentInventory {
  matches: string[];
  selected?: string;
  checked: string[];
  partial: boolean;
  packedArchive: boolean;
  issues: Array<"unreadable" | "limit" | "outside-root">;
}
export function installationComponents(root: string, names: readonly string[], preferred: readonly string[] = [], limits: {entries?:number;depth?:number;milliseconds?:number} = {}): ComponentInventory {
  const result:ComponentInventory={matches:[],checked:[],partial:false,packedArchive:existsSync(join(root,"app.asar")),issues:[]};
  const max=limits.entries??2048,depth=limits.depth??6,deadline=Date.now()+(limits.milliseconds??200);
  const allowed=new Set(names.map(n=>n.toLowerCase()));let visited=0;
  const issue=(value:ComponentInventory["issues"][number])=>{result.partial=true;if(!result.issues.includes(value))result.issues.push(value);};
  let canonical:string;
  try {canonical=realpathSync(root);}catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")issue("unreadable");return result;}
  const within=(file:string)=>{const rel=relative(canonical,realpathSync(file));return !isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+sep)&&!resolve(file).startsWith("\\\\");};
  const consider=(file:string)=>{
    if(!result.checked.includes(file))result.checked.push(file);
    try{const stat=lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink())return;if(!within(file)){issue("outside-root");return;}if(allowed.has(basename(file).toLowerCase())&&!result.matches.includes(file))result.matches.push(file);}catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")issue("unreadable");}
  };
  for(const file of preferred)consider(file);
  const queue=[{dir:root,level:0}];
  while(queue.length){
    if(visited>=max||Date.now()>deadline){issue("limit");break;}
    const {dir,level}=queue.shift()!;
    try{
      if(!within(dir)||lstatSync(dir).isSymbolicLink()){issue("outside-root");continue;}
      const handle=opendirSync(dir);
      try{for(let entry=handle.readSync();entry;entry=handle.readSync()){
        if(++visited>max||Date.now()>deadline){issue("limit");break;}
        if(entry.isSymbolicLink())continue;
        const file=join(dir,entry.name);
        if(entry.isFile()&&allowed.has(entry.name.toLowerCase()))consider(file);
        else if(entry.isDirectory()&&!/^(node_modules|\.git|cache|logs|user.?data)$/i.test(entry.name)){
          if(level<depth)queue.push({dir:file,level:level+1});else issue("limit");
        }
      }}finally{handle.closeSync();}
    }catch{issue("unreadable");}
  }
  result.selected = preferred.find(path=>result.matches.includes(path)) ?? (!result.partial && result.matches.length===1 ? result.matches[0] : undefined);
  return result;
}
