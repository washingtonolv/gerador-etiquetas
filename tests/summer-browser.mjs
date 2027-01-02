import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = "http://127.0.0.1:4174";
const samples = [
  {key:"veraoA6",name:"Etiqueta A6 — Verão 105×148 mm",w:105,h:148},
  {key:"summerWood",name:"Expositor Madeira — Verão 48×68 mm",w:48,h:88},
  {key:"veraoAcrilicoG",name:"Placa Acrílico G — Verão 64×39 mm",w:64,h:39},
  {key:"veraoAcrilicoM",name:"Placa Acrílico M — Verão 48×30 mm",w:48,h:30},
  {key:"veraoPrecario",name:"Preçário — Verão 40×50 mm",w:40,h:50},
  {key:"veraoMadeira55",name:"Preçário Madeira — Verão 55×75 mm + aba",w:55,h:95},
  {key:"veraoRegua",name:"Régua de Preços — Verão 55×27 mm",w:55,h:27},
  {key:"veraoVitrine",name:"Etiqueta Vitrine — Verão 50×60 mm",w:50,h:60},
];
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
const server = spawn("python3", ["-m","http.server","4174","--bind","127.0.0.1"],{stdio:"ignore"});
let browser;
try {
  let online=false;
  for(let i=0;i<45;i++){try{const resp=await fetch(base);if(resp.ok){online=true;break}}catch{} await pause(200)}
  assert.ok(online,"Servidor de teste indisponível");
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  await mkdir("test-results/summer",{recursive:true});
  const failures=[];
  for(const sample of samples) {
    const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
    // O teste inspeciona o iframe, sem abrir ou bloquear o diálogo nativo de impressão.
    await page.addInitScript(()=>{window.print=()=>{};});
    const errors=[];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(base+"/",{waitUntil:"domcontentloaded"});
      const card=page.locator("#new-models button.model").filter({hasText:sample.name});
      await card.waitFor({state:"visible",timeout:15000});
      await card.click();
      const frame=page.frameLocator("#app-frame");
      const preview=frame.locator(".natal-card.summer-campaign").first();
      await preview.waitFor({state:"visible",timeout:35000});
      await pause(200);
      const geo=await preview.evaluate(el=>{
        const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
        const info=el.querySelector(".summer-product"),price=el.querySelector(".summer-price"),art=el.querySelector(".natal-art");
        const name=el.querySelector(".summer-name"),amount=el.querySelector(".summer-amount");
        const cp=getComputedStyle(el);
        const cs=getComputedStyle(art);
        return {parent:rect(el),info:rect(info),price:rect(price),art:rect(art),name:rect(name),amount:rect(amount),
          expectedW:Number(cp.getPropertyValue("--summer-w")),expectedH:Number(cp.getPropertyValue("--summer-h")),
          background:cs.backgroundImage,font:getComputedStyle(name).fontSize,
          nameText:name.textContent,amountText:amount.textContent,
          nameOverflow:name.scrollHeight>name.clientHeight+2,
          amountOverflow:amount.scrollWidth>amount.clientWidth+2};
      });
      const near=(value,target,tolerance=3)=>Math.abs(value-target)<tolerance;
      assert.equal(geo.expectedW,sample.w,"Largura do modelo incorreta");
      assert.ok(near(geo.parent.w,sample.w*96/25.4,3),"Prévia em 100% não respeita os milímetros do modelo: "+JSON.stringify(geo.parent));
      assert.equal(geo.expectedH,sample.h,"Altura do modelo incorreta");
      assert.ok(near(geo.parent.w/geo.parent.h,sample.w/sample.h,.035),"Proporção visual incorreta");
      assert.ok(geo.background.includes("assets/verao/"),"Imagem de fundo do modelo ausente");
      for(const id of ["info","price"]) {
        const b=geo[id],p=geo.parent;
        assert.ok(b.x>=p.x-2&&b.y>=p.y-2&&b.right<=p.right+2&&b.bottom<=p.bottom+2,id+" fora da etiqueta");
        assert.ok(b.w>1&&b.h>1,id+" com tamanho inválido");
      }
      const horizontalOverlap=Math.min(geo.info.right,geo.price.right)-Math.max(geo.info.x,geo.price.x);
      const verticalOverlap=Math.min(geo.info.bottom,geo.price.bottom)-Math.max(geo.info.y,geo.price.y);
      assert.ok(horizontalOverlap<=1||verticalOverlap<=1,"Áreas brancas se sobrepõem");
      assert.ok(!geo.amountOverflow,"Valor do preço cortado");
      assert.ok(!geo.nameOverflow,"Nome de produto cortado na prévia");
      await page.screenshot({path:"test-results/summer/"+sample.key+"-inicial.png",fullPage:false});
      const editorName=frame.locator('textarea[aria-label="Nome do produto"]').first();
      await editorName.fill("Produto Teste");
      const value=preview.locator(".summer-name");
      await value.waitFor({state:"visible"});
      assert.equal((await value.textContent()).trim(),"Produto Teste","Edição do nome não reflete na prévia");
      const priceField=frame.locator('input[aria-label="Preço atual"]').first();
      await priceField.fill("29,90");
      await priceField.blur();
      assert.ok((await preview.locator(".summer-amount").innerText()).includes("29,90"),"Edição do preço não atualiza prévia");
      const brand=frame.locator('select[aria-label="Marca da etiqueta"]').first();
      await brand.selectOption("avon");
      const logo=preview.locator(".summer-brand-logo");
      await logo.waitFor({state:"visible",timeout:10000});
      const logoBackground=await logo.evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.ok(/avon/i.test(logoBackground),"Logo da marca não exibida");
      // Regressão: marcas longas, como O Boticário, devem caber sem cobrir o nome.
      await brand.selectOption("boticario");
      const boticario=await preview.evaluate(el=>{
        const product=el.querySelector(".summer-product").getBoundingClientRect();
        const logo=el.querySelector(".summer-brand-logo").getBoundingClientRect();
        const name=el.querySelector(".summer-name").getBoundingClientRect();
        return {inside:logo.left>=product.left-1&&logo.right<=product.right+1,
          separate:logo.bottom<=name.top+2,
          image:getComputedStyle(el.querySelector(".summer-brand-logo")).backgroundImage};
      });
      assert.ok(boticario.inside && boticario.separate,"O Boticário invade o nome: "+JSON.stringify(boticario));
      assert.ok(/boticario\.png/i.test(boticario.image),"Logo O Boticário não carregada");
      await brand.selectOption("avon");
      const imageUrl=logoBackground.slice(logoBackground.indexOf('("')+2,logoBackground.lastIndexOf('")'));
      assert.ok(imageUrl,"URL do logotipo ausente");
      const imageResponse=await page.request.get(imageUrl);
      assert.ok(imageResponse.ok(),"Arquivo da marca não foi carregado: "+imageUrl);
      assert.equal(await frame.locator('textarea[aria-label="Descrição do produto"]').count(),0,"Campo Descrição não deve aparecer no modelo");

      // Estresse de alinhamento: preço com três dígitos e nome real de produto.
      await editorName.fill("Renew Solar FPS 50 Cor Média Clara");
      await priceField.fill("129,90");
      await priceField.blur();
      const stress=await preview.evaluate(el=>{
        const name=el.querySelector(".summer-name");
        const amount=el.querySelector(".summer-amount");
        const box=el.querySelector(".summer-price");
        const nr=name.getBoundingClientRect(), ar=amount.getBoundingClientRect(), br=box.getBoundingClientRect();
        return {nameOverflow:name.scrollHeight>name.clientHeight+2,priceOutside:ar.left<br.left-1||ar.right>br.right+1,
          amountText:amount.textContent,boxWidth:br.width,amountWidth:ar.width};
      });
      assert.ok(!stress.nameOverflow,"Nome real ultrapassa a área disponível");
      assert.ok(!stress.priceOutside,"Preço 129,90 ultrapassa a caixa branca: "+JSON.stringify(stress));
      await page.screenshot({path:"test-results/summer/"+sample.key+"-editado.png",fullPage:false});
      // Verifica o layout REAL enviado ao fluxo de impressão isolada (sem abrir o diálogo nativo).
      await frame.getByRole("button",{name:"Revisar e imprimir"}).first().click();
      await frame.getByRole("button",{name:"Abrir impressão / PDF"}).click();
      const printFrame=frame.locator('iframe[title^="Impressão"]');
      await printFrame.waitFor({state:"attached",timeout:12000});
      const printData=await printFrame.evaluate(async el=>{
        const doc=el.contentDocument;
        if(doc.fonts?.ready)await doc.fonts.ready;
        const sheet=doc.querySelector(".summer-sheets .g-natal");
        const card=doc.querySelector(".summer-campaign");
        if(!sheet||!card) return {missing:true,body:doc.body?.innerHTML.slice(0,500)};
        const style=doc.defaultView.getComputedStyle(card);
        const css=doc.defaultView.getComputedStyle(sheet);
        return {missing:false,html:doc.documentElement.outerHTML,
          sheetCols:css.gridTemplateColumns,sheetRows:css.gridTemplateRows,
          cardWidth:style.width,cardHeight:style.height,
          hasArt:doc.querySelectorAll(".summer-campaign .natal-art").length,
          cardCount:doc.querySelectorAll(".summer-campaign").length};
      });
      assert.ok(!printData.missing,"Folha de impressão não gerada");
      assert.equal(printData.cardCount,1,"Quantidade de etiquetas impressas incorreta");
      assert.equal(printData.hasArt,1,"Arte do modelo não incluída na impressão");
      const paper=await browser.newPage({viewport:{width:1000,height:1200}});
      await paper.setContent(printData.html,{waitUntil:"load"});
      await paper.emulateMedia({media:"print"});
      const actual=await paper.locator(".summer-campaign").first().evaluate(el=>{
        const a=el.getBoundingClientRect(),parent=el.closest(".g-natal").getBoundingClientRect();
        return {w:a.width,h:a.height,sheetW:parent.width,sheetH:parent.height};
      });
      await paper.screenshot({path:"test-results/summer/"+sample.key+"-folha-a4.png",fullPage:true});
      await paper.close();
      const px=mm=>mm*96/25.4;
      assert.ok(near(actual.w,px(sample.w),2)&&near(actual.h,px(sample.h),2),
        "Impressão fora da escala física "+sample.key+": "+JSON.stringify(actual));
      assert.ok(near(actual.sheetW,px(210),3)&&near(actual.sheetH,px(297),3),"Folha A4 fora da escala");
      assert.deepEqual(errors,[],"Erro JS em "+sample.name);
      console.log("PASS",sample.key,JSON.stringify({ratio:(geo.parent.w/geo.parent.h).toFixed(3),font:geo.font,assets:geo.background.slice(0,100)}));
    }catch(error){
      const message=sample.key+": "+String(error.stack||error).slice(0,1000);
      failures.push(message);
      console.error("FAIL",message);
      await page.screenshot({path:"test-results/summer/"+sample.key+"-falha.png",fullPage:false}).catch(()=>{});
    }finally{await page.close()}
  }
  assert.equal(failures.length,0,"Modelos com falhas: "+failures.join("\n"));
  console.log("E2E PASSOU: 8/8 modelos, proporção, áreas, conteúdo, edição, preço e marca.");
} finally {
  if(browser)await browser.close();
  server.kill();
}
