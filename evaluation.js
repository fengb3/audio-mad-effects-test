// Project frame -> note age -> source presentation timestamp. All consumers use this mapping.
function evaluateFrame(frame,m='对轨'){
 let st=state(frame,m)
 if(!st)return null
 let {f,n,raw}=st,span=T.end-T.start
 let step=Math.min(span,f)
 if(T.play==='往返')step=Math.max(0,span-Math.abs(span-f))
 let reverse=((T.play==='倒放')!==(T.speed<0))!==(T.alternate&&n>=0&&n%2===1)
 let index=n<0?(T.before==='起始'?T.start:T.end):reverse?T.end-step:T.start+step
 let q=calc(raw?[]:T.fx,f)
 let center=T.parts.length?contour(f,0,true)?.center:null
 let shape=T.parts.length?contour(f,n,raw):null
 if(T.parts.length&&!shape)return null
 let ax=center?.x||0,ay=center?.y||0
 let [x,y]=raw?[1,1]:signs(T,n),angle=raw?0:n*T.turn
 let matrix=new DOMMatrix().translate(480+ax,270+ay).rotate(angle).scale(x,y)
 let k=ratio(T),px=T.useSource?(T.pixelX-sourceSize(T)[0]/2)*k:T.x,py=T.useSource?(T.pixelY-sourceSize(T)[1]/2)*k:T.y
 let ox=T.useMotionPivot?T.axisX:ax-px,oy=T.useMotionPivot?T.axisY:ay-py
 matrix=matrix.translate(q.x+px-ax+ox,q.y+py-ay+oy).rotate(q.r).scale(q.s,q.t).translate(-ox,-oy)
 matrix=matrix.translate(T.anchorX,T.anchorY).rotate(T.staticAngle).translate(-T.anchorX,-T.anchorY)
 return {q,shape,matrix,index,time:index*Math.abs(T.speed)/P.fps,scale:[x*q.s,y*q.t],rotation:angle+x*y*q.r+T.staticAngle}
}
function initTrack(t){
 for(let [k,v] of Object.entries({useMotionPivot:false,axisX:0,axisY:0,useSource:false,pixelX:sourceSize(t)[0]/2,pixelY:sourceSize(t)[1]/2,anchorX:0,anchorY:0,staticAngle:0,nativeSize:false,memo:'',scaleStroke:false}))t[k]??=v
 for(let p of t.parts){
 p.outer??=100;p.inner??=45;p.ax??=0;p.ay??=0
 }
 return t
}
function sourceSize(t){
 let o=media.get(t)?.src
 return [o?.videoWidth||o?.width||t.sourceWidth||960,o?.videoHeight||o?.height||t.sourceHeight||540]
}
function ratio(t){
 let [w,h]=sourceSize(t)
 return (t.nativeSize?1:Math.min(960/w,540/h))*t.size/100
}
// Work in premultiplied RGBA. Replicate the nearest source pixel at every boundary.
function smear(src,dx,dy){
 let w=src.width,h=src.height,c=canvas(w,h),g=c.getContext('2d')
 g.drawImage(src,0,0)
 let im=g.getImageData(0,0,w,h),pixels=im.data
 let steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))),samples=steps+1
 let total=new Float32Array(w*h*4)
 // Integral sums make long horizontal and vertical passes independent of radius.
 if(Math.abs(dx)<1e-6||Math.abs(dy)<1e-6){
 let horizontal=Math.abs(dx)>Math.abs(dy),N=horizontal?w:h,M=horizontal?h:w,stride=horizontal?4:w*4
 let sums=new Float64Array((N+1)*4),rad=Math.ceil(steps/2)
 samples=2*rad+1
 for(let row=0;row<M;row++){
 let start=horizontal?row*w*4:row*4
 for(let i=0;i<N;i++){
 let p=start+i*stride
 for(let j=0;j<4;j++)sums[4*i+4+j]=sums[4*i+j]+(j===3?1:pixels[p+j])*pixels[p+3]
 }
 for(let i=0;i<N;i++){
 let lo=i-rad,hi=i+rad+1
 for(let j=0;j<4;j++){
 let l=Math.max(0,lo),r=Math.min(N,hi)
 total[start+i*stride+j]=sums[r*4+j]-sums[l*4+j]-Math.min(0,lo)*sums[4+j]+Math.max(0,hi-N)*(sums[N*4+j]-sums[N*4-4+j])
 }}
 }
 }else{
 for(let i=0;i<samples;i++){
 let u=i/steps-.5,ox=Math.round(dx*u),oy=Math.round(dy*u)
 for(let y=0;y<h;y++){
 let row=Math.min(h-1,Math.max(0,y+oy))*w
 for(let x=0;x<w;x++){
 let p=4*(row+Math.min(w-1,Math.max(0,x+ox))),k=4*(y*w+x),a=pixels[p+3]
 for(let j=0;j<3;j++)total[k+j]+=pixels[p+j]*a
 total[k+3]+=a
 }}}
 }
 for(let k=0;k<total.length;k+=4){
 let a=total[k+3]
 for(let j=0;j<3;j++)pixels[k+j]=a?total[k+j]/a:0
 pixels[k+3]=a/samples
 }
 g.putImageData(im,0,0)
 return c
}
function pixelsAt(src,q){
 if(!q.blur.length&&!q.gauss&&!q.light&&!q.offset&&!q.flash)return src
 let w=src.width,h=src.height,c=canvas(w,h),g=c.getContext('2d')
 g.drawImage(src,0,0)
 if(q.light||q.offset)expose(g,w,h,q)
 if(q.flash){
 g.globalCompositeOperation='source-atop';g.fillStyle='rgba(255,255,255,'+clamp(q.flash)+')';g.fillRect(0,0,w,h)
 }
 if(q.gauss){
 for(let i=0;i<3;i++){c=smear(c,q.gauss*2,0);c=smear(c,0,q.gauss*2)}
 }
 for(let [d,a] of q.blur)c=smear(c,d*Math.cos(a),d*Math.sin(a))
 return c
}
function strokeSize(shape){
 return T.parts[0].line*(T.scaleStroke?shape.factor:1)
}
