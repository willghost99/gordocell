/* login do painel e ponte para o GitHub: a chave do GitHub fica só aqui, como segredo da Cloudflare.
   Segredos: CHAVE_GITHUB, SENHA_WILLIAM e SENHA_HENRIQUE */
const REPOSITORIO = "https://api.github.com/repos/willghost99/gordocell";
const BASE = "/painel-api";
const COOKIE = "painel-sessao";
const DIAS = 30;
const TAMANHO_MINIMO = 20; // sem limite de tentativas, quem segura a adivinhação é o tamanho da senha
const SEGREDOS = new Map([["william", "SENHA_WILLIAM"], ["henrique", "SENHA_HENRIQUE"]]);

// só o que o painel usa, só neste repositório
const PERMITIDOS = [
  /^GET $/,
  /^GET \/contents\/site\/seminovos\.json$/,
  /^GET \/git\/ref\/heads\/main$/,
  /^GET \/git\/commits\/[0-9a-f]{40}$/,
  /^POST \/git\/(blobs|trees|commits)$/,
  /^PATCH \/git\/refs\/heads\/main$/,
];

const HMAC = { name: "HMAC", hash: "SHA-256" };
const bytes = (texto) => new TextEncoder().encode(texto);
const importar = (senha) => crypto.subtle.importKey("raw", bytes(senha), HMAC, false, ["sign", "verify"]);

async function assinar(senha, texto) {
  const assinatura = new Uint8Array(await crypto.subtle.sign("HMAC", await importar(senha), bytes(texto)));
  return [...assinatura].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// verify compara em tempo constante: a demora da resposta não entrega pedaços da senha
async function confere(senha, texto, assinatura) {
  if (!/^[0-9a-f]{64}$/.test(assinatura)) return false;
  const recebida = Uint8Array.from(assinatura.match(/../g), (par) => parseInt(par, 16));
  return crypto.subtle.verify("HMAC", await importar(senha), recebida, bytes(texto));
}

function responder(status, erro, cookie) {
  const cabecalhos = { "Cache-Control": "no-store" };
  if (cookie) cabecalhos["Set-Cookie"] = cookie;
  return Response.json(erro ? { erro } : { ok: true }, { status, headers: cabecalhos });
}

const montarCookie = (valor, segundos) => `${COOKIE}=${valor}; Path=${BASE}; Max-Age=${segundos}; HttpOnly; Secure; SameSite=Strict`;

async function entrar(request, env) {
  const { pessoa, senha } = await request.json().catch(() => ({}));
  const correta = env[SEGREDOS.get(pessoa)];
  if (typeof senha !== "string" || !senha || !correta || !(await confere(correta, "entrar", await assinar(senha, "entrar")))) {
    return responder(401, "nome ou senha não confere");
  }
  // assinado com a senha da pessoa: trocar a senha derruba os acessos dela, e só os dela
  const sessao = `${pessoa}.${Date.now() + DIAS * 86400000}`;
  return responder(200, null, montarCookie(`${sessao}.${await assinar(correta, sessao)}`, DIAS * 86400));
}

async function logado(request, env) {
  const cookies = (request.headers.get("Cookie") ?? "").split(/;\s*/);
  const valor = cookies.find((cookie) => cookie.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
  const [pessoa, validade, assinatura = ""] = valor.split(".");
  const senha = env[SEGREDOS.get(pessoa)];
  return Boolean(senha) && Number(validade) > Date.now() && confere(senha, `${pessoa}.${validade}`, assinatura);
}

async function repassar(request, env, caminho, busca) {
  if (!PERMITIDOS.some((regra) => regra.test(`${request.method} ${caminho}`))) return responder(403, "operação não permitida");
  const resposta = await fetch(`${REPOSITORIO}${caminho}${busca}`, {
    method: request.method,
    headers: {
      Authorization: `Bearer ${env.CHAVE_GITHUB}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "painel-gordocell", // o GitHub recusa pedido sem User-Agent
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: request.method === "GET" ? undefined : await request.text(),
  });
  // 401 fica reservado para o login do painel; a chave recusada pelo GitHub vira 502
  if (resposta.status === 401) return responder(502, "o GitHub recusou a chave");
  return new Response(resposta.body, { status: resposta.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const rota = url.pathname.slice(BASE.length);
  // segredo faltando ou senha curta fecha o painel inteiro, em vez de abrir com proteção fraca
  const configurado = env.CHAVE_GITHUB && [...SEGREDOS.values()].every((nome) => (env[nome] ?? "").length >= TAMANHO_MINIMO);
  if (!configurado) return responder(503, "faltam segredos na Cloudflare, ou uma senha tem menos de 20 caracteres");
  if (request.method !== "GET" && request.headers.get("Origin") !== url.origin) return responder(403, "pedido de outro site");
  if (request.method === "POST" && rota === "/entrar") return entrar(request, env);
  if (request.method === "POST" && rota === "/sair") return responder(200, null, montarCookie("", 0));
  if (!(await logado(request, env))) return responder(401, "entre de novo");
  if (rota === "/github" || rota.startsWith("/github/")) return repassar(request, env, rota.slice("/github".length), url.search);
  return responder(404, "não existe");
}
