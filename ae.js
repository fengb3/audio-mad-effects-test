function aeFrame(frame){
 let value=evaluateFrame(frame)
 if(!value)return null
 let {q,shape,matrix,scale,rotation,time,index}=value
 let result={pos:[matrix.e,matrix.f],scale,rotation,alpha:100*clamp(q.o),time,index,paths:[],stroke:0,
 exposure:q.light,offset:q.offset||0,flash:clamp(q.flash)*100,gauss:q.gauss||0,blur:q.blur.map(([d,a])=>[d,a*180/Math.PI])}
 if(shape){
 result.stroke=shape.opacity;result.width=strokeSize(shape)
 let paths=[...shape.paths].sort((a,b)=>Math.abs(b.area)-Math.abs(a.area))
 let outside=paths[0].clockwise
 for(let path of paths)result.paths.push({hole:path.clockwise!==outside,vertices:path.segments.map(s=>[480+s.point.x,270+s.point.y]),ins:path.segments.map(s=>[s.handleIn.x,s.handleIn.y]),outs:path.segments.map(s=>[s.handleOut.x,s.handleOut.y])})
 }
 return result
}
function motionKeys(count){
 let paths=[],lookup=new Map(),changes=[],last='',maxBlur=0
 for(let frame=0;frame<count;frame++){
 let row=aeFrame(frame)
 if(row){
 maxBlur=Math.max(maxBlur,row.blur.length)
 row.paths=row.paths.map(p=>{
 let key=JSON.stringify(p)
 if(!lookup.has(key))lookup.set(key,paths.push(p)-1)
 return lookup.get(key)
 })
 if(T.kind!=='video'){delete row.index;delete row.time}
 }
 let signature=JSON.stringify(row)
 if(last!==signature)changes.push({frame,value:row})
 last=signature
 }
 return {paths,changes,count,maxBlur}
}
function aeProject(single,w,h){
 let selected=T,data=projectData(single)
 try{
 let count=1,items=single?[T]:P.tracks
 for(T of items)count=Math.max(count,range()+1)
 data.composition={width:w,height:h,frames:count}
 data.tracks.forEach((t,i)=>{
 T=items[i];initTrack(T);t.events=notes();noteCache={track:T,values:t.events}
 t.animation=motionKeys(count);t.fit=ratio(T)*100
 })
 return data
 }finally{T=selected;noteCache=null}
}
function aeSave(single=false){
 stop()
 let value=prompt('合成宽 × 高，等比居中适配','1920x1080')
 if(!value)return
 let dims=value.trim().split(/[xX× *]+/).map(Number)
 if(dims.length!==2||!dims.every(n=>Number.isInteger(n)&&n>=4&&n<=30000))throw Error('合成尺寸无效')
 let data=aeProject(single,...dims)
 download(new Blob([JSON.stringify(data)]),single?'拍切-单轨-AE.json':'拍切-AE.json')
}
