// node --test testes/painel-api.test.mjs (GitHub e senhas falsos: nada sai do computador)
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/painel-api/[[caminho]].js";

const SITE = "https://exemplo.test";
const env = { CHAVE_GITHUB: "chave-falsa", SENHA_WILLIAM: "w".repeat(24), SENHA_HENRIQUE: "h".repeat(24) };
let enviados = [];
let statusGithub = 200;
globalThis.fetch = async (url, opcoes) => {
  enviados.push({ url, ...opcoes });
  return new Response('{"veio":"do github"}', { status: statusGithub });
};

function pedir(rota, { metodo = "GET", corpo, cookie, origem = SITE, segredos = env } = {}) {
  const headers = { Origin: origem };
  if (cookie) headers.Cookie = `outro=1; ${cookie}`;
  const request = new Request(`${SITE}/painel-api${rota}`, { method: metodo, headers, body: corpo && JSON.stringify(corpo) });
  return onRequest({ request, env: segredos });
}
const entrar = (pessoa, senha, extra) => pedir("/entrar", { metodo: "POST", corpo: { pessoa, senha }, ...extra });
const cookieDe = async (pessoa, senha) => (await entrar(pessoa, senha)).headers.get("Set-Cookie").split(";")[0];

test.beforeEach(() => {
  enviados = [];
  statusGithub = 200;
});

test("senha certa entra, com cookie protegido", async () => {
  const resposta = await entrar("henrique", env.SENHA_HENRIQUE);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict/);
});

test("senha errada, de outra pessoa, vazia ou nome desconhecido não entra", async () => {
  const tentativas = [["william", "errada"], ["william", env.SENHA_HENRIQUE], ["william", ""], ["william", undefined], ["constructor", "x"], [undefined, undefined]];
  for (const [pessoa, senha] of tentativas) {
    assert.equal((await entrar(pessoa, senha)).status, 401);
  }
});

test("sem login, vencido ou adulterado não chega ao GitHub", async () => {
  const cookie = await cookieDe("william", env.SENHA_WILLIAM);
  const validade = cookie.split(".")[1];
  const ruins = [undefined, "painel-sessao=", cookie.replace("william", "henrique"), cookie.replace(validade, String(Number(validade) + 1)), `painel-sessao=william.${validade}`];
  for (const ruim of ruins) assert.equal((await pedir("/github", { cookie: ruim })).status, 401);
  const agora = Date.now;
  Date.now = () => agora() + 31 * 86400000;
  try {
    assert.equal((await pedir("/github", { cookie })).status, 401);
  } finally {
    Date.now = agora;
  }
  assert.equal(enviados.length, 0);
});

test("trocar a senha derruba só os acessos daquela pessoa", async () => {
  const william = await cookieDe("william", env.SENHA_WILLIAM);
  const henrique = await cookieDe("henrique", env.SENHA_HENRIQUE);
  const segredos = { ...env, SENHA_HENRIQUE: "n".repeat(24) };
  assert.equal((await pedir("/github", { cookie: henrique, segredos })).status, 401);
  assert.equal((await pedir("/github", { cookie: william, segredos })).status, 200);
});

test("repassa só as operações do painel, com a chave", async () => {
  const cookie = await cookieDe("william", env.SENHA_WILLIAM);
  const arquivo = await pedir("/github/contents/site/seminovos.json?ref=main", { cookie });
  assert.deepEqual(await arquivo.json(), { veio: "do github" });
  assert.equal(enviados[0].url, "https://api.github.com/repos/willghost99/gordocell/contents/site/seminovos.json?ref=main");
  assert.equal(enviados[0].headers.Authorization, "Bearer chave-falsa");
  await pedir("/github/git/blobs", { metodo: "POST", corpo: { content: "x" }, cookie });
  assert.equal(enviados[1].body, '{"content":"x"}');
  const proibidas = [["DELETE", ""], ["GET", "/contents/outro.json"], ["PATCH", "/git/refs/heads/outro"], ["GET", "/../outro-repositorio"], ["POST", "/hooks"]];
  for (const [metodo, caminho] of proibidas) {
    assert.ok([403, 404].includes((await pedir(`/github${caminho}`, { metodo, cookie })).status));
  }
  assert.equal(enviados.length, 2);
});

test("recusa gravação vinda de outro site", async () => {
  const cookie = await cookieDe("william", env.SENHA_WILLIAM);
  assert.equal((await pedir("/github/git/blobs", { metodo: "POST", corpo: {}, cookie, origem: "https://outro.test" })).status, 403);
  assert.equal(enviados.length, 0);
});

test("chave recusada pelo GitHub vira 502, não login vencido", async () => {
  const cookie = await cookieDe("william", env.SENHA_WILLIAM);
  statusGithub = 401;
  assert.equal((await pedir("/github", { cookie })).status, 502);
});

test("segredo faltando ou senha curta fecha o painel", async () => {
  assert.equal((await entrar("william", env.SENHA_WILLIAM, { segredos: {} })).status, 503);
  assert.equal((await entrar("william", "curta", { segredos: { ...env, SENHA_WILLIAM: "curta" } })).status, 503);
});

test("sair apaga o cookie", async () => {
  const resposta = await pedir("/sair", { metodo: "POST" });
  assert.match(resposta.headers.get("Set-Cookie"), /^painel-sessao=; .*Max-Age=0/);
});
