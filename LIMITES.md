# Limites do isolamento do Ofsplay

Este arquivo existe para dizer com clareza o que o backend do Ofsplay
consegue impor **sozinho** e o que ele **não** impõe. Se você pretende
expô-lo a pessoas que não se confiam, leia até o fim.

## Modo padrão e modo nativo

* **Padrão (WASM):** o código roda no navegador, no sandbox do próprio
  navegador. O servidor só entrega as páginas e `POST /api/executar`
  responde 404. Limites de tempo, saída e memória (5 s, 64 KB, 128 MB)
  são aplicados pelo worker no navegador.
* **Nativo (`node servidor.js --nativo`):** executa o `ofs` instalado na
  máquina do servidor. **O modo nativo não isola rede, CPU nem memória.**
  Os limites das seções abaixo valem para ele, mas o programa continua
  com as permissões do usuário que roda o servidor. Ative só com
  confiança no código, ou dentro de um container como descrito adiante.

## O que o backend impõe de verdade

| Limite | Como é aplicado |
|---|---|
| Tempo: 5 s | o `ofs run` roda em grupo de processos próprio (POSIX) e o grupo inteiro — launcher, `ofscc`, o que mais subir — recebe `SIGKILL` após 5 s |
| Saída: 64 KB | o servidor conta os bytes de stdout e stderr; ao atingir o teto ele para de acumular e mata o grupo |
| Corpo: 256 KB | pedidos com código maior que 256 KB são recusados com HTTP 413 antes de gravar em disco |
| Escrita em disco | o código é gravado num diretório temporário novo a cada execução, apagado no fim; a suíte tem teste de vazamento de temporário |
| Escuta | por padrão o servidor só aceita conexões de `127.0.0.1` |

## O que o backend NÃO impõe

* **Rede**: nada aqui bloqueia o programa OFS de abrir sockets, fazer
  DNS ou falar com o exterior. O requisito "sem acesso à rede" não é
  alcançável de dentro de um processo comum do usuário — precisa de
  namespace de rede (container) ou firewall local.
* **Sistema de arquivos**: o programa roda com as permissões do
  usuário do servidor; ele pode ler e escrever fora do diretório
  temporário (o que é conveniente para exemplos que usam `attach {F:…}`
  com o layout do repositório upstream, e é exatamente por isso que
  não há bloqueio).
* **CPU e memória**: um programa pode alocar memória e girar CPU
  dentro dos 5 s. O limite de saída evita o vazamento por stdout, não
  o consumo de recursos.
* **Fork bomb e afins**: o kill do grupo cobre os processos filhos
  do `ofs`, mas não há racionamento de quantidade de processos.

## Para uso público

Rode o backend num container por execução, sem rede. Exemplo com
podman (o mesmo vale para docker):

```bash
podman run --rm --network=none \
  --memory=256m --cpus=1 --pids-limit=64 \
  -v ./ofsplay:/srv/ofsplay:ro \
  -p 127.0.0.1:8765:8765 \
  docker.io/library/node:22-slim \
  node /srv/ofsplay/servidor.js --nativo
```

Sem `--nativo` o mesmo container só entrega as páginas e o código roda no
navegador de quem acessa, que é a opção mais segura para público.

* `--network=none`: sem rede para o processo (e para os programas OFS
  que ele executar);
* `--memory`/`--cpus`/`--pids-limit`: os recursos que o backend não
  consegue racionar sozinho;
* monte o projeto **somente leitura** e mantenha o servidor escutando
  em `127.0.0.1`, com um proxy autenticado na frente se for público.

Mesmo assim, leia o que o seu container não isola: o código roda com
o `ofs` instalado na imagem, e o Ofsplay não audita o programa OFS
recebido — um compilador que executa código nativo precisa de
confiança no próprio pipeline.


## Modo navegador (WASM)

Por padrão (sem `--nativo`, e também no GitHub Pages), o Executar roda o interpretador WASM no navegador (ver
`wasm/README.md`). Limites: 5 s, 64 KB de saída, 128 MB de memória. O sandbox
é o próprio navegador: o programa não acessa arquivos nem rede. Não há
`fork`, `system`, `dlopen` nem `quartz`; `extern vein` só para as externs
implementadas no playground (lista em `wasm/README.md`).
