/* Stubs de sistema para o interpretador em wasm32 (playground).
 * Nenhuma operação real é feita: funções que retornam erro avisam via env.js_write_err
 * "nao suportado no playground: <nome>". exit/_exit chamam env.js_exit e param.
 * Lista conferida com o código do interpretador: relatorios/14-simbolos-runtime-interp.md
 * não existe, então a lista veio do pedido; conferir depois. */
#include <stddef.h>
#include <stdint.h>

#define IMPORT(name) __attribute__((import_module("env"), import_name(name)))
IMPORT("js_write") void js_write(const char *p, size_t n);
IMPORT("js_write_err") void js_write_err(const char *p, size_t n);
IMPORT("js_exit") void js_exit(int32_t code);
IMPORT("agora") double agora(void); /* segundos desde a época, dado pelo host */

size_t strlen(const char *s); /* definida em runtime.c */
void *ofs_alloc(long long size);
void ofs_free(void *p);
size_t strlen(const char *s);
void *memcpy(void *d, const void *s, long long n);
static int strcmp(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return (unsigned char)*a - (unsigned char)*b;
}

typedef int64_t i64;
struct timespec_wasm { i64 tv_sec; int32_t tv_nsec; };

static void nao_suportado(const char *nome) {
    static const char pre[] = "nao suportado no playground: ";
    js_write_err(pre, sizeof pre - 1);
    js_write_err(nome, strlen(nome));
    js_write_err("\n", 1);
}

/* ---------- carga dinâmica ---------- */
void *dlopen(const char *arq, int modo) { (void)arq; (void)modo; nao_suportado("dlopen"); return 0; }
void *dlsym(void *h, const char *nome) { (void)h; (void)nome; nao_suportado("dlsym"); return 0; }
int dlclose(void *h) { (void)h; nao_suportado("dlclose"); return -1; }

/* ---------- processos ---------- */
int system(const char *cmd) { (void)cmd; nao_suportado("system"); return -1; }
int fork(void) { nao_suportado("fork"); return -1; }
int pipe(int fds[2]) { (void)fds; nao_suportado("pipe"); return -1; }
int waitpid(int pid, int *st, int opt) { (void)pid; (void)st; (void)opt; nao_suportado("waitpid"); return -1; }
int kill(int pid, int sig) { (void)pid; (void)sig; nao_suportado("kill"); return -1; }
long long raise(long long sig) { (void)sig; nao_suportado("raise"); return -1; }
int prctl(int op, ...) { (void)op; nao_suportado("prctl"); return -1; }
int getppid(void) { nao_suportado("getppid"); return -1; }
long long getpid(void) { nao_suportado("getpid"); return -1; }

void _exit(int code) { nao_suportado("_exit"); js_exit(code ? code : 1); __builtin_trap(); }
static void erro_flush(void);
/* exit: sai de verdade; antes descarrega o texto de erro acumulado no stderr */
void exit(long long code) { erro_flush(); js_exit((int)(code ? code : 1)); __builtin_trap(); }

/* ---------- descritores e arquivos ---------- */
int dup(int fd) { (void)fd; nao_suportado("dup"); return -1; }
int dup2(int a, int b) { (void)a; (void)b; nao_suportado("dup2"); return -1; }
int mkdir(const char *p, unsigned mode) { (void)p; (void)mode; nao_suportado("mkdir"); return -1; }
long long rmdir(const char *p) { (void)p; nao_suportado("rmdir"); return -1; }
long long remove(const char *p) { (void)p; nao_suportado("remove"); return -1; }
char *getcwd(char *buf, size_t n) { (void)buf; (void)n; nao_suportado("getcwd"); return 0; }

/* Arquivos: só o caminho permitido pelo playground usa estas funções; aqui tudo falha. */
/* ---- sistema de arquivos virtual: o navegador carrega a biblioteca (ofs_vfs_put).
 * Caminhos sao normalizados como absolutos: "../x" e "x" viram "/x". So leitura. */
typedef struct vfile { char *nome; unsigned char *dados; long long n; struct vfile *prox; } vfile;
typedef struct { vfile *f; long long pos; } vhandle;
static vfile *vfs_head;

static void norm_caminho(const char *p, char *out, unsigned long cap) {
    unsigned long starts[64], lens[64]; unsigned nseg = 0;
    unsigned long i = 0;
    while (p[i]) {
        while (p[i] == '/') i++;
        if (!p[i]) break;
        unsigned long s0 = i;
        while (p[i] && p[i] != '/') i++;
        unsigned long l = i - s0;
        if (l == 1 && p[s0] == '.') continue;
        if (l == 2 && p[s0] == '.' && p[s0 + 1] == '.') { if (nseg) nseg--; continue; }
        if (nseg < 64) { starts[nseg] = s0; lens[nseg] = l; nseg++; }
    }
    unsigned long o = 0;
    for (unsigned k = 0; k < nseg; k++) {
        if (o + lens[k] + 2 > cap) break;
        out[o++] = '/';
        for (unsigned long j = 0; j < lens[k]; j++) out[o++] = p[starts[k] + j];
    }
    if (o == 0) out[o++] = '/';
    out[o] = 0;
}

void ofs_vfs_put(const char *nome, const char *dados, long long n) {
    char cam[1024];
    norm_caminho(nome, cam, sizeof cam);
    vfile *f = ofs_alloc(sizeof(vfile));
    f->nome = ofs_alloc((long long)strlen(cam) + 1);
    memcpy(f->nome, cam, strlen(cam) + 1);
    f->dados = ofs_alloc(n + 1);
    memcpy(f->dados, dados, (size_t)n);
    f->n = n;
    f->prox = vfs_head;
    vfs_head = f;
}

static vfile *vfs_busca(const char *p) {
    char cam[1024];
    norm_caminho(p, cam, sizeof cam);
    for (vfile *f = vfs_head; f; f = f->prox) if (strcmp(f->nome, cam) == 0) return f;
    return 0;
}

void *fopen(const char *p, const char *m) {
    if (m[0] != 'r') { nao_suportado("fopen (escrita)"); return 0; }
    vfile *f = vfs_busca(p);
    if (!f) return 0;
    vhandle *h = ofs_alloc(sizeof(vhandle));
    h->f = f; h->pos = 0;
    return h;
}
long long fread(void *b, long long s, long long n, void *f) {
    vhandle *h = f;
    long long want = s * n, left = h->f->n - h->pos;
    if (want > left) want = left;
    if (want <= 0) return 0;
    memcpy(b, h->f->dados + h->pos, (size_t)want);
    h->pos += want;
    return want / s;
}
long long fwrite(const void *b, long long s, long long n, void *f) { (void)b; (void)s; (void)n; (void)f; nao_suportado("fwrite"); return 0; }
int fclose(void *f) { (void)f; return 0; }
int fseek(void *f, long long off, long long wh) {
    vhandle *h = f;
    long long base = wh == 0 ? 0 : wh == 1 ? h->pos : h->f->n;
    if (base + off < 0 || base + off > h->f->n) return -1;
    h->pos = base + off;
    return 0;
}
long long ftell(void *f) { return ((vhandle *)f)->pos; }

/* pow/sqrt sem libm: sqrt e o instrucao do wasm; pow por log/exp proprios */
static double ln_(double x) {
    /* ln(x) = k*ln2 + ln(m), m em [0.7, 1.4) */
    int k = 0;
    while (x > 1.4) { x /= 2; k++; }
    while (x < 0.7) { x *= 2; k--; }
    double y = (x - 1) / (x + 1), y2 = y * y, t = y, s = 0;
    for (int i = 1; i < 80; i += 2) { s += t / i; t *= y2; }
    return 2 * s + k * 0.69314718055994530942;
}
static double exp_(double x) {
    int k = 0;
    while (x > 0.5) { x -= 0.69314718055994530942; k++; }
    while (x < -0.5) { x += 0.69314718055994530942; k--; }
    double t = 1, s = 1;
    for (int i = 1; i < 30; i++) { t *= x / i; s += t; }
    while (k > 0) { s *= 2; k--; }
    while (k < 0) { s /= 2; k++; }
    return s;
}
double m_pow(double b, double e) {
    if (e == 0) return 1;
    if (b == 0) return e > 0 ? 0 : 1.0 / 0.0;
    long long ie = (long long)e;
    if ((double)ie == e && ie > -1024 && ie < 1024) {
        double r = 1, x = b;
        long long n = ie < 0 ? -ie : ie;
        while (n) { if (n & 1) r *= x; x *= x; n >>= 1; }
        return ie < 0 ? 1 / r : r;
    }
    if (b < 0) return 0.0 / 0.0;
    return exp_(e * ln_(b));
}
double m_sqrt(double x) { return __builtin_sqrt(x); }
/* ponteiros do interpretador: enderecos como inteiros (*stone no OFS) */
long long ofs_alloc_addr(long long n) { return (long long)(unsigned long)ofs_alloc(n); }
void ofs_free_addr(long long p) { ofs_free((void *)(unsigned long)p); }
long long ofs_strlen_addr(long long p) { return (long long)strlen((const char *)(unsigned long)p); }
/* reset de cor do ofs_echo_color (ESC [ 0 m) */
const char *ofs_wasm_reset(void) { return "\x1b[0m"; }
int fputs(const char *s, void *f) { (void)s; (void)f; nao_suportado("fputs"); return -1; }

/* ---------- ambiente e tempo (mínimo permitido) ---------- */
/* variaveis que o compilador le no playground; o resto e vazio */
char *getenv(const char *nome) {
    if (strcmp(nome, "OFS_STDLIB_PATH") == 0) return "/stdlib";
    if (strcmp(nome, "OFS_HOST_OS") == 0) return "Linux";
    static char vazio[1];
    return vazio;
}

int clock_gettime(int clk, void *ts) {
    (void)clk;
    struct timespec_wasm *t = ts;
    double s = agora();
    t->tv_sec = (i64)s;
    t->tv_nsec = (int32_t)((s - (double)t->tv_sec) * 1e9);
    return 0;
}

int usleep(unsigned us) { (void)us; nao_suportado("usleep"); return -1; }

/* ---- ponte de E/S do interpretador (driver wasm) ---- */
/* write(fd, buf, n): fd 1 vai para saida, fd 2 para o buffer de erro (ofs_erro). */
static char erro_buf[4096];
static unsigned long erro_len;
long long write(long long fd, const void *buf, long long n) {
    if (fd == 2) {
        const char *p = buf;
        for (unsigned long i = 0; i < n && erro_len < sizeof(erro_buf) - 1; i++) erro_buf[erro_len++] = p[i];
        erro_buf[erro_len] = 0;
        return n;
    }
    js_write(buf, n);
    return n;
}
long long fflush(void *f) { (void)f; return 0; }
void __ofs_str_forget(void *s) { (void)s; }
/* ofs_erro(): texto acumulado dos erros de compilacao (C com NUL, ou vazio) */
const char *ofs_erro(void) { erro_buf[erro_len] = 0; return erro_buf; }
static void erro_flush(void) { if (erro_len) js_write_err(erro_buf, erro_len); erro_len = 0; }
/* Modos do ofs fora do playground (refract, fossil): recusados antes de rodar.
 * ofs_run e um wrapper: o IR gerado exporta como ofs_run_ir (build.sh/postprocess). */
static int modo_recusado;
void ofs_modo(const char *m, long long n) {
    modo_recusado = 1;
    erro_len = 0;
    const char *pre = "modo '";
    const char *pos = "' nao suportado no playground: use o ofs na sua maquina\n";
    for (const char *q = pre; *q; q++) write(2, q, 1);
    write(2, m, n);
    for (const char *q = pos; *q; q++) write(2, q, 1);
}
long long ofs_run_ir(const char *fonte);
long long ofs_run(const char *fonte) {
    if (modo_recusado) return -1;
    return ofs_run_ir(fonte);
}
