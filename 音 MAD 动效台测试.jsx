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
function beats(){
 var bpm=Number(prompt('BPM',data.bpm||120)),d=Number(prompt('四分、八分、十六分请输入 4 / 8 / 16',4))
 if(!(bpm>0&&(d===4||d===8||d===16)))return
 var layer=comp.layers.addNull(),t
 layer.name=d+' 分音符 '+bpm+' BPM'
 layer.guideLayer=true
 for(t=0;t<comp.duration;t+=240/bpm/d)layer.property('ADBE Marker').setValueAtTime(t,new MarkerValue('拍'))
}
app.beginUndoGroup('音 MAD 动效台测试')
try{
 if(!app.project)app.newProject()
 var all=[],data={},comp=app.project.activeItem,file=File.openDialog('选择项目 JSON、首张 PNG 或 MP4'),fps,i,j,t,l,n,keys,age,duration=1
 if(!file)return
 if(/\.json$/i.test(file.name)){
 file.encoding='UTF-8';file.open('r');data=parse(file.read());file.close()
 if(data.format!=='ytpmv-material-effects')throw Error('格式不支持')
 fps=data.fps
 var root=Folder.selectDialog('选择媒体根目录')
 if(root)scan(root)
 for(i=0;i<data.tracks.length;i++){
 t=data.tracks[i]
 duration=Math.max(duration,(t.notes.length?t.notes[t.notes.length-1].time:0)+t.delay/1000+(t.end-t.start+1)/fps)
 }
 if(data.export_scope==='single-track'&&comp instanceof CompItem&&Math.abs(comp.frameRate-fps)<.001&&confirm('追加到当前合成？'))comp.duration=Math.max(comp.duration,duration)
 else comp=app.project.items.addComp('音 MAD 动效台测试',960,540,1,duration,fps)
 for(i=0;i<data.tracks.length;i++){
 t=data.tracks[i]
 if(t.kind==='test')continue
 l=add(find(t.name),false)
 if(!l)continue
 l.position.setValue([480+t.x,270+t.y])
 var scale=Math.min(960/l.source.width,540/l.source.height)*t.size
 l.scale.setValue([scale,scale])
 l.outPoint=comp.duration
 if(t.kind==='video'){l.timeRemapEnabled=true;keys=l.property('ADBE Time Remapping');while(keys.numKeys>1)keys.removeKey(keys.numKeys)}
 for(j=0;j<t.notes.length;j++){
 n=t.notes[j]
 if((t.track>=0&&t.track!==n.track)||(t.channel&&n.channel!==t.channel))continue
 age=Math.round((n.time+t.delay/1000)*fps)/fps
 if(age<0)continue
 l.property('ADBE Marker').setValueAtTime(age,new MarkerValue(String(n.key)))
 if(t.kind==='video'){
 keys.setValueAtTime(age,t.start*t.speed/fps)
 keys.setInterpolationTypeAtKey(keys.nearestKeyIndex(age),KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.LINEAR)
 }
 }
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
}catch(e){alert(e.toString())}finally{app.endUndoGroup()}
})()
