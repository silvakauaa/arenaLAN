# Arena LAN 2.0 — relatório de entrega

Data: 2026-12-18. Ambiente de teste: Windows 11 corporativo, Node 24.22, Chrome 159 em modo headless
controlado pelo protocolo DevTools (renderização **por software, SwiftShader** — não há GPU nesse modo).

## O que foi feito

| Etapa | Entregue |
|---|---|
| 0 | Repositório git com commit por etapa. |
| 1 | Servidor autoritativo: acerto decidido no servidor com lag compensation (rebobina até 350 ms; histórico de 4 s), validação de cadência, munição/recarga, origem do tiro e velocidade (corrige teleporte). Interpolação dos outros jogadores com buffer de 100 ms. Tick 30 Hz (até 60) com agendador por acumulador. |
| 2 | 6 armas (Fuzil, SMG, Escopeta, DMR, Sniper, Pistola) + granadas de fragmentação e fumaça. Dano por distância e por parte do corpo (cabeça/tronco/membros). Recuo com padrão fixo + horizontal aleatório, recuo visual da câmera separado, ADS com tempo por arma, sway, respiração na luneta, recarga/troca/inspeção procedurais, cápsulas ejetadas, tracers com brilho, clarão, impactos e marcas por material (pool limitado). Cliente dividido em 17 módulos; assets registrados automaticamente no build. |
| 3 | Agachar, deitar, deslizar, escalar bordas (até a altura do peito), inclinar (Q/E), corrida tática (Shift 2x), passos por superfície com volume por velocidade/postura. Hitboxes por postura e por parte do corpo no servidor. |
| 4 | Tone mapping ACES, céu e iluminação ambiente (IBL) próprios, texturas PBR procedurais (concreto, tijolo, metal, madeira, asfalto, terra), sombras (CSM em 3 cascatas no Alto/Ultra), GTAO, bloom, correção de cor, vinheta, granulação, SMAA. Mapa novo **Vila Industrial** (galpão com mezanino, escritório de 2 andares, pátio de contêineres, docas, ruas longas); Arena virou o 2º mapa. Soldados low-poly animados (andar, correr, agachar, deitar, inclinar, morrer). Armas em 1ª pessoa com mãos, red dot, miras de ferro e lunetas. Presets Baixo/Médio/Alto/Ultra. |
| 5 | Áudio 100% procedural: tiros em camadas (estalo + corpo + cauda distante) com variação de pitch, reverb gerado, áudio posicional HRTF, oclusão por parede, passos por material, recarga, hitmarker, explosão, apito de morteiro, ambiente e mixer (geral/efeitos/interface/ambiente). |
| 6 | Minimapa giratório com radar (inimigo aparece ao atirar), bússola, munição/reserva/granadas, ícone da arma, indicador de dano direcional, alerta de granada, killfeed com ícones, +XP e medalhas, marcadores de objetivo, killcam de 3,5 s, fim de partida com MVP, chat geral/equipe, F3 com FPS/ms/draws. Menu com classes, configurações (sensibilidade, sensibilidade ADS, FOV 70–110, qualidade, volumes, teclas) e lista de salas da LAN (descoberta automática por UDP). |
| 7 | Modos Mata-mata em equipe, Todos contra todos, Dominação (3 bandeiras) e Confirmação, em rotação. Classes (5) com primária, secundária, granada e vantagem. Sequências: radar (3), morteiro marcado (5), drone (7). Nível, desbloqueios e estatísticas no navegador. Bots com navegação por grafo de waypoints (testado com a própria física), cobertura, flanco, granada, reação a som e a objetivos; 3 dificuldades. Regeneração de vida. |
| 8 | Este relatório, LEIA-ME.txt e CREDITOS.txt atualizados, build testado em pasta limpa. |

## O que foi validado de fato

**Rede (script com clientes simulados, contra o servidor de desenvolvimento e contra o `.exe`):**
- 7/7 testes, com 100 ms de atraso artificial em cada sentido e sem atraso:
  lag compensation acerta alvo andando a 6 m/s perpendicular ao tiro (4/4); o controle sem compensação erra (0–1/4);
  cadência (1 de 10 tiros aceito), munição (exatamente 22 de 22), recarga bloqueia e libera, teletransporte corrigido,
  cliente com versão antiga recusado.
- Grafo de navegação da Vila: 118 nós, todos alcançáveis nos dois sentidos (inclusive mezanino, 2º andar e docas);
  nenhum spawn ou waypoint dentro de parede.

**Navegador (Chrome headless, capturas de tela conferidas):**
- Menu (abas Jogar, Classes, Configurações, Progresso) e fluxo JOGAR → partida, sem erros de JavaScript.
- Partida na Vila e na Arena: HUD, minimapa com aliados, bússola, killfeed com ícones, placar por equipe,
  marcadores A/B/C, captura de bandeira, granada (arremesso + explosão + fumaça), postura deitada, red dot na mira.
- Morte com killcam do ponto de vista do inimigo, renascimento, fim de partida (DERROTA/MVP/próxima) e rotação
  para o próximo mapa e modo.
- `.exe` rodando de uma pasta limpa: carrega o jogo inteiro (43 arquivos embutidos, 20 deles addons do three);
  duas instâncias se descobrem na rede (`/api/servidores`).

**Desempenho medido:**

| Medida | Valor |
|---|---|
| Custo do tick do servidor, 12 bots, 30 Hz | média 0,3–0,6 ms, pico 2,6 ms (orçamento: 33 ms) |
| Custo do tick, 12 bots, 60 Hz | média 0,3 ms, pico 3,5 ms (orçamento: 16,7 ms) |
| Frequência real entregue | 29,9/s (30 Hz) e 59,9/s (60 Hz) |
| Rede por jogador | ~0,8 KB por snapshot → ~24 KB/s a 30 Hz |
| Grafo de navegação (Vila) | montado em ~340 ms ao trocar de mapa |

Draw calls e triângulos por quadro na Vila, 9 jogadores (após mesclar as peças dos soldados):

| Preset | Draw calls | Triângulos | FPS medido* |
|---|---|---|---|
| Baixo | 123 | ~8 mil | 7,8 |
| Médio | 177 | ~13 mil | 2,3 |
| Alto | 665 | ~57 mil | 1,2 |
| Ultra | 700 | ~58 mil | 0,4 |

\* **FPS com renderização por software (CPU), sem GPU.** Serve só para comparar presets entre si;
não representa uma Intel Iris Xe. Antes da otimização os soldados custavam ~30 draw calls cada (Alto chegava a 2.061).

## O que ficou pendente (precisa de você)

1. **FPS real na Iris Xe a 1080p no Médio** — não há GPU disponível no meu ambiente de teste. Abra o jogo, aperte F3 e
   anote os números de cada preset; se o Médio ficar abaixo de 60, o Baixo é o fallback.
2. **Dois PCs reais na LAN** — testei só no mesmo PC (clientes simulados e duas instâncias). Falta jogar entre máquinas
   e liberar o Firewall em "Redes privadas".
3. **Áudio** — o som é gerado e roda sem erros, mas eu não consigo ouvir; vale conferir volume e mixagem.
4. **Pointer lock e sensação dos controles** — o Chrome headless não trava o mouse; a mira com mouse real e a
   sensibilidade precisam ser sentidas por um humano.

## Limitações conhecidas

- Bots seguem waypoints (não um navmesh completo); em cantos apertados podem hesitar, mas destravam pulando/replanejando.
- A fumaça bloqueia a visão dos bots; para humanos é só visual (como deve ser).
- O progresso (XP/desbloqueios) fica no navegador de cada jogador; não há conta nem servidor externo.
- O `.exe` contém o Node.js com a assinatura digital invalidada pelo empacotamento: o SmartScreen/antivírus pode avisar.

## Atualização: modelos, mãos, skins e texturas reais (2026-12-18)

- **Soldados animados** (manequim CC0 da Quaternius, 65 ossos): andar/trotar/correr/agachar com velocidade da animação
  casada com a velocidade real, andar para trás e de lado (quadril gira, tronco segue a mira), mira para cima/baixo pelo
  tronco, inclinar, deitar e animação de morte. Capacete, colete, mochila e faixas do time presos aos ossos.
- **Mãos em 1ª pessoa**: braços do mesmo rig; as duas mãos vão até a arma por IK de dois ossos (empunhadura e guarda-mão),
  com a mão esquerda indo ao carregador na recarga. Armas reais (CC0) com ponto de mira medido em cada modelo.
- **Skins**: 6 uniformes e 7 camuflagens de arma, liberados por nível e visíveis para todos (protocolo 4).
- **Texturas fotográficas** (Poly Haven, CC0) reduzidas para 512 px; as procedurais ficam como reserva.
- **Peso**: +2,5 MB de assets no total (soldado 1,2 MB com animações enxutas de 4,6 → 1,2 MB; armas 0,74 MB; texturas 0,54 MB).
- **Validado**: 7/7 testes de rede no protocolo 4; jogo carrega sem erros de JavaScript; capturas conferidas de 1ª pessoa
  (quadril e mira), soldados em 3ª pessoa, rig na bancada de conversão (fuzil, pistola, SMG, sniper).
- **Pendente**: mãos em 1ª pessoa usam o manequim (estilo low-poly, mãos largas); não há animações de fuzil próprias no pacote
  CC0, então a pose vem da mira de pistola + IK. Desempenho com 15 soldados animados precisa ser medido na sua GPU (F3).
