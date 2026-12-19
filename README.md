# Arena LAN

FPS tático original para jogar em rede local (LAN) pelo navegador — ou como um único `ArenaLAN.exe` no Windows.

- **Modos:** Mata-mata em equipe, Corrida Armada, Dominação, Todos contra todos e Confirmação (em rotação, com votação).
- **Mapas:** Cais da Garoupa, Feira do Caju e Laje das Pipas (pequeno, para 4 a 8 jogadores).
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
npm install
npm start            # servidor em http://localhost:3000
```

Argumentos opcionais: `node server.js <porta> <bots> <facil|normal|dificil> --modo=gg --mapa=vila --tempo=300 --tick=30`.
Modos: `tdm`, `gg` (Corrida Armada), `dom`, `ffa` e `kc`. A dificuldade também aceita `--dificuldade=facil`.
Configuração completa e controles em [LEIA-ME.txt](LEIA-ME.txt).

## Gerar o executável

```bash
npm run build        # gera dist/ArenaLAN.exe (Node Single Executable Application)
```

Todo arquivo de `public/` é embutido automaticamente.

## Testes

```bash
npm test             # sobe servidores de verdade em portas livres e joga com clientes simulados
```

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

Código original. Assets de terceiros em domínio público (CC0): Quaternius (soldado, animações e armas) e Poly Haven (texturas).
Bibliotecas: three.js (MIT). Detalhes em [CREDITOS.txt](CREDITOS.txt).
