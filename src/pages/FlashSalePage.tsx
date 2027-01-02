import { Link } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { FlashDeals } from '../components/book/FlashDeals'
import { QuickAdd } from '../components/book/QuickAdd'
import { Countdown } from '../components/ui/Countdown'
import { useShop } from '../context/shop'
import { useCatalogue } from '../hooks/useCatalogue'
import { useTiers } from '../hooks/useStorefront'
import { availableCopies } from '../services/orders'
import { earlyInWords } from '../services/tiers'

export function FlashSalePage() {
  const { state, status } = useShop()
  const tiers = useTiers()
  const flash = state.flash?.items.length ? state.flash : null
  const others = useCatalogue().filter((book) => availableCopies(state, book.id) > 0).slice(0, 4)

  return (
    <section className="container-page pt-10 pb-24">
      <title>Flash sale | BookWorld</title>
      <meta name="description" content="Sách giảm giá trong vài giờ, mỗi cuốn có số suất giới hạn." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Flash sale {flash && <em className="serif">{flash.title}</em>}
      </h1>
      {flash ? (
        <>
          <Countdown flash={flash} className="mt-4 text-xl" />
          {!flash.running && flash.opensAt === flash.startsAt && (
            <p className="mt-1">
              {tiers
                .filter(({ earlyMinutes }) => earlyMinutes > 0)
                .map((tier) => `${tier.name} vào sớm ${earlyInWords(tier)}`)
                .join(', ')}
              .{' '}
              <Link to="/membership" className="font-bold underline underline-offset-4">
                Xem các gói
              </Link>
            </p>
          )}
          <p className="mt-2 mb-10 max-w-[40.6em]">
            Giảm theo gói, voucher và điểm vẫn áp dụng trên giá sale. Hết suất thì sách bán tiếp giá thường.
          </p>
          <FlashDeals flash={flash} />
        </>
      ) : (
        <>
          <p className="mt-4 text-lg">{status === 'loading' ? 'Đang tải đợt sale…' : 'Hiện chưa có đợt flash sale nào.'}</p>
          <p className="mt-2 flex flex-wrap gap-x-8">
            <Link to="/store" className="text-link">
              Chọn sách ở cửa hàng
            </Link>
            <Link to="/vouchers" className="text-link">
              Voucher
            </Link>
          </p>
          {status !== 'loading' && (
            <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4 lg:gap-x-10">
              {others.map((book) => (
                <li key={book.id}>
                  <BookCard book={book} />
                  <QuickAdd book={book} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
