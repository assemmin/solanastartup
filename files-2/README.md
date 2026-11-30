# Веб-интерфейс «Касса на Solana»

Фронтенд для программы `cpi_composer`: Vite + TypeScript, кошелёк Phantom, `@coral-xyz/anchor`.
После оплаты показывает чек с деревом CPI-вызовов, разобранным из логов транзакции.

Положите папку `app/` в корень проекта (рядом с `Anchor.toml`) и выполните:

## Запуск локально
Терминал 1 (из корня проекта, программа должна быть собрана через `anchor build`):
```bash
export PATH="/opt/homebrew/opt/gnu-tar/libexec/gnubin:$PATH"
solana-test-validator --reset \
  --bpf-program $(solana address -k target/deploy/cpi_composer-keypair.json) \
  target/deploy/cpi_composer.so
```

Терминал 2:
```bash
cd app
npm install
npm run dev
```
Откройте http://localhost:5173 (скрипт сам копирует IDL из `../target/idl`).

В Phantom: Настройки → Параметры разработчика → Тестовый режим → Solana Localnet.

## Сценарий
1. «Подключить Phantom».
2. «Получить 2 тестовых SOL».
3. При первом запуске «Настроить кассу» (создаёт конфиг и mint наград).
4. «Оплатить», затем подтвердить в Phantom. Справа напечатается чек.

## Devnet
`anchor deploy --provider.cluster devnet`, затем откройте `http://localhost:5173/?rpc=devnet`
и переключите Phantom на Devnet.
