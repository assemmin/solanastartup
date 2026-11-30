#include <stdio.h>
#include <string.h>

void login() {
    char username[32];
    int authenticated = 0;   // не влияет на безопасность, оставлено для сравнения

    printf("Username: ");

    // fgets ограничивает ввод размером буфера и не даёт переполнения
    if (fgets(username, sizeof(username), stdin) == NULL) {
        fprintf(stderr, "Input error\n");
        return;
    }

    // убираем завершающий перевод строки, если он есть
    username[strcspn(username, "\n")] = '\0';

    if (authenticated) {
        printf("[+] Access granted. Welcome, admin!\n");
    } else {
        printf("[-] Access denied for '%s'\n", username);
    }
}

int main() {
    login();
    return 0;
}
