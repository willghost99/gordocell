/* painel de cadastro de seminovos: grava seminovos.json e as fotos no repositório, pela API do GitHub;
   o login e a chave do GitHub ficam em functions/painel-api, na Cloudflare, que publica o site sozinha em 1 a 2 minutos
   (criarCartaoSeminovo, da prévia, vem de comum.js) */
const REPOSITORIO = "willghost99/gordocell";
const RAMO = "main";
const PASTA = "site/";
const ARQUIVO = `${PASTA}seminovos.json`;
const PASTA_FOTOS = "fotos/seminovos/"; // relativa a PASTA; o painel só apaga fotos daqui, nunca as do resto do site
const AUTOR = { name: "willghost99", email: "207806040+willghost99@users.noreply.github.com" }; // noreply: o e-mail pessoal fica fora do histórico público
const BRUTO = `https://raw.githubusercontent.com/${REPOSITORIO}/${RAMO}/${PASTA}`; // foto recém-enviada aparece aqui antes de o site publicar
const LADO_MAXIMO = 1000; // foto de câmera (uns 4 MB) cai para uns 150 KB
const MAX_FOTOS = 3;

const $ = (id) => document.getElementById(id);
let aparelhos = [];
let editando = null;
let fotos = []; // { caminho } já publicada, ou { arquivo, url } escolhida agora

// no cadastro o recado fica junto dos botões; no topo da página ele ficava fora da tela de quem tocou em salvar
function avisar(texto, erro = false) {
  const alvo = $("cadastro").hidden ? $("aviso") : $("aviso-cadastro");
  $("aviso").textContent = $("aviso-cadastro").textContent = "";
  alvo.textContent = texto;
  alvo.classList.toggle("erro", erro);
  if (texto) alvo.scrollIntoView({ block: "nearest" });
}

function mostrar(secao) {
  ["entrar", "lista", "cadastro"].forEach((id) => ($(id).hidden = id !== secao));
  $("sair").hidden = secao !== "lista";
  $("tentar").hidden = true;
}

// enquanto grava, nada mais responde: dois toques não disparam duas gravações, e cancelar não deixa a gravação solta
function ocupado(sim) {
  document.querySelectorAll(".painel button, .painel input, .painel select, .painel textarea").forEach((campo) => (campo.disabled = sim));
  $("salvar").textContent = sim ? "Publicando…" : "Salvar e publicar";
}

async function pedir(rota, { metodo = "GET", corpo } = {}) {
  const resposta = await fetch(`/painel-api${rota}`, { method: metodo, cache: "no-store", body: corpo && JSON.stringify(corpo) });
  if (!resposta.ok) throw Object.assign(new Error(`resposta ${resposta.status}`), { status: resposta.status });
  return resposta.json();
}

const github = (caminho, opcoes) => pedir(`/github${caminho}`, opcoes);

// o acesso fica num cookie que o JavaScript não lê; aqui guarda só o nome, para pedir a senha da pessoa certa quando vencer
async function autenticar(senha) {
  const pessoa = $("pessoa").value;
  await pedir("/entrar", { metodo: "POST", corpo: { pessoa, senha } }).catch((erro) => Promise.reject(Object.assign(erro, { login: true })));
  localStorage.setItem("painel-pessoa", pessoa);
}

function explicar(erro) {
  if (erro.foto) return `Não consegui abrir a foto ${erro.foto}. Tire outra ou escolha uma foto em JPG.`;
  if (erro.status === 401) return erro.login ? "Nome ou senha não confere." : "Seu acesso venceu. Entre de novo com a sua senha.";
  if (erro.status === 403 || erro.status === 404) return "A chave do GitHub guardada na Cloudflare não tem permissão para gravar.";
  if (erro.status === 502) return "A chave do GitHub guardada na Cloudflare não vale mais. Cadastre uma nova lá.";
  if (erro.status === 503) return "O login ainda não está configurado na Cloudflare: falta a chave ou uma das senhas.";
  // TypeError é o que o fetch lança quando não alcança o servidor
  if (erro instanceof TypeError) return "Sem conexão. Confira a internet e tente de novo.";
  return `Não deu certo (${erro.message}). Tente de novo.`;
}

async function lerLista(versao) {
  const { content } = await github(`/contents/${ARQUIVO}?ref=${versao}`);
  const bytes = Uint8Array.from(atob(content.replace(/\s/g, "")), (letra) => letra.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// um commit só com as fotos e a lista: o site nunca fica com aparelho sem foto ou foto sem aparelho
async function gravar(mensagem, mudar, novas = [], apagar = []) {
  const blobsFotos = await Promise.all(
    novas.map(async ({ caminho, base64 }) => {
      const { sha } = await github("/git/blobs", { metodo: "POST", corpo: { content: base64, encoding: "base64" } });
      return { path: PASTA + caminho, mode: "100644", type: "blob", sha };
    })
  );
  for (let tentativa = 1; ; tentativa++) {
    const topo = (await github(`/git/ref/heads/${RAMO}`)).object.sha;
    const lista = mudar(await lerLista(topo));
    const blobLista = await github("/git/blobs", { metodo: "POST", corpo: { content: `${JSON.stringify(lista, null, 2)}\n`, encoding: "utf-8" } });
    const { tree } = await github(`/git/commits/${topo}`);
    const arvore = await github("/git/trees", {
      metodo: "POST",
      corpo: {
        base_tree: tree.sha,
        tree: [
          ...blobsFotos,
          { path: ARQUIVO, mode: "100644", type: "blob", sha: blobLista.sha },
          ...apagar.map((caminho) => ({ path: PASTA + caminho, mode: "100644", type: "blob", sha: null })),
        ],
      },
    });
    const commit = await github("/git/commits", { metodo: "POST", corpo: { message: mensagem, tree: arvore.sha, parents: [topo], author: AUTOR } });
    try {
      await github(`/git/refs/heads/${RAMO}`, { metodo: "PATCH", corpo: { sha: commit.sha } });
      return lista;
    } catch (erro) {
      // 422: o repositório mudou no meio do caminho; refaz sobre a versão nova, sem perder o que foi digitado
      if (erro.status !== 422 || tentativa === 3) throw erro;
    }
  }
}

// foto que o navegador não abre (HEIC no computador, arquivo corrompido) vira recado próprio, não "sem conexão"
async function reduzir(arquivo, numero) {
  const erroFoto = Object.assign(new Error("foto ilegível"), { foto: numero });
  const imagem = await createImageBitmap(arquivo).catch(() => Promise.reject(erroFoto));
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = Object.assign(document.createElement("canvas"), { width: Math.round(imagem.width * escala), height: Math.round(imagem.height * escala) });
  tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise((pronto, falha) => tela.toBlob((blob) => (blob ? pronto(blob) : falha(erroFoto)), "image/jpeg", 0.82));
}

function paraBase64(blob) {
  return new Promise((pronto, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => pronto(leitor.result.split(",")[1]);
    leitor.onerror = () => falha(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

const simplificar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const urlFoto = (caminho) => (caminho.startsWith(PASTA_FOTOS) ? BRUTO + caminho : caminho);

function criarBotao(texto, classe, rotulo, acao) {
  const botao = document.createElement("button");
  Object.assign(botao, { type: "button", className: `botao ${classe}`, textContent: texto });
  if (rotulo) botao.setAttribute("aria-label", rotulo);
  if (acao) botao.addEventListener("click", acao);
  return botao;
}

// ação sem volta pede um segundo toque no mesmo botão, sem janela de confirmação; sem o segundo toque, volta sozinho
function pedirConfirmacao(botao, texto, rotulo, acao) {
  const original = { texto: botao.textContent, rotulo: botao.getAttribute("aria-label") };
  let espera;
  const voltar = () => {
    clearTimeout(espera);
    botao.classList.remove("perigo");
    botao.textContent = original.texto;
    if (original.rotulo) botao.setAttribute("aria-label", original.rotulo);
    else botao.removeAttribute("aria-label");
  };
  botao.addEventListener("click", () => {
    if (!botao.classList.contains("perigo")) {
      botao.classList.add("perigo");
      botao.textContent = texto;
      botao.setAttribute("aria-label", rotulo);
      espera = setTimeout(voltar, 4000);
      return;
    }
    voltar();
    acao();
  });
}

function itemDaLista(aparelho) {
  const item = document.createElement("li");
  const foto = aparelho.fotos?.[0];
  const imagem = document.createElement(foto ? "img" : "span");
  if (foto) Object.assign(imagem, { src: urlFoto(foto), alt: "", width: 400, height: 400 });
  else Object.assign(imagem, { className: "sem-foto", textContent: "Sem foto" });
  const nome = document.createElement("strong");
  nome.textContent = aparelho.nome;
  const condicao = document.createElement("span");
  condicao.className = `condicao ${aparelho.condicao}`;
  condicao.textContent = `${aparelho.condicao[0].toUpperCase()}${aparelho.condicao.slice(1)}`;
  const resumo = document.createElement("span");
  resumo.className = "resumo";
  const quantas = aparelho.fotos?.length ?? 0;
  resumo.textContent = [
    quantas > 1 ? `${quantas} fotos` : quantas && "1 foto", // sem foto, o quadrado já diz
    aparelho.bateria && `Bateria ${aparelho.bateria}%`,
  ].filter(Boolean).join(" · ");
  const acoes = document.createElement("div");
  acoes.className = "acoes-item";
  const remover = criarBotao("Remover", "vazado", `Remover ${aparelho.nome}`);
  pedirConfirmacao(remover, "Confirmar remoção", `Confirmar remoção do ${aparelho.nome}`, () => removerAparelho(aparelho));
  acoes.append(criarBotao("Editar", "vazado", `Editar ${aparelho.nome}`, () => abrirCadastro(aparelho)), remover);
  item.append(imagem, nome, condicao, resumo, acoes);
  return item;
}

function desenharLista() {
  const vazio = document.createElement("li");
  Object.assign(vazio, { className: "vazio", textContent: "Nenhum aparelho cadastrado." });
  $("quantos").textContent = aparelhos.length ? `(${aparelhos.length})` : "";
  $("aparelhos").replaceChildren(...(aparelhos.length ? aparelhos.map(itemDaLista) : [vazio]));
}

// a primeira foto é a capa do cartão no site
function desenharFotos() {
  $("fotos").replaceChildren(
    ...fotos.map((foto, indice) => {
      const item = document.createElement("li");
      const imagem = Object.assign(document.createElement("img"), { src: foto.url ?? urlFoto(foto.caminho), alt: `Foto ${indice + 1}` });
      const capa = document.createElement("span");
      Object.assign(capa, { className: "capa", textContent: "Capa" });
      item.append(
        imagem,
        indice === 0
          ? capa
          : criarBotao("Usar como capa", "", `Usar a foto ${indice + 1} como capa`, () => {
              fotos.unshift(...fotos.splice(indice, 1));
              desenharFotos();
            }),
        criarBotao("Remover foto", "", `Remover a foto ${indice + 1}`, () => {
          if (foto.url) URL.revokeObjectURL(foto.url);
          fotos.splice(indice, 1);
          desenharFotos();
        })
      );
      return item;
    })
  );
  $("escolher-fotos").hidden = fotos.length >= MAX_FOTOS;
  desenharPrevia();
}

function desenharPrevia() {
  const condicao = document.querySelector('input[name="condicao"]:checked')?.value;
  const cartao = criarCartaoSeminovo({
    nome: $("nome").value.trim() || "Modelo",
    condicao,
    fotos: fotos.map((foto) => foto.url ?? urlFoto(foto.caminho)),
    bateria: Number($("bateria").value) || undefined,
    descricao: $("descricao").value.trim(),
  });
  // o link é só imagem: na prévia ele não leva a lugar nenhum
  const link = document.createElement("span");
  Object.assign(link, { className: "link-zap", textContent: "Perguntar" });
  cartao.append(link);
  $("previa").replaceChildren(cartao);
}

function limparFotos() {
  fotos.forEach((foto) => foto.url && URL.revokeObjectURL(foto.url));
  fotos = [];
}

function abrirCadastro(aparelho = null) {
  editando = aparelho;
  $("form-aparelho").reset();
  $("titulo-cadastro").textContent = aparelho ? `Editar ${aparelho.nome}` : "Cadastrar aparelho";
  if (aparelho) {
    $("marca").value = aparelho.marca;
    $("nome").value = aparelho.nome;
    document.querySelector(`input[name="condicao"][value="${aparelho.condicao}"]`).checked = true;
    $("bateria").value = aparelho.bateria ?? "";
    $("descricao").value = aparelho.descricao ?? "";
  }
  $("campo-senha-de-novo").hidden = true;
  limparFotos();
  fotos = (aparelho?.fotos ?? []).map((caminho) => ({ caminho }));
  mostrar("cadastro");
  desenharFotos();
  avisar("");
  $("marca").focus();
}

async function removerAparelho(aparelho) {
  ocupado(true);
  avisar(`Removendo ${aparelho.nome}…`);
  try {
    const apagar = (aparelho.fotos ?? []).filter((caminho) => caminho.startsWith(PASTA_FOTOS));
    aparelhos = await gravar(`Painel: remove ${aparelho.nome}`, (lista) => lista.filter((item) => item.id !== aparelho.id), [], apagar);
    desenharLista();
    avisar(`${aparelho.nome} removido. Sai do site em 1 a 2 minutos.`);
  } catch (erro) {
    if (erro.status === 401) mostrar("entrar");
    avisar(explicar(erro), true);
  } finally {
    ocupado(false);
  }
}

async function carregar() {
  $("tentar").hidden = true;
  avisar("Carregando…");
  try {
    const repositorio = await github("");
    if (!repositorio.permissions?.push) throw Object.assign(new Error("sem permissão"), { status: 403 });
    aparelhos = await lerLista(RAMO);
    desenharLista();
    mostrar("lista");
    avisar("");
  } catch (erro) {
    // sem login ainda não é erro: a tela de entrada já diz o que fazer
    if (erro.status === 401) {
      mostrar("entrar");
      avisar("");
      return;
    }
    // o acesso continua valendo: dá para tentar de novo ou sair, em vez de tela em branco
    mostrar(null);
    $("tentar").hidden = false;
    $("sair").hidden = false;
    avisar(explicar(erro), true);
  }
}

$("form-entrar").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  ocupado(true);
  avisar("Entrando…");
  try {
    await autenticar($("senha").value);
    $("senha").value = "";
    await carregar();
    if (!$("entrar").hidden) avisar("O navegador não guardou o acesso. Libere os cookies deste site e entre de novo.", true);
  } catch (erro) {
    avisar(explicar(erro), true);
  } finally {
    ocupado(false);
  }
});

$("mostrar-senha").addEventListener("change", (evento) => ($("senha").type = evento.target.checked ? "text" : "password"));

$("tentar").addEventListener("click", carregar);

pedirConfirmacao($("sair"), "Confirmar saída", "Confirmar saída: a senha vai ser pedida de novo neste aparelho", async () => {
  try {
    await pedir("/sair", { metodo: "POST" });
    mostrar("entrar");
    avisar("Você saiu deste aparelho.");
  } catch (erro) {
    avisar(explicar(erro), true);
  }
});

$("novo").addEventListener("click", () => abrirCadastro());

$("cancelar").addEventListener("click", () => {
  limparFotos();
  mostrar("lista");
  avisar("");
});

$("form-aparelho").addEventListener("input", desenharPrevia);

$("arquivo-fotos").addEventListener("change", (evento) => {
  const escolhidas = [...evento.target.files];
  const cabem = MAX_FOTOS - fotos.length;
  fotos.push(...escolhidas.slice(0, cabem).map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) })));
  evento.target.value = "";
  desenharFotos();
  avisar(escolhidas.length > cabem ? `Cabem só ${MAX_FOTOS} fotos; ${escolhidas.length - cabem === 1 ? "1 ficou" : `${escolhidas.length - cabem} ficaram`} de fora.` : "");
});

$("form-aparelho").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!fotos.length) {
    avisar("Adicione pelo menos 1 foto.", true);
    return;
  }
  // acesso vencido no meio do cadastro: a senha entra aqui mesmo, sem perder o que foi preenchido
  const pedindoSenha = !$("campo-senha-de-novo").hidden;
  if (pedindoSenha && !$("senha-de-novo").value) {
    avisar("Digite sua senha no campo acima para publicar.", true);
    $("senha-de-novo").focus();
    return;
  }
  const nome = $("nome").value.trim();
  const carimbo = Date.now().toString(36); // nome novo a cada envio: o navegador não mostra a foto antiga guardada
  const id = editando?.id ?? `${simplificar(nome)}-${carimbo}`;
  ocupado(true);
  avisar("Preparando as fotos…");
  try {
    if (pedindoSenha) {
      await autenticar($("senha-de-novo").value);
      $("senha-de-novo").value = "";
      $("campo-senha-de-novo").hidden = true;
    }
    const caminhos = [];
    const novas = [];
    for (const [indice, foto] of fotos.entries()) {
      const caminho = foto.caminho ?? `${PASTA_FOTOS}${id}${editando ? `-${carimbo}` : ""}-${indice + 1}.jpg`;
      if (!foto.caminho) novas.push({ caminho, base64: await paraBase64(await reduzir(foto.arquivo, indice + 1)) });
      caminhos.push(caminho);
    }
    const aparelho = { ...editando, id, marca: $("marca").value.trim(), nome, condicao: document.querySelector('input[name="condicao"]:checked').value, fotos: caminhos };
    const bateria = Number($("bateria").value);
    const descricao = $("descricao").value.trim();
    if (bateria) aparelho.bateria = bateria;
    else delete aparelho.bateria;
    if (descricao) aparelho.descricao = descricao;
    else delete aparelho.descricao;
    // só fotos reais do painel: o aviso de imagem ilustrativa sai
    if (caminhos.every((caminho) => caminho.startsWith(PASTA_FOTOS))) delete aparelho.ilustrativa;
    const apagar = (editando?.fotos ?? []).filter((caminho) => !caminhos.includes(caminho) && caminho.startsWith(PASTA_FOTOS));
    const mudar = (lista) => (editando ? lista.map((item) => (item.id === id ? aparelho : item)) : [aparelho, ...lista]);
    avisar("Publicando…");
    aparelhos = await gravar(`Painel: ${editando ? "atualiza" : "cadastra"} ${nome}`, mudar, novas, apagar);
    limparFotos();
    desenharLista();
    mostrar("lista");
    avisar(`${nome} salvo. Aparece no site em 1 a 2 minutos.`);
  } catch (erro) {
    if (erro.status === 401 && !erro.login) {
      $("campo-senha-de-novo").hidden = false;
      avisar("Seu acesso venceu. Digite sua senha no campo acima e toque em Salvar e publicar de novo. O que você preencheu continua aqui.", true);
    } else avisar(explicar(erro), true);
  } finally {
    ocupado(false);
  }
});

localStorage.removeItem("chave-github"); // sobra da versão antiga, que guardava a chave no aparelho
$("pessoa").value = localStorage.getItem("painel-pessoa") ?? "";
carregar();
