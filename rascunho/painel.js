/* painel de cadastro de seminovos: grava seminovos.json e as fotos direto no repositório, pela API do GitHub;
   o GitHub Pages publica sozinho em 1 a 2 minutos */
const REPOSITORIO = "willghost99/gordocell";
const RAMO = "main";
const PASTA = "rascunho/";
const ARQUIVO = `${PASTA}seminovos.json`;
const PASTA_FOTOS = "fotos/seminovos/"; // relativa a PASTA; o painel só apaga fotos daqui, nunca as do resto do site
const AUTOR = { name: "willghost99", email: "207806040+willghost99@users.noreply.github.com" }; // noreply: o e-mail pessoal fica fora do histórico público
const API = `https://api.github.com/repos/${REPOSITORIO}`;
const BRUTO = `https://raw.githubusercontent.com/${REPOSITORIO}/${RAMO}/${PASTA}`; // foto recém-enviada aparece aqui antes do Pages publicar
const LADO_MAXIMO = 1000; // foto de câmera (uns 4 MB) cai para uns 150 KB
const MAX_FOTOS = 3;

const $ = (id) => document.getElementById(id);
let chave = localStorage.getItem("chave-github");
let aparelhos = [];
let editando = null;
let fotos = []; // { caminho } já publicada, ou { arquivo, url } escolhida agora

function avisar(texto, erro = false) {
  $("aviso").textContent = texto;
  $("aviso").classList.toggle("erro", erro);
}

function mostrar(secao) {
  ["entrar", "lista", "cadastro"].forEach((id) => ($(id).hidden = id !== secao));
  $("sair").hidden = secao === "entrar";
}

function sair() {
  chave = null;
  localStorage.removeItem("chave-github");
  mostrar("entrar");
}

async function github(caminho, { metodo = "GET", corpo } = {}) {
  const resposta = await fetch(`${API}${caminho}`, {
    method: metodo,
    cache: "no-store",
    headers: { Authorization: `Bearer ${chave}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: corpo && JSON.stringify(corpo),
  });
  if (!resposta.ok) throw Object.assign(new Error(`GitHub respondeu ${resposta.status}`), { status: resposta.status });
  return resposta.json();
}

function explicar(erro) {
  if (erro.status === 401) {
    sair();
    return "A chave não vale mais. Entre de novo com uma chave nova.";
  }
  if (erro.status === 403 || erro.status === 404) return "A chave não tem permissão para gravar no repositório.";
  if (!erro.status) return "Sem conexão com o GitHub. Confira a internet e tente de novo.";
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

async function reduzir(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = Object.assign(document.createElement("canvas"), { width: Math.round(imagem.width * escala), height: Math.round(imagem.height * escala) });
  tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.82));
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
  botao.setAttribute("aria-label", rotulo);
  botao.addEventListener("click", acao);
  return botao;
}

function itemDaLista(aparelho) {
  const item = document.createElement("li");
  const foto = aparelho.fotos?.[0];
  const imagem = document.createElement(foto ? "img" : "span");
  if (foto) Object.assign(imagem, { src: urlFoto(foto), alt: "", width: 64, height: 64 });
  else imagem.className = "sem-foto";
  const nome = document.createElement("strong");
  nome.textContent = aparelho.nome;
  const acoes = document.createElement("div");
  acoes.className = "acoes-item";
  // remover pede um segundo toque no mesmo botão, sem janela de confirmação
  const remover = criarBotao("Remover", "vazado", `Remover ${aparelho.nome}`, () => {
    if (!remover.classList.contains("perigo")) {
      remover.classList.add("perigo");
      remover.textContent = "Confirmar remoção";
      remover.setAttribute("aria-label", `Confirmar remoção do ${aparelho.nome}`);
      return;
    }
    removerAparelho(aparelho);
  });
  acoes.append(criarBotao("Editar", "vazado", `Editar ${aparelho.nome}`, () => abrirCadastro(aparelho)), remover);
  item.append(imagem, nome, acoes);
  return item;
}

function desenharLista() {
  const vazio = document.createElement("li");
  vazio.textContent = "Nenhum aparelho cadastrado.";
  $("aparelhos").replaceChildren(...(aparelhos.length ? aparelhos.map(itemDaLista) : [vazio]));
}

function desenharFotos() {
  $("fotos").replaceChildren(
    ...fotos.map((foto, indice) => {
      const item = document.createElement("li");
      const imagem = Object.assign(document.createElement("img"), { src: foto.url ?? urlFoto(foto.caminho), alt: `Foto ${indice + 1}` });
      item.append(
        imagem,
        criarBotao("Tirar", "", `Tirar a foto ${indice + 1}`, () => {
          if (foto.url) URL.revokeObjectURL(foto.url);
          fotos.splice(indice, 1);
          desenharFotos();
        })
      );
      return item;
    })
  );
  $("escolher-fotos").hidden = fotos.length >= MAX_FOTOS;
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
  limparFotos();
  fotos = (aparelho?.fotos ?? []).map((caminho) => ({ caminho }));
  desenharFotos();
  avisar("");
  mostrar("cadastro");
  $("marca").focus();
}

async function removerAparelho(aparelho) {
  avisar(`Removendo ${aparelho.nome}…`);
  try {
    const apagar = (aparelho.fotos ?? []).filter((caminho) => caminho.startsWith(PASTA_FOTOS));
    aparelhos = await gravar(`Painel: remove ${aparelho.nome}`, (lista) => lista.filter((item) => item.id !== aparelho.id), [], apagar);
    desenharLista();
    avisar(`${aparelho.nome} removido. Sai do site em 1 a 2 minutos.`);
  } catch (erro) {
    avisar(explicar(erro), true);
  }
}

async function carregar() {
  avisar("Carregando…");
  try {
    const repositorio = await github("");
    if (!repositorio.permissions?.push) throw Object.assign(new Error("sem permissão"), { status: 403 });
    aparelhos = await lerLista(RAMO);
    localStorage.setItem("chave-github", chave);
    desenharLista();
    mostrar("lista");
    avisar("");
  } catch (erro) {
    const texto = explicar(erro);
    if (erro.status) sair();
    avisar(texto, true);
  }
}

$("form-entrar").addEventListener("submit", (evento) => {
  evento.preventDefault();
  chave = $("chave").value.trim();
  $("chave").value = "";
  carregar();
});

$("sair").addEventListener("click", () => {
  sair();
  avisar("Você saiu deste aparelho. A chave foi apagada dele.");
});

$("novo").addEventListener("click", () => abrirCadastro());

$("cancelar").addEventListener("click", () => {
  limparFotos();
  mostrar("lista");
  avisar("");
});

$("arquivo-fotos").addEventListener("change", (evento) => {
  const escolhidas = [...evento.target.files];
  const cabem = MAX_FOTOS - fotos.length;
  fotos.push(...escolhidas.slice(0, cabem).map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) })));
  avisar(escolhidas.length > cabem ? `Cabem só ${MAX_FOTOS} fotos; ${escolhidas.length - cabem === 1 ? "1 ficou" : `${escolhidas.length - cabem} ficaram`} de fora.` : "");
  evento.target.value = "";
  desenharFotos();
});

$("form-aparelho").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!fotos.length) {
    avisar("Adicione pelo menos 1 foto.", true);
    return;
  }
  const nome = $("nome").value.trim();
  const carimbo = Date.now().toString(36); // nome novo a cada envio: o navegador não mostra a foto antiga guardada
  const id = editando?.id ?? `${simplificar(nome)}-${carimbo}`;
  $("salvar").disabled = true;
  avisar("Preparando as fotos…");
  try {
    const caminhos = [];
    const novas = [];
    for (const [indice, foto] of fotos.entries()) {
      const caminho = foto.caminho ?? `${PASTA_FOTOS}${id}${editando ? `-${carimbo}` : ""}-${indice + 1}.jpg`;
      if (!foto.caminho) novas.push({ caminho, base64: await paraBase64(await reduzir(foto.arquivo)) });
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
    avisar(explicar(erro), true);
  } finally {
    $("salvar").disabled = false;
  }
});

if (chave) carregar();
else mostrar("entrar");
