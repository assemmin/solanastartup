# cpi_composer — композиция Solana-программ через CPI

Одна инструкция `pay_with_receipt` атомарно вызывает 4 существующие программы:

| # | Программа | Адрес | Что делает |
|---|-----------|-------|-----------|
| 1 | System Program | `1111…1111` | `transfer` комиссии в казну |
| 2 | Associated Token Program | `ATokenGPv…` | создаёт ATA пользователя |
| 3 | SPL Token Program | `Tokenkeg…` | `mint_to` награды (PDA подписывает через `invoke_signed`) |
| 4 | SPL Memo Program | `MemoSq4g…` | пишет чек в логи |

## Ключевые идеи
- **CPI** — `CpiContext::new` (подпись пользователя пробрасывается) и `new_with_signer` (подпись PDA).
- **PDA как authority** — mint принадлежит PDA `config`, наградить может только программа.
- **Атомарность** — ошибка в любом CPI откатывает все остальные.
- Композиция без доверия: чужие программы не меняются, мы только вызываем их интерфейс.

## Запуск
```bash
yarn install
anchor build
anchor keys sync      # подставит реальный program id
anchor test           # поднимет локальный валидатор и прогонит тесты
```
