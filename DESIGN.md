# GordoCell · direção de design

Atualizado em 08/12/2026. Versão atual em `rascunho/`.

## Frase de direção
Loja de celular clara e sem surpresa: uma história contínua, em que um aparelho acompanha a rolagem e mostra o pedido, o leva e traz e a vitrine.

## O que só a GordoCell teria
- **Aparelho que acompanha a rolagem:** a tela dele muda a cada etapa e monta a mensagem do WhatsApp.
- **Leva e traz em São Paulo:** contado como caminho (busca, orçamento, entrega), ligado por uma linha que avança.

## Cores (vindas do protótipo)
| Nome | Cor | Uso |
|---|---|---|
| Gelo | `#F5F6F2` | fundo |
| Menta | `#DCEDE3` | passagem suave do fundo |
| Tinta | `#1D232B` | texto, botões e aparelho |
| Azul | `#3157E0` | marca, destaque do título, linha, links |
| Coral | `#EE7048` | somente o ponto da marca |
| Verde zap | `#25C562` | somente o que abre o WhatsApp: botão cheio, borda dos botões de pergunta e sublinhado dos links (`.link-zap`) |

## Logo
Cabeça do personagem no círculo azul (opção B, 26/12/2026) ao lado de "gordocell.", em `rascunho/logo.png`. Na aba do navegador (`rascunho/favicon.svg`) e nos ícones do painel, a versão simplificada (opção C, 29/12/2026). Para redes sociais, a detalhada em `desenhos/logo/redes-sociais.png`. Recorte original em `desenhos/logo/cabeca.png`.

## Fontes
- **Bricolage Grotesque:** títulos e marca.
- **DM Sans:** texto.

Hospedadas no site, em `rascunho/fontes/` (LGPD): um arquivo variável por família, só com caracteres latinos.

## Layout
Um fundo só, do topo ao rodapé, sem blocos de cor. Menu preso no topo, marcando a seção atual. Acima de 64rem (computador e tablet deitado), duas colunas: história à esquerda, aparelho preso à direita. O aparelho é **espelho visual** (`aria-hidden`): tudo que ele mostra também existe na coluna de texto, inclusive o botão de enviar. Até 64rem (celular e tablet em pé), uma coluna: o aparelho grande some e volta **compacto** (moldura de celular) em volta da mensagem e do botão do conserto. A foto da abertura fica sem moldura (deitada, a moldura de celular parecia tablet). Nessa faixa, uma barra verde fixa "Falar no WhatsApp" aparece fora da abertura e do conserto. Seminovos têm miniatura de 4,5rem ("Foto em breve" quando não há foto); o aparelho mostra a ficha (nome e condição), não repete a foto.

## Ordem da página
Abertura (comprar ou consertar), conserto, busca, orçamento, entrega (passos numerados no título), loja (novos por marca com o iPhone em destaque e um cartão "Procurando seminovo ou recondicionado?" que leva a `seminovos.html`), garantia (com perguntas que abrem o WhatsApp), dúvidas, contato (seg. a sáb., 9h às 18h, resposta em 10 a 15 min). Privacidade em página separada.

`seminovos.html`: uma coluna, sem o aparelho desenhado. Filtro (Todos, Seminovos, Recondicionados), busca, vitrine com miniatura e "3 meses de garantia" em cada item, e perguntas rápidas com rótulo visível do aparelho apontado. O termo do site é "seminovo", nunca "usado". A página de seminovos não tem a barra verde fixa: cada aparelho já tem o próprio "Perguntar".

No desktop o texto encosta à esquerda (`--margem`), numa coluna de até 40rem, e o aparelho de 20rem vem logo depois, a 3–6rem; a sobra fica à direita, não entre os dois. No conserto, o aparelho mostra como etiquetas escuras o modelo e os problemas marcados. Seminovos: lista no celular; a partir de 48rem, grade de cartões brancos com foto 4:3, como os cartões de novos.

Abertura: três provas com visto azul desenhado em CSS sob o subtítulo (leva e traz, 3 meses de garantia, resposta em 10 a 15 min). No desktop, a primeira cena do aparelho é uma conversa curta de exemplo, não foto. Links dos cartões de novos em tinta, com o sublinhado verde de "abre no WhatsApp". Hover só com mouse (`@media (hover: hover)`).

## Tokens além das cores
`--moldura` (degradê metálico do aparelho) e `--tela` (`#EEF1EE`, fundo da tela do aparelho). Seleção de texto, cursor e sublinhado seguem o azul.

## Movimento
Troca de tela do aparelho e linha que avança com a rolagem. Hover com troca de cor em 0,2 s. Barra do WhatsApp sobe em 0,3 s. Desligado com `prefers-reduced-motion`.

## Proibido também (impeccable)
Rótulo pequeno acima do título (kicker/eyebrow).

## Proibido
Laranja da Trocafone, blocos de cor que quebrem a continuidade, fundo escuro, fundo fotográfico ou amarelo, banner de promoção, três cartões iguais em fileira, degradê roxo-azul, emojis, logos de fabricantes como elemento de marca, parecer assistência autorizada, mascote fora da logo, avaliações e estrelas inventadas.

## Regras de conteúdo
- Sem carrinho, pagamento, login ou banco de dados. Todo pedido vira mensagem pronta no WhatsApp.
- Preço: "Consulte valor".
- Fotos de banco público, com a origem registrada num `.md` ao lado e o aviso "Imagem ilustrativa".
- Condição, bateria e garantia não são inventadas.
- Conversas de exemplo são marcadas como exemplo.

## Histórico (07/12/2026)
1. Desenhos A e B (`desenhos/`): "muita cara de desenho".
2. Foto de São Paulo à noite no fundo: não agradou.
3. Imagem fotorrealista gerada: não agradou.
4. Fundo amarelo: "bem feio"; blocos separados pareciam slides.
5. Página contínua escura: continuidade aprovada, cores escuras demais.
6. **Página contínua clara com a identidade do protótipo:** guardada.

## Referências
- Protótipo da GordoCell (link no `CLAUDE.md`).
- `C:\Dev\bodega-do-gordao\pesquisas\referencias\resumo.md`.
- A C Barbearia, Tá no Ar e Trocafone, vistos em 07/12/2026.
