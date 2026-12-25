const fs=require('fs'),es=require('esbuild'),zip=require('fflate')
const read=f=>fs.readFileSync(f,'utf8')
fs.mkdirSync('dist',{recursive:true})
let deps=es.buildSync({stdin:{contents:"window.MB=require('mediabunny');window.paper=require('paper')",resolveDir:process.cwd()},bundle:true,minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
fs.writeFileSync('bundle.js',deps)
let html=read('index.html').replace(/<script src=.*$/m,()=>[deps,read('engine.js'),read('exchange.js'),read('evaluation.js'),read('studio.js'),read('ae.js'),read('app.js')].map(s=>'<script>'+s.replaceAll(/<\/script/ig,'<\\/script')+'</script>').join('\n'))
fs.writeFileSync('dist/拍切.html',html)
let files={'index.html':zip.strToU8(html)}
for(let file of ['使用说明.md','SKILL.md','音 MAD 动效台测试.jsx','LICENSE','验收.md'])if(fs.existsSync(file))files[file]=fs.readFileSync(file)
for(let name of ['paper','mediabunny','fflate']){
 let base='node_modules/'+name+'/'
 for(let file of fs.readdirSync(base).filter(f=>/^license/i.test(f)))files[name+'-'+file]=fs.readFileSync(base+file)
}
for(let file of fs.readdirSync('验证素材'))files['验证素材/'+file]=fs.readFileSync('验证素材/'+file)
fs.writeFileSync('dist/拍切.zip',zip.zipSync(files))
