const NUMERO_WHATSAPP = "5511988468333"; // teste: confirmar antes de publicar
const linkWhatsapp = (mensagem) => `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensagem)}`;

function linkZap(texto, mensagem, rotulo) {
  const link = document.createElement("a");
  link.className = "link-zap";
  link.textContent = texto;
  link.href = linkWhatsapp(mensagem);
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-label", rotulo);
  return link;
}

function aoApontar(elemento, acao) {
  elemento.addEventListener("pointerenter", acao);
  elemento.addEventListener("focusin", acao);
}

function criarFoto(src, alt, classe) {
  const imagem = document.createElement("img");
  // src por último: definido antes, a imagem já começa a baixar sem lazy e sem medidas
  Object.assign(imagem, { loading: "lazy", width: 400, height: 300, alt, className: classe, src });
  return imagem;
}

function criarSeta(passo, rotulo, acao) {
  const seta = document.createElement("button");
  Object.assign(seta, { type: "button", className: `seta ${passo < 0 ? "anterior" : "proxima"}` });
  seta.setAttribute("aria-label", rotulo);
  seta.addEventListener("click", () => acao(passo));
  return seta;
}

/* cartão de seminovo: o mesmo na vitrine (seminovos.js) e na prévia do painel (painel.js) */
function criarCartaoSeminovo({ nome, condicao, fotos = [], bateria, descricao, ilustrativa }) {
  const item = document.createElement("li");
  if (condicao) item.dataset.condicao = condicao;
  // a capa é um botão que amplia as fotos; sem foto, só o aviso
  const capa = document.createElement(fotos.length ? "button" : "span");
  capa.className = "miniatura";
  if (fotos.length) {
    capa.type = "button";
    capa.setAttribute("aria-label", `Ver ${fotos.length === 1 ? "a foto" : `as ${fotos.length} fotos`} do ${nome}`);
    capa.append(criarFoto(fotos[0], ilustrativa ? `Imagem ilustrativa de um ${nome}` : `Foto do ${nome} à venda`, ""));
    if (fotos.length > 1) {
      const pontos = document.createElement("span");
      pontos.className = "pontos";
      pontos.append(...fotos.map(() => document.createElement("i")));
      pontos.firstChild.className = "atual";
      capa.append(pontos);
    }
  } else capa.textContent = "Foto em breve";
  // as setas ficam ao lado da capa, não dentro: botão dentro de botão não é permitido
  const moldura = document.createElement("div");
  moldura.className = "capa";
  moldura.append(capa);
  if (fotos.length > 1) {
    let atual = 0;
    const passar = (passo) => {
      atual = (atual + passo + fotos.length) % fotos.length;
      capa.dataset.foto = atual;
      capa.querySelector("img").src = fotos[atual];
      capa.querySelectorAll(".pontos i").forEach((ponto, indice) => ponto.classList.toggle("atual", indice === atual));
    };
    moldura.append(criarSeta(-1, `Foto anterior do ${nome}`, passar), criarSeta(1, `Próxima foto do ${nome}`, passar));
  }
  const info = document.createElement("div");
  info.className = "info";
  const titulo = document.createElement("strong");
  titulo.textContent = nome;
  info.append(titulo);
  if (condicao) {
    const selo = document.createElement("span");
    selo.className = "condicao";
    selo.textContent = `${condicao[0].toUpperCase()}${condicao.slice(1)}`;
    info.append(selo);
  }
  if (descricao) {
    const texto = document.createElement("span");
    texto.className = "descricao";
    texto.textContent = descricao.trim().replace(/([^.!?])$/, "$1.");
    info.append(texto);
  }
  const detalhe = document.createElement("span");
  // bateria (porcentagem, nos iPhones) vem do painel; sem ela, a linha fica só com garantia e valor
  detalhe.textContent = `${bateria ? `Bateria ${bateria}%. ` : ""}3 meses de garantia. Consulte valor.`;
  info.append(detalhe);
  item.append(moldura, info);
  return item;
}

/* perguntas rápidas: genéricas, ou sobre o aparelho apontado na vitrine */
function atualizarPerguntas(aparelho) {
  const inicio = aparelho ? `Oi! Sobre o ${aparelho}: ` : "Oi! Quero saber sobre um seminovo: ";
  document.querySelectorAll("[data-pergunta]").forEach((link) => (link.href = linkWhatsapp(`${inicio}${link.dataset.pergunta}`)));
}
