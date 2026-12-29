import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { useShop } from '../context/shop'
import { useCatalogue } from '../hooks/useCatalogue'
import type { TierId } from '../data/membership'
import { books } from '../data/books'
import { isRemote } from '../lib/supabase'
import { describe, examples, recommend, understand } from '../services/assistant'
import { askQuota, type Quota } from '../services/assistantQuota'
import { bookPrice } from '../services/flashSale'
import { availableCopies } from '../services/orders'
import type { Book } from '../types'
import './AssistantPage.css'

export function AssistantPage() {
  const { state, status } = useShop()
  const { length } = useCatalogue()
  const { account, accountId } = state
  const [answer, setAnswer] = useState<Answer | null>(null)

  return (
    <>
      <title>Trợ lý tìm sách | BookWorld</title>
      <meta name="description" content="Mô tả cuốn sách bạn muốn đọc bằng một câu, trợ lý lọc danh mục giúp bạn." />
      <section className="ask">
        <h1 tabIndex={-1} className="text-display">
          Bạn muốn <em className="serif">đọc gì?</em>
        </h1>
        <p className="mt-3 max-w-[40.6em] text-lg">
          Tả bằng một câu: chủ đề, tâm trạng, tác giả hay mức giá. Trợ lý tìm theo từ khóa trong {length} cuốn của cửa hàng,
          không phải AI.
        </p>
        {status === 'loading' ? (
          <p className="mt-6">Đang tải…</p>
        ) : accountId && account ? (
          <Assistant key={`${accountId}-${account.tier}`} accountId={accountId} tier={account.tier} onAnswer={setAnswer} />
        ) : (
          <>
            <Link to="/account" className="button mt-6">
              <span className="bw-fold">{isRemote ? 'Đăng nhập để hỏi' : 'Chọn tài khoản demo'}</span>
            </Link>
            <p className="mt-4">
              Hoặc{' '}
              <Link to="/store" className="font-bold underline underline-offset-4">
                tự lọc ở cửa hàng
              </Link>
              , không cần tài khoản.
            </p>
          </>
        )}
      </section>
      {answer?.accountId === accountId && answer && <AnswerShelf key={answer.at} answer={answer} />}
    </>
  )
}

interface Answer {
  question: string
  understood: string[]
  books: Book[]
  accountId: string
  /** Tells two answers to the same question apart. */
  at: number
}

interface AssistantProps {
  accountId: string
  tier: TierId
  onAnswer: (answer: Answer) => void
}

function Assistant({ accountId, tier, onAnswer }: AssistantProps) {
  const { state } = useShop()
  const [quota, setQuota] = useState<Quota | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let current = true
    void askQuota(accountId, tier, false).then((result) => {
      if (current && result.ok) setQuota(result.quota)
    })
    return () => {
      current = false
    }
  }, [accountId, tier])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const question = inputRef.current!.value.trim()
    if (!question) {
      setError('Viết vài chữ về cuốn bạn muốn tìm. Câu trống không bị tính lượt.')
      inputRef.current!.focus()
      return
    }
    setBusy(true)
    setError('')
    const result = await askQuota(accountId, tier, true)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setQuota(result.quota)
    const request = understand(question)
    onAnswer({
      question,
      accountId,
      at: Date.now(),
      understood: describe(request),
      books: recommend(request, (book) => availableCopies(state, book.id), (book) => bookPrice(state, book)),
    })
  }

  return (
    <>
      <form className="mt-8 w-full max-w-4xl" onSubmit={(event) => void submit(event)}>
        <label htmlFor="question" className="block font-medium">
          Câu hỏi của bạn
        </label>
        <div className="mt-1 flex flex-col gap-4 sm:flex-row sm:items-end">
          <input
            id="question"
            ref={inputRef}
            type="text"
            maxLength={200}
            autoComplete="off"
            className="ask-field"
            aria-invalid={error ? true : undefined}
            aria-describedby="question-note"
          />
          <button type="submit" className="button shrink-0" disabled={busy}>
            <span className="bw-fold">{busy ? 'Đang tìm…' : 'Tìm sách'}</span>
          </button>
        </div>
        <div id="question-note" className="mt-2 min-h-6">
          <p role="alert" className="font-medium text-error empty:hidden">
            {error}
          </p>
          {quota && (
            <p>
              {quota.limit === null
                ? 'Gói của bạn hỏi không giới hạn.'
                : `Còn ${Math.max(0, quota.limit - quota.used)} trên ${quota.limit} lượt hôm nay.`}{' '}
              {quota.limit !== null && quota.used >= quota.limit && (
                <Link to="/membership" className="font-bold text-ink underline underline-offset-4">
                  Xem các gói
                </Link>
              )}
            </p>
          )}
        </div>
      </form>

      <div role="group" aria-label="Câu hỏi mẫu" className="mt-3 flex flex-wrap justify-center gap-x-6">
        {examples.map((example) => (
          <button
            key={example}
            type="button"
            className="min-h-11 text-left underline underline-offset-4"
            onClick={() => {
              inputRef.current!.value = example
              inputRef.current!.focus()
            }}
          >
            {example}
          </button>
        ))}
      </div>
    </>
  )
}

function AnswerShelf({ answer }: { answer: Answer }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <section className="container-page pt-14 pb-24">
      <h2 ref={headingRef} tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em] outline-none">
        {answer.books.length > 0 ? `${answer.books.length} cuốn hợp với bạn` : 'Chưa tìm được cuốn nào hợp'}
      </h2>
      <p className="mt-2 max-w-[47.3em] text-lg text-muted">
        Bạn hỏi: “{answer.question}”.{' '}
        {answer.understood.length > 0
          ? `Trợ lý hiểu là: ${answer.understood.join(', ')}.`
          : 'Trợ lý chưa nhận ra chủ đề, tác giả hay mức giá nào.'}
      </p>
      {answer.books.length > 0 ? (
        <ul className="answer-shelf mt-8 grid grid-cols-2 gap-x-5 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10">
          {answer.books.map((book) => (
            <li key={book.id}>
              <BookCard book={book} headingLevel="h3" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">
          Thử nêu một chủ đề như kinh tế, công nghệ, hoặc{' '}
          <Link to="/store" className="font-bold underline underline-offset-4">
            xem cả {books.length} cuốn
          </Link>
          .
        </p>
      )}
    </section>
  )
}
