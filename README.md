# Arena LAN

FPS tático original para jogar em rede local (LAN) pelo navegador — ou como um único `ArenaLAN.exe` no Windows.

- **Modos:** Mata-mata em equipe, Corrida Armada, Dominação, Todos contra todos e Confirmação (em rotação, com votação).
- **Mapas:** Cais da Garoupa, Feira do Caju, Laje das Pipas, Pátio dos Contêineres e Ladeira do Pelô.
- **Pela internet:** um link temporário (Pinggy ou Cloudflare) que passa sozinho para conexão direta (WebRTC) quando dá, sem VPN nem porta no roteador.
- **Armas:** 11 com funções diferentes (8 primárias, 2 pistolas e faca), granadas de fragmentação e fumaça.
- **Acessórios:** mira, cano e carregador, cada um com uma vantagem e uma desvantagem.
- **Movimento:** correr, corrida tática, agachar, deslizar, deitar, escalar bordas e inclinar.
- **Progressão:** níveis, 3 missões por dia, maestria por arma, uniformes e pinturas liberados jogando.
- **Bots** que demoram para reagir, erram, corrigem a mira e buscam cobertura; 3 dificuldades.
- **Servidor autoritativo** com compensação de latência; descoberta automática de salas na rede.

## Jogar

**Windows (mais fácil):** gere o executável (abaixo) e dê dois cliques em `dist/ArenaLAN.exe`. Os amigos na mesma rede só abrem
no Chrome/Edge o endereço "Amigos na LAN" que aparece na janela do servidor.

**Pelo código:**

```bash
git clone https://github.com/silvakauaa/arenaLAN.git
cd arenaLAN
npm install
npm start            # servidor em http://localhost:3000
```

**Com amigos fora da sua rede:** no menu, clique em **Convidar ou entrar em uma sala** e em **Jogar pela internet**, e mande o link. O amigo abre
no navegador, sem instalar nada (na primeira vez, clica em "Enter site" no aviso do Pinggy). O link grátis dura 60 minutos. Se falhar, use **Convite por código**.

Argumentos opcionais: `node server.js <porta> <bots> <facil|normal|dificil> --modo=gg --mapa=vila --tempo=300 --tick=30`.
Modos: `tdm`, `gg` (Corrida Armada), `dom`, `ffa` e `kc`. A dificuldade também aceita `--dificuldade=facil`.
Configuração completa e controles em [LEIA-ME.txt](LEIA-ME.txt).

## Gerar o executável

```bash
npm run build        # gera dist/ArenaLAN.exe (Node Single Executable Application)
```

Todo arquivo de `public/` é embutido automaticamente.

Mexeu na geometria de um mapa? Rode `npm run luz` (uns 15 s): recalcula a luz que rebate nas paredes, guardada em `public/assets/luz`. O teste acusa se ficou velha.

Mexeu em material, luz ou efeito? Rode `npm run shaders` antes: regrava a lista que prepara os gráficos em paralelo na primeira visita.
Se a lista ficar velha nada quebra, só carrega mais devagar.

## Testes

```bash
npm test             # sobe servidores de verdade em portas livres e joga com clientes simulados
```

Os personagens são gerados por `node ferramentas/tropa.mjs [nome]` e as mãos por `node ferramentas/esculpe-mao.mjs` (antes: `npm i --no-save meshoptimizer`).

Precisa do Node 22 ou mais novo (usa o `WebSocket` nativo).

## Estrutura

| Pasta/arquivo | Conteúdo |
|---|---|
| `server.js` | servidor HTTP + WebSocket, partida, bots, lag compensation |
| `public/shared/` | mapa, física e armas compartilhados entre servidor e cliente |
| `public/js/` | cliente Three.js (render, rig/animação, armas, HUD, áudio, rede) |
| `public/fontes/` | letras da interface (licença OFL), para funcionar sem internet |
| `public/assets/` | modelos e texturas CC0 |
| `testes/` | testes de rede e regras (`node --test`) |
| `build-exe.js` | empacotamento do `.exe` |

## Créditos e licenças

Código original. Assets de terceiros em domínio público (CC0): Quaternius (esqueleto e animações), Kenney e as gravações listadas em CREDITOS.txt.
Bibliotecas: three.js (MIT). Detalhes em [CREDITOS.txt](CREDITOS.txt).
