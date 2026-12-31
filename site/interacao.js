/* pedido de conserto (linkWhatsapp e os outros ajudantes vêm de comum.js) */
const formulario = document.getElementById("formulario-conserto");
const avisoLeitor = document.getElementById("aviso-mensagem");

// curta: no aparelho grande as etiquetas já mostram os problemas marcados, e o balão não repete a lista
function montarPedido(curta = false) {
  const dados = new FormData(formulario);
  const detalhe = dados.get("detalhe").trim().replace(/[.!?\s]+$/, "");
  // com detalhe escrito, "outro problema" na lista só repete a informação; sem ele, a loja sabe que a explicação vem na conversa
  const problemas = dados.getAll("problema")
    .filter((problema) => !(detalhe && problema === "outro problema"))
    .map((problema) => (problema === "outro problema" ? "outro problema (explico na conversa)" : problema));
  const bairro = dados.get("bairro").trim();
  const linhas = [`Oi! Quero consertar meu ${dados.get("aparelho") || "celular"} com o leva e traz.`];
  if (problemas.length && !curta) linhas.push(`Precisa de atenção: ${problemas.join(", ")}.`);
  if (detalhe) linhas.push(`Detalhe: ${detalhe}.`);
  if (bairro) linhas.push(`Estou no bairro ${bairro}.`);
  return linhas.join("\n");
}

// etiquetas no aparelho: só recria as que mudaram, para a animação marcar a escolha nova e não todas
const etiquetas = document.getElementById("etiquetas");
function atualizarEtiquetas() {
  const aparelho = formulario.elements.aparelho;
  const problemas = [...formulario.querySelectorAll('[name="problema"]:checked')].map((caixa) => caixa.nextElementSibling.textContent);
  const escolhas = [aparelho.value && aparelho.selectedOptions[0].text, ...problemas].filter(Boolean);
  const atuais = [...etiquetas.children].map((etiqueta) => etiqueta.textContent);
  if (escolhas.join("|") === atuais.join("|")) return;
  etiquetas.replaceChildren(
    ...escolhas.map((texto, i) => {
      const etiqueta = atuais[i] === texto ? etiquetas.children[i] : document.createElement("span");
      etiqueta.textContent = texto;
      return etiqueta;
    })
  );
}

function atualizarPedido() {
  atualizarEtiquetas();
  const mensagem = montarPedido();
  document.querySelectorAll("[data-mensagem]").forEach((balao) => (balao.textContent = balao.dataset.mensagem === "curta" ? montarPedido(true) : mensagem));
  document.querySelectorAll("[data-enviar]").forEach((link) => (link.href = linkWhatsapp(mensagem)));
}

formulario.addEventListener("input", atualizarPedido);
// com "Outro problema" marcado o detalhe é o que explica o defeito: o rótulo pede por ele
const rotuloDetalhe = formulario.elements.detalhe.labels[0].firstChild;
const textoDetalhe = rotuloDetalhe.textContent;
formulario.addEventListener("change", () => {
  const outro = formulario.querySelector('[value="outro problema"]').checked;
  rotuloDetalhe.textContent = outro ? "Qual é o problema? Conte em poucas palavras\n" : textoDetalhe;
});
// o leitor de tela ouve a mensagem quando uma escolha termina, não a cada tecla
formulario.addEventListener("change", () => (avisoLeitor.textContent = `Mensagem atualizada: ${montarPedido()}`));
formulario.addEventListener("submit", (evento) => evento.preventDefault());
atualizarPedido();

/* loja: novos por marca; o aparelho mostra o modelo escolhido no cartão apontado (seminovos ficam em seminovos.html) */
// sem foto (antes de apontar um modelo) não há ficha: a foto repetiria a do cartão ao lado
function escolher(mensagem, ficha, foto) {
  document.getElementById("ficha").hidden = !foto;
  if (foto) document.getElementById("ficha-foto").src = foto;
  document.getElementById("mensagem-loja").textContent = mensagem;
  document.getElementById("enviar-loja").href = linkWhatsapp(mensagem);
  document.getElementById("ficha-escolhida").textContent = ficha;
}

// cada modelo é "nome=foto"; escolher troca a imagem e a mensagem, e só "Pedir valor" abre o WhatsApp
document.querySelectorAll(".marcas li").forEach((cartao) => {
  const { marca } = cartao.dataset;
  const modelos = cartao.dataset.modelos.split("|").map((modelo) => modelo.split("="));
  const imagem = criarFoto(modelos[0][1], "");
  const titulo = document.createElement("strong");
  titulo.textContent = marca;
  const pedir = linkZap("Pedir valor", "", "");
  pedir.className = "botao zap";
  let mostrar;
  const selecionar = ([modelo, foto]) => {
    const mensagem = `Oi! Quero um ${modelo} novo. Qual o valor?`;
    imagem.src = foto;
    imagem.alt = `Imagem ilustrativa de um ${modelo}`;
    pedir.href = linkWhatsapp(mensagem);
    pedir.setAttribute("aria-label", `Pedir valor do ${modelo} novo no WhatsApp`);
    mostrar = () => escolher(mensagem, `${modelo}\nNovo`, foto);
  };
  const grupo = document.createElement("div");
  grupo.className = "opcoes";
  grupo.setAttribute("role", "radiogroup");
  grupo.setAttribute("aria-label", `Modelos de ${marca}`);
  grupo.append(...modelos.map((modelo, i) => {
    const opcao = document.createElement("label");
    opcao.className = "opcao";
    const radio = document.createElement("input");
    Object.assign(radio, { type: "radio", name: `novo-${marca}`, defaultChecked: i === 0, autocomplete: "off" });
    radio.addEventListener("change", () => {
      selecionar(modelo);
      mostrar();
    });
    const nome = document.createElement("span");
    nome.textContent = modelo[0];
    opcao.append(radio, nome);
    return opcao;
  }));
  selecionar(modelos[0]);
  const outro = linkZap("Outro modelo", `Oi! Quero um ${marca} novo. Quais modelos vocês têm?`, `Outro modelo de ${marca} novo: perguntar no WhatsApp`);
  cartao.append(imagem, titulo, grupo, pedir, outro);
  aoApontar(cartao, () => mostrar());
});
escolher("Oi! Quero um celular novo. Quais modelos vocês têm?", "", "");

atualizarPerguntas();

/* menu marca a seção em que a pessoa está (as etapas sem id mantêm a última marcada) */
const menu = document.querySelector(".topo nav");
const linksMenu = [...menu.querySelectorAll("a")];
const observadorMenu = new IntersectionObserver(
  (entradas) => {
    entradas.filter((entrada) => entrada.isIntersecting).forEach(({ target }) => {
      linksMenu.forEach((link) => {
        if (link.hash !== `#${target.id}`) return link.removeAttribute("aria-current");
        link.setAttribute("aria-current", "location");
        // no celular o menu rola de lado: traz o item marcado para a vista
        menu.scrollTo({ left: link.offsetLeft - menu.offsetLeft - 16, behavior: "smooth" });
      });
    });
  },
  { rootMargin: "-50% 0px -50% 0px" }
);
document.querySelectorAll(".momento[id]").forEach((secao) => observadorMenu.observe(secao));

/* barra de WhatsApp do celular: some na abertura, no conserto e no contato, que já têm botão verde */
const barraZap = document.querySelector(".barra-zap");
const secoesNaTela = new Set();
const observadorBarra = new IntersectionObserver((entradas) => {
  entradas.forEach(({ target, isIntersecting }) => (isIntersecting ? secoesNaTela.add(target.id) : secoesNaTela.delete(target.id)));
  barraZap.classList.toggle("visivel", secoesNaTela.size === 0);
});
["inicio", "conserto", "contato"].forEach((id) => observadorBarra.observe(document.getElementById(id)));

/* o aparelho acompanha a rolagem; no celular ele não fica preso, então não troca */
const aparelhoFixo = matchMedia("(min-width: 64.01rem)");
const cenas = document.querySelectorAll(".cena");

function mostrarCena(nome) {
  cenas.forEach((cena) => cena.classList.toggle("ativa", cena.dataset.nome === nome));
}

const observador = new IntersectionObserver(
  (entradas) => {
    if (!aparelhoFixo.matches) return;
    entradas.filter((entrada) => entrada.isIntersecting).forEach((entrada) => mostrarCena(entrada.target.dataset.cena));
  },
  { rootMargin: "-50% 0px -50% 0px" }
);
document.querySelectorAll("[data-cena]").forEach((momento) => observador.observe(momento));
aparelhoFixo.addEventListener("change", () => mostrarCena("vitrine"));

addEventListener("scroll", () => {
  const total = document.documentElement.scrollHeight - innerHeight;
  document.documentElement.style.setProperty("--progresso", Math.min(scrollY / total, 1));
}, { passive: true });
