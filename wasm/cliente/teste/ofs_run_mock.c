/* Mock de interpretador OFS para testar o worker: ecoa o programa,
 * e se começar com "!" simula erro de compilação via ofs_erro().
 * Contrato do worker (worker-ofs.js): ofs_run(ptr) -> i64, texto terminado em NUL.
 * Build (o .wasm versionado sai daqui):
 *   clang --target=wasm32 -O2 -fno-builtin -nostdlib -Wl,--no-entry -Wl,--allow-undefined \
 *     -Wl,--export=ofs_run -Wl,--export=ofs_alloc -Wl,--export=ofs_erro \
 *     -Wl,--strip-all -o ofs_run_mock.wasm ofs_run_mock.c
 * --strip-all torna o build reproduzivel (sem ele o linker grava um nome temporario aleatorio). */
extern void js_write(const char *p, unsigned long long n);
extern void js_write_err(const char *p, unsigned long long n);

static char heap[65536];
static unsigned long topo;
static char *erro;

void *ofs_alloc(unsigned long long n) {
    void *p = heap + topo;
    topo += (unsigned long)((n + 7) & ~7ULL);
    return p;
}

const char *ofs_erro(void) { return erro; }

static void grava_erro(void) {
    static const char msg[] = "linha 1: erro de sintaxe\n";
    char *d = ofs_alloc(sizeof msg);
    for (unsigned long i = 0; i < sizeof msg; i++) d[i] = msg[i];
    erro = d;
}

long long ofs_run(const char *p) {
    unsigned long long n = 0;
    while (p[n]) n++;
    if (n > 0 && p[0] == '!') { grava_erro(); return -1; }
    js_write(p, n);
    return 0;
}
