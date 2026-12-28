import { useRef } from 'react'
import { FeaturedBooks } from '../components/home/FeaturedBooks'
import { GenreShelf } from '../components/home/GenreShelf'
import { Hero } from '../components/home/Hero'
import { MarkedQuote } from '../components/home/MarkedQuote'
import { MemberPrices } from '../components/home/MemberPrices'
import { MoodPicker } from '../components/home/MoodPicker'
import { ReadOrListen } from '../components/home/ReadOrListen'
import { useCanvas } from '../hooks/useCanvas'
import { useCatalogue } from '../hooks/useCatalogue'

export function HomePage() {
  const { length } = useCatalogue()
  const pageRef = useRef<HTMLDivElement>(null)
  useCanvas(pageRef)

  return (
    <div ref={pageRef}>
      <title>BookWorld: tìm sách theo tâm trạng</title>
      <meta name="description" content={`${length} cuốn sách để bạn chọn theo tâm trạng. Website minh họa, không bán hàng thật.`} />
      <Hero />
      <FeaturedBooks />
      <MoodPicker />
      <MarkedQuote />
      <GenreShelf />
      <ReadOrListen />
      <MemberPrices />
    </div>
  )
}
