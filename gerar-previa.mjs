// Junta cada página do site num único HTML que abre com duplo clique (saída, não fonte).
// As duas prévias se ligam pelo nome do arquivo: mande as duas juntas, na mesma pasta.
import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const SITE = new URL("site/", import.meta.url);
const ler = (nome) => readFileSync(new URL(nome, SITE), "utf8");
const foto = (nome) => `data:image/jpeg;base64,${readFileSync(new URL(nome, SITE)).toString("base64")}`;
const fonte = (_, nome) => `url("data:font/woff2;base64,${readFileSync(new URL(nome, SITE)).toString("base64")}")`;
const FOTOS = /fotos\/[\w/-]+\.jpg/g; // inclui fotos/seminovos/, onde o painel grava
// a prévia abre sem servidor e não lê outro arquivo: a lista de seminovos vai dentro dela, já com as fotos
const seminovos = `data:application/json;base64,${Buffer.from(ler("seminovos.json").replace(FOTOS, foto)).toString("base64")}`;

// a prévia viaja sozinha, então a Privacidade entra no rodapé em vez de ser outra página
const privacidade = ler("privacidade.html")
  .match(/<main class="texto-legal">([\s\S]*?)<\/main>/)[1]
  .replace(/<h1>.*?<\/h1>/, "")
  .replace(/<p><a href="index\.html">.*?<\/p>/, "");

function montar(pagina, scripts, saida) {
  let html = ler(pagina).replaceAll("?v=2", "").replace('<link rel="stylesheet" href="estilo.css">', () => `<style>\n${ler("estilo.css").replace(/url\("(fontes\/[^"]+)"\)/g, fonte)}</style>`);
  for (const script of scripts) html = html.replace(`<script src="${script}"></script>`, () => `<script>\n${ler(script)}</script>`);
  html = html
    .replace('<a href="privacidade.html">Privacidade</a>. ', "")
    .replace("</footer>", () => `<details><summary>Privacidade</summary>${privacidade}</details>\n  </footer>`)
    .replaceAll('"logo.png"', () => `"data:image/png;base64,${readFileSync(new URL("logo.png", SITE)).toString("base64")}"`)
    .replace(/"([\w-]+\.svg)"/g, (_, nome) => `"data:image/svg+xml;base64,${Buffer.from(ler(nome)).toString("base64")}"`)
    .replaceAll('href="index.html', 'href="previa-gordocell.html')
    .replaceAll('href="seminovos.html', 'href="previa-seminovos.html')
    .replace('fetch("seminovos.json"', () => `fetch("${seminovos}"`)
    .replace(FOTOS, foto);

  assert(!/(href|src)="(?!https:|mailto:|data:|#|previa-)/.test(html), `${saida}: sobrou referência a arquivo local`);
  assert(!html.includes('url("fontes/'), `${saida}: sobrou fonte fora do arquivo`);
  writeFileSync(new URL(saida, import.meta.url), html);
  console.log(`${saida}: ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB`);
}

montar("index.html", ["comum.js", "interacao.js"], "previa-gordocell.html");
montar("seminovos.html", ["comum.js", "seminovos.js"], "previa-seminovos.html");
