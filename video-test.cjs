const path=require('path'),fs=require('fs'),{execFileSync:run}=require('child_process'),tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'plume-test-'))
let id
const M=require('module'),load=M._load;M._load=function(x,...args){return x==='electron'?{dialog:{showSaveDialog:async({defaultPath})=>({filePath:path.join(tmp,id+defaultPath)})}}:load.call(this,x,...args)}
const video=require('./app/video'),f=path.join(tmp,'démo.mp4')
run('./app/ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=320x240:rate=15','-f','lavfi','-i','sine','-t','1','-pix_fmt','yuv420p',f])
;(async()=>{for(const opts of [['0','1'],[],['80','80'],['90'],['2'],[],['MP4'],['Forte'],['480'],['MP3'],[],['0'],['0','1'],[]]){
 id=(id??-1)+1;try{const out=await video(null,[f,f],id,opts);console.log(out)}catch(e){console.error('FAIL',id,e);process.exitCode=1}
}fs.rmSync(tmp,{recursive:true})})()
