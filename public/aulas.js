/*
 * Ofsplay — as aulas, da superfície ao leito de rocha.
 *
 * Cada aula traz um programa incompleto ou errado. Ela está pronta quando
 * a saída é igual a `espera` e o código contém `usa` (para o laço ser um
 * laço, e não cinco echo). `solucao` é usada pelos testes e pelo botão
 * "Mostrar uma solução".
 */
(function (raiz, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else raiz.OFSPLAY_AULAS = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  return [
    {
      id: "echo", nome: "Falar", camada: "Superfície", cor: "#a9c65a",
      texto: ["Todo programa OFS começa em `core main()`. O que fica entre as chaves roda de cima para baixo.", "`echo` escreve uma linha na saída. Texto vai entre aspas."],
      pede: "Faça o programa escrever Olá, Maués! no lugar de Olá, mundo!",
      codigo: 'core main() {\n    echo("Olá, mundo!");\n}\n',
      espera: "Olá, Maués!", usa: /echo/,
      solucao: 'core main() {\n    echo("Olá, Maués!");\n}\n',
    },
    {
      id: "forge", nome: "Guardar", camada: "Terra preta", cor: "#6b4a34", clara: true,
      texto: ["`forge` cria uma variável. O tipo é descoberto pelo valor, ou escrito depois de dois pontos: `forge peso: stone = 3;`.", "`stone` é o número inteiro. `+=` soma no valor que já estava lá."],
      pede: "O barco saiu com 12 pessoas e parou para mais 30. Some as 30 antes de escrever o total.",
      codigo: 'core main() {\n    forge pessoas: stone = 12;\n    // some aqui\n    echo(pessoas);\n}\n',
      espera: "42", usa: /pessoas\s*(\+=|=\s*pessoas\s*\+)/,
      solucao: 'core main() {\n    forge pessoas: stone = 12;\n    pessoas += 30;\n    echo(pessoas);\n}\n',
    },
    {
      id: "crystal", nome: "Medir", camada: "Areia", cor: "#f0cf8a",
      texto: ["Dividir dois `stone` joga fora o resto: 7 / 2 dá 3. Para ter casas decimais, use `crystal`.", "`as` converte de um tipo para o outro: `a as crystal`."],
      pede: "Faça a conta dar 3.5, convertendo a variável na divisão.",
      codigo: 'core main() {\n    forge metros: stone = 7;\n    echo(metros / 2);\n}\n',
      espera: "3.5", usa: /as\s+crystal|:\s*crystal/,
      solucao: 'core main() {\n    forge metros: stone = 7;\n    echo(metros as crystal / 2.0);\n}\n',
    },
    {
      id: "if", nome: "Escolher", camada: "Argila", cor: "#d9793f",
      texto: ["`if` roda um bloco só quando a condição é verdadeira. `else` fica com o resto dos casos.", "As comparações são `<`, `>`, `<=`, `>=`, `==` e `!=`."],
      pede: "O aviso está trocado: com 13 metros o rio está cheio. Conserte a condição.",
      codigo: 'core main() {\n    forge nivel: stone = 13;\n    if (nivel < 12) {\n        echo("Cheia");\n    } else {\n        echo("Rio normal");\n    }\n}\n',
      espera: "Cheia", usa: /if\s*\(\s*(nivel\s*>=?|1[012]\s*<=?)/,
      solucao: 'core main() {\n    forge nivel: stone = 13;\n    if (nivel > 12) {\n        echo("Cheia");\n    } else {\n        echo("Rio normal");\n    }\n}\n',
    },
    {
      id: "cycle", nome: "Repetir", camada: "Seixos", cor: "#b9b2a3",
      texto: ["`cycle` repete. Entre parênteses vão três partes: o começo, até quando seguir e o que muda a cada volta.", "`i++` soma um. `i--` tira um."],
      pede: "Transforme em contagem regressiva: 3, 2, 1 e depois Fogo!",
      codigo: 'core main() {\n    cycle (forge i = 1; i <= 3; i++) {\n        echo(i);\n    }\n    echo("Fogo!");\n}\n',
      espera: "3\n2\n1\nFogo!", usa: /cycle|while/,
      solucao: 'core main() {\n    cycle (forge i = 3; i > 0; i--) {\n        echo(i);\n    }\n    echo("Fogo!");\n}\n',
    },
    {
      id: "vein", nome: "Dar nome ao trabalho", camada: "Veio", cor: "#5fb7a6",
      texto: ["`vein` é uma função: recebe valores, trabalha e devolve com `return`. O tipo devolvido vem depois da seta.", "Uma função pode ser usada quantas vezes você quiser."],
      pede: "Complete dobro para que a saída seja 42.",
      codigo: 'vein dobro(n: stone) -> stone {\n    return n;\n}\n\ncore main() {\n    echo(dobro(21));\n}\n',
      espera: "42", usa: /echo\(\s*dobro\(\s*21\s*\)\s*\)/,
      solucao: 'vein dobro(n: stone) -> stone {\n    return n * 2;\n}\n\ncore main() {\n    echo(dobro(21));\n}\n',
    },
    {
      id: "lista", nome: "Enfileirar", camada: "Ardósia", cor: "#7f95ab",
      texto: ["Colchetes criam uma lista. `v[0]` é o primeiro item.", "`cycle (x in v)` passa por todos, um de cada vez."],
      pede: "Escreva só o maior número da lista.",
      codigo: 'core main() {\n    forge v = [4, 15, 8];\n    forge maior: stone = v[0];\n    cycle (x in v) {\n        // troque maior quando x for maior\n    }\n    echo(maior);\n}\n',
      espera: "15", usa: /if\s*\(/,
      solucao: 'core main() {\n    forge v = [4, 15, 8];\n    forge maior: stone = v[0];\n    cycle (x in v) {\n        if (x > maior) { maior = x; }\n    }\n    echo(maior);\n}\n',
    },
    {
      id: "monolith", nome: "Juntar", camada: "Monólito", cor: "#4d5f73", clara: true,
      texto: ["`monolith` junta dados que andam juntos. Cada campo tem nome e tipo; `obsidian` é o tipo de texto.", "O ponto entra no campo: `b.nome`. O `+` junta texto e número."],
      pede: "Preencha os dois campos para a saída ser: Estrela leva 40",
      codigo: 'monolith Barco {\n    nome: obsidian\n    pessoas: stone\n}\n\ncore main() {\n    forge b: Barco;\n    b.nome = "";\n    b.pessoas = 0;\n    echo(b.nome + " leva " + b.pessoas);\n}\n',
      espera: "Estrela leva 40", usa: /b\.pessoas\s*=\s*40/,
      solucao: 'monolith Barco {\n    nome: obsidian\n    pessoas: stone\n}\n\ncore main() {\n    forge b: Barco;\n    b.nome = "Estrela";\n    b.pessoas = 40;\n    echo(b.nome + " leva " + b.pessoas);\n}\n',
    },
    {
      id: "tremor", nome: "Aguentar o tremor", camada: "Falha", cor: "#ff6a2b",
      texto: ["`throw` lança um erro e para o que estava em curso. Dentro de `tremor`, o `catch` segura o erro e o programa continua.", "Sem isso, o programa termina ali."],
      pede: "Lance o erro quando b for zero, para a saída ser: 5, Erro: divisão por zero e fim, uma por linha.",
      codigo: 'vein dividir(a: stone, b: stone) -> stone {\n    // se b for zero, throw "divisão por zero";\n    return a / b;\n}\n\ncore main() {\n    tremor {\n        echo(dividir(10, 2));\n        echo(dividir(1, 0));\n    } catch (e) {\n        echo("Erro: " + e);\n    }\n    echo("fim");\n}\n',
      espera: "5\nErro: divisão por zero\nfim", usa: /throw\s*"/,
      solucao: 'vein dividir(a: stone, b: stone) -> stone {\n    if (b == 0) { throw "divisão por zero"; }\n    return a / b;\n}\n\ncore main() {\n    tremor {\n        echo(dividir(10, 2));\n        echo(dividir(1, 0));\n    } catch (e) {\n        echo("Erro: " + e);\n    }\n    echo("fim");\n}\n',
    },
    {
      id: "fracture", nome: "Tocar a memória", camada: "Leito de rocha", cor: "#2a1f3d", clara: true,
      texto: ["`&x` é o endereço de x. Um `*stone` guarda esse endereço, e `*p` é o que está lá.", "Mexer nisso pede um bloco `fracture`: o aviso de que você está perto do metal."],
      pede: "Complete cavar para somar 10 ao que está no endereço. A saída deve ser 11.",
      codigo: 'vein cavar(p: *stone) -> void {\n    fracture {\n        // *p é o valor guardado no endereço\n    }\n}\n\ncore main() {\n    forge fundo: stone = 1;\n    cavar(&fundo);\n    echo(fundo);\n}\n',
      espera: "11", usa: /\*p\s*(\+=|=)/,
      solucao: 'vein cavar(p: *stone) -> void {\n    fracture {\n        *p = *p + 10;\n    }\n}\n\ncore main() {\n    forge fundo: stone = 1;\n    cavar(&fundo);\n    echo(fundo);\n}\n',
    },
  ].map(function (a) {
    a.concluida = function (codigo, r) {
      var semComentario = codigo.replace(/\/\/.*$/gm, "");
      return r.codigo === 0 && r.saida.trim() === a.espera && a.usa.test(semComentario);
    };
    return a;
  });
});
