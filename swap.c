// Atomic exchange on one volume. No privileges or deletion are requested.
#include <stdio.h>
#include <sys/stat.h>
#include <string.h>
static int bundle(const char *p) {
    const char *leaf = strrchr(p, '/');
    struct stat s;
    return p[0]=='/' && leaf && !strcmp(leaf, "/Plume Studio.app") &&
           !lstat(p, &s) && S_ISDIR(s.st_mode);
}
int main(int argc, char **argv) {
    if (argc != 3 || !bundle(argv[1]) || !bundle(argv[2])) return 2;
    if (renamex_np(argv[1], argv[2], RENAME_SWAP)) {
        perror("Plume Studio"); return 1;
    }
    return 0;
}
