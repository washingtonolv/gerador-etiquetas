import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const scriptMatch = html.match(/<script type="text\/x-dc" data-dc-script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, "O script principal deve existir no index.html");

let storageWrites = 0;
let appendedPrintStyle = null;
const printStyles = {
  "dd-print-page-default": { id: "dd-print-page-default", media: "print" },
  "dd-print-page-pais6": { id: "dd-print-page-pais6", media: "not all" },
  "dd-print-page-blitz": { id: "dd-print-page-blitz", media: "not all" },
  "dd-print-page-blackfriday": { id: "dd-print-page-blackfriday", media: "not all" },
  "dd-print-page-vendedoras": { id: "dd-print-page-vendedoras", media: "not all" },
};
const localStorage = {
  getItem: () => null,
  setItem: () => { storageWrites += 1; },
};
const documentStub = {
  addEventListener() {},
  removeEventListener() {},
  getElementById: id => printStyles[id] || null,
  head: { appendChild(element) { appendedPrintStyle = element; } },
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ click() {}, id: "", media: "", textContent: "" }),
};
const context = {
  console,
  Blob,
  URL,
  Date,
  setTimeout,
  clearTimeout,
  localStorage,
  document: documentStub,
  requestAnimationFrame: callback => callback(),
  window: {
    alert() {},
    confirm: () => true,
    print() {},
    scrollTo() {},
  },
};
context.globalThis = context;
context.URLSearchParams = URLSearchParams;
context.location = { search: "" };
vm.createContext(context);
vm.runInContext(readFileSync(new URL("../variants.js", import.meta.url), "utf8"), context);
vm.runInContext(`
  class DCLogic {
    setState(update) {
      const patch = typeof update === "function" ? update(this.state) : update;
      if (patch) this.state = { ...this.state, ...patch };
    }
  }
  ${scriptMatch[1]}
  globalThis.ComponentUnderTest = Component;
`, context);

const Component = context.ComponentUnderTest;
const component = new Component();
const modelNames = ["placa", "pcr", "prec", "make", "make2", "make3", "pais", "pais6", "blitz", "blackfriday", "vendedoras"];

assert.equal(component.splitPrice("99,9").centavos, "90");
assert.equal(component.fmtPrice("129990"), "1299,90");
assert.equal(component.normalizePriceField("R$ 56,9"), "56,90");
assert.equal(component.clampQty(0), 1);
assert.equal(component.clampQty(5000), 999);
assert.equal(component.clampQty("invalido"), 1);
for (const [key, label, asset] of [
  ["natalMadeira", "Preçario Madeira", "madeira-joao-e-maria.svg"],
  ["natalPrecario", "Precário acrílico 4,8 × 3 cm — Natal", "precario-acrilico-48x30.svg"],
]) {
  component.state.model = key;
  const initial = component.renderVals();
  assert.equal(initial.isNatal, true);
  assert.equal(initial.printModel, label);
  assert.ok(existsSync(`${repoRoot}assets/natal/${asset}`));
  initial.natalLabels[0].setQty({ target: { value: "2" } });
  const updated = component.renderVals();
  assert.equal(updated.natalPages.length, 2);
  assert.equal(updated.printPages, 2);
}

const natalAcrylic = new Component();
natalAcrylic.selectModel("placaAcrilicoNatal");
const acrylicInitial = natalAcrylic.renderVals();
assert.equal(acrylicInitial.printModel, "Placa acrilico Natal (M)");
assert.equal(acrylicInitial.isPlacaAcrilicoNatal, true);
assert.equal(acrylicInitial.natalShowDescription, false);
assert.equal(acrylicInitial.natalLabels[0].natalName, "Malbec\nDesodorante Colônia 100ml");
assert.equal(acrylicInitial.natalLabels[0].natalOfferPrice, "R$99,99");
assert.equal(acrylicInitial.natalLabels[0].natalBrandLogo, "");
assert.equal(acrylicInitial.natalLabels[0].natalShowBrandText, true);
assert.ok(existsSync(`${repoRoot}assets/natal/placa-acrilico-natal-48x30.svg`));
assert.equal(acrylicInitial.natalLabels[0].nameWeight, 900);
assert.equal(acrylicInitial.natalLabels[0].textAlign, "left");
assert.equal(acrylicInitial.natalLabels[0].porShow, "99,99");
acrylicInitial.natalLabels[0].setBrand({ target: { value: "boticario" } });
acrylicInitial.natalLabels[0].setName({ target: { value: "Kit de Natal" } });
acrylicInitial.natalLabels[0].alignCenter();
acrylicInitial.natalLabels[0].toggleBold();
acrylicInitial.natalLabels[0].setFontSizePt({ target: { value: "10" } });
acrylicInitial.natalLabels[0].setPor({ target: { value: "129,90" } });
acrylicInitial.natalLabels[0].setDe({ target: { value: "" } });
acrylicInitial.natalLabels[0].setQty({ target: { value: "25" } });
const acrylicUpdated = natalAcrylic.renderVals();
assert.equal(acrylicUpdated.natalLabels[0].natalBrand, "O Boticário");
assert.equal(acrylicUpdated.natalPages[1].items[0].natalBrandLogo, 'url("assets/placa/marcas/boticario.png")');
assert.equal(acrylicUpdated.natalPages[1].items[0].natalShowBrandText, false);
assert.equal(acrylicUpdated.natalLabels[0].natalName, "Kit de Natal");
assert.equal(acrylicUpdated.natalLabels[0].porShow, "129,90");
assert.equal(acrylicUpdated.natalLabels[0].hasDe, false);
assert.deepEqual(Array.from(acrylicUpdated.natalPages, page => page.items.length), [24, 1]);
assert.equal(acrylicUpdated.natalPages[1].items[0].natalName, "Kit de Natal");
assert.equal(acrylicUpdated.natalPages[1].items[0].textAlign, "center");
assert.equal(acrylicUpdated.natalPages[1].items[0].nameWeight, 400);
assert.equal(acrylicUpdated.natalPages[1].items[0].fontSizePt, 10);
assert.equal(acrylicUpdated.natalPages[1].items[0].natalNameSize, "7.3495cqw");
assert.equal(acrylicUpdated.printPages, 2);
assert.equal(acrylicUpdated.printOrientation, "Retrato");
assert.equal(natalAcrylic.state.natalPrecarioLabels[0].qty, 1);

const natalAcrylic64x39 = new Component();
natalAcrylic64x39.selectModel("placaAcrilicoNatal64x39");
const acrylic64x39Initial = natalAcrylic64x39.renderVals();
assert.equal(acrylic64x39Initial.printModel, "Placa de Acrílico Natal (G)");
assert.equal(acrylic64x39Initial.natalSheetsClass, "natal-acrylic-64x39-sheets");
acrylic64x39Initial.natalLabels[0].setBrand({ target: { value: "truss" } });
acrylic64x39Initial.natalLabels[0].setQty({ target: { value: "13" } });
const acrylic64x39Updated = natalAcrylic64x39.renderVals();
assert.deepEqual(Array.from(acrylic64x39Updated.natalPages, page => page.items.length), [12, 1]);
assert.equal(acrylic64x39Updated.natalPages[1].items[0].natalBrandLogo, 'url("assets/placa/marcas/truss.png")');
assert.equal(acrylic64x39Updated.printOrientation, "Retrato");
assert.equal(natalAcrylic64x39.state.placasAcrilicoNatal[0].brand, "semmarca");
assert.equal(natalAcrylic64x39.state.mks[0].name, "Blush Retinol");

const natalRuler = new Component();
natalRuler.selectModel("reguaPrecosNatal");
const rulerInitial = natalRuler.renderVals();
assert.equal(rulerInitial.printModel, "Régua de Preços Natal");
assert.equal(rulerInitial.natalSheetsClass, "natal-ruler-sheets");
assert.equal(rulerInitial.natalLabels[0].natalBrand, "Avon");
assert.equal(rulerInitial.natalLabels[0].natalBrandLogo, 'url("assets/placa/marcas/avon.png")');
assert.equal(rulerInitial.natalLabels[0].natalShowBrandText, false);
assert.equal(rulerInitial.natalLabels[0].natalOfferPrice, "R$29,99");
assert.equal(rulerInitial.natalLabels[0].showCada, true);
assert.equal(rulerInitial.natalLabels[0].porShow, "29,99");
rulerInitial.natalLabels[0].setName({ target: { value: "Kit Natal" } });
rulerInitial.natalLabels[0].setCada({ target: { checked: false } });
rulerInitial.natalLabels[0].setQty({ target: { value: "28" } });
const rulerUpdated = natalRuler.renderVals();
assert.deepEqual(Array.from(rulerUpdated.natalPages, page => page.items.length), [27, 1]);
assert.equal(rulerUpdated.natalPages[1].items[0].natalName, "Kit Natal");
assert.equal(rulerUpdated.natalPages[1].items[0].showCada, false);
assert.equal(rulerUpdated.printPages, 2);
assert.equal(natalRuler.state.placasAcrilicoNatal[0].name, "Malbec\nDesodorante Colônia 100ml");
assert.equal(natalRuler.state.mks2[0].name, "Blush Retinol");

const madeira = new Component();
madeira.selectModel("madeiraJoaoMaria");
const madeiraItem = madeira.renderVals().natalLabels[0];
assert.equal(madeira.renderVals().printModel, "PREÇARIO MADEIRA NATAL");
assert.equal(madeira.renderVals().natalBrandOptions[0].label, "João e Maria");
assert.equal(madeiraItem.brand, "joaoemaria");
assert.equal(madeiraItem.madeiraReplaceLogo, false);
madeiraItem.setBrand({ target: { value: "avon" } });
madeiraItem.setName({ target: { value: "Kit de Natal" } });
madeiraItem.setPor({ target: { value: "89,90" } });
madeiraItem.setQty({ target: { value: "10" } });
madeiraItem.alignCenter();
const madeiraUpdated = madeira.renderVals();
assert.deepEqual(Array.from(madeiraUpdated.natalPages, page => page.items.length), [9, 1]);
assert.equal(madeiraUpdated.natalPages[1].items[0].name, "Kit de Natal");
assert.equal(madeiraUpdated.natalPages[1].items[0].madeiraReplaceLogo, true);
assert.equal(madeiraUpdated.natalPages[1].items[0].madeiraLogoBg, 'url("assets/placa/marcas/avon.png")');
assert.equal(madeiraUpdated.natalPages[1].items[0].porShow, "89,90");
assert.equal(madeiraUpdated.natalPages[1].items[0].textAlign, "center");
assert.equal(madeiraUpdated.printOrientation, "Retrato");
assert.equal(madeira.state.natalMadeiraLabels[0].name, "Novo produto");
madeiraItem.setBrand({ target: { value: "semmarca" } });
const madeiraSemMarca = madeira.renderVals().natalPages[0].items[0];
assert.equal(madeiraSemMarca.madeiraReplaceLogo, true);
assert.equal(madeiraSemMarca.madeiraLogoBg, "none");

component.selectModel("blackfriday");
assert.equal(component.state.model, "blackfriday", "O novo modelo Black Friday deve poder ser selecionado");
for (const disabledModel of ["blitzpreco", "aniversarioA6", "aniversarioA5"]) {
  component.selectModel(disabledModel);
  assert.equal(component.state.model, "blackfriday");
}
assert.equal(component.getModelMeta("blackfriday").perPage, 15);
assert.equal(component.getModelMeta("blackfriday").create().cada, true);
for (const brand of component.placaBrands.filter(b => b.key !== "semmarca")) {
  const item = component.buildItem("blackFridayLabels", { brand: brand.key, porPrice: "259,99" }, 0);
  assert.ok(item.brandBg.includes(component.newBrandLogos[brand.key] || `${brand.key}.png`));
}
component.state.model = "blackfriday";
component.applyPrintPage("blitz");
assert.equal(printStyles["dd-print-page-blitz"].media, "print");
assert.equal(printStyles["dd-print-page-default"].media, "not all");
assert.equal(appendedPrintStyle.id, "dd-print-page-blitz");
component.applyPrintPage("vendedoras");
assert.equal(printStyles["dd-print-page-vendedoras"].media, "print");
assert.equal(printStyles["dd-print-page-default"].media, "not all");
component.applyPrintPage("placa");
assert.equal(printStyles["dd-print-page-default"].media, "print");
assert.equal(printStyles["dd-print-page-blitz"].media, "not all");
component.applyPrintPage("blackfriday");
assert.equal(printStyles["dd-print-page-blackfriday"].media, "print");
assert.equal(printStyles["dd-print-page-default"].media, "not all");
assert.equal(appendedPrintStyle.id, "dd-print-page-blackfriday");

for (const model of modelNames) {
  const meta = component.getModelMeta(model);
  assert.equal(component.listKey(model), meta.key);
  assert.equal(component.activeKeyFor(meta.key), meta.activeKey);
  component.state.model = model;
  const before = component.state[meta.key].length;
  component.addCurrentItem();
  assert.equal(component.state[meta.key].length, before + 1, `Adicionar deve funcionar em ${model}`);
  const rendered = component.renderVals();
  assert.equal(rendered.printModel, meta.label);
  const firstItem = rendered[meta.key][0];
  for (const handler of ["setBrand", "setName", "setDe", "setPor", "setQty", "dup", "remove", "removePreview"]) {
    assert.equal(typeof firstItem[handler], "function", `${handler} deve existir em ${model}`);
  }
  if (model === "blitz") assert.equal(typeof firstItem.setDesc, "function", "A descrição do BLITZ deve ser editável");
}

for (const brand of component.paisArt) {
  assert.ok(existsSync(`${repoRoot}assets/pais/${brand}.png`), `Arte de impressão ausente: pais/${brand}`);
  assert.ok(existsSync(`${repoRoot}assets/pais-preview/${brand}.webp`), `Prévia ausente: pais/${brand}`);
}
for (const brand of component.pais6Art) {
  assert.ok(existsSync(`${repoRoot}assets/pais6/${brand}.png`), `Arte de impressão ausente: pais6/${brand}`);
  assert.ok(existsSync(`${repoRoot}assets/pais6-preview/${brand}.webp`), `Prévia ausente: pais6/${brand}`);
  assert.ok(existsSync(`${repoRoot}assets/blitz/${brand}.jpg`), `Arte ausente: blitz/${brand}`);
}
for (const brand of component.blackFridayArt) {
  assert.ok(existsSync(`${repoRoot}assets/precos-vitrine-editavel/${brand}.png`), `Arte ausente: precos-vitrine-editavel/${brand}`);
}
assert.ok(existsSync(`${repoRoot}assets/precos-vitrine-editavel/editavel-precos-vitrine.pptx`), "PowerPoint editável do Preçário Vitrine deve estar disponível");
assert.ok(existsSync(`${repoRoot}uploads/BLITZ-A5-web.pptx`), "PowerPoint BLITZ corrigido deve estar disponível");
const blitzPptx = readFileSync(`${repoRoot}uploads/BLITZ-A5-web.pptx`);
const blitzParts = Array.from({ length: 21 }, (_, i) =>
  readFileSync(`${repoRoot}uploads/blitz-a5-parts/part-${String(i + 1).padStart(2, "0")}.bin`),
);
assert.ok(Buffer.concat(blitzParts).equals(blitzPptx), "As partes publicadas devem recompor exatamente o PowerPoint corrigido");
for (const { key } of component.placaBrands.filter(brand => brand.key !== "semmarca")) {
  assert.ok(existsSync(`${repoRoot}${component.newBrandLogos[key] || `assets/placa/marcas/${key}.png`}`), `Logo de marca ausente: ${key}`);
}

component.state.model = "make";
component.state.mks = [{ brand: "semmarca", name: "Teste", dePrice: "", porPrice: "10,00", qty: 1000000 }];
let values = component.renderVals();
assert.equal(values.mks[0].qty, 999, "A quantidade renderizada deve ser limitada");
assert.equal(values.mksGrid.length, 999, "A expansão da grade deve respeitar o limite");
values.mks[0].setQty({ target: { value: "5000" } });
assert.equal(component.state.mks[0].qty, 999, "A digitação manual deve ser limitada");

component.state.model = "pais6";
component.importText("Perfume Importado;1.299,90;;Lattafa");
const imported = component.state.pss6.at(-1);
assert.equal(imported.brand, "lattafa", "Marcas exclusivas do A6 devem ser reconhecidas");
assert.equal(imported.porPrice, "1.299,90", "Preços com milhar devem ser importados");

component.state.model = "blitz";
component.state.blitzs = [{ brand: "avon", name: "Teste", desc: "", dePrice: "", porPrice: "10,00", qty: 3 }];
values = component.renderVals();
assert.equal(values.blitzPages.length, 2, "Três etiquetas BLITZ devem ocupar duas folhas");
assert.deepEqual(JSON.parse(JSON.stringify(values.blitzPages.map(page => page.items.length))), [2, 1], "Cada folha BLITZ deve receber no máximo dois A5");

component.state.model = "blackfriday";
component.state.blackFridayLabels = [{ brand: "avon", name: "Teste", dePrice: "15,00", porPrice: "10,00", qty: 16 }];
values = component.renderVals();
assert.equal(values.blackFridayPages.length, 2, "Dezesseis preçários Black Friday devem ocupar duas folhas");
assert.deepEqual(JSON.parse(JSON.stringify(values.blackFridayPages.map(page => page.items.length))), [15, 1], "Cada folha deve receber no máximo quinze preçários Black Friday");
assert.equal(values.printOrientation, "Paisagem", "O Preçário Blitz Vitrine deve imprimir em A4 paisagem");
assert.equal(values.printMargins, "Nenhuma", "O Preçário Blitz Vitrine deve imprimir sem margens do navegador");

const sanitized = component.sanitizeList([{ brand: null, name: 123, dePrice: null, porPrice: 45, qty: 10000 }]);
assert.deepEqual(
  JSON.parse(JSON.stringify(sanitized[0])),
  { brand: "semmarca", name: "123", desc: "", dePrice: "", porPrice: "45", qty: 999 },
);

const restoreComponent = new Component();
const backupLists = Object.fromEntries(
  Object.values(restoreComponent.modelMeta).map(meta => [meta.key, [{ ...meta.create(), qty: 5000 }]]),
);
restoreComponent.restoreBackup(JSON.stringify({ format: "dd-etiquetas", version: 2, etiquetas: backupLists }));
assert.equal(restoreComponent.state.pss6[0].qty, 999, "Backups também devem limitar quantidades inválidas");
assert.equal(restoreComponent.state.blitzs[0].qty, 999, "O BLITZ deve ser restaurado no backup");
assert.equal(restoreComponent.state.blackFridayLabels[0].qty, 999, "O Preçário Blitz Vitrine deve ser restaurado no backup");

storageWrites = 0;
const previousUiState = { ...component.state, zoom: 1 };
component.state = { ...component.state, zoom: 2 };
component.componentDidUpdate(null, previousUiState);
assert.equal(storageWrites, 0, "Mudanças apenas visuais não devem regravar todas as etiquetas");

const previousDataState = component.state;
component.state = { ...component.state, pss6: [...component.state.pss6] };
component.componentDidUpdate(null, previousDataState);
assert.equal(storageWrites, 1, "Mudanças de dados devem ser persistidas");

assert.equal((html.match(/type="number" min="1" max="999"/g) || []).length, 16, "Painel de verão reutiliza o seletor de cópias do editor padrão");
assert.match(html, /Cartões vendedoras/);
assert.doesNotMatch(html, /class="model-n">#(?:14|15|16)<\/span>/);
assert.match(html, /Preçario Black Friday/);
assert.match(html, /grid-template-columns:repeat\(3, 90mm\)/);
assert.match(html, /id="dd-print-page-blitz" media="not all">@page \{ size: 297mm 210mm; margin: 0; \}<\/style>/);
assert.match(html, /id="dd-print-page-blackfriday" media="not all">@page \{ size: A4 landscape; margin: 0; \}<\/style>/);
assert.match(html, /class="sheet blitz-sheet"/);
assert.match(html, /class="sheet black-friday-sheet"/);
assert.match(html, /id="dd-print-page-default" media="print"/);
assert.match(html, /Orientação: <b>\{\{ printOrientation \}\}<\/b>/);
assert.match(html, /async printBlitzDocument\(\)/);
assert.match(html, /async printIsolatedSheets\(modelKey\)/);
assert.match(html, /id="dd-blitz-isolated-print"/);
assert.match(html, /id="dd-black-friday-isolated-print"/);
assert.match(html, /@page \{ size: A4 landscape; margin: 0; \}/);
assert.match(html, /<body class="blitz-page pp">/);
assert.match(html, /if \(model === "blitz" \|\| model === "aniversarioA5"\) \{\s+await this\.printBlitzDocument\(\);/);
assert.match(html, /if \(this\.isolatedPrintModels\[model\]\) \{\s+await this\.printIsolatedSheets\(model\);/);
assert.match(html, /grid-template-columns:148mm 148mm !important/);
assert.match(html, /grid-template-columns:\s*repeat\(5, 50mm\) !important/);
assert.match(html, /grid-template-rows:\s*repeat\(3, 60mm\) !important/);
assert.match(html, /width: 148mm/);
assert.match(html, /aria-label="Mais opções"/);
assert.doesNotMatch(html, /renderVals\(\)\.addCurrent/);

const template = html.slice(html.indexOf("<x-dc>"), html.indexOf('<script type="text/x-dc" data-dc-script>'));
const localAliases = new Set(["g", "pl", "b", "bp", "vp", "page", "true", "false"]);
const placeholderRoots = new Set([...template.matchAll(/\{\{\s*([A-Za-z_$][\w$]*)/g)].map(match => match[1]));
const renderedValues = component.renderVals();
assert.equal(typeof renderedValues.downloadBlitzPptx, "function", "O download recomposto do PowerPoint deve estar disponível");
for (const name of placeholderRoots) {
  if (!localAliases.has(name)) assert.ok(name in renderedValues, `Valor de template ausente: ${name}`);
}

console.log("Smoke tests passed for 11 model structures.");

// A6 anniversary: independent state, all supplied brands, formatting and page boundaries.
const anniversary = new Component();
anniversary.selectModel("aniversarioA6");
assert.equal(anniversary.state.model, "placa");
anniversary.state.model = "aniversarioA6";
assert.equal(anniversary.getModelMeta().perPage, 4);
for (const brand of anniversary.pais6Art) {
  assert.ok(existsSync(new URL(`../assets/aniversario-a6/${brand}.png`, import.meta.url)));
  anniversary.updateItem("aniversarioA6s", 0, { brand });
  assert.match(anniversary.renderVals().aniversarioA6s[0].blitzBg, new RegExp(`${brand}\\.png`));
}
let anniversaryItem = anniversary.renderVals().aniversarioA6s[0];
anniversaryItem.setName({ target: { value: "Perfume aniversário" } });
anniversaryItem.setDesc({ target: { value: "100 ml" } });
anniversaryItem.alignRight();
anniversaryItem.toggleBold();
anniversaryItem.setFontSizePt({ target: { value: "32" } });
anniversaryItem.setQty({ target: { value: "5" } });
anniversaryItem.setDe({ target: { value: "" } });
anniversaryItem.setCada({ target: { checked: false } });
let anniversaryView = anniversary.renderVals();
assert.deepEqual(Array.from(anniversaryView.aniversarioA6Pages, page => page.items.length), [4, 1]);
assert.equal(anniversaryView.aniversarioA6s[0].textAlign, "right");
assert.equal(anniversaryView.aniversarioA6s[0].fontSizePt, 32);
assert.equal(anniversaryView.aniversarioA6s[0].boldPressed, "true");
assert.equal(anniversaryView.aniversarioA6s[0].hasDe, false);
assert.equal(anniversaryView.aniversarioA6s[0].showCada, false);
anniversaryView.aniversarioA6s[0].dup();
assert.equal(anniversary.state.aniversarioA6s[1].desc, "100 ml");
const savedAnniversary = JSON.stringify({ model: "aniversarioA6", aniversarioA6s: anniversary.state.aniversarioA6s });
localStorage.getItem = key => key === "dd-etiquetas-v2" ? savedAnniversary : null;
const restoredAnniversary = new Component();
restoredAnniversary.componentDidMount();
assert.equal(restoredAnniversary.state.model, "placa");
assert.equal(restoredAnniversary.state.aniversarioA6s[0].fontSizePt, 32);
assert.equal(restoredAnniversary.state.aniversarioA6s[0].name, "Perfume aniversário");
restoredAnniversary.componentWillUnmount();
console.log("A6 anniversary editing, assets, pagination and persistence passed.");

// A5 anniversaryA5: independent state, all supplied brands, formatting and page boundaries.
const anniversaryA5 = new Component();
anniversaryA5.selectModel("aniversarioA5");
assert.equal(anniversaryA5.state.model, "placa");
anniversaryA5.state.model = "aniversarioA5";
assert.equal(anniversaryA5.getModelMeta().perPage, 2);
for (const brand of anniversaryA5.pais6Art) {
  assert.ok(existsSync(new URL(`../assets/aniversario-a5/${brand}.png`, import.meta.url)));
  anniversaryA5.updateItem("aniversarioA5s", 0, { brand });
  assert.match(anniversaryA5.renderVals().aniversarioA5s[0].blitzBg, new RegExp(`${brand}\\.png`));
}
let anniversaryA5Item = anniversaryA5.renderVals().aniversarioA5s[0];
anniversaryA5Item.setName({ target: { value: "Perfume aniversário" } });
anniversaryA5Item.setDesc({ target: { value: "100 ml" } });
anniversaryA5Item.alignRight();
anniversaryA5Item.toggleBold();
anniversaryA5Item.setFontSizePt({ target: { value: "32" } });
anniversaryA5Item.setQty({ target: { value: "5" } });
anniversaryA5Item.setDe({ target: { value: "" } });
anniversaryA5Item.setCada({ target: { checked: false } });
let anniversaryA5View = anniversaryA5.renderVals();
assert.deepEqual(Array.from(anniversaryA5View.aniversarioA5Pages, page => page.items.length), [2, 2, 1]);
assert.equal(anniversaryA5View.aniversarioA5s[0].textAlign, "right");
assert.equal(anniversaryA5View.aniversarioA5s[0].fontSizePt, 32);
assert.equal(anniversaryA5View.aniversarioA5s[0].boldPressed, "true");
assert.equal(anniversaryA5View.aniversarioA5s[0].hasDe, false);
assert.equal(anniversaryA5View.aniversarioA5s[0].showCada, false);
anniversaryA5View.aniversarioA5s[0].dup();
assert.equal(anniversaryA5.state.aniversarioA5s[1].desc, "100 ml");
const savedAnniversaryA5 = JSON.stringify({ model: "aniversarioA5", aniversarioA5s: anniversaryA5.state.aniversarioA5s });
localStorage.getItem = key => key === "dd-etiquetas-v2" ? savedAnniversaryA5 : null;
const restoredAnniversaryA5 = new Component();
restoredAnniversaryA5.componentDidMount();
assert.equal(restoredAnniversaryA5.state.model, "placa");
assert.equal(restoredAnniversaryA5.state.aniversarioA5s[0].fontSizePt, 32);
assert.equal(restoredAnniversaryA5.state.aniversarioA5s[0].name, "Perfume aniversário");
restoredAnniversaryA5.componentWillUnmount();
console.log("A5 anniversaryA5 editing, assets, pagination and persistence passed.");
const getStoredItem = localStorage.getItem;
const setStoredItem = localStorage.setItem;
for (const [model, key] of [
  ["a5blackfriday", "aniversarioA5s"],
  ["a6blackfriday", "blackFridayA6s"],
  ["natalMadeira", "natalMadeiraLabels"],
  ["natalPrecario", "natalPrecarioLabels"],
]) {
  const saved = JSON.stringify({ model, a5NativeMigrated: true, [key]: [{ name: "Etiqueta salva" }] });
  localStorage.getItem = storageKey => storageKey === "dd-etiquetas-v2" ? saved : null;
  const restored = new Component();
  restored.componentDidMount();
  assert.equal(restored.state.model, "placa", `${model} deve abrir na Etiqueta Vitrine`);
  restored.selectModel(model);
  assert.equal(restored.state.model, "placa", `${model} não deve poder ser selecionado`);
  const previousState = restored.state;
  restored.selectModel("blackfriday");
  assert.equal(restored.state.model, "blackfriday");
  let written;
  localStorage.setItem = (storageKey, value) => { if (storageKey === "dd-etiquetas-v2") written = JSON.parse(value); };
  restored.componentDidUpdate({}, previousState);
  assert.equal(written[key][0].name, "Etiqueta salva", `Os dados de ${model} devem ser preservados`);
  restored.componentWillUnmount();
}
localStorage.getItem = getStoredItem;
localStorage.setItem = setStoredItem;

const nativeA5 = new Component();
nativeA5.state.model = "a5blackfriday";
assert.equal(nativeA5.getModelMeta().perPage, 2);
nativeA5.state.aniversarioA5s = [{brand:"avon",name:"A5",porPrice:"99,90",qty:2}];
assert.equal(nativeA5.renderVals().aniversarioA5Pages.length, 1);
assert.equal(nativeA5.renderVals().printPaper, "A4");
assert.equal(nativeA5.renderVals().printOrientation, "Paisagem");
nativeA5.state.model = "a6blackfriday";
assert.equal(nativeA5.listKey(), "blackFridayA6s");
nativeA5.state.blackFridayA6s = [{brand:"avon",name:"A6",porPrice:"59,90",qty:3}];
assert.equal(nativeA5.renderVals().aniversarioA5Pages.length, 1);
assert.equal(nativeA5.renderVals().printPaper, "A4");
assert.equal(nativeA5.state.aniversarioA5s[0].name, "A5");
nativeA5.state.blackFridayA6s = [];
assert.equal(nativeA5.renderVals().printPages, 0, "Lista vazia não deve contar folha de impressão");
nativeA5.state.blackFridayA6s = [{brand:"avon",name:"A6",porPrice:"59,90",qty:5}];
assert.deepEqual(Array.from(nativeA5.renderVals().aniversarioA5Pages, p => p.items.length), [4,1]);
nativeA5.state.model = "a5blackfriday";
nativeA5.state.aniversarioA5s = [{brand:"avon",name:"A5",porPrice:"99,90",qty:3}];
assert.deepEqual(Array.from(nativeA5.renderVals().aniversarioA5Pages, p => p.items.length), [2,1]);


