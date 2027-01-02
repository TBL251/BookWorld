import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { findEbook } from '../../data/ebooks'
import { useMiddleLine } from '../../hooks/useNear'
import { useEbooks, useShowcase } from '../../hooks/useStorefront'
import { isRemote } from '../../lib/supabase'
import { countInWords } from '../../services/pricing'
import { RevealTitle } from '../ui/RevealTitle'
import './ReadOrListen.css'

/** Two halves; the one pointed at is lit and grows. */
export function ReadOrListen() {
  const halvesRef = useRef<HTMLDivElement>(null)
  useMiddleLine(halvesRef, '.half')
  const toListen = findEbook(useShowcase().listen)!

  return (
    <section data-tone="indigo" data-theme="dark" className="tone pt-[clamp(3rem,8vw,7rem)] pb-[clamp(6rem,14vw,12rem)] pointer-coarse:pb-[clamp(4rem,14vw,12rem)]">
      <div className="container-page">
        <RevealTitle className="text-section font-extrabold tracking-[-0.03em]">
          Mở sách ngay <em className="serif">trên web</em>
        </RevealTitle>
      </div>
      <div ref={halvesRef} className="halves mt-12">
        <Link to="/ebook" className="half half-read">
          <span className="half-word">Đọc</span>
          <span className="half-text">{countInWords(useEbooks().length)} tập văn học Việt Nam. Cuốn nào cũng đọc thử được.</span>
          <svg aria-hidden="true" viewBox="0 0 240 120" className="half-art">
            <path d="M4 14H236M4 44H212M4 74H228M4 104H130" />
          </svg>
        </Link>
        <Link to={`/ebook/${toListen.id}`} className="half half-listen">
          <span className="half-word">Nghe</span>
          <span className="half-text">
            {toListen.title} của {toListen.author}, {isRemote ? 'giọng đọc AI' : 'giọng đọc của trình duyệt'}. Mở sách rồi bấm Nghe.
          </span>
          <svg aria-hidden="true" viewBox="0 0 240 120" className="half-art">
            {[30, 62, 96, 50, 112, 74, 40, 88, 104, 56, 28, 66].map((height, i) => (
              <path key={i} d={`M${10 + i * 20} ${60 - height / 2}v${height}`} style={{ animationDelay: `${i * -130}ms` }} />
            ))}
          </svg>
        </Link>
      </div>
    </section>
  )
}
