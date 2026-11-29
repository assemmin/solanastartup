# 10week — Solana RPC, API и Blockchain Data Dashboard

Учебный проект **10week**: веб-дашборд, REST API и CLI-инспектор для работы с Solana JSON-RPC и аналитикой блокчейн-данных.

## Что реализовано

1. **Балансы аккаунта (`getBalance`, `getAccountInfo`)**
   - Отображение SOL-баланса и lamports через `@solana/kit` (`lamportsToSol`, `formatDecimalFixedPoint` без потери точности float).
   - Определение типа аккаунта (`Wallet / System`, `Program`, `Program Data / PDA`, `Uninitialized`), владельца и размера данных.

2. **Токены (`getTokenAccountsByOwner` для SPL Token и Token-2022)**
   - Параллельное чтение аккаунтов **SPL Token** (`TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`) и **Token-2022** (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`).
   - Определение расширений Token-2022 (`transferHook`, `metadataPointer`, `permanentDelegate` и др.), фильтрация по стандарту и скрытие нулевых балансов.

3. **Транзакции (`getSignaturesForAddress` + `getTransaction`)**
   - Запрос деталей транзакций с `maxSupportedTransactionVersion: 1` (поддержка **legacy**, **v0** с ALT `loadedAddresses` и **v1** SIMD-0385 с `transactionConfig`).
   - Расчёт SOL Δ и токен-дельт (`preTokenBalances` vs `postTokenBalances`), комиссии, потреблённых Compute Units (CU) и просмотр логов/инструкций в инспекторе.

4. **Активность программ (Program Activity)**
   - Агрегация всех top-level инструкций и внутренних CPI-вызовов (`meta.innerInstructions`).
   - Подсчёт числа вызовов, доли (%), успешности (%), среднего потребления CU и частоты типов инструкций по программам (Jupiter, Raydium, Orca, Marinade, SPL Token, Token-2022, System, Guestbook 9week и др.).

5. **RPC & API Explorer**
   - Живая телеметрия всех JSON-RPC вызовов с длительностью в миллисекундах.
   - Read-only JSON-RPC раннер с генерацией готовых `curl`-команд и REST API эндпоинтами.
   - Поддержка кластеров: **Mainnet-Beta**, **Devnet**, **Testnet**, **Localnet / Surfpool**, **Custom RPC** и встроенный **Demo Snapshot (Offline)**.

## Структура проекта

- `src/types.ts` — TypeScript-модели данных дашборда.
- `src/registry.ts` — справочник программ, токенов, кластеров и пресетов адресов.
- `src/rpc.ts` — клиент `@solana/kit`, парсинг транзакций (v1/v0/legacy), токен-аккаунтов и агрегация активности программ.
- `src/demo.ts` — офлайн-снимок `10week` с примерами v1/v0/legacy транзакций, SPL + Token-2022 и CPI.
- `src/server.ts` — Node HTTP сервер (статика + REST API).
- `src/cli.ts` — CLI-утилита для просмотра данных из терминала.
- `public/` — фронтенд-дашборд (`index.html`, `styles.css`, `app.js`).
- `tests/dashboard.test.ts` — автотесты парсинга, агрегации и HTTP API.

## Запуск

```bash
# 1. Установка зависимостей
npm install

# 2. Запуск веб-дашборда (http://127.0.0.1:3010)
npm run dev

# 3. Проверка в терминале (Demo Snapshot или живой кластер)
npm run inspect
npm run inspect -- 7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr devnet 10

# 4. Проверка типов и тесты
npm run typecheck
npm test
```
