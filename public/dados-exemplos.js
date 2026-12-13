/* Gerado por gerar-exemplos.js — não editar à mão. */
window.OFSPLAY_EXEMPLOS = [
  {
    "id": "attach_file_demo",
    "nome": "Attach File demo",
    "descricao": "anexa uma biblioteca local com #attach",
    "codigo": "#attach {F:attach_local_lib.ofs}\n\ncore main() {\n    echo(local_banner());\n    echo(localmath.dobro(21));\n    echo(localmath.triplo(14));\n}"
  },
  {
    "id": "baremetal_minimal",
    "nome": "Baremetal Minimal",
    "descricao": "programa mínimo para o perfil bare-metal",
    "codigo": "// Exemplo mínimo de programa OFS para perfil bare-metal\n\nvein exit_code() -> stone {\n    // Em bare-metal real, não há printf nem saída padrão.\n    // Aqui apenas retorna um valor fixo para o ambiente de teste.\n    return 42;\n}\n\ncore main() {\n    forge code = exit_code();\n    echo(code);\n}\n"
  },
  {
    "id": "bedrock_gateway",
    "nome": "Bedrock Gateway",
    "descricao": "monta pacotes de rede no estilo Bedrock",
    "codigo": "#attach {bedrock}\n\nextern vein ofs_stone_to_obsidian(v: stone) -> obsidian\n\nvein line(title: obsidian) -> void {\n    echo(\"\");\n    echo(\"=== \" + title + \" ===\");\n}\n\nvein apply_request(cost: stone, budget: *stone, accepted: *stone, rejected: *stone, processed: *stone) -> void {\n    if (bedrock_cell_read(budget) >= cost) {\n        bedrock_cell_sub(budget, cost);\n        bedrock_cell_add(accepted, 1);\n        bedrock_cell_add(processed, cost);\n        echo(\"accepted cost=\" + ofs_stone_to_obsidian(cost));\n    } else {\n        bedrock_cell_add(rejected, 1);\n        echo(\"rejected cost=\" + ofs_stone_to_obsidian(cost));\n    }\n}\n\nvein emergency_credit(budget: *stone, credit: stone) -> void {\n    fracture {\n        *budget = *budget + credit;\n    }\n    echo(\"emergency credit=\" + ofs_stone_to_obsidian(credit));\n}\n\nvein print_report(budget: *stone, accepted: *stone, rejected: *stone, processed: *stone) -> void {\n    line(\"gateway report\");\n    echo(bedrock_snapshot(\"budget\", budget, \"accepted\", accepted, \"rejected\", rejected));\n    echo(bedrock_pair(\"processed\", bedrock_cell_read(processed)));\n}\n\ncore main() {\n    line(\"boot\");\n\n    forge budget = bedrock_cell_new(120);\n    forge accepted = bedrock_cell_new(0);\n    forge rejected = bedrock_cell_new(0);\n    forge processed = bedrock_cell_new(0);\n\n    forge incoming = [15, 25, 40, 60, 10, 30];\n\n    line(\"normal traffic\");\n    cycle (cost in incoming) {\n        apply_request(cost, budget, accepted, rejected, processed);\n    }\n\n    line(\"manual low-level intervention\");\n    emergency_credit(budget, 35);\n    apply_request(20, budget, accepted, rejected, processed);\n    apply_request(50, budget, accepted, rejected, processed);\n\n    print_report(budget, accepted, rejected, processed);\n\n    bedrock_cell_drop(budget);\n    bedrock_cell_drop(accepted);\n    bedrock_cell_drop(rejected);\n    bedrock_cell_drop(processed);\n}"
  },
  {
    "id": "calculator",
    "nome": "Calculator",
    "descricao": "funções de calculadora com tipos anotados",
    "codigo": "// OFS Example: Calculator functions\n// Demonstrates: multiple vein functions, type annotations, arithmetic\n\nvein add(a: stone, b: stone) -> stone {\n    return a + b;\n}\n\nvein subtract(a: stone, b: stone) -> stone {\n    return a - b;\n}\n\nvein multiply(a: stone, b: stone) -> stone {\n    return a * b;\n}\n\nvein divide(a: crystal, b: crystal) -> crystal {\n    return a / b;\n}\n\ncore main() {\n    forge x: stone = 15;\n    forge y: stone = 7;\n\n    echo(add(x, y));        // 22\n    echo(subtract(x, y));   // 8\n    echo(multiply(x, y));   // 105\n\n    forge a: crystal = 22.0;\n    forge b: crystal = 7.0;\n    echo(divide(a, b));     // 3.14286\n}\n"
  },
  {
    "id": "collections",
    "nome": "Collections",
    "descricao": "listas e iteração com cycle … in",
    "codigo": "core main() {\n    forge nums = [10, 20, 30, 40, 50];\n\n    cycle (i in nums) {\n        echo(i);\n    }\n\n    forge sum: stone = 0;\n    cycle (forge i = 0; i < 5; i++) {\n        sum += nums[i];\n    }\n    echo(sum);\n}\n"
  },
  {
    "id": "extern_func",
    "nome": "Extern Func",
    "descricao": "declarações de funções externas do runtime",
    "codigo": "// Demonstrating extern function declarations\n// These link to the OFS runtime math functions.\n\nextern vein ofs_pow(base: crystal, exp: crystal) -> crystal\nextern vein ofs_sqrt(val: crystal) -> crystal\n\ncore main() {\n    forge base: crystal = 2.0;\n    forge exp: crystal = 10.0;\n    forge result: crystal = ofs_pow(base, exp);\n    echo(result);\n\n    forge val: crystal = 144.0;\n    forge root: crystal = ofs_sqrt(val);\n    echo(root);\n}\n"
  },
  {
    "id": "factorial",
    "nome": "Factorial",
    "descricao": "fatorial recursivo com vein",
    "codigo": "// OFS Example: Factorial using recursion\n// Demonstrates: vein functions, recursion, if/else, return\n\nvein factorial(n: stone) -> stone {\n    if (n <= 1) {\n        return 1;\n    }\n    return n * factorial(n - 1);\n}\n\ncore main() {\n    cycle (forge i = 1; i <= 10; i++) {\n        echo(factorial(i));\n    }\n}\n"
  },
  {
    "id": "fizzbuzz",
    "nome": "Fizzbuzz",
    "descricao": "o clássico FizzBuzz de 1 a 20",
    "codigo": "core main() {\n    cycle (forge i = 1; i <= 20; i++) {\n        if (i % 15 == 0) {\n            echo(\"FizzBuzz\");\n        } else if (i % 3 == 0) {\n            echo(\"Fizz\");\n        } else if (i % 5 == 0) {\n            echo(\"Buzz\");\n        } else {\n            echo(i);\n        }\n    }\n}\n"
  },
  {
    "id": "hello",
    "nome": "Hello",
    "descricao": "o primeiro programa de todo mundo",
    "codigo": "core main() {\n    echo(\"Hello, World!\");\n    echo(\"Hello, dinosaur!\");\n}\n"
  },
  {
    "id": "hybrid_fault_console",
    "nome": "Hybrid Fault Console",
    "descricao": "captura de erros com rift e bedrock",
    "codigo": "attach {bedrock}\nattach {bedrock-packet}\nattach {rift}\n\nvein section(title: obsidian) -> void {\n    echo(\"\");\n    echo(\"=== \" + title + \" ===\");\n}\n\nvein log_metric(label: obsidian, value: stone) -> void {\n    echo(label + \": \" + ofs_stone_to_obsidian(value));\n}\n\nvein packet_bits(header: stone) -> stone {\n    bedrock {\n        return fault_count(header);\n    }\n}\n\nvein ingest_packet(header: stone, score_cell: *stone, alerts_cell: *stone) -> void {\n    bedrock {\n        forge active_bits: stone = fault_count(header);\n        forge front_gap: stone = fault_lead(header);\n        forge tail_gap: stone = fault_trail(header);\n        forge opcode: stone = fault_cut(header, 8, 8);\n        forge lane: stone = fault_cut(header, 24, 8);\n        forge low_lane: stone = bedrock_lane8_get(header, 0);\n        forge mixed: stone = fault_weave(0x00FF00FF00FF00FF, fault_swap(header), fault_spin_left(header, 5));\n        forge packet_score: stone = active_bits + front_gap + tail_gap + opcode + lane + low_lane + (fault_count(mixed) % 17);\n\n        bedrock_cell_add(score_cell, packet_score);\n        if (active_bits < 10) {\n            bedrock_cell_add(alerts_cell, 1);\n        }\n    }\n}\n\ncore main() {\n    section(\"hybrid ofs\");\n\n    forge service_name: obsidian = \"fault-console\";\n    forge foreign_size: stone = rift_text_size(service_name);\n    log_metric(\"foreign strlen\", foreign_size);\n\n    forge total_score = bedrock_cell_new(0);\n    forge alerts = bedrock_cell_new(0);\n    forge packet_scores = bedrock_region_new(3);\n    forge packet_table = bedrock_region_new(6);\n\n    forge packet_a: stone = 0x70F0AA5500FF1133;\n    forge packet_b: stone = 0x00FF00FFABCDEF10;\n    forge packet_c: stone = 0x1000000000000001;\n\n    forge patched_header: stone = bedrock_field_patch(packet_a, 40, 8, 0x2A);\n    forge network_header: stone = bedrock_lane16_be_set(packet_a, 3, 0xBEEF);\n    rift_report_line(\"patched-header-low-byte-window\", bedrock_field_cut(patched_header, 40, 8));\n    rift_report_line(\"packet-a-lane0\", bedrock_lane8_get(packet_a, 0));\n    rift_report_line(\"packet-a-tail-le16\", bedrock_packet_tail_le16(packet_a));\n    rift_report_line(\"packet-a-head-be16\", bedrock_packet_opcode_be16(packet_a));\n    rift_report_line(\"network-head-be16\", bedrock_packet_opcode_be16(network_header));\n\n    section(\"ingest\");\n    bedrock_barrier();\n    bedrock_prefetch(packet_table, 0);\n    ingest_packet(packet_a, total_score, alerts);\n    ingest_packet(packet_b, total_score, alerts);\n    ingest_packet(packet_c, total_score, alerts);\n\n    bedrock_packet_store(packet_table, 0, packet_a, 111);\n    bedrock_packet_store(packet_table, 1, packet_b, 222);\n    bedrock_packet_store(packet_table, 2, packet_c, 333);\n\n    bedrock_region_write(packet_scores, 0, packet_bits(packet_a));\n    bedrock_region_write(packet_scores, 1, packet_bits(packet_b));\n    bedrock_region_write(packet_scores, 2, packet_bits(packet_c));\n\n    section(\"report\");\n    log_metric(\"total score\", bedrock_cell_read(total_score));\n    log_metric(\"alerts\", bedrock_cell_read(alerts));\n    log_metric(\"packet0 bits\", bedrock_region_read(packet_scores, 0));\n    log_metric(\"packet1 bits\", bedrock_region_read(packet_scores, 1));\n    log_metric(\"packet2 bits\", bedrock_region_read(packet_scores, 2));\n    log_metric(\"view packet1\", bedrock_view_read(packet_scores, 1, 0));\n    log_metric(\"packet0 opcode\", bedrock_packet_opcode(bedrock_packet_header(packet_table, 0)));\n    log_metric(\"packet1 lane\", bedrock_packet_lane(bedrock_packet_header(packet_table, 1)));\n    log_metric(\"packet2 payload\", bedrock_packet_payload(packet_table, 2));\n    log_metric(\"packet0 be16\", bedrock_packet_opcode_be16(bedrock_packet_header(packet_table, 0)));\n    log_metric(\"packet1 le16 tail\", bedrock_packet_tail_le16(bedrock_packet_header(packet_table, 1)));\n\n    bedrock {\n        forge folded: stone = fault_spin_right(bedrock_cell_read(total_score), 3);\n        log_metric(\"folded score\", folded);\n    }\n\n    bedrock_cell_drop(total_score);\n    bedrock_cell_drop(alerts);\n    bedrock_region_drop(packet_scores);\n    bedrock_region_drop(packet_table);\n}"
  },
  {
    "id": "magma_cast_demo",
    "nome": "Magma Cast demo",
    "descricao": "carrega um mod em OFS durante a execução",
    "codigo": "// magma.cast (Ideia 5): o programa compila e carrega um mod escrito em OFS\n// enquanto roda, chama as veins dele e carrega de novo a versao editada.\n//\n//   ofs run ofs/examples/magma_cast_demo.ofs       (na raiz do repositorio)\n//   ofs build ofs/examples/magma_cast_demo.ofs -o demo && ./demo\n//\n// O mod (magma_mods/forja.ofs) vira um .so no cache (~/.cache/ofs/magma) e\n// usa o runtime deste programa. Precisa do ofscc e do clang na maquina.\nattach {magma}\nattach {fs}\nclaim magma\n\nvein agua(peca: stone) -> stone { return peca - 3; }\n\n// `s` com a primeira ocorrencia de `de` trocada por `para`\nvein trocar(s: obsidian, de: obsidian, para: obsidian) -> obsidian {\n    forge n = ofs_str_len(s);\n    forge k = ofs_str_len(de);\n    forge i = 0;\n    while (i + k <= n) {\n        if (ofs_str_eq(ofs_str_substr(s, i, k), de)) {\n            return ofs_str_substr(s, 0, i) + para + ofs_str_substr(s, i + k, n - i - k);\n        }\n        i++;\n    }\n    return s;\n}\n\nvein primeira_linha(s: obsidian) -> obsidian {\n    forge i = 0;\n    while (i < ofs_str_len(s)) {\n        if (ofs_str_char_at(s, i) == 10) { return ofs_str_substr(s, 0, i); }\n        i++;\n    }\n    return s;\n}\n\nvein achar_mod() -> obsidian {\n    forge lugares: Array<obsidian> = [\"magma_mods/forja.ofs\", \"ofs/examples/magma_mods/forja.ofs\", \"examples/magma_mods/forja.ofs\"];\n    forge i = 0;\n    while (i < ofs_array_len(lugares)) {\n        forge p: obsidian = ofs_array_get(lugares, i);\n        if (fs.exists(p)) { return p; }\n        i++;\n    }\n    return \"\";\n}\n\ncore main() {\n    forge caminho = achar_mod();\n    if (ofs_str_len(caminho) == 0) {\n        echo(\"rode na raiz do repositorio ou em ofs/examples (o mod e magma_mods/forja.ofs)\");\n        return;\n    }\n    // 1. carrega o mod do arquivo\n    forge m = magma.cast(caminho);\n    if (!magma.cooled(m)) {\n        echo(primeira_linha(magma.crack(m)));\n        return;\n    }\n    echo(\"o mod entrega:\");\n    echo(magma.veins(m));\n    forge nome: vein() -> obsidian = magma.vent(m, \"nome\");\n    forge forjar: vein(stone) -> stone = magma.vent(m, \"forjar\");\n    forge temperar: vein(vein(stone) -> stone, stone) -> stone = magma.vent(m, \"temperar\");\n    echo(nome() + \": \" + forjar(10) + \", \" + forjar(10) + \", tempera \" + temperar(agua, 20));\n\n    // 2. o mod foi editado (num app real: o arquivo mudou e o programa chama\n    //    magma.cast de novo). A versao nova e outro .so; a antiga continua\n    //    valida para quem guardou os valores de vein dela.\n    forge fonte = fs.read(caminho);\n    forge editado = trocar(trocar(fonte, \"forja v1\", \"forja v2\"), \"metal * 2\", \"metal * 3\");\n    forge m2 = magma.cast(editado);\n    forge nome2: vein() -> obsidian = magma.vent(m2, \"nome\");\n    forge forjar2: vein(stone) -> stone = magma.vent(m2, \"forjar\");\n    echo(nome2() + \": \" + forjar2(10));\n    echo(nome() + \" (ainda carregada): \" + forjar(10));\n\n    // 3. uma edicao quebrada nao derruba o programa: o erro volta como valor\n    forge m3 = magma.cast(trocar(fonte, \"return metal * 2\", \"return metal *\"));\n    if (!magma.cooled(m3)) { echo(\"edicao recusada: \" + primeira_linha(magma.crack(m3))); }\n\n    // 4. pedir a vein com a assinatura errada da null e o motivo\n    forge errada: vein(obsidian) -> stone = magma.vent(m2, \"forjar\");\n    if (errada == null) { echo(magma.crack(m2)); }\n    magma.release(m);\n}\n"
  },
  {
    "id": "math_ops",
    "nome": "Math Ops",
    "descricao": "potência, raiz e teste de primalidade",
    "codigo": "// Demonstrating math operations\nextern vein ofs_pow(base: crystal, exp: crystal) -> crystal\nextern vein ofs_sqrt(val: crystal) -> crystal\n\nvein is_prime(n: stone) -> bool {\n    if (n < 2) { return false; }\n    if (n < 4) { return true; }\n    if (n % 2 == 0) { return false; }\n    forge i: stone = 3;\n    while (i * i <= n) {\n        if (n % i == 0) { return false; }\n        i += 2;\n    }\n    return true;\n}\n\ncore main() {\n    // Basic arithmetic\n    forge a: stone = 15;\n    forge b: stone = 4;\n    echo(a + b);\n    echo(a - b);\n    echo(a * b);\n    echo(a / b);\n    echo(a % b);\n\n    // Float math\n    forge x: crystal = 3.14;\n    forge y: crystal = 2.0;\n    echo(x + y);\n    echo(x * y);\n\n    // Power and sqrt\n    echo(ofs_pow(2.0, 10.0));\n    echo(ofs_sqrt(144.0));\n\n    // Prime check\n    echo(\"Primes up to 30:\");\n    cycle (forge i = 2; i <= 30; i++) {\n        if (is_prime(i)) {\n            echo(i);\n        }\n    }\n}\n"
  },
  {
    "id": "monolith_advanced",
    "nome": "Monolith Advanced",
    "descricao": "estrutura avançada com métodos (monolith)",
    "codigo": "// Advanced monolith (struct) usage\nmonolith Vector2D {\n    x: crystal\n    y: crystal\n}\n\nmonolith Player {\n    name: obsidian\n    hp: stone\n    speed: crystal\n    level: stone\n}\n\nvein add_vectors(a: Vector2D, b: Vector2D) -> Vector2D {\n    forge result: Vector2D;\n    result.x = a.x + b.x;\n    result.y = a.y + b.y;\n    return result;\n}\n\nvein print_player(p: Player) {\n    echo(p.name);\n    echo(p.hp);\n    echo(p.level);\n}\n\nvein level_up(p: Player) -> Player {\n    forge updated: Player;\n    updated = p;\n    updated.level = p.level + 1;\n    updated.hp = p.hp + 10;\n    return updated;\n}\n\ncore main() {\n    // Vector operations\n    forge v1: Vector2D;\n    v1.x = 1.0;\n    v1.y = 2.0;\n\n    forge v2: Vector2D;\n    v2.x = 3.0;\n    v2.y = 4.0;\n\n    // Player system\n    forge hero: Player;\n    hero.name = \"Obsidian Knight\";\n    hero.hp = 100;\n    hero.speed = 1.5;\n    hero.level = 1;\n\n    print_player(hero);\n    hero = level_up(hero);\n    echo(\"After level up:\");\n    print_player(hero);\n}\n"
  },
  {
    "id": "packages_demo",
    "nome": "Packages demo",
    "descricao": "usa pacotes instalados (cores no terminal)",
    "codigo": "attach {terminal-colors}\nattach {memory-modes}\n\ncore main() {\n    echo(\"Package demo start\");\n\n    echo_green(\"green text from terminal-colors package\");\n    echo_purple(\"purple text from terminal-colors package\");\n\n    explain_memory_modes();\n    echo(\"mid mode name: \" + memory_mode_mid_name());\n\n    echo(\"Package demo end\");\n}\n"
  },
  {
    "id": "pointers",
    "nome": "Pointers",
    "descricao": "ponteiros com fracture e shard",
    "codigo": "core main() {\n    forge x: stone = 10;\n    echo(x);\n\n    fracture {\n        shard p: *stone = &x;\n        *p = 42;\n    }\n\n    echo(x);\n}\n"
  },
  {
    "id": "recursion",
    "nome": "Recursion",
    "descricao": "Fibonacci recursivo",
    "codigo": "// Demonstrating recursive functions\nvein fibonacci(n: stone) -> stone {\n    if (n <= 0) { return 0; }\n    if (n == 1) { return 1; }\n    return fibonacci(n - 1) + fibonacci(n - 2);\n}\n\nvein gcd(a: stone, b: stone) -> stone {\n    if (b == 0) { return a; }\n    return gcd(b, a % b);\n}\n\nvein power(base: stone, exp: stone) -> stone {\n    if (exp == 0) { return 1; }\n    return base * power(base, exp - 1);\n}\n\ncore main() {\n    // Fibonacci sequence\n    echo(\"Fibonacci:\");\n    cycle (forge i = 0; i < 10; i++) {\n        echo(fibonacci(i));\n    }\n\n    // GCD\n    echo(\"GCD of 48 and 18:\");\n    echo(gcd(48, 18));\n\n    // Power\n    echo(\"2^10:\");\n    echo(power(2, 10));\n}\n"
  },
  {
    "id": "refract_demo",
    "nome": "Refract demo",
    "descricao": "base para edição ao vivo (Fault Refract)",
    "codigo": "// Fault Refract: edicao ao vivo, sem reiniciar e sem perder o estado.\n//\n//   ofs refract ofs/examples/refract_demo.ofs\n//\n// Com o programa rodando, abra este arquivo no editor, mude `desenhar` ou\n// `atualizar` (o texto, a conta, a barra) e salve. Na proxima chamada a vein\n// nova entra no lugar da antiga, e o estado (`passos`, `energia`) continua\n// de onde estava. Experimente tambem:\n//   - um erro de sintaxe: a versao em execucao continua, e o erro aparece\n//     no stderr;\n//   - um parametro novo em `atualizar` (mudando a chamada em `main`): a troca\n//     e recusada, porque `main` esta em execucao e chama a versao antiga;\n//   - uma vein nova chamada por `desenhar`, ou um global novo (comeca com o\n//     valor inicial; os globais que ja existiam mantem o valor).\n//\n// Sem `ofs refract` (ofs run / ofs build), o laco da so algumas voltas.\n\nclaim rift\n\nextern vein usleep(us: u32) -> i32\nextern vein getenv(name: obsidian) -> obsidian\n\nforge passos: stone = 0;\nforge energia: stone = 10;\n\n// regra do estado: edite e salve\nvein atualizar(e: stone) -> stone {\n    forge novo = e + 3;\n    if (novo > 40) { novo = 10; }\n    return novo;\n}\n\nvein barra(n: stone) -> obsidian {\n    forge s = \"\";\n    forge i = 0;\n    while (i < n) {\n        s = s + \"#\";\n        i++;\n    }\n    return s;\n}\n\n// saida de cada volta: edite e salve\nvein desenhar(p: stone, e: stone) -> void {\n    echo(\"passo \" + ofs_stone_to_obsidian(p) + \"  energia \" + ofs_stone_to_obsidian(e) + \"  \" + barra(e / 2));\n}\n\ncore main() {\n    forge voltas = 4;\n    forge modo: obsidian = getenv(\"OFS_REFRACT\");\n    if (modo != null && ofs_str_eq(modo, \"1\")) { voltas = 100000; }\n    while (passos < voltas) {\n        passos = passos + 1;\n        energia = atualizar(energia);\n        desenhar(passos, energia);\n        if (voltas > 4) { usleep(500000); }\n    }\n}\n"
  },
  {
    "id": "saudacao",
    "nome": "Saudacao",
    "descricao": "lê texto digitado com etch",
    "codigo": "attach {io};\n\ncore main() {\n    // Declaração das variáveis vazias\n    forge saudacao: obsidian = \"\";\n    forge nome: obsidian = \"\";\n\n    saudacao = etch(\"Digite a saudacao (ex: Hello World): \");\n    nome = etch(\"Digite seu nome: \");\n\n    // Exibe o resultado final\n    echo(saudacao + \", \" + nome + \"!\");\n}\n"
  },
  {
    "id": "showcase",
    "nome": "Showcase",
    "descricao": "tour geral pela linguagem",
    "codigo": "// Comprehensive OFS showcase focused on features that currently work end-to-end.\n\nclaim abyss\n\nattach {terminal-colors}\n\nextern vein ofs_pow(base: crystal, exp: crystal) -> crystal\nextern vein ofs_sqrt(val: crystal) -> crystal\nextern vein ofs_str_len(s: obsidian) -> stone\nextern vein ofs_stone_to_obsidian(v: stone) -> obsidian\n\nmonolith Hero {\n    name: obsidian\n    hp: stone\n    speed: crystal\n}\n\nvein separator(title: obsidian) -> void {\n    echo(\"\");\n    echo(\"=== \" + title + \" ===\");\n}\n\nvein add(a: stone, b: stone) -> stone {\n    return a + b;\n}\n\nvein accelerate(value: crystal, factor: crystal) -> crystal {\n    return value * factor;\n}\n\ncore main() {\n    separator(\"Obsid Block + 3-part command\");\n\n    // C-style cycle has 3 parts: init; condition; step\n    cycle (forge cmd_i: stone = 0; cmd_i < 3; cmd_i++) {\n        echo(cmd_i);\n    }\n\n    if (1 == 1) {\n        echo(\"block closed with obsid\");\n    }\n\n    separator(\"Typed And Inferred Commands\");\n\n    // Explicitly typed (tipada)\n    forge typed_count: stone = 5;\n    forge typed_price: crystal = 9.5;\n    forge typed_name: obsidian = \"typed\";\n    echo(typed_count);\n    echo(typed_price);\n    echo(typed_name);\n\n    // Inferred (nao tipada)\n    forge inferred_count = 12;\n    forge inferred_ratio = 2.75;\n    forge inferred_name = \"inferred\";\n    echo(inferred_count);\n    echo(inferred_ratio);\n    echo(inferred_name);\n\n    separator(\"Numbers\");\n\n    const bonus: stone = 7;\n    forge total: stone = add(10, 20);\n    total += bonus;\n    echo(total);\n\n    forge ratio: crystal = total as crystal;\n    ratio = ratio / 3.0;\n    echo(ratio);\n\n    separator(\"Arrays And Loops\");\n\n    forge values = [2, 4, 6, 8, 10];\n    forge sum: stone = 0;\n\n    cycle (value in values) {\n        sum += value;\n    }\n    echo(sum);\n\n    cycle (forge i = 0; i < 5; i++) {\n        echo(values[i]);\n    }\n\n    forge countdown: stone = 3;\n    while (countdown > 0) {\n        echo(countdown);\n        countdown -= 1;\n    }\n\n    separator(\"Strings\");\n\n    forge report: obsidian = \"sum=\" + ofs_stone_to_obsidian(sum);\n    echo(report);\n    echo(ofs_str_len(report));\n\n    separator(\"Terminal Colors\");\n    echo_red(\"foreground red\");\n    echo_on_blue(\"highlighted string with blue background\");\n    color_bg_echo(ansi_yellow(), ansi_bg_purple(), \"yellow on purple\");\n\n    separator(\"Pointers\");\n\n    forge x: stone = 10;\n    fracture {\n        shard p: *stone = &x;\n        *p = *p + 32;\n    }\n    echo(x);\n\n    separator(\"Memory Modes\");\n\n    // fracture: safe pointer usage\n    fracture {\n        shard safe_ptr: *stone = &x;\n        *safe_ptr = *safe_ptr + 1;\n    }\n\n    // abyss: unsafe/unrestricted memory operations\n    abyss {\n        shard raw_ptr: *stone = &x;\n        *raw_ptr = *raw_ptr + 1;\n    }\n\n    // tectonic prefixes preserve the corresponding low-level block.\n    tectonic fracture {\n        shard alias_ptr: *stone = &x;\n        *alias_ptr = *alias_ptr + 1;\n    }\n\n    tectonic bedrock {\n        shard native_ptr: *stone = &x;\n        *native_ptr = *native_ptr + 1;\n    }\n\n    echo(x);\n\n    separator(\"Structs\");\n\n    forge hero: Hero;\n    hero.name = \"Obsidian Knight\";\n    hero.hp = 120;\n    hero.speed = accelerate(1.5, 2.0);\n    echo(hero.name);\n    echo(hero.hp);\n    echo(hero.speed);\n\n    separator(\"Runtime Math\");\n\n    forge power: crystal = ofs_pow(2.0, 8.0);\n    forge root: crystal = ofs_sqrt(81.0);\n    echo(power);\n    echo(root);\n\n    separator(\"Done\");\n    echo(\"OFS showcase completed\");\n    echo(\"END\");\n}\n"
  },
  {
    "id": "small_ints",
    "nome": "Small Ints",
    "descricao": "inteiros de largura fixa (u8, i16…)",
    "codigo": "core main() {\n    forge r: u8 = 255;\n    forge g: u8 = 128;\n    forge b: u8 = 0;\n\n    forge pixel: u32 = (r as u32 << 16) | (g as u32 << 8) | (b as u32);\n    echo(pixel);\n\n    forge canal: u8 = (pixel >> 16) as u8;\n    echo(canal);\n}\n"
  },
  {
    "id": "string_ops",
    "nome": "String Ops",
    "descricao": "operações com strings",
    "codigo": "// Demonstrating string operations\nextern vein ofs_str_len(s: obsidian) -> stone\nextern vein ofs_str_concat(a: obsidian, b: obsidian) -> obsidian\n\ncore main() {\n    forge greeting: obsidian = \"Hello\";\n    forge name: obsidian = \"World\";\n    forge message: obsidian = greeting + \", \" + name + \"!\";\n    echo(message);\n\n    // String concatenation with +=\n    forge result: obsidian = \"OFS\";\n    result += \" is \";\n    result += \"awesome!\";\n    echo(result);\n\n    // String length via extern\n    forge len: stone = ofs_str_len(message);\n    echo(len);\n}\n"
  },
  {
    "id": "structs",
    "nome": "Structs",
    "descricao": "estruturas de dados com monolith",
    "codigo": "monolith Player {\n    name: obsidian\n    hp:   stone\n    speed: crystal\n}\n\nvein greet(p: Player) -> void {\n    echo(p.name);\n    echo(p.hp);\n}\n\ncore main() {\n    forge hero: Player;\n    hero.name = \"Obsidian Knight\";\n    hero.hp   = 100;\n    hero.speed = 1.5;\n    greet(hero);\n}\n"
  },
  {
    "id": "test_webserver_simple",
    "nome": "Test Webserver Simple",
    "descricao": "servidor web mínimo",
    "codigo": "attach {F:../stdlib/webserver.ofs}\n\ncore main() {\n    echo(\"Testing webserver library...\");\n    forge resp = http_response(200, MIME_JSON, \"{}\");\n    echo(\"Response created\");\n}\n"
  },
  {
    "id": "type_cast",
    "nome": "Type Cast",
    "descricao": "conversões de tipo",
    "codigo": "// Demonstrating type casting with 'as' keyword\ncore main() {\n    forge x: stone = 42;\n    forge y: crystal = x as crystal;\n    echo(y);\n\n    forge pi: crystal = 3.14159;\n    forge rounded: stone = pi as stone;\n    echo(rounded);\n\n    forge flag: bool = true;\n    forge num: stone = flag as stone;\n    echo(num);\n}\n"
  },
  {
    "id": "variables",
    "nome": "Variables",
    "descricao": "variáveis e tipos básicos",
    "codigo": "// OFS Example: Variables and type inference\n// Demonstrates: forge, type inference, explicit types, compound assignment\n\ncore main() {\n    // Type inference\n    forge name = \"Obsidian\";\n    forge count = 42;\n    forge pi = 3.14159;\n    forge active = true;\n\n    echo(name);\n    echo(count);\n    echo(pi);\n    echo(active);\n\n    // Explicit types\n    forge score: stone = 100;\n    forge ratio: crystal = 0.75;\n\n    // Compound assignment\n    score += 50;\n    echo(score);     // 150\n\n    score -= 25;\n    echo(score);     // 125\n\n    score *= 2;\n    echo(score);     // 250\n\n    // Increment / decrement\n    forge i: stone = 0;\n    i++;\n    i++;\n    i++;\n    echo(i);         // 3\n}\n"
  },
  {
    "id": "webserver_demo",
    "nome": "Webserver demo",
    "descricao": "servidor web com rotas",
    "codigo": "// Example: Simple HTTP Server Utilities (webserver library showcase)\n// This demonstrates what's available before socket support is added\n\nattach {F:../stdlib/webserver.ofs}\n\ncore main() {\n    echo(\"=== OFS Webserver Library Demo ===\\n\");\n    \n    // Test 1: HTTP Response Building\n    echo(\"Test 1: Building HTTP Responses\");\n    forge ok_response = http_response(200, MIME_JSON, \"{\\\"status\\\":\\\"ok\\\"}\");\n    echo(\"Response length: \" + ofs_stone_to_obsidian(ofs_str_len(ok_response)));\n    echo(\"\");\n    \n    // Test 2: JSON Building\n    echo(\"Test 2: Building JSON Objects\");\n    forge json = \"{\" + json_string(\"name\", \"Alice\") + \",\" + json_number(\"age\", 30) + \"}\";\n    echo(\"JSON: \" + json);\n    echo(\"\");\n    \n    // Test 3: Status Code Mapping\n    echo(\"Test 3: HTTP Status Messages\");\n    echo(\"200 -> \" + status_text(200));\n    echo(\"404 -> \" + status_text(404));\n    echo(\"500 -> \" + status_text(500));\n    echo(\"\");\n    \n    // Test 4: MIME Types\n    echo(\"Test 4: MIME Type Detection\");\n    echo(\"style.css -> \" + get_mime_type(\"style.css\"));\n    echo(\"data.json -> \" + get_mime_type(\"data.json\"));\n    echo(\"page.html -> \" + get_mime_type(\"page.html\"));\n    echo(\"\");\n    \n    // Test 5: Error Response\n    echo(\"Test 5: Error Response Building\");\n    forge error_json = http_response(404, MIME_JSON, json_string(\"error\", \"Resource not found\"));\n    echo(\"Error response length: \" + ofs_stone_to_obsidian(ofs_str_len(error_json)));\n    echo(\"\");\n    \n    // Test 6: HTML Generation\n    echo(\"Test 6: HTML Page Generation\");\n    forge html = html_page(\"Welcome\", \"<h1>Hello World</h1><p>This is a test page</p>\");\n    echo(\"HTML page length: \" + ofs_stone_to_obsidian(ofs_str_len(html)));\n    echo(\"\");\n    \n    // Test 7: Logging\n    echo(\"Test 7: Server Logging\");\n    log_request(\"GET\", \"/api/users\", 200);\n    log_request(\"POST\", \"/api/users\", 201);\n    log_request(\"GET\", \"/api/notfound\", 404);\n    echo(\"[INFO] Server initialized on port 8080\");\n    echo(\"[ERROR] Connection timeout on client socket\");\n    echo(\"\");\n    \n    echo(\"=== All Tests Completed ===\");\n}\n"
  },
  {
    "id": "while_loop",
    "nome": "While Loop",
    "descricao": "laço while clássico",
    "codigo": "// Demonstrating while loop syntax\ncore main() {\n    forge count: stone = 10;\n\n    // Count down using while\n    while (count > 0) {\n        echo(count);\n        count -= 1;\n    }\n    echo(\"Liftoff!\");\n\n    // Find first power of 2 greater than 1000\n    forge n: stone = 1;\n    while (n <= 1000) {\n        n = n * 2;\n    }\n    echo(n);\n}\n"
  }
];
