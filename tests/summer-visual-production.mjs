import {chromium} from "playwright";
const models=[
["veraoA6","Etiqueta A6 — Verão 105×148 mm"],
["summerWood","Expositor Madeira — Verão 48×68 mm"],
["veraoAcrilicoG","Placa Acrílico G — Verão 64×39 mm"],
["veraoAcrilicoM","Placa Acrílico M — Verão 48×30 mm"],
["veraoPrecario","Preçário — Verão 40×50 mm"],
["veraoMadeira55","Preçário Madeira — Verão 55×75 mm + aba"],
["veraoRegua","Régua de Preços — Verão 55×27 mm"],
["veraoVitrine","Etiqueta Vitrine — Verão 50×60 mm"]];
const base=process.env.VISUAL_BASE || "https://gerador-etiquetas-rose.vercel.app/";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
for(const [key,name] of models){
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 try{
  await page.goto(base,{waitUntil:"domcontentloaded",timeout:30000});
  const model=page.locator("button.model").filter({hasText:name});
  await model.click({timeout:10000});
  const frame=page.frameLocator("#app-frame");
  const preview=frame.locator(".natal-card.summer-campaign").first();
  await preview.waitFor({state:"visible",timeout:25000});
  await frame.locator('textarea[aria-label="Nome do produto"]').first().fill("Renew Solar FPS 50 Cor Média Clara");
  await frame.locator('input[aria-label="Preço atual"]').first().fill("29,90");
  await frame.locator('select[aria-label="Marca da etiqueta"]').first().selectOption("avon");
  const assetUrl=await preview.locator(".natal-art").evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
  await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();},assetUrl);
  await page.waitForTimeout(700);
  const css=await preview.evaluate(el=>{
   const p=el.querySelector(".summer-product"),n=el.querySelector(".summer-name"),pr=el.querySelector(".summer-price"),v=el.querySelector(".summer-amount");
   const box=x=>{let r=x.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}};
   return {card:box(el),product:box(p),name:box(n),price:box(pr),amount:box(v),background:getComputedStyle(el.querySelector(".natal-art")).backgroundImage};
  });
  const img=await preview.screenshot({type:"jpeg",quality:65});
  console.log("VISUAL_IMAGE_BEGIN "+key+" "+Buffer.from(img).toString("base64")+" VISUAL_IMAGE_END");
  console.log("VISUAL_MEASURE "+key+" "+JSON.stringify(css));
 }catch(e){console.log("VISUAL_ERROR "+key+" "+String(e).slice(0,300))}
 await page.close();
}
await browser.close();