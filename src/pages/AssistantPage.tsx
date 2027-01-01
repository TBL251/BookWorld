import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { useShop } from '../context/shop'
import { useCatalogue } from '../hooks/useCatalogue'
import { books } from '../data/books'
import { describe, examples, missing, recommend, understand } from '../services/assistant'
import { bookPrice } from '../services/flashSale'
import { availableCopies } from '../services/orders'
import type { Book } from '../types'
import './AssistantPage.css'

export function AssistantPage() {
  const { state, status } = useShop()
  const { length } = useCatalogue()
  const { accountId } = state
  const [given, setGiven] = useState<Answer | null>(null)
  // It leaves with the account that asked.
  const answer = given?.accountId === accountId ? given : null

  return (
    <>
      <title>Trợ lý tìm sách | BookWorld</title>
      <meta name="description" content="Mô tả cuốn sách bạn muốn đọc bằng một câu, trợ lý lọc danh mục giúp bạn." />
      <section className={`ask ${answer ? 'is-answered' : ''}`}>
        <h1 tabIndex={-1} className="text-display">
          Bạn muốn <em className="serif">đọc gì?</em>
        </h1>
        <p className="mt-3 max-w-[40.6em] text-lg" hidden={answer !== null}>
          Tả bằng một câu: chủ đề, tâm trạng, tác giả hay mức giá. Trợ lý tìm theo từ khóa trong {length} cuốn của cửa hàng,
          không phải AI.
        </p>
        {status === 'loading' ? <p className="mt-6">Đang tải…</p> : <Assistant key={accountId} accountId={accountId} onAnswer={setGiven} />}
      </section>
      {answer && <AnswerShelf key={answer.at} answer={answer} />}
    </>
  )
}

interface Answer {
  question: string
  understood: string[]
  books: Book[]
  /** What none of these books speaks of, or empty. */
  missing: string
  /** Asked for books on sale when there is none at all. */
  noSale: boolean
  accountId: string | null
  /** Tells two answers to the same question apart. */
  at: number
}

interface AssistantProps {
  accountId: string | null
  onAnswer: (answer: Answer) => void
}

function Assistant({ accountId, onAnswer }: AssistantProps) {
  const { state } = useShop()
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const question = inputRef.current!.value.trim()
    if (!question) {
      setError('Viết vài chữ về cuốn bạn muốn tìm.')
      inputRef.current!.focus()
      return
    }
    setError('')
    const request = understand(question)
    const priceOf = (book: Book) => bookPrice(state, book)
    const found = recommend(request, (book) => availableCopies(state, book.id), priceOf)
    const unknown = missing(request, found)
    onAnswer({
      question,
      accountId,
      at: Date.now(),
      understood: describe(unknown ? { ...request, typed: '' } : request),
      books: found,
      missing: unknown,
      noSale: request.onSale && books.every((book) => priceOf(book) === book.price),
    })
  }

  return (
    <>
      <form className="mt-8 w-full max-w-4xl" onSubmit={submit}>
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
          <button type="submit" className="button shrink-0">
            <span className="bw-fold">Tìm sách</span>
          </button>
        </div>
        <div id="question-note" className="mt-2 min-h-6">
          <p role="alert" className="font-medium text-error empty:hidden">
            {error}
          </p>
        </div>
      </form>

      <div role="group" aria-label="Câu hỏi mẫu" className="ask-examples mt-3 flex flex-wrap justify-center gap-x-6">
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
        {answer.missing && ` Không có cuốn nào nhắc tới “${answer.missing}”, dưới đây là những cuốn hợp với phần còn lại.`}
      </p>
      {answer.noSale ? (
        <p className="mt-4">
          Hiện không có cuốn nào đang giảm giá.{' '}
          <Link to="/vouchers" className="font-bold underline underline-offset-4">
            Xem voucher
          </Link>{' '}
          để giảm cho cả đơn.
        </p>
      ) : answer.books.length > 0 ? (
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
