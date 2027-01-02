import { chromium } from "playwright";
const targets=[
["a6","Etiqueta A6 — Verão 105×148 mm"],
["wood48","Expositor Madeira — Verão 48×68 mm"],
["acrylicG","Placa Acrílico G — Verão 64×39 mm"],
["acrylicM","Placa Acrílico M — Verão 48×30 mm"],
["price40","Preçário — Verão 40×50 mm"],
["wood55","Preçário Madeira — Verão 55×75 mm + aba"],
["ruler","Régua de Preços — Verão 55×27 mm"],
["vitrine","Etiqueta Vitrine — Verão 50×60 mm"]
];
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const failures=[];
try{
 for(const [key,name] of targets){
  const page=await browser.newPage({viewport:{width:1500,height:1100},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  try {
   await page.goto("https://gerador-etiquetas-rose.vercel.app/?verao-auditoria="+key,{waitUntil:"domcontentloaded",timeout:30000});
   const button=page.locator("#new-models button.model").filter({hasText:name});
   await button.waitFor({state:"visible",timeout:30000}); await button.click();
   const f=page.frameLocator("#app-frame");
   const card=f.locator(".natal-card.summer-campaign").first();
   await card.waitFor({state:"visible",timeout:30000});
   await f.locator('textarea[aria-label="Nome do produto"]').first().fill("Renew Solar FPS 50 Cor Média Clara");
   await f.locator('input[aria-label="Preço atual"]').first().fill("29,90");
   await f.locator('input[aria-label="Preço atual"]').first().blur();
   await f.locator('select[aria-label="Marca da etiqueta"]').first().selectOption("avon");
   await card.locator(".summer-brand-logo").waitFor({state:"visible",timeout:12000});
   await page.waitForTimeout(300);
   const rect=await card.boundingBox(); if(!rect)throw new Error("Card missing bounding box");
   const screenshot=await card.screenshot({type:"jpeg",quality:78,animations:"disabled"});
   const content=await card.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return Object.fromEntries([".summer-product",".summer-name",".summer-price",".summer-amount",".summer-brand-logo",".natal-art"].map(query=>{
       const e=el.querySelector(query);
       if(!e)return [query,null];
       const r=e.getBoundingClientRect();
       const st=getComputedStyle(e);
       return [query,{x:Number(((r.left-box.left)/box.width*100).toFixed(2)),y:Number(((r.top-box.top)/box.height*100).toFixed(2)),w:Number((r.width/box.width*100).toFixed(2)),h:Number((r.height/box.height*100).toFixed(2)),font:st.fontSize,text:e.textContent?.slice(0,80),overflow:(e.scrollHeight>e.clientHeight+1 || e.scrollWidth>e.clientWidth+1)}];
      }));
   });
   console.log("VISUAL_DATA "+JSON.stringify({key,name,w:rect.width,h:rect.height,errors,content}));
   console.log("VISUAL_START "+key+" "+screenshot.length);
   const value=screenshot.toString("base64");
   for(let pos=0;pos<value.length;pos+=9000)console.log("VISUAL_CHUNK "+key+" "+value.slice(pos,pos+9000));
   console.log("VISUAL_END "+key);
  }catch(e){failures.push(key+": "+String(e)); console.log("VISUAL_FAIL "+key+" "+String(e));}
  finally{await page.close();}
 }
} finally {await browser.close();}
console.log("VISUAL_SUMMARY "+JSON.stringify({completed:targets.length-failures.length,failures}));
if(failures.length)process.exitCode=1;
