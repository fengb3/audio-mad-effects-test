const $=id=>document.getElementById(id), C=$('screenCanvas'), audio=new Audio(), media=new WeakMap()
let P={format:'ytpmv-material-effects',fps:60,bpm:120,delay:0,tracks:[]},T,F=0,mode='对轨',timer,serial=0,busy=false
const blank=()=>({frameRules:{flip:'关闭',turn:0},quality:'QUALITY_HIGH',alternate:false,name:'测试图',kind:'test',speed:1,start:0,end:59,play:'正放',tail:'定格',x:0,y:0,size:100,delay:0,channel:0,track:-1,notes:[],before:'虚拟',flip:'关闭',turn:0,parts:[],fx:[effect()],mask:[],motion:'整体'})
function effect(){return {type:'缩放',a:125,b:100,y0:125,y1:100,lock:true,len:30,ease:'线性',curve:'0.25,0.1,0.25,1',angle:0,hz:15,seed:1,offset:0}}
function canvas(w=960,h=540){return Object.assign(document.createElement('canvas'),{width:w,height:h})}
function test(){T=startup(blank());P.tracks.push(T);media.set(T,{src:sample()});ui()}
function sample(){
 let c=canvas(),g=c.getContext('2d')
 for(let i=0;i<8;i++){g.fillStyle=['#b9fa72','#6555ea','#ff855d','#ffe685'][i%4];g.fillRect(i*120,0,120,540)}
 g.fillStyle='#151722';g.beginPath();g.arc(480,270,204,0,7);g.fill()
 g.fillStyle='white';g.font='bold 116px Arial';g.fillText('BEAT',320,310)
 return c
}
function pick(accept,multiple=false){return new Promise(resolve=>{
 let i=document.createElement('input');i.type='file';i.accept=accept;i.multiple=multiple
 i.onchange=()=>resolve([...i.files]);i.oncancel=()=>resolve([]);i.click()
})}
async function link(t,f){
 if(f.type.startsWith('video')){
 let obj=await videoInput(f)
 media.set(t,obj);Object.assign(t,{sourceWidth:obj.src.width,sourceHeight:obj.src.height,name:f.name,kind:'video'});return
 }
 let s=new Image();s.src=URL.createObjectURL(f);await s.decode()
 let v=false
 Object.assign(t,{sourceWidth:s.width,sourceHeight:s.height,name:f.name,kind:v?'video':'image'})
 media.set(t,{src:s})
}
async function add(replace=false){
 stop()
 for(let f of await pick('image/*,video/*',!replace)){
 let t=replace?T:startup(blank());await link(t,f)
 if(replace&&t.kind==='video'){t.end=Math.min(maxFrame(),t.end);t.start=Math.min(t.end,t.start)}
 if(!replace){P.tracks.push(t);T=t;t.end=maxFrame();delete t.pixelX;delete t.pixelY}
 ui()
 }}
async function music(){let [f]=await pick('audio/*');if(f){audio.src=URL.createObjectURL(f);P.audio=f.name;ui()}}
function midi(buf){
 let d=new DataView(buf),i=0,read=()=>d.getUint8(i++),num=n=>{let a=0;while(n--)a=a*256+read();return a}
 function variable(){let v=0,b;do{b=read();v=v*128+(b&127)}while(b&128);return v}
 if(num(4)!=0x4d546864||num(4)!=6||num(2)>1)throw Error('仅支持标准 MIDI 0/1')
 let count=num(2),ppq=num(2),events=[]
 if(!ppq||ppq>=32768)throw Error('需要 PPQ 时基')
 for(let track=0;track<count;track++){
 if(num(4)!=0x4d54726b)throw Error('轨道损坏')
 let end=num(4)+i,tick=0,status
 while(i<end){
 tick+=variable()
 if(d.getUint8(i)>=128)status=read()
 if(status===255){let type=read(),n=variable();if(type===81&&n===3)events.push({tick,tempo:num(3)});else i+=n}
 else if(status>=240){let n=variable();i+=n}
 else {let key=read(),op=status>>4,vel=op===12||op===13?0:read()
 if(op===9&&vel)events.push({tick,track,channel:(status&15)+1,key})}
 }}
 let time=0,last=0,tempo=500000,notes=[]
 for(let e of events.sort((a,b)=>a.tick-b.tick)){
 time+=(e.tick-last)*tempo/1e6/ppq;last=e.tick
 if(e.tempo)tempo=e.tempo;else notes.push({...e,time})
 }return notes
}
async function bind(){let [f]=await pick('.mid,.midi');if(f){T.notes=midi(await f.arrayBuffer());T.midi=f.name;T.track=-1;T.channel=0;ui()}}
let noteCache
function notes(){
 if(noteCache?.track===T)return noteCache.values
 let seen=new Set()
 return T.notes.filter(n=>(T.track<0||T.track===n.track)&&(!T.channel||T.channel===n.channel)).map(n=>({...n,frame:Math.ceil(n.time*P.fps-1e-7)+Math.round(T.delay*P.fps/1000)})).sort((a,b)=>a.frame-b.frame).filter(n=>{
 if(seen.has(n.frame))return false
 seen.add(n.frame);return true})
}
function maxFrame(){return Math.max(0,Math.ceil((media.get(T)?.src.duration||1)*P.fps/Math.abs(T.speed)-1e-7)-1)}
function length(){return Math.max(1,T.play==='往返'?2*(T.end-T.start)+1:T.end-T.start+1,...[...T.fx,...T.mask,...T.parts.flatMap(p=>p.fx)].map(e=>e.len+1))}
function range(){return Math.max(0,Math.ceil((audio.duration||0)*P.fps+P.delay*P.fps/1000)-1,(notes().at(-1)?.frame||0)+length()-1)}
let refs=[]
function field(o,k,label,options,min=-99999,max=99999){
 let id=refs.push([o,k])-1,v=o[k],attr=' onchange="change('+id+',this)"'
 return '<label>'+label+(options?'<select'+attr+'>'+options.map(x=>'<option '+(x==v?'selected':'')+'>'+x+'</option>').join('')+'</select>':'<input '+attr+(typeof v==='boolean'?' type=checkbox '+(v?'checked':''):typeof v==='number'?' type=number step=any min='+min+' max='+max+' value='+v:' value="'+esc(v)+'"')+'>')+'</label>'
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function change(id,input){
 let opened=[...edit.querySelectorAll('details')].map(d=>d.open)
 let [o,k]=refs[id]
 o[k]=input.type==='checkbox'?input.checked:typeof o[k]==='number'?Math.max(+input.min||-99999,Math.min(+input.max||99999,+input.value)):input.value
 if(k==='useSource'){
 let [w,h]=sourceSize(T),scale=ratio(T)||1
 if(T.useSource){T.pixelX=w/2+T.x/scale;T.pixelY=h/2+T.y/scale}
 else{T.x=(T.pixelX-w/2)*scale;T.y=(T.pixelY-h/2)*scale}
 }
 if(k==='type'&&o.len&&['震动','方向模糊','高斯模糊','白闪','曝光'].includes(o.type)){o.len=10;o.a=({震动:20,方向模糊:20,高斯模糊:6,白闪:65,曝光:1})[o.type];o.b=0}
 if(k==='speed'||k==='fps'){
 let ratio=k==='fps'?o.fps/P.previousFps:Math.abs(T.previousSpeed/Math.max(.1,Math.abs(o.speed)))
 if(Number.isFinite(ratio)&&ratio>0)for(let t of k==='fps'?P.tracks:[T]){
 let frozen=t.start===t.end
 t.start=Math.round(t.start*ratio);t.end=frozen?t.start:Math.max(t.start,Math.round((t.end+1)*ratio)-1)
 if(k==='fps')for(let e of [...t.fx,...t.mask,...t.parts.flatMap(p=>p.fx)])e.len=Math.max(1,Math.round(e.len*ratio))
 }}
 if(k==='speed')o.speed=Math.sign(o.speed||1)*Math.max(.1,Math.abs(o.speed))
 if(['fps','speed','start','end'].includes(k)){T.start=Math.min(maxFrame(),Math.round(T.start));T.end=Math.max(T.start,Math.min(maxFrame(),Math.round(T.end)))}
 if(!out.open){ui();edit.querySelectorAll('details').forEach((d,i)=>d.open=opened[i])}
}
function effects(a,name,inside=false){
 let idx=refs.push([a])-1
 return '<h4>'+name+' <button onclick="refs['+idx+'][0].push(effect());ui()">＋</button></h4>'+a.map((e,j)=>{
 let f=(...args)=>field(e,...args)
 return '<details><summary>'+e.type+' · '+e.len+' 帧</summary>'+f('type','',['缩放','透明度','平移','旋转','震动',...(inside?['高斯模糊','方向模糊','白闪','曝光']:[])])+f('a','起')+f('b','止')+(e.type==='缩放'?f('lock','锁 XY'):'')+((e.type==='缩放'&&!e.lock)||e.type==='平移'?f('y0','Y 起')+f('y1','Y 止'):'')+(e.type==='震动'?f('seed','种子')+f('hz','Hz',null,0):e.type==='曝光'?f('offset','线性偏移'):'')+(e.type==='方向模糊'?f('angle','角度'):'')+f('len','持续',null,1)+f('ease','',['线性','缓入','缓出','贝塞尔'])+'<button onclick="libraryPanel(refs['+idx+'][0]['+j+'])">曲线编辑</button>'+(e.ease==='贝塞尔'?f('curve','控制点'):'')+'<button onclick="refs['+idx+'][0].splice('+j+',1);ui()">删除</button></details>'
 }).join('')
}
function shape(){T.parts.push({type:'矩形',op:'并集',w:500,h:400,x:0,y:0,r:0,n:5,angle:0,flip:'关闭',turn:0,side:'居中',ax:0,ay:0,line:0,color:'#ffffff',alpha:100,fx:[]});ui()}
function ui(){
 initTrack(T)
 P.previousFps=P.fps;T.previousSpeed=T.speed
 refs=[]
 project.innerHTML=field(P,'fps','FPS',[30,60])+field(P,'bpm','BPM',null,1)+field(P,'delay','音频 ms')+esc(P.audio||'')
 tracks.innerHTML=P.tracks.map((t,i)=>'<button class="'+(t===T?'on':'')+'" onclick="stop();T=P.tracks['+i+'];ui()">'+(i+1)+'　'+esc(t.name)+' '+esc(t.memo||'')+'</button>').join('')
 let f=(...args)=>field(T,...args)
 $('title').textContent=T.name
 edit.innerHTML='<button onclick="copyTrack()">复制素材</button>'+f('memo','备注')+'<button onclick="add(true)">重新关联</button> <button onclick="removeTrack()">移除轨道</button><h4>音符触发</h4><button onclick="bind()">导入 MIDI</button> '+esc(T.midi||'')+'<br>'+f('track','分轨',[-1,...new Set(T.notes.map(n=>n.track))])+f('channel','通道',[0,...new Set(T.notes.map(n=>n.channel))])+f('delay','延后 ms')+'<br><small>'+notes().length+' 音 · -1 全轨 / 0 全通道</small><details open><summary>素材与选段</summary>'+f('useSource','源像素位置')+(T.useSource?f('pixelX','源 X')+f('pixelY','源 Y'):f('x','X')+f('y','Y'))+f('useMotionPivot','独立动效轴')+(T.useMotionPivot?f('axisX','动效轴 X')+f('axisY','动效轴 Y'):'')+f('size','大小 %')+f('nativeSize','原像素 100%')+f('staticAngle','静态角度')+f('anchorX','旋转轴 X')+f('anchorY','旋转轴 Y')+'<small>源 '+sourceSize(T).join('×')+'</small>'+f('speed','倍速',null,-8,8)+f('alternate','奇数音反向')+f('start','首帧')+f('end','尾帧')+f('play','',['正放','倒放','往返'])+f('tail','',['定格','隐藏'])+' 上限 '+maxFrame()+'</details>'+f('before','首音前',['虚拟','隐藏','原始','起始','结束'])+f('flip','交替',['关闭','水平','垂直','四步'])+f('turn','交替旋转°')+rules(T.frameRules,'框')+effects(T.fx,'素材动效',true)+'<h4>组合框 <button onclick="shape()">＋</button></h4>'+f('scaleStroke','描边随缩放')+f('motion','',['整体','独立'])+T.parts.map((p,j)=>{
 let g=(...args)=>field(p,...args)
 return '<details><summary>'+ (j+1)+' · '+p.type+' / '+p.op+'</summary>'+g('type','',['矩形','椭圆','正多边形','多角星'])+g('op','',['并集','交集','相减','异或'])+g('w','宽',null,1)+g('h','高',null,1)+g('n','角',null,3,100)+(p.type==='多角星'?g('outer','外径 %',null,1,500)+g('inner','内径 %',null,1,500):'')+g('r','圆角',null,0)+g('x','X')+g('y','Y')+g('angle','旋转')+g('ax','轴 X')+g('ay','轴 Y')+g('line','描边',null,0)+g('side','',['内侧','居中','外侧'])+rules(p,'分项')+g('color','颜色')+g('alpha','线 %',null,0,100)+effects(p.fx,'独立动效')+'<button onclick="T.parts.splice('+j+',1);ui()">删除形状</button></details>'
 }).join('')+effects(T.mask,'整体框动效')+'<hr><button onclick="stylePreset(0)">弹入</button> <button onclick="stylePreset(1)">冲击</button> <button onclick="activeEffect=null;libraryPanel()">预设库与默认值</button> <button onclick="preset(true)">存预设</button> <button onclick="preset(false)">用预设</button>'
 seek.max=Math.max(600,range(),Math.ceil((audio.duration||0)*P.fps))
 draw()
}
function removeTrack(){if(P.tracks.length===1)return;P.tracks.splice(P.tracks.indexOf(T),1);T=P.tracks[0];ui()}
function preset(write){let k=prompt('预设名称，已有：'+Object.keys(localStorage).filter(k=>k.startsWith('拍切/')).join(' '));if(!k)return
 k='拍切/'+k
 let {frameRules,alternate,fx,parts,mask,motion,before,flip,turn}=T
 if(write)localStorage[k]=JSON.stringify({frameRules,alternate,fx,parts,mask,motion,before,flip,turn})
 else if(localStorage[k]){Object.assign(T,JSON.parse(localStorage[k]));ui()}}

function ease(e,u){
 if(e.ease==='缓入')return u*u
 if(e.ease==='缓出')return 1-(1-u)**2
 if(e.ease!=='贝塞尔')return u
 let [x,y,z,w]=e.curve.split(',').map(Number),l=0,r=1
 const cubic=(a,b,t)=>3*t*(1-t)*((1-t)*a+t*b)+t**3
 for(let i=0;i<24;i++){let m=(l+r)/2;if(cubic(x,z,m)<u)l=m;else r=m}
 return cubic(y,w,r)
}
function calc(list,f){
 let q={x:0,y:0,s:1,t:1,r:0,o:1,light:0,flash:0,blur:[]}
 for(let e of list){
 let u=f>=e.len?1:ease(e,Math.max(0,f/e.len)),a=e.a+(e.b-e.a)*u,b=e.y0+(e.y1-e.y0)*u
 switch(e.type){
 case '缩放':q.s*=a/100;q.t*=(e.lock?a:b)/100;break
 case '透明度':q.o*=a/100;break
 case '平移':q.x+=a;q.y+=b;break
 case '旋转':q.r+=a;break
 case '震动':if(f<e.len)shake(q,e,f,u);break
 case '曝光':q.light+=a;q.offset=(q.offset||0)+(e.offset||0);break
 case '高斯模糊':if(f<e.len)q.gauss=Math.hypot(q.gauss||0,e.a*(1-u));break
 case '白闪':if(f<e.len)q.flash+=e.a*(1-u)/100;break
 case '方向模糊':if(f<e.len&&e.a)q.blur.push([e.a*(1-u),e.angle*Math.PI/180])
 }}
 return q
}
function state(frame,modeName){
 let n=0,f=frame
 if(modeName==='对轨'){
 let ns=T.midi||T.notes.length?notes():[{frame:0}]
 {
 n=ns.findLastIndex(e=>e.frame<=frame)
 if(n<0){
 if(T.before==='隐藏'||(T.kind==='video'&&T.start!==T.end&&T.tail==='隐藏'))return
 return {f:T.before==='起始'?0:Infinity,n:-1,raw:T.before==='原始'}}
 f-=ns[n].frame
 }}else if(modeName!=='单音'){
 let period=modeName==='循环'?length():60*P.fps/P.bpm
 n=Math.floor((frame+.499999)/period);f=frame-Math.round(n*period)
 }
 let span=T.end-T.start
 if(T.kind==='video'&&span>0&&f>(T.play==='往返'?2*span:span)&&T.tail==='隐藏')return
 return {f,n}
}
function transform(g,q,x=0,y=0){
 g.translate(x+q.x,y+q.y);g.rotate(q.r*Math.PI/180);g.scale(q.s,q.t);g.translate(-x,-y)
}
function clamp(x){return Math.min(1,Math.max(0,x))}

function bounds(c){
 let {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data,l=w,r=-1,t=h,b=-1
 for(let i=3;i<d.length;i+=4)if(d[i]){
 let x=(i>>2)%w,y=Math.floor((i>>2)/w)
 l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 return r<0?null:[l,t,r,b]
}
async function render(c,frame,m,exporting=false){
 let g=c.getContext('2d'),w=c.width,h=c.height,s=w/960,st=evaluateFrame(frame,m),obj=media.get(T),src=exporting?obj?.src:obj?.still||obj?.src
 g.clearRect(0,0,w,h)
 if(!st||!src)return
 let {matrix,q,shape:shapeData,index,time}=st
 if(obj.sink&&src===obj.src){
 let hit=await obj.sink.getCanvas(obj.first+time+1e-8)
 if(!hit)throw Error('无对应视频帧 '+index)
 obj.last=src=hit.canvas
 }
 let mask=canvas(w,h),a=mask.getContext('2d')
 if(shapeData){
 a.translate(w/2,h/2);a.scale(s,s);a.fill(shapeData.path,'evenodd')
 }
 let sw=src.width,sh=src.height,k=ratio(T)
 g.save();g.scale(s,s);g.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f)
 g.drawImage(pixelsAt(src,q),-sw*k/2,-sh*k/2,sw*k,sh*k);g.restore()
 g.globalCompositeOperation='destination-in';g.fillStyle='rgba(0,0,0,'+clamp(q.o)+')';g.fillRect(0,0,w,h)
 if(T.parts.length){g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0)}
 g.globalCompositeOperation='source-over';if(shapeData){
 let p=T.parts[0],u=canvas(w,h),ctx=u.getContext('2d')
 if(!p.line)return
 ctx.translate(w/2,h/2);ctx.scale(s,s);ctx.lineJoin='round'
 ctx.lineWidth=strokeSize(shapeData)*(p.side==='居中'?1:2);ctx.strokeStyle=p.color
 ctx.stroke(shapeData.path);ctx.resetTransform()
 if(p.side!=='居中'){ctx.globalCompositeOperation=p.side==='内侧'?'destination-in':'destination-out';ctx.drawImage(mask,0,0)}
 g.globalAlpha=clamp(p.alpha/100*shapeData.opacity);g.drawImage(u,0,0);g.globalAlpha=1
 }
}
let queue=Promise.resolve()
function draw(){
 $('inspection').textContent=''
 let id=++serial
 pos.value=F;seek.value=F
 info.textContent=mode+'　·　'+P.fps+' fps　 /　'+(media.has(T)?media.get(T).still?'截帧预览':'原素材':'缺失媒体，请重新关联')+'　 /　自动范围 0 – '+range()
 return queue=queue.catch(console.error).then(()=>{if(id===serial){let target=canvas();return render(target,F,mode).then(()=>{if(id===serial||T.kind==='video'){let ctx=C.getContext('2d');ctx.clearRect(0,0,960,540);ctx.drawImage(target,0,0)}})}})
}
function stop(){cancelAnimationFrame(timer);audio.pause()}
function jump(f){stop();F=Math.max(0,Math.round(f));draw()}
function play(m){
 stop();mode=m;if(mode!=='对轨'||F>=+seek.max)F=0
 let start=performance.now()-F*1000/P.fps
 function step(){
 let ms=performance.now()-start,next=Math.floor(ms*P.fps/1000)
 if(m==='对轨'&&audio.src&&ms>=P.delay&&audio.paused&&!audio.ended){audio.currentTime=(ms-P.delay)/1000;audio.play().catch(()=>{})}
 if(next!==F){F=next;draw()}
 if(F>=(m==='单音'?length()-1:+seek.max))stop();else timer=requestAnimationFrame(step)}
 if(audio.src)audio.currentTime=0
 draw();step()
}
function freeze(){stop();let o=media.get(T);if(!o||o.sink&&!o.last)return
 if(o.still)o.still=null
 else {let s=o.last||o.src;o.still=canvas(s.videoWidth||s.width,s.videoHeight||s.height);o.still.getContext('2d').drawImage(s,0,0)}
 draw()}
C.onpointerdown=e=>{
 stop();C.setPointerCapture(e.pointerId)
 let keyX=T.useSource?'pixelX':'x',keyY=T.useSource?'pixelY':'y'
 let x=T[keyX],y=T[keyY],k=960/C.clientWidth/(T.useSource?Math.max(.0001,ratio(T)):1)
 C.onpointermove=v=>{let dx=(v.clientX-e.clientX)*k,dy=(v.clientY-e.clientY)*k
 if(v.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}
 T[keyX]=x+Math.round(dx);T[keyY]=y+Math.round(dy);draw()}
 C.onlostpointercapture=()=>{C.onpointermove=null;ui()}
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}

let dir,settings={quality:'QUALITY_HIGH',type:'PNG',width:960,height:540,fps:60,start:0,end:59,bg:'#202020',crop:false}
function options(){
 stop();if(!media.has(T))return alert('请先关联素材')
 Object.assign(settings,{fps:P.fps,start:0,end:range()})
 let f=(...a)=>field(settings,...a)
 out.innerHTML='<h2>导出当前轨</h2>'+f('type','格式',['PNG','纯色 MP4','双 MP4'])+f('quality','质量',['QUALITY_LOW','QUALITY_MEDIUM','QUALITY_HIGH','QUALITY_VERY_HIGH'])+f('bg','背景')+'<br>'+f('width','宽',null,2,4096)+f('height','高',null,2,4096)+f('fps','FPS',[30,60])+'<br>'+f('start','首帧',null,0)+f('end','尾帧',null,0)+f('crop','全段裁切')+'<p>范围使用项目帧，画布比例 16:9</p><button onclick="choose()">选择目录</button> <span id="folder">'+esc(dir?.name||'浏览器下载')+'</span><hr><button onclick="out.close()">关闭</button> <button class="on" onclick="run()">开始导出</button> <span id="progress"></span>'
 out.showModal()
}
async function choose(){dir=await showDirectoryPicker({mode:'readwrite'});folder.textContent=dir.name}
async function write(name,data){
 if(!dir)return download(data,name)
 let file=await dir.getFileHandle(name,{create:true}),stream=await file.createWritable()
 await stream.write(data);await stream.close()
}

async function run(){
 if(busy)return
 busy=true;out.querySelectorAll('button,input,select').forEach(el=>el.disabled=true)
 let {width:w,height:h,fps,start,end,type,crop,bg}=settings
 try{
 if([w,h,start,end].some(x=>!Number.isInteger(x))||end<start||w*9!==h*16||w%2||h%2)throw Error('请检查整数帧范围和 16:9 偶数尺寸')
 if(!dir&&window.showDirectoryPicker&&confirm('流式写入文件夹？取消则使用浏览器下载'))await choose()
 await queue
 let c=canvas(w,h),l=0,t=0,r=w-1,b=h-1,total=Math.ceil((end-start+1)*fps/P.fps)
 if(crop){
 l=w;t=h;r=b=-1
 for(let i=0;i<=end-start;i++){
 progress.textContent='扫描 '+i
 await render(c,start+i,'对轨',true)
 let box=bounds(c)
 if(box){l=Math.min(l,box[0]);t=Math.min(t,box[1]);r=Math.max(r,box[2]);b=Math.max(b,box[3])}
 }
 if(r<0)throw Error('选段全透明')
 l-=l%2;t-=t%2;r=Math.min(w-1,r|1);b=Math.min(h-1,b|1)
 }
 let W=r-l+1,H=b-t+1,tmp=canvas(W,H),g=tmp.getContext('2d'),name='beat_'+Date.now(),dual=type==='双 MP4'
 let color=type==='PNG'?null:await encode(W,H,fps,name+(dual?'_color':'')),alpha=dual?await encode(W,H,fps,name+'_mask'):null
 for(let i=0;i<total;i++){
 progress.textContent=(i+1)+' / '+total
 await render(c,start+Math.floor(i*P.fps/fps),'对轨',true)
 g.clearRect(0,0,W,H)
 if(color){if(!dual){g.fillStyle=bg;g.fillRect(0,0,W,H)}}
 g.drawImage(c,-l,-t)
 if(!color)await write(name+'_'+String(i+start).padStart(6,'0')+'.png',await new Promise(ok=>tmp.toBlob(ok)))
 else{
 if(dual){
 let pixels=g.getImageData(0,0,W,H)
 for(let j=3;j<pixels.data.length;j+=4)pixels.data[j]=255
 g.putImageData(pixels,0,0)
 }
 await color.push(tmp,i)
 if(alpha){
 g.clearRect(0,0,W,H);g.drawImage(c,-l,-t);g.globalCompositeOperation='source-in';g.fillStyle='white';g.fillRect(0,0,W,H)
 g.globalCompositeOperation='destination-over';g.fillStyle='black';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over'
 await alpha.push(tmp,i)}
 }}
 if(color)await color.finish()
 if(alpha)await alpha.finish()
 progress.textContent='完成 '+total+' 帧 · '+W+'×'+H+' 偏移 '+l+','+t
 }catch(e){progress.textContent=e.message;console.error(e)}finally{busy=false;out.querySelectorAll('button,input,select').forEach(el=>el.disabled=false)}
}
out.oncancel=e=>{if(busy)e.preventDefault()}
window.onunhandledrejection=e=>msg.textContent=e.reason.message
test()

