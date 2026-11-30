#include <stdio.h>
#include <string.h>

void login() {
    char authenticated = 0;   // флаг доступа
    char username[32];        // буфер БЕЗ проверки длины

    printf("Username: ");
    gets(username);           // <-- УЯЗВИМОСТЬ: gets() не ограничивает длину ввода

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
