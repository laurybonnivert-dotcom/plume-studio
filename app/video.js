const {spawn}=require('child_process'),path=require('path'),fs=require('fs'),{dialog}=require('electron')
module.exports=async(_,paths,id,[a,b])=>{
 const ext=({6:a,9:a,11:'png',12:'gif'}[id]||'mp4').toLowerCase()
 if(!/^(mp4|webm|mov|mkv|mp3|wav|png|gif)$/.test(ext)||!paths.length||paths.some(p=>!path.isAbsolute(p)))throw Error('Fichier invalide')
 if(id===1&&paths.length<2)throw Error('Choisissez au moins deux clips.')
 const {filePath}=await dialog.showSaveDialog({defaultPath:'Plume.'+ext,filters:[{name:ext,extensions:[ext]}]})
 if(!filePath)return 'Annulé'
 if(paths.some(p=>p.toLowerCase()===filePath.toLowerCase()))throw Error('Choisissez un nouveau nom.')
 const num=(s,min=0,max=86400)=>{if(!Number.isFinite(+s)||+s<min||+s>max)throw Error('Valeur invalide');return +s}
 const args=['-nostdin','-v','error','-y']
 let tmp
 try{
 if(id===1){
 tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'plume-'))
 const list=path.join(tmp,'clips.txt')
 fs.writeFileSync(list,paths.map(p=>"file '"+p.replace(/\\/g,'/').replace(/'/g,"'\\''")+"'").join('\n'))
 args.push('-f','concat','-safe','0','-protocol_whitelist','file','-i',list)
 }else{
 if([0,11,12].includes(id))args.push('-ss',String(num(a)))
 args.push('-protocol_whitelist','file','-i',paths[0])
 if([0,12].includes(id))args.push('-t',String(num(b,.01)))
 }
 const vf=[]
 if(id===2)vf.push('crop=trunc(iw*'+num(a,1,100)+'/200)*2:trunc(ih*'+num(b,1,100)+'/200)*2')
 if(id===3)vf.push(a==='90'?'transpose=1':a==='180'?'hflip,vflip':'transpose=2')
 if(id===4){vf.push('setpts=PTS/'+num(a,.5,2));args.push('-af','atempo='+a)}
 if(id===5){vf.push('reverse');args.push('-af','areverse')}
 if(id===8)vf.push('scale='+2*Math.round(num(a,2,8192)/2)+':-2')
 if(id===9)args.push('-vn')
 if(id===10)args.push('-an')
 if(id===11)args.push('-frames:v','1')
 if(id===12)vf.push('fps=12,scale=480:-1')
 if(id===13)vf.push('hue=s=0')
 if(![9,11,12].includes(id)){
 vf.push('pad=ceil(iw/2)*2:ceil(ih/2)*2')
 args.push('-pix_fmt','yuv420p',...(ext==='webm'?['-c:v','libvpx-vp9','-c:a','libopus']:['-c:v','libx264','-preset','veryfast','-crf',id===7?(a==='Forte'?'34':a==='Légère'?'24':'28'):'20','-c:a','aac']))
 }
 if(vf.length)args.push('-vf',vf.join(','))
 const temp=path.join(path.dirname(filePath),'.plume-'+require('crypto').randomUUID()+'.'+ext)
 try{
 await new Promise((ok,fail)=>{
 const child=spawn(path.join(__dirname,process.platform==='win32'?'ffmpeg.exe':'ffmpeg'),args.concat(temp),{windowsHide:true})
 let err='';child.stderr.on('data',d=>err=(err+d).slice(-600));child.on('error',fail);child.on('close',code=>code===0?ok():fail(Error(err||'Échec de la conversion')))
 })
 fs.renameSync(temp,filePath)
 }finally{fs.rmSync(temp,{force:true})}
 return 'Enregistré dans '+filePath
 }finally{if(tmp)fs.rmSync(tmp,{recursive:true,force:true})}
}
