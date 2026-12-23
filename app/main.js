const {app,BrowserWindow,ipcMain,desktopCapturer,session}=require('electron')
app.whenReady().then(async()=>{
 const test=process.argv.includes('--plume-test')
 const w=new BrowserWindow({width:1250,height:840,minWidth:820,minHeight:610,show:!test,autoHideMenuBar:true,webPreferences:{preload:__dirname+'/bridge.js',sandbox:true}})
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 w.webContents.on('will-navigate',e=>e.preventDefault())
 session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(p==='media'))
 ipcMain.handle('scanner',()=>new Promise(resolve=>require('child_process').execFile(process.platform==='darwin'?'/usr/bin/open':process.env.SystemRoot+'\\System32\\wiaacmgr.exe',process.platform==='darwin'?['-a','Image Capture']:[],e=>resolve(!e))))
 ipcMain.handle('screen',async()=>{
 w.hide()
 try{await new Promise(r=>setTimeout(r,500))
 return (await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:4096,height:4096}}))[0].thumbnail.toPNG()}
 finally{w.show()}
 })
 if(test)w.webContents.on('console-message',(e,l,m)=>console.log(m))
 await w.loadFile(__dirname+'/index.html')
 if(test){try{require("fs").writeFileSync("testscreen.png",(await w.webContents.capturePage()).toPNG());await w.webContents.executeJavaScript('selftest()');app.exit(0)}catch(e){console.error(e);app.exit(1)}}
})
app.on('window-all-closed',()=>app.quit())
ipcMain.handle('video',require('./video'))
