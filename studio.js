function copyTrack(){
 stop()
 let from=T,copy=structuredClone(T)
 delete copy.original;delete copy.id
 copy.memo=(copy.memo+' 副本').trim()
 P.tracks.splice(P.tracks.indexOf(T)+1,0,copy)
 if(media.has(from))media.set(copy,{...media.get(from)})
 T=copy;ui()
}
async function relink(files){
 let report=[],index=new Map()
 for(let file of files){
 let key=file.name.toLowerCase()
 if(!index.has(key))index.set(key,[])
 index.get(key).push(file)
 }
 for(let t of P.tracks){
 if(t.kind==='test')continue
 let hits=index.get(t.name.toLowerCase())||[]
 if(hits.length!==1){report.push(t.name+(hits.length?' 重名，请逐轨选择':' 缺失'));continue}
 try{
 await link(t,hits[0])
 if(t.kind==='video'){
 let end=Math.max(0,Math.ceil(media.get(t).src.duration*P.fps/Math.abs(t.speed)-1e-7)-1)
 t.end=Math.min(end,t.end);t.start=Math.min(t.end,t.start)
 }
 }catch(e){report.push(t.name+' '+e.message)}
 }
 ui();$('linkReport').textContent=report.join(' · ')||'全部素材已关联'
 return report
}
function zoom(value){
 let region=$('viewport')
 C.style.width=value+'%';C.style.maxWidth='none';C.style.maxHeight='none'
 region.style.overflow='auto'
}
async function inspectCoverage(){
 stop();await queue
 let c=canvas(),g=c.getContext('2d')
 await render(c,F,mode,true)
 let b=bounds(c),s=evaluateFrame(F,mode)
 if(!s||!b)return $('inspection').textContent='当前帧无可见像素'
 let [w,h]=sourceSize(T),k=ratio(T)
 let corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,y])=>s.matrix.transformPoint({x:x*w*k/2,y:y*h*k/2}))
 let outside=corners.some(p=>p.x<-.01||p.y<-.01||p.x>960.01||p.y>540.01)
 let check=canvas(),a=check.getContext('2d')
 if(s.shape){a.translate(480,270);a.fill(s.shape.path,'evenodd');a.resetTransform()}else a.fillRect(0,0,960,540)
 a.globalCompositeOperation='destination-out'
 let obj=media.get(T),image=obj?.last||obj?.src
 if(!image)return $('inspection').textContent='请先关联素材'
 a.setTransform(s.matrix);a.drawImage(pixelsAt(image,s.q),-w*k/2,-h*k/2,w*k,h*k)
 let missing=check.getContext('2d').getImageData(0,0,960,540).data
 let count=0
 for(let i=3;i<missing.length;i+=4)if(missing[i]>128)count++
 $('inspection').textContent=(outside?'素材超出画布':'素材在画布内')+' · 框内未覆盖 '+count+' px · 可见范围 '+b.join(',')
 a.resetTransform();a.globalCompositeOperation='source-in';a.fillStyle='#ff3355';a.fillRect(0,0,960,540)
 C.getContext('2d').drawImage(check,0,0)
}
function readLibrary(){
 try{return JSON.parse(localStorage.getItem('beat-cut-library')||'{}')}catch{return {}}
}
let library={curves:{柔和:'0.42,0,0.58,1',弹性:'0.18,1.5,0.56,1'},presets:{},...readLibrary()}
function persist(){
 localStorage.setItem('beat-cut-library',JSON.stringify(library))
}
function snapshot(){
 let {fx,mask,parts,frameRules,flip,turn,before,motion,alternate,scaleStroke}=T
 return structuredClone({fx,mask,parts,frameRules,flip,turn,before,motion,alternate,scaleStroke})
}
function startup(t){
 let preset=library.presets[library.startup]
 if(preset)Object.assign(t,structuredClone(preset))
 return t
}
function validCurve(v){
 let a=String(v).split(',').map(Number)
 return a.length===4&&a.every(Number.isFinite)&&a[0]>=0&&a[0]<=1&&a[2]>=0&&a[2]<=1
}
function mergeLib(data){
 if(data.kind!=='beat-cut-library')throw Error('请选择拍切库文件')
 for(let k of ['curves','presets'])for(let [name,v] of Object.entries(data[k]||{})){
 if(['__proto__','constructor','prototype'].includes(name))throw Error('名称不可用')
 if(k==='curves'?!validCurve(v):!['fx','parts','mask'].every(key=>Array.isArray(v[key])))throw Error('无效项目 '+name)
 }
 for(let k of ['curves','presets'])Object.assign(library[k],data[k]||{})
 persist()
}
async function importLib(){
 for(let f of await pick('.json',true))mergeLib(JSON.parse(await f.text()))
 libraryPanel()
}
function exportLib(k){
 let values={}
 for(let el of $('libraryList').querySelectorAll('input:checked'))values[el.value]=library[k][el.value]
 if(!Object.keys(values).length)values=library[k]
 download(new Blob([JSON.stringify({kind:'beat-cut-library',[k]:values},null,2)]),k+'.json')
}
let activeEffect
function libraryPanel(effect){
 if(effect)activeEffect=effect
 let panel=$('studio'),k=activeEffect?'curves':'presets'
 panel.innerHTML='<button style="float:right" onclick="studio.close();ui()">完成</button><h3>'+(activeEffect?'贝塞尔曲线':'动效预设')+'</h3>'+
 (activeEffect?'<canvas width="360" height="300" id="curvePlot"></canvas><input style="width:260px" id="points" onchange="applyCurve(this.value)">':'<p>启动默认 · '+esc(library.startup||'内置')+' <button onclick="delete library.startup;persist();libraryPanel()">恢复内置</button></p>')+
 '<p><input style="width:165px" placeholder="名称" id="entryName"> <button id="storeEntry">保存当前</button></p><div id="libraryList"></div><p><button onclick="importLib()">批量导入</button> <button id="exportEntries">导出勾选或全部</button></p>'
 $('storeEntry').onclick=()=>{
 let name=$('entryName').value.trim()
 if(!name||['__proto__','constructor','prototype'].includes(name))return
 library[k][name]=activeEffect?activeEffect.curve:snapshot()
 persist();libraryPanel()
 }
 $('exportEntries').onclick=()=>exportLib(k)
 for(let [name,v] of Object.entries(library[k])){
 let row=document.createElement('div')
 row.innerHTML='<input type=checkbox><button>应用</button> '+esc(name)+' '
 row.firstChild.value=name
 row.querySelector('button').onclick=()=>{
 if(activeEffect)applyCurve(v)
 else{Object.assign(T,structuredClone(v));panel.close();ui()}
 }
 if(!activeEffect){
 let def=document.createElement('button');def.textContent='设为启动默认'
 def.onclick=()=>{library.startup=name;persist();libraryPanel()};row.append(def)
 }
 let del=document.createElement('button');del.textContent='删除'
 del.onclick=()=>{delete library[k][name];if(library.startup===name)delete library.startup;persist();libraryPanel()}
 row.append(del);$('libraryList').append(row)
 }
 if(!panel.open)panel.showModal()
 if(activeEffect)plot()
}
function applyCurve(v){
 if(!validCurve(v))return plot()
 activeEffect.ease='贝塞尔';activeEffect.curve=v;plot();draw()
}
function plot(){
 let el=$('curvePlot'),g=el.getContext('2d'),[a,b,c,d]=activeEffect.curve.split(',').map(Number)
 $('points').value=activeEffect.curve
 let x=30+300*a,y=225-150*b,z=30+300*c,w=225-150*d
 g.clearRect(0,0,360,300);g.strokeStyle='#677487';g.strokeRect(30,75,300,150)
 g.beginPath();g.moveTo(30,225);g.lineTo(x,y);g.moveTo(z,w);g.lineTo(330,75);g.stroke()
 g.strokeStyle='#cef478';g.beginPath();g.moveTo(30,225);g.bezierCurveTo(x,y,z,w,330,75);g.stroke()
 for(let [u,v] of [[x,y],[z,w]]){g.beginPath();g.arc(u,v,7,0,7);g.fillStyle='#cef478';g.fill()}
 el.onpointerdown=e=>{
 let i=Math.hypot(e.offsetX-x,e.offsetY-y)<Math.hypot(e.offsetX-z,e.offsetY-w)?0:2
 el.setPointerCapture(e.pointerId)
 el.onpointermove=v=>{
 let p=activeEffect.curve.split(',');p[i]=clamp((v.offsetX-30)/300).toFixed(3);p[i+1]=((225-v.offsetY)/150).toFixed(3);applyCurve(p.join(','))
 }
 el.onlostpointercapture=()=>el.onpointermove=null
 }
}
