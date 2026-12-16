/* vitrine de seminovos e recondicionados (ajudantes em comum.js); os aparelhos vêm de seminovos.json, gravado pelo painel */
let itens = [];
const perguntasSobre = document.getElementById("perguntas-sobre");
const textoPerguntas = perguntasSobre.textContent;
let escolhido = null;

// o rótulo visível diz de qual aparelho as perguntas falam, para elas não mudarem em silêncio
function escolherAparelho(item) {
  escolhido = item;
  perguntasSobre.textContent = item ? `Pergunte sobre o ${item.dataset.nome}:` : textoPerguntas;
  atualizarPerguntas(item && `${item.dataset.nome} (${item.dataset.condicao})`);
}

// de 0 a 3 fotos: nenhuma vira "Foto em breve"; mais de uma vira uma faixa que desliza para o lado
function criarFotos({ nome, fotos, ilustrativa }) {
  const alt = (indice) => (ilustrativa ? `Imagem ilustrativa de um ${nome}` : `Foto ${indice + 1} do ${nome} à venda`);
  if (fotos.length === 1) return criarFoto(fotos[0], alt(0), "miniatura");
  const caixa = document.createElement(fotos.length ? "div" : "span");
  caixa.className = "miniatura";
  if (!fotos.length) {
    caixa.textContent = "Foto em breve";
    return caixa;
  }
  caixa.classList.add("galeria");
  Object.assign(caixa, { tabIndex: 0, role: "group" });
  caixa.setAttribute("aria-label", `${fotos.length} fotos do ${nome}, deslize para ver`);
  caixa.append(...fotos.map((foto, indice) => criarFoto(foto, alt(indice), "")));
  return caixa;
}

function criarItem(aparelho) {
  const { marca, nome, condicao, fotos = [], bateria, descricao, ilustrativa } = aparelho;
  const item = document.createElement("li");
  Object.assign(item.dataset, { marca, nome, condicao });
  if (ilustrativa) item.dataset.ilustrativa = "";
  const mensagem = `Oi! Quero saber sobre o ${nome} (${condicao}).`;
  const titulo = document.createElement("strong");
  titulo.textContent = nome;
  const detalhe = document.createElement("span");
  // descrição e bateria (porcentagem, nos iPhones) vêm do painel; sem elas, a linha fica como antes
  const textoDescricao = descricao ? ` ${descricao.trim().replace(/([^.!?])$/, "$1.")}` : "";
  const textoBateria = bateria ? ` Bateria ${bateria}%.` : "";
  const textoFotos = fotos.length > 1 ? ` ${fotos.length} fotos.` : "";
  detalhe.textContent = `${condicao[0].toUpperCase()}${condicao.slice(1)}.${textoDescricao}${textoBateria} 3 meses de garantia. Consulte valor.${textoFotos}`;
  item.append(criarFotos({ nome, fotos, ilustrativa }), titulo, detalhe, linkZap("Perguntar", mensagem, `Perguntar sobre ${nome} no WhatsApp`));
  aoApontar(item, () => escolherAparelho(item));
  return item;
}

const opcoesCondicao = [...document.querySelectorAll('input[name="condicao"]')];
opcoesCondicao.forEach((opcao) => (opcao.dataset.rotulo = opcao.nextElementSibling.textContent));
const daCondicao = (item, condicao) => !condicao || item.dataset.condicao === condicao;

const campoBusca = document.getElementById("busca-modelo");
const simplificar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// cada palavra digitada precisa estar no nome sem espaços: "iphone13", "galaxy s 22" e "moto edge" acham o aparelho;
// letra solta só vale no começo de um termo, senão "motorola g" achava o Edge pelo "g" de "edge"
function combina(item, busca) {
  const termos = simplificar(`${item.dataset.marca} ${item.dataset.nome}`).split(/\s+/);
  const nome = termos.join("");
  return simplificar(busca).split(/\s+/).every((palavra) =>
    palavra.length === 1 ? termos.some((termo) => termo.startsWith(palavra)) : nome.includes(palavra)
  );
}

function filtrar() {
  const condicao = opcoesCondicao.find((opcao) => opcao.checked).value;
  const busca = campoBusca.value.trim();
  const achados = itens.filter((item) => combina(item, busca));
  itens.forEach((item) => (item.hidden = !(achados.includes(item) && daCondicao(item, condicao))));
  // a contagem de cada filtro acompanha a busca
  opcoesCondicao.forEach((opcao) => {
    opcao.nextElementSibling.textContent = `${opcao.dataset.rotulo} ${achados.filter((item) => daCondicao(item, opcao.value)).length}`;
  });
  const visiveis = itens.filter((item) => !item.hidden).length;
  document.getElementById("sem-resultado").hidden = visiveis > 0;
  // foto real do painel não leva o aviso de imagem ilustrativa
  document.getElementById("aviso-fotos").hidden = !itens.some((item) => !item.hidden && "ilustrativa" in item.dataset);
  document.getElementById("resultado-busca").textContent =
    visiveis === 0 ? "Nenhum aparelho encontrado." : `${visiveis} ${visiveis === 1 ? "aparelho encontrado" : "aparelhos encontrados"}.`;
  // perguntas nunca falam de um aparelho fora da lista, e somem quando a lista fica vazia
  if (escolhido?.hidden) escolherAparelho(null);
  perguntasSobre.hidden = visiveis === 0;
  document.querySelector(".perguntas-rapidas").hidden = visiveis === 0;
  document.getElementById("perguntar-outro").href = linkWhatsapp(
    busca ? `Oi! Vocês têm ${busca} seminovo ou recondicionado?` : "Oi! Quero saber de outro seminovo ou recondicionado."
  );
}

campoBusca.addEventListener("input", filtrar);
opcoesCondicao.forEach((opcao) => opcao.addEventListener("change", filtrar));
document.getElementById("ver-todos").addEventListener("click", () => {
  campoBusca.value = "";
  opcoesCondicao[0].checked = true;
  filtrar();
  campoBusca.focus();
});

// no-cache: o GitHub Pages guarda o arquivo por uns 10 minutos, e um aparelho recém-cadastrado precisa aparecer logo
fetch("seminovos.json", { cache: "no-cache" })
  .then((resposta) => (resposta.ok ? resposta.json() : []))
  .catch(() => []) // sem a lista, a página mostra o caminho do WhatsApp em vez de ficar quebrada
  .then((aparelhos) => {
    itens = aparelhos.map(criarItem);
    document.querySelector(".vitrine").append(...itens);
    filtrar();
    escolherAparelho(null);
  });
