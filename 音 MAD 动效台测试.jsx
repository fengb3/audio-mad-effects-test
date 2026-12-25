// After Effects 2021 ExtendScript
(function(){
function parse(text){
 var i=0
 function space(){while(/\s/.test(text.charAt(i)))i++}
 function token(c){space();if(text.charAt(i++)!==c)throw Error("JSON "+i)}
 function value(){
 space()
 var c=text.charAt(i),a,k,m
 if(c==='{'||c==='['){
 i++
 var obj=c==='{',end=obj?'}':']'
 a=obj?{}:[]
 space()
 while(text.charAt(i)!==end){
 if(obj){k=value();token(':');a[k]=value()}else a.push(value())
 space()
 if(text.charAt(i)===end)break
 token(',')
 }
 i++;return a
 }
 if(c==='"'){
 i++;a=''
 while(i<text.length){
 c=text.charAt(i++)
 if(c==='"')return a
 if(c==='\\'){
 c=text.charAt(i++)
 if(c==='u'){c=String.fromCharCode(parseInt(text.substr(i,4),16));i+=4}
 else c=({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'})[c]||c
 }a+=c
 }throw Error('字符串未结束')
 }
 m=/^(true|false|null|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?)/.exec(text.slice(i))
 if(!m)throw Error('JSON '+i)
 i+=m[0].length
 return m[0]==='true'?true:m[0]==='false'?false:m[0]==='null'?null:Number(m[0])
 }
 return value()
}
function scan(dir){
 var files=dir.getFiles(),i,f
 for(i=0;i<files.length;i++){
 f=files[i]
 if(f instanceof Folder){if(!f.alias)scan(f)}
 else all.push(f)
 }}
function find(name){
 var hit=[],i
 for(i=0;i<all.length;i++)if(File.decode(all[i].name).toLowerCase()===name.toLowerCase())hit.push(all[i])
 if(hit.length===1)return hit[0]
 alert((hit.length?'重名':'缺失')+'，请定位 '+name)
 return File.openDialog(name)
}
function add(file,seq){
 if(!file)return null
 var o=new ImportOptions(file)
 o.sequence=seq
 var src=app.project.importFile(o)
 if(seq)src.mainSource.conformFrameRate=comp.frameRate
 return comp.layers.add(src)
}
function hold(prop,time,val){
 prop.setValueAtTime(time,val)
 var idx=prop.nearestKeyIndex(time)
 prop.setInterpolationTypeAtKey(idx,KeyframeInterpolationType.HOLD,KeyframeInterpolationType.HOLD)
}
function put(prop,time,value){
 var k=prop.numKeys
 if(k&&String(prop.keyValue(k))===String(value))return
 hold(prop,time,value)
}
function fit(w,h){
 var s=Math.min(w/960,h/540)
 return {s:s,x:(w-960*s)/2,y:(h-540*s)/2}
}
function convert(points,layout,isVector){
 var arr=[],i
 for(i=0;i<points.length;i++)arr.push([layout.s*points[i][0]+(isVector?0:layout.x),layout.s*points[i][1]+(isVector?0:layout.y)])
 return arr
}
function makePath(v,layout){
 var shape=new Shape()
 shape.closed=true
 shape.vertices=convert(v.vertices,layout,false)
 shape.inTangents=convert(v.ins,layout,true)
 shape.outTangents=convert(v.outs,layout,true)
 return shape
}
function effectsFor(layer,anim){
 var names={},chain=layer.property('ADBE Effect Parade'),i,j,a
 function addFx(key,match,label){
 if(match==='ADBE Motion Blur'&&!chain.canAddProperty(match))match='ADBE Directional Blur'
 if(!chain.canAddProperty(match))throw Error('AE 缺少 '+match)
 var fx=chain.addProperty(match)
 fx.name=label
 names[key]=fx.propertyIndex
 }
 for(i=0;i<anim.changes.length;i++){
 a=anim.changes[i].value
 if(!a)continue
 if(a.exposure||a.offset)names.light=true
 if(a.flash)names.white=true
 if(a.gauss)names.soft=true
 }
 if(names.light)addFx('light','ADBE Exposure2','曝光与线性偏移')
 if(names.white){
 addFx('white','ADBE Tint','白闪')
 chain.property(names.white).property(1).setValue([1,1,1])
 chain.property(names.white).property(2).setValue([1,1,1])
 }
 if(names.soft){
 addFx('soft','ADBE Gaussian Blur 2','柔化')
 chain.property(names.soft).property(3).setValue(1)
 }
 for(j=0;j<anim.maxBlur;j++)addFx('d'+j,'ADBE Motion Blur','方向模糊 '+(j+1))
 return function(time,row){
 if(names.light){
 var exposure=chain.property(names.light)
 put(exposure.property(3),time,row.exposure)
 put(exposure.property(4),time,row.offset)
 }
 if(names.white)put(chain.property(names.white).property(3),time,row.flash)
 if(names.soft)put(chain.property(names.soft).property(1),time,row.gauss)
 for(var x=0;x<anim.maxBlur;x++){
 var blur=chain.property(names['d'+x]),pair=row.blur[x]||[0,0]
 put(blur.property(1),time,pair[1]+90)
 put(blur.property(2),time,Math.abs(pair[0]))
 }}
}
function bake(layer,tr,base){
 var anim=tr.animation,layout=fit(comp.width,comp.height),part=tr.parts[0],j,k,f,a,time
 var matte,outline,group,stroke,remap,previous=[],maxPaths=0
 var setFx=effectsFor(layer,anim)
 if(layer.hasAudio)layer.audioEnabled=false
 if(tr.kind==='video'){
 layer.timeRemapEnabled=true
 remap=layer.property('ADBE Time Remapping')
 while(remap.numKeys>1)remap.removeKey(remap.numKeys)
 }
 function solid(label){
 return comp.layers.addSolid([1,1,1],tr.name+label,comp.width,comp.height,1,comp.duration)
 }
 if(part){
 matte=solid(' 遮罩')
 layer.trackMatteType=TrackMatteType.ALPHA
 for(f=0;f<anim.changes.length;f++){
 a=anim.changes[f].value
 if(a)maxPaths=Math.max(maxPaths,a.paths.length)
 }
 if(part.line){
 outline=comp.layers.addShape()
 outline.name=tr.name+' 描边'
 outline.position.setValue([0,0])
 group=outline.property('ADBE Root Vectors Group')
 for(j=0;j<maxPaths;j++)group.addProperty('ADBE Vector Shape - Group')
 stroke=group.addProperty('ADBE Vector Graphic - Stroke')
 stroke.property('ADBE Vector Stroke Line Join').setValue(2)
 var hex=part.color
 stroke.property('ADBE Vector Stroke Color').setValue([parseInt(hex.substr(1,2),16)/255,parseInt(hex.substr(3,2),16)/255,parseInt(hex.substr(5,2),16)/255])
 if(part.side!=='居中'){
 var clip=matte.duplicate()
 clip.name=tr.name+' 描边范围'
 clip.moveBefore(outline)
 outline.trackMatteType=part.side==='内侧'?TrackMatteType.ALPHA:TrackMatteType.ALPHA_INVERTED
 }
 }}
 function applyMasks(target,ids){
 var masks=target.property('ADBE Mask Parade')
 for(var z=0;z<maxPaths;z++){
 if(z>=masks.numProperties)masks.addProperty('ADBE Mask Atom')
 var mask=masks.property(z+1),entry=anim.paths[ids[z]]
 put(mask.property('ADBE Mask Opacity'),time,entry?100:0)
 if(entry&&previous[z]!==ids[z]){
 mask.maskMode=entry.hole?MaskMode.SUBTRACT:MaskMode.ADD
 hold(mask.property('ADBE Mask Shape'),time,makePath(entry,layout))
 }}
 }
 for(f=0;f<anim.changes.length;f++){
 var change=anim.changes[f]
 time=change.frame/fps
 if(time>=comp.duration)break
 a=change.value
 put(layer.opacity,time,a?a.alpha:0)
 if(outline)put(outline.opacity,time,a?a.stroke*part.alpha:0)
 if(!a)continue
 setFx(time,a)
 put(layer.position,time,convert([a.pos],layout,false)[0])
 put(layer.scale,time,[base*a.scale[0],base*a.scale[1]])
 put(layer.rotation,time,a.rotation)
 if(remap)put(remap,time,Math.max(0,Math.min(layer.source.duration-0.000001,a.time+0.00000001)))
 if(matte){
 applyMasks(matte,a.paths)
 if(clip)applyMasks(clip,a.paths)
 if(outline){
 put(stroke.property('ADBE Vector Stroke Width'),time,a.width*layout.s*(clip?2:1))
 for(k=0;k<maxPaths;k++){
 if(previous[k]===a.paths[k])continue
 var path=anim.paths[a.paths[k]]||{vertices:[[0,0],[0,0],[0,0]],ins:[[0,0],[0,0],[0,0]],outs:[[0,0],[0,0],[0,0]]}
 hold(group.property(k+1).property('ADBE Vector Shape'),time,makePath(path,layout))
 }}
 previous=a.paths
 }}
 for(j=0;j<tr.events.length;j++){
 var evt=tr.events[j]
 if(evt.frame>=0&&evt.frame/fps<comp.duration)layer.property('ADBE Marker').setValueAtTime(evt.frame/fps,new MarkerValue(String(evt.key)))
 }
}
function beats(){
 var bpm=Number(prompt('BPM',data.bpm||120))
 if(!(bpm>0))return
 var divisions=[4,8,16],i,t
 for(i=0;i<divisions.length;i++){
 var div=divisions[i],layer=comp.layers.addNull(),idx=0
 layer.name=div+' 分音符 '+bpm+' BPM'
 layer.guideLayer=true
 var slider=layer.property('ADBE Effect Parade').addProperty('ADBE Slider Control').property(1)
 for(t=0;t<comp.duration;t+=240/bpm/div)hold(slider,Math.round(t*comp.frameRate)/comp.frameRate,(idx++)%2)
 }}


app.beginUndoGroup('音 MAD 动效台测试')
try{
 if(!app.project)app.newProject()
 var all=[],data={},comp=app.project.activeItem,file=File.openDialog('选择项目 JSON、首张 PNG 或 MP4'),fps,i,j,t,l,n,keys,age,duration=0
 if(!file){
 if(comp instanceof CompItem)beats()
 else alert('请先打开合成以独立建节拍层')
 return
 }
 if(/\.json$/i.test(file.name)){
 file.encoding='UTF-8';file.open('r');data=parse(file.read());file.close()
 if(data.format!=='ytpmv-material-effects')throw Error('格式不支持')
 fps=data.fps
 if(!data.composition)throw Error("请使用 AE 动画 JSON 或单轨 AE")
 if(!data.tracks||!data.tracks.length)throw Error('请先在拍切打开，并另存 AE 动画 JSON')
 var root=Folder.selectDialog('选择媒体根目录')
 if(root)scan(root)
 for(i=0;i<data.tracks.length;i++){
 t=data.tracks[i]
 if(t.animation)duration=Math.max(duration,t.animation.count/fps)
 else duration=Math.max(duration,(t.notes.length?t.notes[t.notes.length-1].time:0)+t.delay/1000+(t.end-t.start+1)/fps)
 }
 if(data.export_scope==='single-track'&&comp instanceof CompItem&&Math.abs(comp.frameRate-fps)<.001&&comp.pixelAspect===1&&confirm('追加到当前合成？')){comp.duration=Math.max(comp.duration,duration)}
 else comp=app.project.items.addComp('音 MAD 动效台测试',data.composition.width,data.composition.height,1,duration,fps)
 for(i=0;i<data.tracks.length;i++){
 t=data.tracks[i]
 if(t.kind==='test'){l=comp.layers.addSolid([0.35,0.7,0.8],t.name,960,540,1,comp.duration)}else
 l=add(find(t.name),false)
 if(!l)continue
 l.position.setValue([480+t.x,270+t.y])
 var scale=Math.min(960/l.source.width,540/l.source.height)*t.size
 l.scale.setValue([scale,scale])
 l.outPoint=comp.duration
 if(t.animation){bake(l,t,t.fit*fit(comp.width,comp.height).s);continue}
 }
 if(data.audio){l=add(find(data.audio),false);if(l)l.startTime=data.delay/1000}
 }else{
 fps=Number(prompt('合成帧率',60))
 comp=app.project.items.addComp('音 MAD 动效台测试输出',960,540,1,1,fps)
 l=add(file,/\.png$/i.test(file.name))
 comp.width=l.source.width;comp.height=l.source.height;comp.duration=l.source.duration
 l.position.setValue([comp.width/2,comp.height/2]);l.outPoint=comp.duration
 if(/_(color|mask)\.mp4$/i.test(file.name)){
 var color=file.fsName.replace(/_(color|mask)\.mp4$/i,'_color.mp4')
 if(/_mask\.mp4$/i.test(file.name)){l.remove();l=add(new File(color),false)}
 var matte=add(new File(color.replace(/_color\.mp4$/i,'_mask.mp4')),false)
 l.trackMatteType=TrackMatteType.LUMA
 }
 }
 if(confirm('创建节拍参考层？'))beats()
 comp.openInViewer()
}catch(e){alert(e.toString()+' · 行 '+e.line)}finally{app.endUndoGroup()}
})()
