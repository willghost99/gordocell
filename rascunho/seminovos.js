/* vitrine de seminovos e recondicionados (ajudantes em comum.js) */
const itens = [...document.querySelectorAll(".vitrine li")];
const perguntasSobre = document.getElementById("perguntas-sobre");

// o rótulo visível diz de qual aparelho as perguntas falam, para elas não mudarem em silêncio
function escolherAparelho(nome, aparelho) {
  perguntasSobre.textContent = `Pergunte sobre o ${nome}:`;
  atualizarPerguntas(aparelho);
}

itens.forEach((item) => {
  const { nome, condicao, foto } = item.dataset;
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
  detalhe.textContent = `${condicaoTexto}. 3 meses de garantia. Consulte valor.`;
  item.append(miniatura, titulo, detalhe, linkZap("Perguntar", mensagem, `Perguntar sobre ${nome} no WhatsApp`));
  aoApontar(item, () => escolherAparelho(nome, aparelho));
});

const opcoesCondicao = [...document.querySelectorAll('input[name="condicao"]')];
opcoesCondicao.forEach((opcao) => {
  const total = itens.filter((item) => !opcao.value || item.dataset.condicao === opcao.value).length;
  opcao.nextElementSibling.append(` ${total}`);
});

const campoBusca = document.getElementById("busca-modelo");
const simplificar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// cada palavra digitada precisa estar no nome sem espaços: "iphone13", "galaxy s 22" e "moto edge" acham o aparelho
function combina(item, busca) {
  const nome = simplificar(`${item.dataset.marca}${item.dataset.nome}`).replace(/\s/g, "");
  return simplificar(busca).split(/\s+/).every((palavra) => nome.includes(palavra));
}

function filtrar() {
  const condicao = opcoesCondicao.find((opcao) => opcao.checked).value;
  const busca = campoBusca.value.trim();
  itens.forEach((item) => {
    item.hidden = !((!condicao || item.dataset.condicao === condicao) && combina(item, busca));
  });
  document.getElementById("sem-resultado").hidden = itens.some((item) => !item.hidden);
  document.getElementById("perguntar-outro").href = linkWhatsapp(busca ? `Oi! Vocês têm ${busca}?` : "Oi! Quero saber de outro celular.");
}

campoBusca.addEventListener("input", filtrar);
opcoesCondicao.forEach((opcao) => opcao.addEventListener("change", filtrar));
document.getElementById("ver-todos").addEventListener("click", () => {
  campoBusca.value = "";
  opcoesCondicao[0].checked = true;
  filtrar();
  campoBusca.focus();
});

atualizarPerguntas();
