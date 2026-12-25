const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
let b=await require('playwright-core').chromium.launch({channel:'chrome',args:['--disable-background-networking']})
try{
let d=fs.mkdtempSync(path.join(require('os').tmpdir(),'offline-'))
console.log(d)
let p=await b.newPage({offline:true})
await p.context().setOffline(true)
let errors=[];p.on('pageerror',e=>errors.push(e.message))
let file=path.join(d,'打开.html')
fs.copyFileSync('dist/拍切.html',file)
await p.goto(pathToFileURL(file).href)
await p.evaluate(json=>restore(JSON.parse(json)),fs.readFileSync('验证素材/示例.json','utf8'))
await p.evaluate(()=>{P.tracks=[];test()})
let saveEvent=p.waitForEvent('download')
await p.getByText('保存项目',{exact:true}).click()
let saved=await saveEvent
let picker=p.waitForEvent('filechooser')
await p.getByText('打开 JSON',{exact:true}).click()
await (await picker).setFiles({name:'reopen.json',mimeType:'application/json',buffer:fs.readFileSync(await saved.path())})
await p.waitForFunction(()=>P.materials?.length===1,{},{timeout:3500})
await p.evaluate(()=>{T.end=2;window.prompt=()=>'1280x720';aeSave()})
console.log(await p.evaluate(async()=>{
 await draw()
 T.notes=[{time:.001},{time:.014},{time:.1}]
 if(state(1,'对轨').n!==0||state(6,'对轨').n!==1||state(0,'对轨').n!==-1)throw Error('音符')
 shape();shape();T.parts[0].line=6;T.parts[1].op='相减'
 let c=canvas()
 await render(c,1,'对轨')
 if(bounds(c))throw Error('残边')
 T.parts[1].op='交集'
 await render(c,1,'对轨')
 if(!bounds(c))throw Error('空交集')
 T.parts[1].type='多角星';T.parts[1].r=10
 await render(c,1,'对轨')
 if(!aeFrame(1).paths.length)throw Error('AE');T.fx=[{...effect(),type:'震动',a:13},{...effect(),type:'曝光',a:1,b:0},{...effect(),type:'方向模糊',a:4,b:0}]
 await render(c,1,'对轨')
 if(!bounds(c))throw Error('像素动效')
 T.parts[0].ax=11
 let extended=projectData(true)
 if(extended.schema_version!==40||extended.preview.audio_source!==null)throw Error('单轨')
 T.parts[0].ax=0
 let data=projectData(false);data.custom={ok:42};data.materials[0].settings.extension='keep';delete data.tracks;restore(data)
 if(projectData(false).custom.ok!==42||projectData(false).materials[0].settings.extension!=='keep')throw Error('扩展')
 if(notes().length!==2||T.parts.length!==2)throw Error('回读')
 return [bounds(c),data.schema_version,projectData(true).schema_version]
}))
let singleEvent=p.waitForEvent('download')
await p.getByText('保存单轨',{exact:true}).click()
let singleSaved=await singleEvent
let singlePicker=p.waitForEvent('filechooser')
await p.getByText('打开 JSON',{exact:true}).click()
await (await singlePicker).setFiles({name:'single.json',mimeType:'application/json',buffer:fs.readFileSync(await singleSaved.path())})
await p.waitForFunction(()=>P.export_scope==='single-track'&&T.parts.length===2,{},{timeout:4000})
await p.addScriptTag({content:fs.readFileSync('regression.js','utf8')})
console.log(await p.evaluate(()=>studioRegression()))
let model=await p.evaluate(()=>{
 let saved=P,selected=T
 try{
 P={...P,tracks:[],fps:60};delete P.export_scope
 test();shape();T.parts[0].line=6;T.parts[0].side='内侧'
 shape();Object.assign(T.parts[1],{op:'相减',w:60,h:60})
 T.fx=['曝光','白闪','高斯模糊','方向模糊'].map(type=>({...effect(),type,a:2,b:0,len:4}))
 T.end=7
 return aeProject(false,2048,1080)
 }finally{P=saved;T=selected;ui()}
})
let film=structuredClone(model.tracks[0])
film.kind='video';film.name='numbered.mp4'
for(let change of film.animation.changes)if(change.value)change.value.time=3/60
film.animation.changes[0].value.time=10/60
film.animation.changes[1].value.time=3/60
model.tracks.push(film)
console.log('JSX 模拟写入',require('./jsx-check.cjs')(model))
let input=p.waitForEvent('filechooser')
await p.locator('aside button').first().click()
await (await input).setFiles('验证素材/numbered.mp4')
await p.waitForFunction(()=>T.kind==='video',{},{timeout:5000})
console.log('时间映射',await p.evaluate(()=>videoRegression()))
console.log(await p.evaluate(async()=>{
 let c=canvas(320,180)
 T.fx=[];T.end=4;T.speed=2
 let a=[]
 for(let play of ['正放','倒放','往返']){
 T.play=play
 for(let f of [0,4,8]){
 await render(c,f,'对轨',true)
 a.push(c.toDataURL().slice(-1500))
 }}
 if(a[0]===a[1]||a[0]!==a[4]||a[0]!==a[8]||a[1]!==a[3])throw Error('取帧')
 options()
 let files=[]
 download=(blob,name)=>files.push({blob,name})
 window.confirm=()=>false
 for(let type of ['PNG','纯色 MP4','双 MP4']){
 Object.assign(settings,{type,width:320,height:180,end:2})
 await run()
 if(!progress.textContent.includes('完成'))throw Error(progress.textContent)
 }
 for(let {blob,name} of files){
 if(name.endsWith('png'))await createImageBitmap(blob)
 else{
 let o=await videoInput(blob)
 for(let i=0;i<3;i++)if(!await o.sink.getCanvas(o.first+i/60))throw Error(name)
 }}
 if(files.length!==6)throw Error(files.length)
 let bytes=new Uint8Array(1024*1024),endPos=0
 dir={getFileHandle:async()=>({createWritable:async()=>new WritableStream({write({position,data}){bytes.set(data,position);endPos=Math.max(endPos,position+data.length)}})})}
 settings.type='纯色 MP4'
 await run()
 if(!progress.textContent.includes('完成'))throw Error(progress.textContent)
 let clip=await videoInput(new Blob([bytes.slice(0,endPos)]))
 for(let i=0;i<3;i++)if(!await clip.sink.getCanvas(clip.first+i/60))throw Error('流式')
 return files.map(x=>x.name)
}))
if(errors.length)throw Error(errors.join(' / '))
}finally{await b.close()}
})()
