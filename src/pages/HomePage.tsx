import { useEffect, useRef, useState } from 'react'
import { FeaturedBooks } from '../components/home/FeaturedBooks'
import { FlashSaleStrip } from '../components/home/FlashSaleStrip'
import { GenreShelf } from '../components/home/GenreShelf'
import { Hero } from '../components/home/Hero'
import { MarkedQuote } from '../components/home/MarkedQuote'
import { MemberPrices } from '../components/home/MemberPrices'
import { MoodPicker } from '../components/home/MoodPicker'
import { ReadOrListen } from '../components/home/ReadOrListen'
import { useShop } from '../context/shop'
import { useCanvas } from '../hooks/useCanvas'
import { useCatalogue } from '../hooks/useCatalogue'
import { useMotion } from '../hooks/useMotion'
import './HomePage.phone.css'

/**
 * Someone comes to the site by this page. In a tab that has been on the site before, the router has kept the places
 * where its pages were left, and may return to one further down.
 */
let arriving = true
try {
  arriving = sessionStorage.getItem('react-router-scroll-positions') === null
} catch {
  // Without storage nothing is kept.
}

export function HomePage() {
  const { length } = useCatalogue()
  const pageRef = useRef<HTMLDivElement>(null)
  const { flash } = useShop().state
  const hasSale = Boolean(flash?.items.length)
  /** The opening scene is drawn on its own first. With all that lies below it, slow phones show it a good deal later. */
  const [whole, setWhole] = useState(!arriving)
  useEffect(() => {
    arriving = false
    const frame = requestAnimationFrame(() => setTimeout(() => setWhole(true)))
    return () => cancelAnimationFrame(frame)
  }, [])
  // The strip comes and goes while the page is open. Everything below it moves, so its place is measured again.
  useCanvas(pageRef, `${hasSale} ${whole}`)
  useMotion(({ ScrollTrigger }) => {
    ScrollTrigger.refresh()
    return undefined
  }, [hasSale])

  return (
    <div ref={pageRef}>
      <title>BookWorld: tìm sách theo tâm trạng</title>
      <meta name="description" content={`${length} cuốn sách để bạn chọn theo tâm trạng. Website minh họa, không bán hàng thật.`} />
      <Hero />
      {whole && (
        <>
          {flash && hasSale && <FlashSaleStrip flash={flash} />}
          <FeaturedBooks />
          <MoodPicker />
          <MarkedQuote />
          <GenreShelf />
          <ReadOrListen />
          <MemberPrices />
        </>
      )}
    </div>
  )
}
