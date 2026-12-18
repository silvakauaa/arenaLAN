# Arena LAN

FPS tático original para jogar em rede local (LAN) pelo navegador — ou como um único `ArenaLAN.exe` no Windows.

- **Visual:** low-poly estilizado, com a direção de arte em [ARTE.md](ARTE.md).
- **Lobby 3D:** grupo de até 3 amigos da rede, código da sala, inventário, loja com moedas do jogo (sem dinheiro real) e perfil.
- **Modos:** Mata-mata em equipe, Todos contra todos, Dominação, Confirmação e Personalizado (tempo, limite, bots e armas).
- **Mapas:** Vila Industrial e Arena.
- **Armas:** fuzil, SMG, escopeta, DMR, sniper e pistola, granadas de fragmentação e fumaça; recuo com padrão, mira, recarga animada.
- **Movimento:** correr, corrida tática, agachar, deslizar, deitar, escalar bordas e inclinar.
- **Progressão:** classes, vantagens, sequências de abates (radar, morteiro, drone), níveis, skins e camuflagens.
- **Bots** com navegação, cobertura, flanco e granadas; 3 dificuldades.
- **Servidor autoritativo** com compensação de latência; descoberta automática de salas na rede.

## Jogar

**Windows (mais fácil):** gere o executável (abaixo) e dê dois cliques em `dist/ArenaLAN.exe`. Os amigos na mesma rede só abrem
no Chrome/Edge o endereço "Amigos na LAN" que aparece na janela do servidor.

**Pelo código:**

```bash
npm install
npm start            # servidor em http://localhost:3000
```

Argumentos opcionais: `node server.js <porta> <bots> <facil|normal|dificil> --modo=tdm --mapa=vila --tick=30`.
Configuração completa e controles em [LEIA-ME.txt](LEIA-ME.txt).

## Gerar o executável

```bash
npm run build        # gera dist/ArenaLAN.exe (Node Single Executable Application)
```

Todo arquivo de `public/` é embutido automaticamente.

## Estrutura

| Pasta/arquivo | Conteúdo |
|---|---|
| `server.js` | servidor HTTP + WebSocket, partida, bots, lag compensation |
| `server/` | lobby, grupos e código da sala |
| `public/shared/` | mapa, física, armas e filtro de nomes compartilhados entre servidor e cliente |
| `public/js/` | cliente Three.js (render, rig/animação, armas, HUD, áudio, rede) |
| `public/js/lobby/`, `public/js/ui/` | lobby 3D, grupo e páginas do menu |
| `public/assets/` | modelos CC0 |
| `build-exe.js` | empacotamento do `.exe` |

## Créditos e licenças

Código original. Assets de terceiros em domínio público (CC0): Quaternius (soldado, animações e armas).
Bibliotecas: three.js (MIT). Detalhes em [CREDITOS.txt](CREDITOS.txt).
