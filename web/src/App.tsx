import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnchorProvider, Program } from '@anchor-lang/core'
import { Keypair, PublicKey } from '@solana/web3.js'
import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react'
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui'
import idl from './guestbook.json'

// кошелёк-заглушка, чтобы читать сообщения без подключения
const dummyWallet = {
  publicKey: PublicKey.default,
  signTransaction: async (t: any) => t,
  signAllTransactions: async (t: any) => t,
}

type Msg = { key: string; author: string; text: string; time: number }

export default function App() {
  const { connection } = useConnection()
  const wallet = useAnchorWallet()
  const [text, setText] = useState('')
  const [messages, setMessages] = useState<Msg[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [lastSig, setLastSig] = useState('')

  const program = useMemo(() => {
    const provider = new AnchorProvider(
      connection,
      (wallet ?? dummyWallet) as any,
      { commitment: 'confirmed' }
    )
    return new Program(idl as any, provider) as any
  }, [connection, wallet])

  const load = useCallback(async () => {
    try {
      const all = await program.account.message.all()
      setMessages(
        all
          .map((m: any) => ({
            key: m.publicKey.toBase58(),
            author: m.account.author.toBase58(),
            text: m.account.text,
            time: m.account.time.toNumber(),
          }))
          .sort((a: Msg, b: Msg) => b.time - a.time)
      )
    } catch (e: any) {
      setError('Не удалось загрузить сообщения: ' + String(e.message).slice(0, 100))
    } finally {
      setLoading(false)
    }
  }, [program])

  useEffect(() => { load() }, [load])

  const send = async () => {
    if (!wallet) return
    setSending(true)
    setError('')
    try {
      const kp = Keypair.generate()
      const sig = await program.methods
        .post(text)
        .accountsPartial({ message: kp.publicKey })
        .signers([kp])
        .rpc()
      setLastSig(sig)
      setText('')
      await load()
    } catch (e: any) {
      const msg = String(e.message ?? e)
      setError(
        msg.includes('User rejected')
          ? 'Транзакция отклонена'
          : 'Ошибка: ' + msg.slice(0, 120)
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <div style={{ maxWidth: 600, margin: '40px auto', padding: 16 }}>
      <WalletMultiButton />
      <h1>On-chain гостевая книга (Solana)</h1>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={280}
        placeholder="Оставь сообщение (до 280 символов)"
        style={{ width: '100%', height: 80 }}
      />
      <button onClick={send} disabled={!wallet || !text || sending}>
        {!wallet ? 'Подключи кошелёк' : sending ? 'Подтверди и жди…' : 'Отправить'}
      </button>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {lastSig && (
        <p>
          <a
            href={`https://explorer.solana.com/tx/${lastSig}?cluster=devnet`}
            target="_blank"
          >
            Смотреть транзакцию в Explorer
          </a>
        </p>
      )}

      <h2>Сообщения</h2>
      {loading && <p>Загрузка…</p>}
      {!loading && messages.length === 0 && <p>Пока нет сообщений.</p>}
      {messages.map((m) => (
        <div key={m.key} style={{ borderBottom: '1px solid #ddd', padding: '8px 0' }}>
          <small>
            {m.author.slice(0, 4)}…{m.author.slice(-4)} ·{' '}
            {new Date(m.time * 1000).toLocaleString()}
          </small>
          <p>{m.text}</p>
        </div>
      ))}
    </div>
  )
}
