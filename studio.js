import {PDFDocument as PDF,degrees,rgb,PDFName,PDFHexString,PDFDict} from 'pdf-lib'
import * as js from 'pdfjs-dist'
import Zip from 'jszip'
import {createWorker} from 'tesseract.js'
import {extractRawText} from 'mammoth/mammoth.browser'
import {Document,Paragraph,Packer} from 'docx'
import {createIcons,icons} from 'lucide'
js.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',location.href).href
const $=s=>document.querySelector(s),el=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt}),icon=x=>'<b data-lucide="'+x+'"></b>',draw=()=>createIcons({icons,attrs:{width:21,height:21}})
const lists=[
[['Organiser','Organiser les pages|Files','Fusionner|Combine','Diviser|Scissors','Rotation|RotateCw','Supprimer des pages|Trash2','Retirer les pages blanches|Eraser','Extraire des pages|Copy','Trier les pages|ListOrdered','Extraire les images|Images','Pièces jointes|Paperclip','Pages par feuille|Grid2x2','Modifier les signets|Bookmark'],
['Modifier','Ajouter du texte|Type','Filigrane|Droplets','Numéroter|Hash','Superposer|Layers','Annoter|Highlighter','Recadrer|Crop','Métadonnées|Info','Format de page|Scaling','Champ de formulaire|TextCursorInput'],
['Convertir et créer','Convertir en PDF|FileInput','Exporter le texte|FileOutput','Images en PDF|ImagePlus','PDF en images|Images','OCR bilingue|ScanText','Compresser|Minimize2','Dossier de candidature|Briefcase','Capture d’écran|Monitor','Scanner ou photo|Camera']],
[['Transformer','Convertir|RefreshCw','Compresser|Minimize2','Redimensionner|Scaling','Recadrer|Crop','Rotation|RotateCw','Miroir|FlipHorizontal'],['Retoucher','Réglages de lumière|Sun','Noir et blanc|Contrast','Flouter|Blend','Filigrane|Type','Assembler|GalleryVertical','Images en PDF|FileImage','Lire le texte · OCR|ScanText']],
[['Montage','Découper|Scissors','Assembler|Combine','Recadrer|Crop','Rotation|RotateCw','Vitesse|Gauge','Inverser|Rewind'],['Exporter','Convertir|RefreshCw','Compresser|Minimize2','Redimensionner|Scaling','Extraire le son|AudioLines','Couper le son|VolumeX','Extraire une image|Camera','Créer un GIF|Film','Noir et blanc|Contrast']]]
const names=['PDF','Images','Vidéos'],colors=[['#ececff','#5554ce'],['#dcf6ef','#087c68'],['#ffebdc','#b34d23']]
let tab=0,files=[],url,media,stream,busy=false
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
function home(t=tab){
 if(busy)return
 URL.revokeObjectURL(media);stream?.getTracks().forEach(x=>x.stop());files=[];tab=t;URL.revokeObjectURL(url)
 $('nav').innerHTML=names.map((n,i)=>'<button class="'+(i===t?'active':'')+'">'+icon(['file-text','images','clapperboard'][i])+n+'</button>').join('')
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{$('#q').value='';home(i)})
 const a=$('article');a.innerHTML='<h1>Atelier '+names[t]+'</h1><p>Choisissez un outil pour commencer.</p>'
 let k=0
 lists[t].forEach(([name,...items],j)=>{
 const g=el('div','');g.className='grid';g.style='--bg:'+colors[(t+j)%3][0]+';--ink:'+colors[(t+j)%3][1]
 items.forEach(item=>{const [label,ic]=item.split('|'),id=k++;if(!clean(label).includes(clean($('#q').value)))return
 const b=el('button',label);b.insertAdjacentHTML('afterbegin',icon(ic));b.onclick=()=>openTool(id,label,ic);g.append(b)})
 if(g.children.length)a.append(el('h2',name),g)
 })
 if(!a.querySelector('.grid'))a.append(el('p','Aucun résultat dans cet onglet.'))
 draw()
}
$('#q').oninput=()=>home()
onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='k')$('#q').focus();if(e.key==='Escape')home()}
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();if($('#pick')&&!busy)$('#pick').addFiles(e.dataTransfer.files)}
const range='Pages dans l’ordre souhaité (ex. 3, 1-2, 5) =1',ang='Angle=90|180|270',pos='Page=1;X depuis la gauche (%)=10;Y depuis le haut (%)=20',fmt='Format=PNG|JPEG|WebP',size='Largeur en pixels=1280',time='Début (secondes)=0;Durée (secondes)=5',crop='Largeur conservée (%)=80;Hauteur conservée (%)=80'
const params=[
[range,'','','Pages (vide pour toutes)=;'+ang,range,'',range,'Ordre=Inversé|Impair puis pair|Pair puis impair','','','Grille=2|4|9','Signets à remplacer, un par ligne (page puis titre)=~1 Introduction',pos+';Texte=Votre texte;Taille=16','Texte=CONFIDENTIEL','Premier numéro=1','',pos+';Note=À vérifier','Marge à retirer sur chaque bord (points)=20','Titre=;Auteur=;Sujet=','Format=A4|A3|Lettre',pos+';Nom du champ=Nom','','Format=DOCX|TXT','','Format=PNG|JPEG;Échelle=2|1|3','Sortie=PDF consultable|TXT','Qualité=Équilibrée|Maximale compression|Haute fidélité','Nom et prénom=;Poste=;Lettre de motivation=~','',''],
[fmt,'Qualité JPEG (%)=70',size,crop,ang,'Axe=Horizontal|Vertical','Luminosité (%)=115;Contraste (%)=110','','Rayon (px)=8','Texte=© Plume','Direction=Vertical|Horizontal','',''],
[time,'',crop,ang,'Facteur=2|0.5|1.5','','Format=MP4|WebM|MOV|MKV','Compression=Équilibrée|Forte|Légère',size,'Format=MP3|WAV','','Position (secondes)=0',time,'']]
const msg=s=>$('#msg').textContent=s
function openTool(i,title,ic){
 home();const multi=tab===0?[1,15,23,27].includes(i):tab===1||i===1
 const accept=tab===2?'.mp4,.mov,.avi,.mkv,.webm,.m4v':tab===1||[23,29].includes(i)?'image/*':i===21?'.txt,.docx,image/*':'.pdf'
 const hint=tab===0?({1:'Ajoutez au moins deux PDF.',5:'Vérifiez le résultat avant utilisation. Les pages presque blanches sont retirées.',11:'Remplace les signets par une liste simple.',15:'Deux PDF. Le second se superpose au premier.',21:'TXT, DOCX (texte simple) ou image.',22:'Texte uniquement, sans la mise en page. Utilisez OCR pour un scan.',26:'Transforme les pages en images JPEG. Le texte sélectionnable, les liens et les champs seront perdus.',27:'Ajoutez votre CV et vos justificatifs PDF après la lettre.',28:'Capture le premier écran après avoir masqué la fenêtre.',29:'Numérisez avec l’utilitaire du système, puis ajoutez l’image enregistrée.'}[i]||''):tab===1?'PNG, JPEG, WebP et autres images lisibles. Recadrage centré.':i===1?'Utilisez des vidéos de même résolution, avec les mêmes codecs et pistes.':i===5?'Réservé aux clips courts. Le traitement utilise beaucoup de mémoire.':'MP4, MOV, MKV, AVI ou WebM. Recadrage centré.'
 $('article').innerHTML='<button id=back>← Tous les outils</button><h1>'+title+'</h1><p>'+hint+'</p><section><div id=extra></div><input hidden type=file id=pick accept="'+accept+'" '+(multi?'multiple':'')+'><button class=drop>'+icon('upload')+' Déposer ou choisir '+(multi?'des fichiers':'un fichier')+'</button><div id=files></div><div id=options></div><div id=view></div><button id=run class=primary>Créer le résultat →</button><p id=msg role=status></p><div id=out></div></section>'
 $('#back').onclick=()=>home();draw()
 const inputs=(params[tab][i]||'').split(';').filter(Boolean).map(s=>{
 const [key,v]=s.split('='),l=el('label',key),f=el(v.includes('|')?'select':v.startsWith('~')?'textarea':'input','')
 if(f.tagName==='SELECT')v.split('|').forEach(o=>f.add(new Option(o,o)));else f.value=v.replace(/^~/,'')
 l.append(f);$('#options').append(l);return f})
 const pick=$('#pick');$('.drop').onclick=()=>pick.click()
 function display(){
 $('#files').replaceChildren();$('#out').replaceChildren();msg('')
 files.forEach((f,j)=>{const d=el('div','');for(const [s,k] of [['↑',j-1],['↓',j+1],['×',-1]]){
 if(s!=='×'&&!files[k])continue
 const b=el('button',s);b.onclick=()=>{if(busy)return;files.splice(j,1);if(s!=='×')files.splice(k,0,f);display()};d.append(b)}
 d.append(el('span',f.name+' · '+Math.ceil(f.size/1024)+' Ko'));$('#files').append(d)})
 if(tab){
 URL.revokeObjectURL(media);$('#view').replaceChildren()
 if(files.length){
 const preview=el(tab===1?'img':'video','')
 media=URL.createObjectURL(files[0]);preview.src=media;preview.controls=true;preview.style='display:block;max-height:300px;max-width:100%;margin:12px auto;border-radius:8px'
 preview.onerror=()=>preview.replaceWith(el('p','Aperçu indisponible pour ce format.'))
 $('#view').append(preview)
 if(tab===2&&[0,11,12].includes(i)){const at=el('button','Utiliser la position de lecture');at.onclick=()=>inputs[0].value=preview.currentTime.toFixed(2);$('#view').append(at)}
 }}
 if(!tab&&[12,16,20].includes(i)){
 $('#view').replaceChildren()
 if(files.length)(async()=>{const doc=await read(files[0]),c=await render(doc,+inputs[0].value,0.75);$('#view').replaceChildren(el('p','Cliquez pour définir la position.'),c);c.id='preview';c.onclick=e=>{inputs[1].value=Math.round(e.offsetX/c.clientWidth*100);inputs[2].value=Math.round(e.offsetY/c.clientHeight*100)}})().catch(e=>msg(e.message))
 inputs[0].onchange=display
 }}
 pick.addFiles=fs=>{files=multi?files.concat([...fs]):[...fs].slice(0,1);display()}
 pick.onchange=()=>{pick.addFiles(pick.files);pick.value=''}
 if(!tab&&i>=28){
 const add=(name,fn)=>{const b=el('button',name);$('#extra').append(b);b.onclick=()=>fn().catch(e=>msg(e.message))}
 if(i===28)add('Capturer l’écran',async()=>pick.addFiles([new File([await nativePDF.screen()],'capture.png',{type:'image/png'})]))
 else{add('Ouvrir le scanner',async()=>{if(!await nativePDF.scanner())msg('Ouvrez votre logiciel de numérisation puis importez une image.')})
 add('Activer la caméra',async()=>{if(stream?.active)return;stream=await navigator.mediaDevices.getUserMedia({video:true});const v=document.createElement('video');v.srcObject=stream;$('#extra').append(v);await v.play();add('Prendre la photo',async()=>{const c=canvas(v.videoWidth,v.videoHeight);c.getContext('2d').drawImage(v,0,0);stream.getTracks().forEach(x=>x.stop());v.remove();pick.addFiles([new File([await blob(c)],'photo.png',{type:'image/png'})])})})}}
 $('#run').onclick=async()=>{
 if(busy)return
 busy=true;$('#run').disabled=true;$('#out').replaceChildren();msg('Traitement en cours…')
 try{
 if(!files.length&&!(tab===0&&i===27))throw Error('Ajoutez un fichier.')
 const v=inputs.map(x=>x.value.trim())
 if(tab===2){msg(await nativePDF.video(files,i,v));return}
 const [data,name]=await (tab?images(i,files,v):pdf(i,files,v))
 URL.revokeObjectURL(url);const result=new Blob([data]);url=URL.createObjectURL(result)
 const a=el('a','Enregistrer '+name+' · '+Math.ceil(result.size/1024)+' Ko');a.download=name;a.href=url;$('#out').append(a);msg('Terminé. Votre original est conservé.')
 }catch(e){msg('Impossible de terminer. '+e.message)}finally{busy=false;$('#run').disabled=false}
 }
}
home()
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.max(1,Math.round(w)),height:Math.max(1,Math.round(h))})
const blob=(c,fmt='png',q=.92)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Image trop grande')),'image/'+fmt,q))
const check=(x,max=10000,min=1)=>{if(!Number.isFinite(+x)||+x<min||+x>max)throw Error('Valeur attendue entre '+min+' et '+max);return +x}
const read=async f=>js.getDocument({data:await f.arrayBuffer(),standardFontDataUrl:new URL('standard_fonts/',location.href).href,cMapUrl:new URL('cmaps/',location.href).href,cMapPacked:true,wasmUrl:new URL('wasm/',location.href).href}).promise
async function render(doc,n,scale=1){
 const p=await doc.getPage(n),viewport=p.getViewport({scale}),c=canvas(viewport.width,viewport.height)
 await p.render({canvasContext:c.getContext('2d'),viewport}).promise;return c
}
const pack=async(z,name='Plume')=>{
 if(!Object.keys(z.files).length)throw Error('Aucun élément trouvé.')
 return [await z.generateAsync({type:'blob'}),name+'.zip']
}
const save=async d=>[await d.save(),'Plume.pdf']
async function photo(d,c,format='png',quality=.92,w=c.width,h=c.height){
 const img=await d[format==='png'?'embedPng':'embedJpg'](await (await blob(c,format,quality)).arrayBuffer())
 const page=d.addPage([w,h]);page.drawImage(img,{width:w,height:h});return page
}
async function ocr(){
 const root=new URL('./',location.href).href
 return createWorker(['fra','eng'],1,{workerPath:root+'worker.min.js',corePath:root+'tesseract-core-simd-lstm.wasm.js',langPath:root.slice(0,-1),workerBlobURL:false,cacheMethod:'none',logger:e=>{if(e.status==='recognizing text'&&$('#msg'))msg('Reconnaissance · '+Math.round(e.progress*100)+' %')}})
}
async function images(i,fs,[a,b]){
 if(i===11)return pdf(23,fs,[])
 const z=new Zip(),worker=i===12?await ocr():null
 let result,all=[]
 try{for(const [k,f] of fs.entries()){
 const im=await createImageBitmap(f),w=im.width,h=im.height
 if(i===10){all.push(im);continue}
 const swap=i===4&&a!=='180'
 const c=i===2?canvas(check(a,16000),h*a/w):i===3?canvas(w*check(a,100)/100,h*check(b,100)/100):swap?canvas(h,w):canvas(w,h)
 const x=c.getContext('2d'),fmt=i===0?a.toLowerCase():i===1?'jpeg':'png'
 if(fmt==='jpeg'){x.fillStyle='white';x.fillRect(0,0,c.width,c.height)}
 x.save();x.translate(c.width/2,c.height/2)
 if(i===4)x.rotate(+a*Math.PI/180)
 if(i===5)x.scale(a==='Horizontal'?-1:1,a==='Vertical'?-1:1)
 if(i===6)x.filter='brightness('+check(a,400)+'%) contrast('+check(b,400)+'%)'
 if(i===7)x.filter='grayscale(1)'
 if(i===8)x.filter='blur('+check(a,200)+'px)'
 if(i===2)x.scale(c.width/w,c.height/h)
 x.drawImage(im,-w/2,-h/2);x.restore();im.close()
 if(i===9){x.font='bold '+Math.max(12,w/23)+'px sans-serif';x.fillStyle='#fffd';x.shadowColor='#111';x.shadowBlur=6;x.fillText(a,w*.05,h*.9,w*.9)}
 result=[worker?(await worker.recognize(c)).data.text:await blob(c,fmt,i===1?check(a,100)/100:.94),(k+1)+'-'+f.name.replace(/\.[^.]+$/,'')+'.'+(worker?'txt':fmt)]
 z.file(result[1],result[0])
 }}finally{await worker?.terminate()}
 if(i===10){
 const v=a==='Vertical',dim=(key,sum)=>sum?all.reduce((s,x)=>s+x[key],0):Math.max(...all.map(x=>x[key]))
 const c=canvas(dim('width',!v),dim('height',v));let pos=0
 for(const im of all){c.getContext('2d').drawImage(im,v?0:pos,v?pos:0);pos+=v?im.height:im.width;im.close()}
 return [await blob(c),'assemblage.png']
 }
 return fs.length===1?result:pack(z)
}
function letter(d,txt){
 const font=d.embedStandardFont('Helvetica'),allowed=new Set(font.getCharacterSet())
 let page,y=0
 for(const line of txt.split(/\r?\n/)){
 let row=''
 function flush(){if(y<50){page=d.addPage();y=785}page.drawText(row,{x:50,y,size:12,font});y-=17;row=''}
 for(const word of line.split(/\s+/)){
 const s=Array.from(word,ch=>allowed.has(ch.codePointAt(0))?ch:'?').join('')
 if(font.widthOfTextAtSize(row+s,12)>490&&row)flush()
 for(const ch of s){if(font.widthOfTextAtSize(row+ch,12)>490)flush();row+=ch}row+=' '
 }flush()
 }
}
function indexes(s,n){
 if(!s)throw Error('Indiquez les pages.')
 const index=x=>{if(!/^\d+$/.test(x))throw Error('Numéro de page incorrect');return check(x,n)-1}
 return s.split(',').flatMap(part=>{const [l,r,...rest]=part.trim().split('-');if(rest.length)throw Error('Plage invalide');const a=index(l),b=r===undefined?a:index(r);return Array.from({length:Math.abs(b-a)+1},(_,j)=>a+j*Math.sign(b-a))})
}
async function pdf(i,fs,[a,b,c,t,u]){
 const d=await PDF.create(),z=new Zip(),f=fs[0]
 async function append(file){const src=await PDF.load(await file.arrayBuffer());for(const p of await d.copyPages(src,src.getPageIndices()))d.addPage(p)}
 if(i===1||i===27){
 if(i===27)letter(d,a+'\n\nCandidature au poste de '+b+'\n\n'+c)
 else if(fs.length<2)throw Error('Choisissez deux PDF ou plus.')
 for(const file of fs)await append(file);return save(d)
 }
 if([21,23,28,29].includes(i)){
 for(const file of fs){
 if(/\.docx$/i.test(file.name))letter(d,(await extractRawText({arrayBuffer:await file.arrayBuffer()})).value)
 else if(/\.txt$/i.test(file.name))letter(d,await file.text())
 else{const im=await createImageBitmap(file),cv=canvas(im.width,im.height);cv.getContext('2d').drawImage(im,0,0);await photo(d,cv);im.close()}
 }return save(d)
 }
 if([5,8,9,22,24,25,26].includes(i)){
 const doc=await read(f),rows=[],worker=i===25?await ocr():null
 try{
 if(i===9){for(const [k,file] of Object.entries(await doc.getAttachments()||{}))z.file(k.replace(/[\\/:]/g,'_'),file.content);return await pack(z)}
 let imgNo=0
 for(let j=1;j<=doc.numPages;j++){
 if($('#msg'))msg('Page '+j+' / '+doc.numPages)
 const p=await doc.getPage(j)
 if(i===22){rows.push((await p.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join(''));continue}
 if(i===8){
 const ops=await p.getOperatorList()
 for(const [k,op] of ops.fnArray.entries()){
 if(![js.OPS.paintImageXObject,js.OPS.paintInlineImageXObject].includes(op))continue
 const key=ops.argsArray[k][0],im=typeof key==='string'?await new Promise(ok=>(key.startsWith('g_')?p.commonObjs:p.objs).get(key,ok)):key
 if(!im)continue
 const cv=canvas(im.width,im.height),ctx=cv.getContext('2d')
 if(im.bitmap)ctx.drawImage(im.bitmap,0,0)
 else{const px=ctx.createImageData(cv.width,cv.height);for(let n=0;n<cv.width*cv.height;n++){
 const off=n*4
 if(im.kind===1){const x=n%cv.width,y=Math.floor(n/cv.width),v=im.data[y*Math.ceil(cv.width/8)+(x>>3)]&(128>>(x%8))?255:0;px.data.set([v,v,v,255],off)}
 else{const stride=im.kind===3?4:3;px.data.set(im.data.subarray(n*stride,n*stride+stride),off);if(stride===3)px.data[off+3]=255}
 }ctx.putImageData(px,0,0)}
 z.file('image-'+(++imgNo)+'.png',await blob(cv))
 }continue
 }
 const scale=i===24?+b:i===26?({'Équilibrée':1.4,'Haute fidélité':2}[a]||1):i===5?1:2
 const cv=await render(doc,j,scale)
 if(i===5){const data=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data
 if(data.some((x,k)=>k%4!==3&&x<240))rows.push(j-1)}
 if(i===24)z.file('page-'+j+'.'+a.toLowerCase(),await blob(cv,a.toLowerCase()))
 if(i===26)await photo(d,cv,'jpeg',scale===2?.86:scale===1?.44:.68,cv.width/scale,cv.height/scale)
 if(i===25){
 const {data}=await worker.recognize(cv,{}, {text:true,blocks:true});rows.push(data.text)
 if(a!=='TXT'){const pg=await photo(d,cv,'jpeg',.94,cv.width/2,cv.height/2)
 for(const block of data.blocks||[])for(const para of block.paragraphs)for(const line of para.lines)for(const word of line.words){
 const {x0,y0,y1}=word.bbox;pg.drawText(word.text.replace(/[^\x20-\x7e\xa0-\xff]/g,' '),{x:x0/2,y:(cv.height-y1)/2,size:Math.max(1,(y1-y0)/2),opacity:0})
 }}}
 }
 if(i===5){if(!rows.length)throw Error('Toutes les pages semblent blanches.');const src=await PDF.load(await f.arrayBuffer());for(const p of await d.copyPages(src,rows))d.addPage(p)}
 if(i===22&&a==='DOCX')return [await Packer.toBlob(new Document({sections:[{children:rows.join('\n').split('\n').map(s=>new Paragraph(s))}]})),'texte.docx']
 if(a==='TXT')return [rows.join('\n\n'),'texte.txt']
 if([8,24].includes(i))return pack(z)
 return save(d)
 }finally{await worker?.terminate();await doc.loadingTask?.destroy()}
 }
 const src=await PDF.load(await f.arrayBuffer()),pages=src.getPages(),n=pages.length,ids=src.getPageIndices()
 if([0,4,6,7].includes(i)){
 let seq=i===7?(a==='Inversé'?ids.reverse():ids.sort((x,y)=>(x%2-y%2)*(a.startsWith('Impair')?1:-1))):indexes(a,n)
 if(i===4)seq=ids.filter(x=>!seq.includes(x))
 if(!seq.length)throw Error('Gardez au moins une page.')
 for(const k of seq)d.addPage((await d.copyPages(src,[k]))[0]);return save(d)
 }
 if(i===2){for(const k of ids){const out=await PDF.create();out.addPage((await out.copyPages(src,[k]))[0]);z.file('page-'+(k+1)+'.pdf',await out.save())}return pack(z)}
 if(i===3)for(const k of a?indexes(a,n):ids)pages[k].setRotation(degrees((pages[k].getRotation().angle+Number(b))%360))
 if(i===10||i===19){
 const count=i===10?+a:1,cols=count===2?2:Math.sqrt(count),[w,h]=count===2?[842,595]:a==='A3'?[842,1191]:a==='Lettre'?[612,792]:[595,842]
 let sheet
 for(const k of ids){
 if(k%count===0)sheet=d.addPage([w,h])
 if(!pages[k].node.Contents())continue
 const pg=await d.embedPage(pages[k]),cw=w/cols,ch=h*cols/count,r=Math.min(cw/pg.width,ch/pg.height)
 sheet.drawPage(pg,{x:k%cols*cw+(cw-pg.width*r)/2,y:h-(1+Math.floor(k%count/cols))*ch+(ch-pg.height*r)/2,xScale:r,yScale:r})
 }return save(d)
 }
 if(i===11){
 const ctx=src.context,N=PDFName.of,root=ctx.obj({Type:'Outlines'}),ref=ctx.register(root)
 const nodes=a.split('\n').map(line=>{const m=line.match(/^(\d+)\s+(.+)$/);if(!m)throw Error('Exemple attendu : 1 Introduction');return ctx.obj({Title:PDFHexString.fromText(m[2]),Parent:ref,Dest:[pages[check(m[1],n)-1].ref,'Fit']})})
 const refs=nodes.map(x=>ctx.register(x));nodes.forEach((x,k)=>{if(k)x.set(N('Prev'),refs[k-1]);if(k+1<refs.length)x.set(N('Next'),refs[k+1])})
 root.set(N('First'),refs[0]);root.set(N('Last'),refs.at(-1));root.set(N('Count'),ctx.obj(refs.length));src.catalog.set(N('Outlines'),ref)
 }
 if([12,16,20].includes(i)){
 const pg=pages[check(a,n)-1],x=pg.getWidth()*check(b,99,0)/100,y=pg.getHeight()*(1-check(c,100,0)/100)
 if(i===16){
 const ctx=src.context
 const note=ctx.obj({Type:'Annot',Subtype:'Text',Rect:[x,y,x+22,y+22],Contents:PDFHexString.fromText(t),Name:'Comment',Open:false})
 pg.node.addAnnot(ctx.register(note))
 }
 else if(i===20)src.getForm().createTextField(t).addToPage(pg,{x,y,width:Math.min(190,pg.getWidth()-x),height:22})
 else pg.drawText(t,{x,y,size:i===16?14:check(u,300),color:i===16?rgb(.8,.24,.05):rgb(.05,.06,.12)})
 }
 if(i===15){if(fs.length!==2)throw Error('Ajoutez deux PDF.');const other=await PDF.load(await fs[1].arrayBuffer());for(const k of ids){const pg=pages[k];if(!other.getPage(k%other.getPageCount()).node.Contents())continue;pg.drawPage(await src.embedPage(other.getPage(k%other.getPageCount())),{...pg.getSize(),opacity:.55})}}
 if(i===18){src.setTitle(a);src.setAuthor(b);src.setSubject(c)}
 for(const [k,pg] of pages.entries()){
 const {width:w,height:h}=pg.getSize()
 if(i===13)pg.drawText(a,{x:w*.15,y:h*.32,rotate:degrees(35),size:Math.min(56,w/Math.max(a.length,1)),opacity:.22})
 if(i===14)pg.drawText(String(check(a,99999,0)+k),{x:w/2,y:18,size:11})
 if(i===17){const m=check(a,Math.min(w,h)/2-1);pg.setCropBox(m,m,w-2*m,h-2*m)}
 }
 return save(src)
}
window.selftest=async()=>{
 const cv=canvas(650,150),x=cv.getContext('2d');x.fillStyle='white';x.fillRect(0,0,650,150);x.fillStyle='black';x.font='54px Arial';x.fillText('Bonjour Plume',15,85)
 const im=new File([await blob(cv)],'test.png',{type:'image/png'}),d=await PDF.create();letter(d,'Exemple');await photo(d,cv);d.addPage();await d.attach(new Uint8Array([1,2]),'piece.txt')
 const f=new File([await d.save()],'test.pdf')
 let errors=0
 for(const t of [0,1,2]){
 home(t)
 for(let i=0;i<params[t].length;i++){
 try{
 openTool(i,'Test')
 const vals=Array.from(document.querySelectorAll('label>*'),e=>e.value)
 if(t===2)continue
 const [data,name]=await(t?images(i,[im],vals):pdf(i,[21,23,28,29].includes(i)?[im]:[1,15].includes(i)?[f,f]:[f],vals))
 if(name.endsWith('pdf'))await PDF.load(data)
 if(t===1&&i===12&&!data.includes('Plume'))throw Error(data)
 console.log('PASS '+t+' '+i+' '+name)
 }catch(e){console.log('FAIL '+t+' '+i+' '+e.stack);errors++}
 }}
 console.log('FIN '+errors);if(errors)throw Error('Tests en échec')
}
