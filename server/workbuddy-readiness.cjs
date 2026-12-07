// Local adaptation for WorkBuddy CLI 2.176: acknowledge this child's readiness only.
const net = require('node:net');
function startReadiness(env=process.env, pid=process.pid) {
 const socketPath=env.CODEBUDDY_SIDECAR_READY_SOCKET;
 if(!socketPath) return null;
 const token=env.CODEBUDDY_SIDECAR_READY_TOKEN, sessionId=env.CODEBUDDY_SIDECAR_READY_SESSION_ID;
 if(!token || !sessionId) throw Error('Incomplete WorkBuddy readiness configuration');
 const sockets=new Set();
 const server=net.createServer(socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});let data='';
  socket.setTimeout(5000,()=>socket.destroy());
  socket.on('data',chunk=>{
   data+=chunk; if(data.length>65536){socket.destroy();return;}
   const end=data.indexOf('\n');if(end<0)return;
   let m;try{m=JSON.parse(data.slice(0,end));}catch{socket.destroy();return;}
   const p=m.params;
   const ok=m.jsonrpc==='2.0' && m.method==='session.ready' && p?.protocolVersion===1 && p.token===token && p.sessionId===sessionId && p.pid===pid && Number.isInteger(p.port) && p.port>0 && p.port<=65535;
   socket.end(JSON.stringify({jsonrpc:'2.0',id:m.id,...(ok?{result:{ok:true}}:{error:{code:-32602,message:'Invalid readiness report'}})})+'\n');
   if(ok){clearTimeout(timer);server.close();}
  });
 });
 const timer=setTimeout(()=>{for(const s of sockets)s.destroy();server.close();},30000);timer.unref();
 server.on('error',()=>{clearTimeout(timer);process.stderr.write('WorkBuddy readiness listener failed\n');});
 server.listen(socketPath);server.unref();
 return {server, close(){clearTimeout(timer);for(const s of sockets)s.destroy();server.close();}};
}
module.exports={startReadiness};
