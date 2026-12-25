const paper=window.paper
paper.setup([960,540])
const types=['矩形','椭圆','正多边形','多角星'],ops=['并集','交集','相减','异或']
function outline(p){
 let w=p.w/2,h=p.h/2
 if(p.type==='矩形')return new paper.Path.Rectangle(new paper.Rectangle(-w,-h,p.w,p.h),Math.min(w,h,p.r))
 if(p.type==='椭圆')return new paper.Path.Ellipse(new paper.Rectangle(-w,-h,p.w,p.h))
 let a=new paper.Path(),star=p.type==='多角星',N=Math.round(p.n)*(star?2:1)
 let points=Array.from({length:N},(_,i)=>{
 let ang=i*2*Math.PI/N,r=star?(i%2?p.inner:p.outer)/100:1
 return new paper.Point(w*r*Math.sin(ang),-h*r*Math.cos(ang))})
 points.forEach((v,i)=>{
 let delta=j=>{let d=points[(i+j+N)%N].subtract(v);return d.normalize(Math.min(d.length*.49,p.r))}
 if(!p.r)return a.add(v)
 if(i)a.lineTo(v.add(delta(-1)));else a.moveTo(v.add(delta(-1)));a.quadraticCurveTo(v,v.add(delta(1)))
 })
 a.closed=true;return a
}
function contour(f,n,raw){
 paper.project.clear()
 let result,opacity=1,factor=1
 for(let [i,p] of T.parts.entries()){
 let a=outline(p),z=calc(raw||T.motion==='整体'?[]:p.fx,f)
 if(!i)factor=Math.sqrt(Math.abs(z.s*z.t))
 a.rotate(p.angle,[0,0])
 let pivot=new paper.Point(p.ax,p.ay)
 a.rotate(-p.angle,pivot);a.scale(z.s,z.t,pivot);a.rotate(p.angle+z.r,pivot)
 a.translate([z.x,z.y]);if(!raw)alternate(a,p,n,pivot);a.translate([p.x,p.y])
 if(!result||result.isEmpty()||result.bounds.isEmpty()){
 if(!i||['并集','异或'].includes(p.op))result=a
 }else if(!a.bounds.isEmpty())result=result[['unite','intersect','subtract','exclude'][ops.indexOf(p.op)]](a)
 }
 if(!result||result.bounds.isEmpty())return
 let center=result.bounds.center
 if(!raw&&T.motion!=='独立'){
 let q=calc(T.mask,f);factor=Math.sqrt(Math.abs(q.s*q.t))
 result.scale(q.s,q.t,center);result.rotate(q.r,center);result.translate([q.x,q.y]);alternate(result,T.frameRules,n,center);opacity=q.o
 }
 return {factor,paths:result.children||[result],center:result.bounds.center,path:new Path2D(result.pathData),opacity}
}
function signs(o,n){
 let odd=Math.abs(n%2),step=(n%4+4)%4
 return [o.flip==='四步'?[1,-1,-1,1][step]:odd&&o.flip==='水平'?-1:1,o.flip==='四步'?[1,1,-1,-1][step]:odd&&o.flip==='垂直'?-1:1]
}
function alternate(a,o,n,c){
 if(!o)return
 let [x,y]=signs(o,n)
 a.scale(x,y,c);a.rotate(n*(o.turn||0),c)
}
function H(seed, n) {
 let x = (seed ^ Math.imul(n + 1, 0x9e3779b9)) >>> 0
 x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
 x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
 return (x ^ (x >>> 16)) >>> 0
}
function shake(q,e,f,u){
 let phase=f*2*e.hz/P.fps,i=Math.floor(phase),v=phase-i,j=v*v*(3-2*v)
 for(let k of [i,i+1]){
 let angle=2*Math.PI*H(e.seed,k>>1)/4294967296+(k%2)*Math.PI
 let d=e.a*(1-clamp(u))*(k===i?1-j:j)
 q.x+=d*Math.cos(angle);q.y+=d*Math.sin(angle)
 }}
function expose(g,w,h,q){
 let im=g.getImageData(0,0,w,h),d=im.data
 let lut=Uint8ClampedArray.from({length:256},(_,i)=>{
 let u=i/255,x=(u<=.04045?u/12.92:((u+.055)/1.055)**2.4)*2**q.light+(q.offset||0)
 return 255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)})
 for(let i=0;i<d.length;i+=4)for(let j=i;j<i+3;j++)d[j]=lut[d[j]]
 g.putImageData(im,0,0)
}
async function videoInput(file){
 let input=new MB.Input({source:new MB.BlobSource(file),formats:MB.ALL_FORMATS})
 let track=await input.getPrimaryVideoTrack()
 if(!track||!await track.canDecode())throw Error('无法解码视频')
 let first=await track.getFirstTimestamp(),duration=(await track.computeDuration())-first
 return {input,sink:new MB.CanvasSink(track),first,src:{duration,width:track.displayWidth,height:track.displayHeight}}
}
async function encode(w,h,fps,name){
 let stream=dir&&await (await dir.getFileHandle(name+'.mp4',{create:true})).createWritable()
 let target=stream?new MB.StreamTarget(stream,{chunked:true}):new MB.BufferTarget()
 let output=new MB.Output({target,format:new MB.Mp4OutputFormat({fastStart:stream?false:'in-memory'})})
 let surface=canvas(w,h),source=new MB.CanvasSource(surface,{codec:'avc',bitrate:MB[settings.quality]})
 output.addVideoTrack(source,{frameRate:fps})
 await output.start()
 return {async push(c,i){
 surface.getContext('2d').drawImage(c,0,0)
 await source.add(i/fps,1/fps)
 },async finish(){await output.finalize();if(!stream)download(new Blob([target.buffer],{type:'video/mp4'}),name+'.mp4')}}
}
