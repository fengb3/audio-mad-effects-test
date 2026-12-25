// A small contract double for ExtendScript. It checks data flow, not Adobe rendering.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const jsx=fs.readFileSync(fs.readdirSync('.').find(f=>f.endsWith('.jsx')),'utf8')
function check(payload,standalone=false){
 let writes=[],layers=[],comps=[]
 function prop(label){
 let children={},list=[],keys=[]
 let p={numKeys:0,numProperties:0,property(name){
 if(typeof name==='number'&&list.length)return list[name-1]
 return children[name]??=prop(label+'/'+name)
 },addProperty(name){
 let obj=prop(name);list.push(obj);obj.propertyIndex=list.length;p.numProperties=list.length;return obj
 },canAddProperty(){return true},setValue(value){writes.push([label,0,value])},
 setValueAtTime(t,v){assert(Number.isFinite(t));keys.push(v);p.numKeys=keys.length;writes.push([label,t,v])},
 keyValue(i){return keys[i-1]},nearestKeyIndex(){return keys.length},setInterpolationTypeAtKey(){}}
 return p
 }
 function layer(){
 let o=prop('layer')
 for(let k of ['position','scale','opacity','rotation'])o[k]=prop(k)
 o.source={width:960,height:540,duration:5}
 o.duplicate=layer;o.moveBefore=()=>{}
 layers.push(o);return o
 }
 function CompItem(w,h,d,f){
 Object.assign(this,{width:w,height:h,duration:d,frameRate:f,pixelAspect:1,layers:{addShape:layer,addSolid:layer,addNull:layer,add:layer},openInViewer(){}})
 }
 let activeItem=new CompItem(1440,900,1,60)
 let project={activeItem,items:{addComp(n,w,h,a,d,f){let c=new CompItem(w,h,d,f);comps.push(c);return c}}}
 let file={name:'demo.json',open(){},read(){return JSON.stringify(payload)},close(){}}
 let source={name:'numbered.mp4'}
 project.importFile=()=>({width:960,height:540,duration:2})
 let env={ImportOptions:function(){},app:{beginUndoGroup(){},endUndoGroup(){},project},CompItem,Folder:{selectDialog:()=>null},File:{openDialog:name=>standalone?null:name===source.name?source:file},alert(s){if(!s.includes('numbered.mp4'))throw Error(s)},prompt:()=>120,confirm:()=>true,Shape:function(){},MarkerValue:function(){},KeyframeInterpolationType:{HOLD:1},TrackMatteType:{ALPHA:1,ALPHA_INVERTED:2},MaskMode:{ADD:1,SUBTRACT:2}}
 vm.runInNewContext(jsx,env,{timeout:10000})
 for(let [,time,v] of writes)if(typeof v==='number')assert(Number.isFinite(v))
 if(!standalone){
 if(payload.export_scope==='single-track'){assert.equal(comps.length,0);assert(activeItem.duration>=payload.composition.frames/payload.fps)}
 else{assert.equal(comps[0].width,payload.composition.width);assert.equal(comps[0].height,payload.composition.height)}
 assert(layers.some(x=>x.trackMatteType===1))
 assert(writes.some(([label,t,v])=>v?.vertices?.length))
 assert(writes.some(([label])=>label.includes('Exposure2')))
 assert(writes.some(([label])=>label.includes('Tint')))
 assert(writes.some(([label])=>label.includes('Gaussian')))
 }
 if(payload?.tracks.length>1){
 let times=writes.filter(([k])=>k.includes('Time Remapping')).map(a=>a[2])
 assert(Math.abs(times[0]-10/60)<1e-6&&Math.abs(times[1]-3/60)<1e-6)
 }
 if(!standalone)assert(writes.some(([label])=>label.includes('Vector Shape')))
 assert.equal(layers.filter(x=>x.guideLayer).length,3)
 return writes.length
}
module.exports=data=>[check(data),check({...data,export_scope:'single-track',tracks:[data.tracks[0]]}),check(null,true)]
