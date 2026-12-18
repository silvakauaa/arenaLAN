# Direção de arte do Arena LAN

Estilo: FPS de navegador tático e estilizado. Formas low-poly com facetas visíveis, cenário em tons de base militar
e cor viva só onde ela informa ou recompensa. Nada é copiado de outro jogo.

## Paleta

**Cenário (apagada, pouca saturação)**

- Verde militar `#5F6B45`, verde escuro `#3E4A34`
- Areia `#C2A878`, terra `#A98F63`
- Cinza-azulado `#7C8A93`, aço escuro `#39434A`
- Marrom madeira `#8E6A42`, tijolo `#94604A`
- Concreto `#A9A79C`, asfalto `#6F7577`

**Luz**

- Sol `#FFE9C4`, céu no zênite `#6E97A8`, horizonte e névoa `#D8D2C0`, rebatimento do chão `#8A7C62`

**Cor viva (skins, interface e efeitos)**

- Destaque e botão JOGAR `#FFB21A`, texto sobre destaque `#17130A`
- Aliado `#4FA3FF`, inimigo `#FF5A45`, XP e sucesso `#7FE05A`
- Raridades: comum `#B8C2C8`, rara `#3FA7FF`, épica `#B45CFF`, lendária `#FFB21A`
- Fundo dos painéis `#10171B`, linha `#33434B`, texto `#F2F5F1`

Regra: se um objeto do cenário chama mais atenção que um inimigo, a cor dele está errada.

## Materiais

- `MeshStandardMaterial` fosco (rugosidade 0,75 a 1,0), com metal só nas armas e nas skins lendárias.
- Cor por vértice ou por face. Texturas de canvas com 256 px, quase brancas, que só dão relevo à cor da caixa.
- Sem fotos e sem normal map.
- Leitura de forma: facetas (`flatShading`), base das paredes escurecida e luz de contorno leve nos personagens.

## Luz

- Hemisférica, sol baixo e quente com sombra suave, e névoa na cor do horizonte.
- Baixo e Médio não usam pós-processamento. Alto usa bloom leve; só o Ultra usa oclusão de ambiente.

## Escala

- 1 unidade = 1 metro. Soldado em pé: 1,83 m, com cabeça e mãos cerca de 10% maiores que o real.
- As áreas de acerto (`playerBoxes`) não mudam; o modelo é ajustado a elas, nunca o contrário.
- Porta: 2,4 m. Cobertura baixa: 0,95 m. Caixote: 1,2 a 1,5 m.

## Densidade de polígonos (triângulos)

- Soldado completo: até 3.000, em 1 malha e 1 material.
- Arma: até 3.500, em no máximo 3 materiais.
- Objeto de cenário: até 300, repetido por instâncias.
- Quadro inteiro no Médio, com 9 jogadores: até 150 mil triângulos e 150 draw calls.
