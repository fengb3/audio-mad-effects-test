async function studioRegression(){
 function assert(ok,msg){if(!ok)throw Error(msg)}
 let saved=P,track=T
 try{
 P={...P,tracks:[],fps:60}
 test()
 let src=canvas(),g=src.getContext('2d')
 g.fillStyle='#ff9900';g.fillRect(0,0,960,540)
 media.set(T,{src});T.fx=[{...effect(),type:'方向模糊',a:120,b:0,angle:0}]
 let c=canvas(),ctx=c.getContext('2d')
 await render(c,0,'对轨',true)
 let alpha=x=>ctx.getImageData(x,270,1,1).data[3]
 assert(alpha(0)===255&&alpha(480)===255&&alpha(959)===255,'模糊边缘')
 g.clearRect(300,100,360,340)
 await render(c,0,'对轨',true)
 assert(alpha(480)===0&&alpha(0)===255,'透明孔')
 let edge=ctx.getImageData(306,270,1,1).data
 assert(edge[0]===255&&edge[3]>0&&edge[3]<255,'预乘颜色')
 T.fx=[];T.nativeSize=true;T.staticAngle=90;T.anchorX=120
 let value=aeFrame(0)
 assert(Math.abs(value.pos[0]-600)<.001&&Math.abs(value.pos[1]-150)<.001,'静态轴心')
 T.staticAngle=0
 T.useSource=true;T.pixelX=600;T.pixelY=220
 let anchor=aeFrame(0)
 assert(anchor.pos[0]===600&&anchor.pos[1]===220,'原像素位置')
 T.useMotionPivot=true;T.axisX=60;T.axisY=20;T.fx=[{...effect(),a:200}]
 assert(aeFrame(0).pos[0]===540&&aeFrame(0).pos[1]===200,'动效轴')
 T.fx=[];T.useSource=false;T.useMotionPivot=false
 await inspectCoverage()
 assert($('inspection').textContent.includes('未覆盖 122400 px'),'素材透明孔检测')
 assert($('inspection').textContent.includes('px'),'覆盖范围')
 zoom(150);assert(C.style.width==='150%','视口');zoom(100)
 T.memo='轨一'
 shape();Object.assign(T.parts[0],{type:'多角星',inner:32,outer:82,r:18,line:6,ax:12,ay:-4})
 let keys=motionKeys(1200)
 assert(keys.paths.length===1&&keys.changes.length===1,'路径去重')
 let a=keys.paths[0].vertices
 T.parts[0].inner=65
 assert(JSON.stringify(a)!==JSON.stringify(aeFrame(0).paths[0].vertices),'星形半径')
 T.fx=[{...effect(),type:'曝光',a:1,offset:.1},{...effect(),type:'白闪',a:23},{...effect(),type:'方向模糊',a:120},{...effect(),type:'高斯模糊',a:6}]
 let ae=aeProject(true,1440,1080),row=ae.tracks[0].animation.changes[0].value
 assert(ae.composition.width===1440&&ae.tracks.length===1&&ae.export_scope==='single-track'&&row.exposure===1&&row.gauss===6&&row.flash===23&&row.blur[0][0]===120,'AE 像素项')
 copyTrack();T.memo='轨二';T.parts[0].inner=22
 assert(P.tracks[0].parts[0].inner===65,'复制隔离')
 let full=JSON.stringify(projectData(false)),one=JSON.stringify(projectData(true))
 restore(JSON.parse(full))
 assert(P.tracks.length===2&&P.tracks[1].memo==='轨二'&&T.parts[0].inner===65&&T.staticAngle===0&&T.anchorX===120,'全项目')
 restore(JSON.parse(one))
 assert(P.tracks.length===1&&T.parts[0].inner===22&&T.memo==='轨二'&&T.fx.length===4,'单轨')
 let file=new File([await new Promise(ok=>src.toBlob(ok))],'image.png',{type:'image/png'})
 T.kind='image';T.name=file.name;media.delete(T)
 assert((await relink([])).length===1&&!media.has(T),'缺失')
 assert((await relink([file,file])).length===1&&!media.has(T),'重名')
 assert(!(await relink([file])).length&&media.has(T),'唯一文件')
 let old=structuredClone(library)
 try{
 mergeLib({kind:'beat-cut-library',curves:{a:'0,0,1,1',b:'.3,0,.7,1'},presets:{A:snapshot(),B:snapshot()}})
 library.startup='A'
 assert(startup(blank()).parts.length===1,'启动预设')
 let exports=[],originalDownload=download
 try{
 download=(blob,name)=>exports.push(blob)
 activeEffect=null;libraryPanel();exportLib('presets')
 libraryPanel(T.fx[0]);exportLib('curves')
 let packs=await Promise.all(exports.map(async b=>JSON.parse(await b.text())))
 library.curves={};library.presets={}
 for(let pack of packs)mergeLib(pack)
 assert(library.presets.A&&library.presets.B&&library.curves.a&&library.curves.b,'两个库导出重导')
 }finally{download=originalDownload}
 libraryPanel(T.fx[0]);applyCurve('0.4,0,0.6,1')
 assert(T.fx[0].curve==='0.4,0,0.6,1','曲线')
 $('studio').close()
 }finally{library=old;persist()}
 return '源像素模糊 / 孔洞 / 星形 / 轴心 / 路径压缩 / AE 双层数据 / 双轨与单轨回读 / 文件夹 / 库'
 }finally{P=saved;T=track;ui()}
}
async function videoRegression(){
 let old=structuredClone(T),obj=media.get(T),calls=[],sink=obj.sink,checked=0
 try{
 obj.sink={getCanvas:async time=>{calls.push(time);return sink.getCanvas(time)}}
 Object.assign(T,{start:3,end:10,fx:[],tail:'定格',speed:1,notes:[{time:1},{time:1},{time:1.1}],before:'虚拟'})
 let c=canvas(320,180)
 async function check(frame,k){
 let ae=aeFrame(frame)
 for(let exporting of [false,true]){
 calls=[]
 await render(c,frame,'对轨',exporting)
 if(k===null){
 if(ae||calls.length||bounds(c))throw Error('隐藏')
 }else{
 let expected=Math.abs(T.speed)*k/60
 if(!ae||Math.abs(ae.time-expected)>1e-7||calls.length!==1||Math.abs(calls[0]-obj.first-expected)>1e-6)throw Error('帧 '+frame+' 应为 '+k)
 }
 checked++
 }}
 await check(0,10)
 let single=aeProject(true,1920,1080)
 assertTime(single.tracks[0].animation.changes[0].value.time)
 function assertTime(t){if(Math.abs(t-10/60)>1e-7)throw Error('首音前 AE 重映射')}
 T.flip='水平'
 if(aeFrame(60).scale[0]<=0||aeFrame(66).scale[0]>=0)throw Error('同帧翻转')
 T.flip='关闭'
 T.before='起始';await check(0,3)
 T.before='虚拟';T.tail='隐藏';await check(0,null)
 T.tail='定格';T.alternate=true
 for(let speed of [1,-1,2,-2])for(let play of ['正放','倒放','往返']){
 Object.assign(T,{speed,play})
 let back=(speed<0)!==(play==='倒放'),lo=back?10:3,hi=13-lo
 await check(59,10);await check(60,lo);await check(65,back?5:8)
 await check(66,hi);await check(73,lo)
 await check(75,play==='往返'?(back?8:5):lo)
 await check(85,play==='往返'?hi:lo)
 T.tail='隐藏';await check(85,null);T.tail='定格'
 }
 T.end=3;T.tail='隐藏';await check(0,3);await check(89,3)
 return checked
 }finally{obj.sink=sink;T=old;media.set(T,obj);P.tracks[P.tracks.findIndex(t=>media.get(t)===obj)]=T;ui()}
}
