import type { InstanceConfigMap } from "./contracts.ts";

type Registry = { load(configs:InstanceConfigMap):Promise<unknown>; disposeAll():Promise<unknown> };
const starting=new Set<Registry>();
/** A timed-out driver may finish later. Keep capacity occupied until then and dispose its late result. */
export async function loadVerificationRegistry(registry:Registry,configs:InstanceConfigMap,signal:AbortSignal,timeoutMs=15000) {
  signal.throwIfAborted();
  if(starting.size>=2)throw Error("Verification startup is busy; retry after the earlier driver exits / 验证启动仍占用资源，请稍后重试");
  starting.add(registry);
  let abandoned=false;
  const loading=Promise.resolve().then(()=>registry.load(configs));
  let timer:ReturnType<typeof setTimeout>|undefined;
  let abort:()=>void=()=>{};
  const stopped=new Promise<never>((_,reject)=>{
    abort=()=>reject(Error("Verification startup cancelled / 验证启动已取消"));
    signal.addEventListener('abort',abort,{once:true});
    timer=setTimeout(()=>reject(Error("Verification startup timed out; original settings retained / 驱动启动超时，已保留原配置")),timeoutMs);
  });
  try {await Promise.race([loading,stopped]);signal.throwIfAborted();}
  catch(error){abandoned=true;throw error;}
  finally{
    clearTimeout(timer);signal.removeEventListener('abort',abort);
    void loading.catch(()=>{}).then(async()=>{try{if(abandoned)await registry.disposeAll();}finally{starting.delete(registry);}}).catch(()=>{});
  }
}
