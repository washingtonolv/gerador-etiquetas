import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";

const root = new URL("../", import.meta.url);
const bootstrap = readFileSync(new URL("index.html", root), "utf8");
const whatsappModel = readFileSync(new URL("cartao-agradecimento.js", root), "utf8");

assert.match(bootstrap, /<iframe[^>]+id="app-frame"/);
for (const [id, title] of [
  ["new-models", "Novos Modelos"],
  ["standard-models", "Preçários Padrões"],
  ["operational-models", "Modelos Operacionais"],
]) {
  assert.ok(bootstrap.includes(`id="${id}"`), `Seção ausente: ${title}`);
  assert.ok(bootstrap.includes(title), `Título ausente: ${title}`);
}
assert.ok(bootstrap.includes("'Cartões vendedoras':'operational'"));
// Modelos sazonais de Natal ficam arquivados no código, mas fora do catálogo público.
for (const name of ["A6 Natal","Placa acrilico Natal (M)","PREÇARIO MADEIRA NATAL","Régua de Preços Natal","Placa de Acrílico Natal (G)"]) {
  assert.ok(!bootstrap.includes(`name:'${name}'`), `${name} não deve aparecer na galeria`);
}
assert.ok(bootstrap.includes('category.section.hidden = true'), "Categorias sem modelos devem permanecer ocultas");
assert.ok(bootstrap.includes("categoryByName[model.name] || 'standard'"));
assert.ok(!bootstrap.includes('id="recent-cards"'));
assert.ok(!bootstrap.includes('id="other-models"'));



const shared = readFileSync(new URL("legacy.html", root), "utf8");
const summerArt = readFileSync(new URL("assets/verao/expositor-madeira-48x68-aba20.svg", root), "utf8");
const summerLayouts = [
  ["veraoA6","Etiqueta A6 — Verão 105×148 mm","a6-105x148.svg",105,148,4],
  ["summerWood","Expositor Madeira — Verão 48×68 mm","expositor-madeira-48x68-aba20.svg",48,88,12],
  ["veraoAcrilicoG","Placa Acrílico G — Verão 64×39 mm","acrilico-g-64x39.svg",64,39,21],
  ["veraoAcrilicoM","Placa Acrílico M — Verão 48×30 mm","acrilico-m-48x30.svg",48,30,36],
  ["veraoPrecario","Preçário — Verão 40×50 mm","precario-40x50.svg",40,50,25],
  ["veraoMadeira55","Preçário Madeira — Verão 55×75 mm + aba","madeira-55x75-aba20.svg",55,95,9],
  ["veraoRegua","Régua de Preços — Verão 55×27 mm","regua-55x27.svg",55,27,30],
  ["veraoVitrine","Etiqueta Vitrine — Verão 50×60 mm","vitrine-50x60.svg",50,60,16]
];
for(const [key,name,file,w,h,perPage] of summerLayouts) {
  const art=readFileSync(new URL("assets/verao/"+file,root),"utf8");
  assert.ok(art.startsWith("<svg"),name+" deve ser SVG");
  assert.ok(art.includes('width="'+w+'mm" height="'+h+'mm"'),name+" dimensões reais");
  assert.ok(art.includes("data:image/webp;base64,"),name+" arte derivada da imagem enviada");
  assert.ok(bootstrap.includes(name),name+" na galeria");
  assert.ok(bootstrap.includes(JSON.stringify(name)+":'new'") || bootstrap.includes("'"+name+"':'new'"),name+" categoria Novos Modelos");
  assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes(key+': {key:') || shared.includes(key+': {key:"'),name+" metadados");
  assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes("perPage:"+perPage),name+" quantidade por folha");
  assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes("pick"+(key==="summerWood"?"SummerWood":key)+":()=>this.selectModel"),name+" selecionável no editor");
}
assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes('class="summer-prefix"') && shared.includes('class="summer-amount"'),"Preço editável separado do fundo");
assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes('style="{{ summerCardStyle }}"'),"Cada modelo usa seu próprio grid de posicionamento");
assert.ok(readFileSync(new URL("legacy.html", root), "utf8").includes('summerCardStyle'),"Posicionamento único na prévia e impressão");

const summerEditor = readFileSync(new URL("verao-expositor-madeira.html", root), "utf8");
const summerExample = readFileSync(new URL("referencias/verao-expositor-preenchido.html", root), "utf8");
assert.ok(bootstrap.includes("Expositor Madeira — Verão 48×68 mm"), "Modelo de verão na galeria");
assert.ok(bootstrap.includes("'Expositor Madeira — Verão 48×68 mm':'new'"), "Modelo na categoria Novos Modelos");
assert.ok(!bootstrap.includes("src:'./verao-expositor-madeira.html'"), "Não pode abrir o editor independente");

for (const token of [
  'summerWoodLabels', 'pickSummerWood', 'isSummerWood', 'summerHasLogo',
  'summerPrintConfig', 'summerLayouts', 'summer-print', 'hasSeparateDescription',
  'showSeparateName', 'Expositor Madeira — Verão 48×68 mm',
  'class="card-box"', 'class="name-format-toolbar"',
  'class="summer-price"', 'class="summer-product"'
]) {
  assert.ok(shared.includes(token), `Integração do painel padrão ausente: ${token}`);
}
assert.ok(shared.includes("grid-template-columns:repeat('+m.cols+','+m.w+'mm)"), "Colunas calculadas por dimensão");
assert.ok(shared.includes("grid-template-rows:repeat('+m.rows+','+m.h+'mm)"), "Linhas calculadas por dimensão");
assert.ok(shared.includes('sheets:".summer-sheets"'), "Impressão usa fluxo compartilhado");
assert.ok(shared.includes("pickSummerWood:()=>this.selectModel"), "Catálogo abre o editor compartilhado");
const summerPanelStart=shared.indexOf("<!-- A campanha de verão utiliza");
const summerPanelEnd=shared.indexOf('<sc-if value="{{ isNotSummerWood }}">',summerPanelStart);
const summerPanel=shared.slice(summerPanelStart,summerPanelEnd);
assert.ok(summerPanelStart>=0 && summerPanelEnd>summerPanelStart, "Editor de verão encontrado");
assert.ok(!summerPanel.includes('aria-label="Descrição do produto"'), "Campo de descrição removido do painel de verão");
assert.ok(shared.includes("hasSeparateDescription:isAvonA6,"), "Descrição deve aparecer apenas para A6, nunca para o verão");
assert.ok(!shared.includes("hasSeparateDescription:isAvonA6||isSummerWood"), "Verão não deve habilitar a descrição compartilhada");
assert.ok(summerPanel.includes('aria-label="Nome do produto"'), "Nome do produto mantido");
assert.ok(!shared.includes('<div class="summer-description">{{ g.desc }}</div>'), "Descrição não exibida na etiqueta de verão");
assert.ok(shared.includes('class="summer-brand-logo"'), "Logo da marca preservada");
assert.ok(shared.includes('summer-brand-logo'), "Prévia de verão exibe logo da marca selecionada");
assert.ok(shared.includes('placaBrandOptions'), "Seletor reaproveita marcas cadastradas");
assert.ok(shared.includes('onChange="{{ g.setBrand }}"'), "A marca selecionada atualiza o estado do modelo");
assert.ok(shared.includes('background-image:{{ g.brandBg }}'), "Arte usa o arquivo de logo existente");
assert.ok(summerArt.includes('width="48mm" height="88mm"'), "Dimensões 48 x (68 + 20) mm");
assert.ok(summerArt.includes("viewBox="), "Arte de verão com dimensões físicas e design preservado");
assert.ok(summerArt.includes("data:image/webp;base64,"), "O fundo deve preservar a arte original embutida");
assert.ok(summerArt.includes('width="48mm" height="88mm"'), "Arte original mantém medidas");
assert.ok(summerExample.includes("verao-exemplo-original.svg"), "Exemplo preenchido deve usar referência original");
const originalExample = readFileSync(new URL("referencias/verao-exemplo-original.svg", root), "utf8");
assert.ok(originalExample.includes("data:image/webp;base64,"), "Imagem preenchida deve permanecer a original");

const legacyPanel = readFileSync(new URL("legacy.html", root), "utf8");
// A impressão dos cartões deve usar iframe isolado, sem o contorno de seleção.
assert.ok(legacyPanel.includes('vendedoras: {') && legacyPanel.includes('sheets: ".vendedoras-sheets"'));
assert.match(legacyPanel, /dd-vendedoras-isolated-print/);
assert.ok(legacyPanel.includes("grid-template-columns:repeat(3, 90mm)"));
assert.ok(legacyPanel.includes("grid-template-rows:repeat(3, 50mm)"));
assert.match(legacyPanel, /outline:none !important/);
const orangeCard = readFileSync(new URL("assets/vendedoras/franquia-natura-laranja.svg", root), "utf8");
assert.ok(orangeCard.includes("fill: #ea752c"));
assert.ok(!orangeCard.includes("franquianatura.ded"), "Rodapé não deve aparecer no cartão laranja");
assert.ok(orangeCard.includes("M34.21,25.44"), "Logo superior deve permanecer no SVG");
assert.ok(!orangeCard.includes("DIGITE SEU NOME"), "O nome deve vir do campo editável");
for (const token of ["g.setLaranja", "g.laranjaBtnStyle", "assets/vendedoras/franquia-natura-laranja.svg", "assets/vendedoras/verde.svg", "assets/vendedoras/rosa.svg"]) {
  assert.ok(legacyPanel.includes(token), `Campo ou arte ausente: ${token}`);
}

for (const name of [
  "A5 Black Friday",
  "A5 Black Friday (A6)",
  "Preçario Madeira",
  "Precário acrílico 4,8 × 3 cm — Natal",
]) {
  assert.ok(!bootstrap.includes(`name:'${name}'`), `${name} deve sair da galeria`);
  assert.ok(!legacyPanel.includes(`aria-label="${name}"`), `${name} deve sair do seletor do editor`);
}
for (const name of ["Preçario Black Friday", "Expositor Madeira", "Placa acrilico 4,8 x 3 cm"]) {
  assert.ok(bootstrap.includes(`name:'${name}'`), `${name} deve permanecer na galeria`);
}
const natalStart = legacyPanel.indexOf("<!-- Modelos natalinos:");
const natalEnd = legacyPanel.indexOf("<!-- ==================== MODELO: PRECIFICADOR", natalStart);
const natalEditor = natalStart >= 0 && natalEnd > natalStart ? legacyPanel.slice(natalStart, natalEnd) : "";
assert.ok(natalEditor, "O painel dos modelos natalinos deve existir");
for (const control of [
  /continuous-hint/,
  /Formatação do nome/,
  /aria-label="Negrito"/,
  /aria-label="Tamanho da fonte em pontos"/,
  /aria-label="Quantidade de cópias"/,
  /onKeyDown="{{ addOnEnter }}"/,
  /{{ pageInfo }}/,
  /{{ zoomPct }}/,
]) {
  assert.match(natalEditor, control);
}
assert.match(bootstrap, /const source = model\.src \|\| '\.\/legacy\.html'/);
assert.match(bootstrap, /cartao-agradecimento\.js/);
assert.match(whatsappModel, /Cartão Agradecimento WhatsApp/);
assert.match(whatsappModel, /class="model-n">8/);
assert.match(whatsappModel, /DEFAULT_COUNT = 4/);
assert.match(whatsappModel, /A4 portrait/);
assert.match(whatsappModel, /97\.8154mm/);
assert.match(whatsappModel, /137\.7696mm/);

const legacyTest = readFileSync(new URL("smoke-legacy.mjs", import.meta.url), "utf8")
  .replace('new URL("../index.html", import.meta.url)', 'new URL("../legacy.html", import.meta.url)');
const generated = new URL(".smoke-generated.mjs", import.meta.url);
writeFileSync(generated, legacyTest);
try {
  await import(`${generated.href}?t=${Date.now()}`);
} finally {
  unlinkSync(generated);
}
