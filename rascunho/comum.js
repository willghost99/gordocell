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

/* perguntas rápidas: genéricas, ou sobre o aparelho apontado na vitrine */
function atualizarPerguntas(aparelho) {
  const inicio = aparelho ? `Oi! Sobre o ${aparelho}: ` : "Oi! Vi um seminovo no site e quero saber: ";
  document.querySelectorAll("[data-pergunta]").forEach((link) => (link.href = linkWhatsapp(`${inicio}${link.dataset.pergunta}`)));
}
