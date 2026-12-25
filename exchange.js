function rules(o,label){
 return field(o,'flip',label+'交替',['关闭','水平','垂直','四步'])+field(o,'turn','每音°')
}
function stylePreset(i){
 T.fx=i?[{...effect(),type:'震动',a:22,b:0,len:12},{...effect(),type:'曝光',a:1,b:0,len:8}]:[{...effect(),a:60,len:15,ease:'缓出'}]
 ui()
}
const names=['缩放','平移','旋转','透明度','震动','曝光','白闪','方向模糊','高斯模糊']
const keys=['scale','translate','rotate','opacity','shake','exposure','flash','directional_blur','blur']
const frameTypes=['rectangle','ellipse','polygon','star']
function pack(list,o={},old={}){
 return {...old,options:{...old.options,flip:{...old.options?.flip,mode:o.flip==='关闭'?'off':'alternate-on-note-on',axis:o.flip},rotate:{...old.options?.rotate,angle_deg:o.turn||0}},effects:list.map(e=>{
 let a=e.a,b=e.b
 return {...e.original,type:keys[names.indexOf(e.type)],duration_frames:e.len,curve:{...e.original?.curve,type:'cubic-bezier',control_points:e.ease==='贝塞尔'?e.curve.split(',').map(Number):({缓入:[.55,0,1,.45],缓出:[0,.55,.45,1]})[e.ease]||[0,0,1,1]},params:{...e.original?.params,start:a,end:b,start_x:a/100,end_x:b/100,start_y:(e.lock?a:e.y0)/100,end_y:(e.lock?b:e.y1)/100,locked:e.lock,x_start_px:a,x_end_px:b,y_start_px:e.y0,y_end_px:e.y1,start_deg:a,end_deg:b,amplitude_px:a,frequency_hz:e.hz,seed:e.seed,angle_deg:e.angle,offset:e.offset}}
 }).concat(old.effects?.filter(e=>!keys.includes(e.type))||[])}
}
function unpack(m){
 return (m?.effects||[]).filter(e=>keys.includes(e.type)).map(e=>{
 let p=e.params||{},a=p.start??p.amplitude_px??p.x_start_px??p.start_deg??0,b=p.end??p.x_end_px??p.end_deg??0
 if(e.type==='scale'){a=(p.start_x??p.x_start??p.start??1)*100;b=(p.end_x??p.x_end??p.end??1)*100}
 return {...effect(),original:e,type:names[keys.indexOf(e.type)],a,b,y0:p.y_start_px??(p.start_y??1)*100,y1:p.y_end_px??(p.end_y??1)*100,lock:p.locked??true,len:e.duration_frames||10,hz:p.frequency_hz??15,seed:p.seed??1,offset:p.offset||0,angle:p.angle_deg||0,ease:'贝塞尔',curve:(e.curve?.control_points||[0,0,1,1]).join(',')}
 })
}
function projectData(single){
 let tracks=single?[T]:P.tracks,modern=tracks.some(t=>t.parts.some(p=>p.ax||p.ay||p.angle)||t.parts.length===1&&(t.parts[0].x||t.parts[0].y||t.motion==='独立')),multi=modern||tracks.some(t=>t.parts.length>1)
 let schema_version=(modern?39:multi?37:33)+Number(single),preview={...P.preview,position_frame:single?0:F,audio_source:single||!P.audio?null:{...P.preview?.audio_source,name:P.audio},audio_offset_frames:single?0:Math.round(P.delay*P.fps/1000),midi_sources:[]}
 let ids=new Set(P.tracks.map(t=>t.id).filter(x=>x!=null))
 let serialId=1
 for(let t of P.tracks)if(t.id==null){
 while(ids.has(serialId))serialId++
 t.id=serialId;ids.add(serialId++)
 }
 let materials=tracks.map(t=>{
 let m=t.original||{},id=t.id??(P.tracks.indexOf(t)+1),s=m.settings||{},c=s.compound_frame||{},g=s.geometry||{},p=t.parts[0]
 let file_id=s.preview_midi?.file_id??id
 if(preview.midi_sources.some(x=>x.id===file_id&&x.name!==t.midi))file_id='midi-'+id
 if(!preview.midi_sources.some(x=>x.id===file_id))preview.midi_sources.push({...P.preview?.midi_sources?.find(x=>x.id===file_id),id:file_id,name:t.midi,notes:t.notes})
 function frame(v,old){return v?{...old,type:frameTypes[types.indexOf(v.type)],width:v.w,height:v.h,points:v.n,roundness:v.r,anchor:[.5+v.ax/Math.max(...t.parts.map(x=>x.w)),.5+v.ay/Math.max(...t.parts.map(x=>x.h))]}:old}
 let settings={...s,before_note:t.before,geometry:{...g,options_pivot:'frame-center',frame:frame(p,g.frame),frame_enabled:!!p,stroke:{...g.stroke,width_px:p?.line||0,color:p?.color,opacity:p?.alpha,alignment:p?.side},offset_px:[t.x,t.y],scale:t.size/100},effect:pack(t.fx,t,s.effect),frame_effect:pack(t.mask,t.frameRules,s.frame_effect),preview_midi:{...s.preview_midi,file_id,track:t.track,channel:t.channel},playback:{...s.playback,time_unit:'project-frames',start_frame:t.start,end_frame:t.end,rate:t.play==='倒放'?-Math.abs(t.speed):Math.abs(t.speed),alternate_direction:t.alternate,tail:t.tail==='隐藏'?'hide':'freeze'}}
 if(t.parts.length&&(modern||t.parts.length>1))settings.compound_frame={...c,pivot_mode:modern?'frame-offset':undefined,motion_mode:t.motion==='整体'?'group':'individual',operators:t.parts.slice(1).map(v=>['union','intersection','subtract','xor'][ops.indexOf(v.op)]),parts:t.parts.map((v,i)=>({...v.original,id:v.original?.id??i+1,offset_px:[v.x,v.y],angle_deg:v.angle,frame:i?frame(v,v.original?.frame):undefined,motion:pack(v.fx,v,v.original?.motion)}))}
 else delete settings.compound_frame
 return {...m,id,name:t.name,source:{...m.source,name:t.name,kind:t.kind},material_offset_frames:Math.round(t.delay*P.fps/1000),settings}
 })
 let project_context={...P.project_context}
 if(single){
 project_context.scene=null
 for(let k of ['copies','material_bindings']){
 let v=project_context[k],id=materials[0].id
 if(Array.isArray(v))project_context[k]=v.filter(x=>(x.material_id??x.id)===id)
 else if(v)project_context[k]=Object.fromEntries(Object.entries(v).filter(([key,x])=>key==id||x?.material_id===id))
 }}
 let data={...P,schema_version,version:schema_version,materials,preview,project_context,semantics:{...P.semantics,preview_bpm:P.bpm},tracks:tracks.map(({original,...t})=>t)}
 if(single&&P.tracks.length>1){
 let used=new Set(preview.midi_sources.map(x=>x.id))
 let other=P.tracks.filter(x=>x!==T).map(x=>x.original?.settings?.preview_midi?.file_id).filter(x=>x!=null&&!used.has(x))
 preview.midi_sources=preview.midi_sources.filter(x=>!other.includes(x.id))
 }
 if(multi)data.semantics.compound_frame=modern?'ordered-boolean-stack-frame-offset-pivots':'ordered-boolean-stack-exclusive-motion'
 else delete data.semantics.compound_frame
 if(single){data.export_scope='single-track';delete data.audio;data.delay=0}else delete data.export_scope
 return data
}
function save(single){download(new Blob([JSON.stringify(projectData(single),null,2)]),single?'单轨.json':'音 MAD 动效台测试.json')}
function restore(data){
 if(data.format!==P.format||data.schema_version>40)throw Error('格式或版本不支持')
 let fps=data.fps||60,v=data.preview||{}
 let tracks=(data.materials||data.tracks).map((m,i)=>{
 let s=m.settings||{},g=s.geometry||{},c=s.compound_frame,b=s.playback||{},r=s.preview_midi||{},src=v.midi_sources?.find(x=>x.id===r.file_id)
 let t={...blank(),...data.tracks?.[i],original:data.materials?m:undefined}
 delete t.frames;delete t.events
 if(!data.tracks){
 Object.assign(t,{before:s.before_note||'虚拟',id:m.id,name:m.source?.name||m.name,kind:m.source?.kind||'image',delay:(m.material_offset_frames||0)*1000/fps,track:r.track??-1,channel:r.channel||0,midi:src?.name,notes:src?.notes||[],fx:unpack(s.effect),mask:unpack(s.frame_effect),motion:c?.motion_mode==='individual'?'独立':'整体',x:g.offset_px?.[0]||0,y:g.offset_px?.[1]||0,size:(g.scale??1)*100,speed:Math.abs(b.rate||1),play:b.rate<0!==!!b.reverse?'倒放':'正放',alternate:!!b.alternate_direction,tail:b.tail==='hide'?'隐藏':'定格',start:b.start_frame??0,end:b.end_frame??999999})
 if(data.schema_version===28){t.start=Math.round(b.start_seconds*fps/t.speed);t.end=b.end_seconds==null?999999:Math.ceil(b.end_seconds*fps/t.speed-1e-7)-1}
 function readRules(obj,motion){
 let o=motion?.options
 obj.flip=o?.flip?.axis||'关闭';obj.turn=o?.rotate?.angle_deg||0
 }
 readRules(t,s.effect);readRules(t.frameRules,s.frame_effect)
 let items=g.frame_enabled===false?[]:c?.parts||(c?.b?[c.a,c.b]:g.frame?[{}]:[])
 t.parts=items.map((item,j)=>{
 let a=j?item.frame:g.frame
 return {original:item,type:types[frameTypes.indexOf(a.type)]||'矩形',w:a.width,h:a.height,n:a.points||5,r:a.roundness||0,x:item.offset_px?.[0]||0,y:item.offset_px?.[1]||0,angle:item.angle_deg||0,op:ops[['union','intersection','subtract','xor'].indexOf(c?.operators?.[j-1]||c?.operation)]||'并集',line:g.stroke?.width_px||0,color:g.stroke?.color||'#ffffff',alpha:g.stroke?.opacity??100,side:g.stroke?.alignment,fx:unpack(item.motion)}
 })
 for(let p of t.parts){
 readRules(p,p.original.motion)
 p.ax=((g.frame.anchor?.[0]??.5)-.5)*Math.max(...t.parts.map(x=>x.w))
 p.ay=((g.frame.anchor?.[1]??.5)-.5)*Math.max(...t.parts.map(x=>x.h))
 }}
 for(let p of t.parts)Object.assign(p,{side:p.side||'居中',turn:p.turn||0,flip:p.flip||'关闭'})
 if(t.kind==='test')media.set(t,{src:sample()})
 return initTrack(t)})
 if(!tracks.length)throw Error('空项目')
 stop();audio.removeAttribute('src')
 P={...data,tracks,fps,bpm:data.bpm||data.semantics?.preview_bpm||120,delay:data.delay??(v.audio_offset_frames||0)*1000/fps,audio:data.audio||v.audio_source?.name}
 T=tracks[0];F=v.position_frame||0;ui()
}
async function openJSON(){let [file]=await pick('.json');if(file)restore(JSON.parse(await file.text()))}
