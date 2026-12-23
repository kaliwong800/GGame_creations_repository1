import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const root=path.resolve('site');
const mime={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const target=path.resolve(root,'.'+pathname);
 if(!target.startsWith(root+path.sep)&&target!==root){res.writeHead(403).end();return;}
 fs.stat(target,(err,stat)=>{
  const file=err?(path.join(target,'index.html')):stat.isDirectory()?path.join(target,'index.html'):target;
  fs.readFile(file,(readErr,data)=>{if(readErr){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store','cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'require-corp'}).end(data);});
 });
});
const errors=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader']});
try{
 await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 page.on('pageerror',e=>errors.push('top: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('top console: '+m.text());});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:60000});
 await page.locator('[data-view="creator"]').click();
 await page.locator('#viewport').waitFor({state:'visible'});
 if(!(await page.locator('#addTerrain').isVisible()))throw new Error('Creator building tools are not visible');
 await page.locator('[data-view="inspect"]').click();
 const frame=page.frameLocator('#playableIslandFrame');
 await frame.locator('canvas').waitFor({state:'visible',timeout:60000});
 await page.waitForFunction(()=>{
  const f=document.querySelector('#playableIslandFrame'),c=f?.contentDocument?.querySelector('canvas');
  const gl=c?.getContext('webgl2');
  return !!c&&c.width>=2&&c.height>=2&&!!gl&&!gl.isContextLost();
 },null,{timeout:60000});
 const screenshot=await frame.locator('canvas').screenshot({timeout:60000});
 const pixels=await page.evaluate(async base64=>{
  const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
  const sample=document.createElement('canvas');sample.width=image.naturalWidth;sample.height=image.naturalHeight;
  const context=sample.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
  const colors=new Set();
  for(const fx of [.2,.5,.8])for(const fy of [.2,.5,.8]){
   const p=context.getImageData(Math.floor(sample.width*fx),Math.floor(sample.height*fy),1,1).data;
   if(p[3]>0)colors.add(p.slice(0,3).join(','));
  }
  return {distinctScenePixels:colors.size,screenshot:[sample.width,sample.height]};
 },screenshot.toString('base64'));
 if(pixels.distinctScenePixels<3)throw new Error('Godot canvas screenshot is blank or visually uniform: '+JSON.stringify(pixels));
 const diag=await page.evaluate(()=>{
  const f=document.querySelector('#playableIslandFrame'),c=f.contentDocument.querySelector('canvas'),gl=c.getContext('webgl2');
  return {canvas:[c.width,c.height],css:[c.getBoundingClientRect().width,c.getBoundingClientRect().height],renderer:gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION)};
 });
 console.log('BROWSER RUNTIME PASS',JSON.stringify({...diag,...pixels}));
 if(errors.length)throw new Error('Browser JavaScript/console errors: '+JSON.stringify(errors));
}catch(error){console.error('BROWSER RUNTIME FAIL',error.stack||error);if(errors.length)console.error('BROWSER CONSOLE ERRORS',JSON.stringify(errors));process.exitCode=1;}
finally{await browser.close();server.close();}
