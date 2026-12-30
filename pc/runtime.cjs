const ports=require('./ports.cjs');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dir=process.env.CAFE_MODELS||path.resolve(__dirname,'../../../work'),base='http://127.0.0.1:'+ports.llm;
let gpu,stt,transcribing=0,active=0;
let synth,seq=0;
const waiting=new Map();
function startVoice(){
 const child=synth=require('node:child_process').spawn(path.join(dir,'py/python.exe'),['-X','utf8',path.join(__dirname,'voice.py')],{windowsHide:true,stdio:['pipe','pipe','inherit']});
 require('node:readline').createInterface({input:child.stdout}).on('line',line=>{
  if(!line.startsWith('{'))return;
  try{const j=JSON.parse(line);waiting.get(j.id)?.(j.audio)}catch{}
 });
 child.stdin.on('error',()=>{});
 const fail=()=>{if(synth!==child)return;synth=null;for(const cb of waiting.values())cb()};
 child.on('error',fail);child.on('exit',fail)
}
function generate(job){
 if(!synth)startVoice();
 const id=++seq;
 return new Promise(resolve=>{
 const timer=setTimeout(()=>{waiting.get(id)?.();synth?.kill()},60000);
 waiting.set(id,a=>{clearTimeout(timer);waiting.delete(id);resolve(a)});
 synth.stdin.write(JSON.stringify({...job,id})+'\n')
 })
}
async function voiceRoute(req,res,end){
 if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return end(403,{});
 let raw='';req.setEncoding('utf8');for await(const part of req){raw+=part;if(raw.length>3000)return end(413,{})}
 let job;try{job=JSON.parse(raw)}catch{return end(400,{})}
 if(typeof job?.text!=='string'||!job.text.trim()||job.text.length>500||!['F1','F2','F3','M1','M2'].includes(job.voice)||![0.94,1.04,1.14].includes(job.speed))return end(400,{});
 if(waiting.size>=4)return end(429,{});
 const audio=await generate({text:job.text,voice:job.voice,speed:job.speed});
 if(!audio)return end(503,{});
 res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'}).end(Buffer.from(audio,'base64'))
}

const server=http.createServer(async(req,res)=>{
const end=(status,data)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data));
try{
if(req.method==='POST'&&req.url==='/speak')return await voiceRoute(req,res,end);

if(req.method==='GET'&&req.url==='/voice-health')return end((await fetch('http://127.0.0.1:'+ports.stt+'/',{signal:AbortSignal.timeout(2000)})).ok?200:503,{});
if(req.method==='POST'&&req.url==='/listen'){
 if(req.headers['content-type']!=='audio/pcm'||req.headers['sec-fetch-site']==='cross-site')return end(403,{});
 if(transcribing>=3)return end(429,{});
 const parts=[];let n=0;
 for await(const chunk of req){n+=chunk.length;if(n>1050000)return end(413,{});parts.push(chunk)}
 if(n<3200||n%2)return end(400,{});
 const wav=Buffer.alloc(44);wav.write('RIFF');wav.writeUInt32LE(n+36,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n,40);
 const form=new FormData();form.append('file',new Blob([wav,...parts],{type:'audio/wav'}),'voice.wav');form.append('language','ko');form.append('response_format','json');
 transcribing++;
 try{const r=await fetch('http://127.0.0.1:'+ports.stt+'/inference',{method:'POST',body:form,signal:AbortSignal.timeout(25000)});if(!r.ok)return end(503,{});return end(200,{text:(await r.json()).text.trim()})}finally{transcribing--}
}
if(req.method==='GET'&&req.url==='/health')return end((await fetch(base+'/health',{signal:AbortSignal.timeout(2000)})).ok?200:503,{model:'Qwen3-14B'});
return end(404,{})
}catch{if(res.headersSent)return res.end();return end(503,{})}
});
server.listen(ports.runtime,'127.0.0.1',()=>{
startVoice();
stt=require('node:child_process').spawn(path.join(dir,'stt/Release/whisper-server.exe'),['-m',path.join(dir,'turbo.bin'),'--host','127.0.0.1','--port',String(ports.stt),'-l','ko','-t','6',...(process.env.CAFE_GPU_LAYERS==='0'?['-ng']:[])],{stdio:['ignore','ignore','ignore'],windowsHide:true});
gpu=require('node:child_process').spawn(path.join(dir,'llama/llama-server.exe'),['-m',path.join(dir,'q3.gguf'),'--host','127.0.0.1','--port',String(ports.llm),'-ngl',process.env.CAFE_GPU_LAYERS||'99','-c','12288','--reasoning','on','--reasoning-budget','512','-np','1','--alias','qwen'],{stdio:'inherit',windowsHide:true});
gpu.on('exit',code=>process.exit(code||0));console.log('http://127.0.0.1:'+ports.runtime+'/')
});
process.on('exit',()=>{gpu?.kill();stt?.kill();synth?.kill()});






