import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";

const root = new URL("../", import.meta.url);
const bootstrap = readFileSync(new URL("index.html", root), "utf8");
const whatsappModel = readFileSync(new URL("cartao-agradecimento.js", root), "utf8");

assert.match(bootstrap, /<iframe[^>]+id="app-frame"/);
const christmasEditor = readFileSync(new URL("etiquetas-natal-dd.html", root), "utf8");
for (const [name, variant] of [
  ["Preço Natal D&D — Horizontal", "horizontal"],
  ["Oferta de Natal D&D — A6", "vertical"],
]) {
  assert.ok(bootstrap.includes(name), `Modelo ${name} deve existir na galeria`);
  assert.ok(bootstrap.includes(`./etiquetas-natal-dd.html?model=${variant}`), `Modelo ${variant} deve abrir seu editor`);
}
for (const field of ['name="marca"', 'name="de"', 'name="por"', 'name="quantidade"', 'name="nome"', 'name="descricao"']) {
  assert.ok(christmasEditor.includes(field), `Campo obrigatório ausente: ${field}`);
}
assert.match(christmasEditor, /window\.print\(\)/);
assert.match(christmasEditor, /105mm 105mm/);
assert.match(christmasEditor, /96mm 96mm/);
assert.match(christmasEditor, /data-bind/);


const legacyPanel = readFileSync(new URL("legacy.html", root), "utf8");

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
