/* vitrine de seminovos e recondicionados (ajudantes e o cartão em comum.js); os aparelhos vêm de seminovos.json, gravado pelo painel */
let itens = [];
let carregou = true;
const perguntasSobre = document.getElementById("perguntas-sobre");
const textoPerguntas = perguntasSobre.textContent;
let escolhido = null;

// o rótulo visível diz de qual aparelho as perguntas falam, para elas não mudarem em silêncio
function escolherAparelho(item) {
  escolhido = item;
  perguntasSobre.textContent = item ? `Pergunte sobre o ${item.dataset.nome}:` : textoPerguntas;
  atualizarPerguntas(item && `${item.dataset.nome} (${item.dataset.condicao})`);
}

/* fotos ampliadas: no cartão a foto é pequena (72 px no celular), e é ela que o comprador quer ver */
const janela = document.getElementById("fotos-ampliadas");
const faixaFotos = janela.querySelector(".fotos-faixa");
const pontosFotos = janela.querySelector(".pontos-fotos");

const fotoAtual = () => Math.round(faixaFotos.scrollLeft / faixaFotos.clientWidth);
const mostrarFoto = (indice) => (faixaFotos.scrollLeft = indice * faixaFotos.clientWidth);

function marcarPonto() {
  const atual = fotoAtual();
  [...pontosFotos.children].forEach((ponto, indice) => ponto.setAttribute("aria-current", indice === atual));
}

// depois da última volta à primeira, como no cartão
const setas = [[-1, "Foto anterior"], [1, "Próxima foto"]].map(([passo, rotulo]) =>
  criarSeta(passo, rotulo, () => {
    const total = faixaFotos.children.length;
    mostrarFoto((fotoAtual() + passo + total) % total);
  })
);
faixaFotos.after(...setas);

function ampliar({ nome, condicao, fotos, descricao, ilustrativa }, inicial) {
  document.getElementById("nome-ampliado").textContent = nome;
  faixaFotos.replaceChildren(
    ...fotos.map((foto, indice) => criarFoto(foto, ilustrativa ? `Imagem ilustrativa de um ${nome}` : `Foto ${indice + 1} de ${fotos.length} do ${nome}`, ""))
  );
  pontosFotos.replaceChildren(
    ...fotos.map((foto, indice) => {
      const ponto = document.createElement("button");
      ponto.type = "button";
      ponto.setAttribute("aria-label", `Foto ${indice + 1}`);
      ponto.addEventListener("click", () => mostrarFoto(indice));
      return ponto;
    })
  );
  [pontosFotos, ...setas].forEach((controle) => (controle.hidden = fotos.length < 2));
  const textoCondicao = `${condicao[0].toUpperCase()}${condicao.slice(1)}.`;
  document.getElementById("texto-ampliado").textContent = descricao ? `${textoCondicao} ${descricao}` : textoCondicao;
  janela.showModal();
  mostrarFoto(inicial);
  marcarPonto();
}

faixaFotos.addEventListener("scroll", marcarPonto, { passive: true });
document.getElementById("fechar-fotos").addEventListener("click", () => janela.close());
// toque fora da janela fecha, como o Esc
janela.addEventListener("click", (evento) => evento.target === janela && janela.close());

function criarItem(aparelho) {
  const { marca, nome, condicao } = aparelho;
  const item = criarCartaoSeminovo(aparelho);
  Object.assign(item.dataset, { marca, nome });
  if (aparelho.ilustrativa) item.dataset.ilustrativa = "";
  const capa = item.querySelector("button.miniatura");
  // abre na foto que o cartão está mostrando
  capa?.addEventListener("click", () => ampliar(aparelho, Number(capa.dataset.foto ?? 0)));
  item.append(linkZap("Perguntar", `Oi! Quero saber sobre o ${nome} (${condicao}).`, `Perguntar sobre ${nome} no WhatsApp`));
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
  // vitrine vazia (ou que não carregou) não é "nenhum com esse nome": sem nada para filtrar, "Ver todos" não ajuda
  const semEstoque = itens.length === 0;
  document.getElementById("sem-resultado").hidden = visiveis > 0;
  document.getElementById("nome-sem-resultado").hidden = semEstoque;
  document.getElementById("estoque-vazio").hidden = !semEstoque;
  document.getElementById("ver-todos").hidden = semEstoque;
  // foto real do painel não leva o aviso de imagem ilustrativa
  document.getElementById("aviso-fotos").hidden = !itens.some((item) => !item.hidden && "ilustrativa" in item.dataset);
  document.getElementById("resultado-busca").textContent =
    visiveis === 0 ? "Nenhum aparelho encontrado." : `${visiveis} ${visiveis === 1 ? "aparelho encontrado" : "aparelhos encontrados"}.`;
  // perguntas nunca falam de um aparelho fora da lista, e somem quando a lista fica vazia
  if (escolhido?.hidden) escolherAparelho(null);
  perguntasSobre.hidden = visiveis === 0;
  document.querySelector(".perguntas-rapidas").hidden = visiveis === 0;
  document.getElementById("perguntar-outro").href = linkWhatsapp(
    busca ? `Oi! Vocês têm ${busca} seminovo ou recondicionado?`
      : semEstoque ? "Oi! Quais seminovos ou recondicionados vocês têm?"
      : "Oi! Quero saber de outro seminovo ou recondicionado."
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
  .then((resposta) => (resposta.ok ? resposta.json() : Promise.reject(resposta.status)))
  .catch(() => {
    carregou = false;
    return [];
  })
  .then((aparelhos) => {
    itens = aparelhos.map(criarItem);
    // sem a lista, a página mostra o caminho do WhatsApp em vez de ficar quebrada
    if (!carregou) document.getElementById("estoque-vazio").firstChild.textContent = "Não consegui carregar a vitrine agora. Pergunte no WhatsApp o que tem disponível, e os novos estão na ";
    document.querySelector(".vitrine").replaceChildren(...itens);
    filtrar();
    escolherAparelho(null);
  });
