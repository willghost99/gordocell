/* vitrine de seminovos e recondicionados (ajudantes em comum.js) */
const itens = [...document.querySelectorAll(".vitrine li")];
const perguntasSobre = document.getElementById("perguntas-sobre");
const textoPerguntas = perguntasSobre.textContent;
let escolhido = null;

// o rótulo visível diz de qual aparelho as perguntas falam, para elas não mudarem em silêncio
function escolherAparelho(item) {
  escolhido = item;
  perguntasSobre.textContent = item ? `Pergunte sobre o ${item.dataset.nome}:` : textoPerguntas;
  atualizarPerguntas(item && `${item.dataset.nome} (${item.dataset.condicao})`);
}

itens.forEach((item) => {
  const { nome, condicao, foto, bateria } = item.dataset;
  const aparelho = `${nome} (${condicao})`;
  const mensagem = `Oi! Quero saber sobre o ${aparelho}.`;
  const condicaoTexto = `${condicao[0].toUpperCase()}${condicao.slice(1)}`;
  const miniatura = foto ? criarFoto(foto, `Imagem ilustrativa de um ${nome}`, "miniatura") : document.createElement("span");
  if (!foto) {
    miniatura.className = "miniatura";
    miniatura.textContent = "Foto em breve";
  }
  const titulo = document.createElement("strong");
  titulo.textContent = nome;
  const detalhe = document.createElement("span");
  // bateria (porcentagem, nos iPhones) vem do painel; sem ela, a linha fica como antes
  const textoBateria = bateria ? ` Bateria ${bateria}%.` : "";
  detalhe.textContent = `${condicaoTexto}.${textoBateria} 3 meses de garantia. Consulte valor.`;
  item.append(miniatura, titulo, detalhe, linkZap("Perguntar", mensagem, `Perguntar sobre ${nome} no WhatsApp`));
  aoApontar(item, () => escolherAparelho(item));
});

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
  document.getElementById("aviso-fotos").hidden = visiveis === 0;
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

filtrar();
escolherAparelho(null);
