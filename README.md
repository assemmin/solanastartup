# Solana Guestbook

On-chain гостевая книга на Solana (devnet). Пользователь подключает кошелёк, оставляет сообщение до 280 символов, и оно записывается в блокчейн.

- Program ID: 7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr
- Explorer: https://explorer.solana.com/address/7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr?cluster=devnet
- Демо: (добавь ссылку после деплоя на Vercel)

## Запуск фронтенда

cd web && npm install --legacy-peer-deps && npm run dev

В Phantom включи Testnet Mode и выбери Devnet. Тестовые SOL: https://faucet.solana.com

## Программа и тесты

cd guestbook && anchor build && anchor test --skip-local-validator --skip-deploy

Стек: Rust + Anchor, React + Vite, Solana Wallet Adapter.
