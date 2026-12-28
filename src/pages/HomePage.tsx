import { FeaturedBooks } from '../components/home/FeaturedBooks'
import { GenreShelf } from '../components/home/GenreShelf'
import { Hero } from '../components/home/Hero'
import { MarkedQuote } from '../components/home/MarkedQuote'
import { MemberPrices } from '../components/home/MemberPrices'
import { MoodPicker } from '../components/home/MoodPicker'
import { useCatalogue } from '../hooks/useCatalogue'

export function HomePage() {
  const { length } = useCatalogue()

  return (
    <>
      <title>BookWorld: tìm sách theo tâm trạng</title>
      <meta name="description" content={`${length} cuốn sách để bạn chọn theo tâm trạng. Website minh họa, không bán hàng thật.`} />
      <Hero />
      <FeaturedBooks />
      <MoodPicker />
      <GenreShelf />
      <MarkedQuote />
      <MemberPrices />
    </>
  )
}
