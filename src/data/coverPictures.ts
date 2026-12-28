/**
 * Drawn covers in public/covers, made by scripts/render-covers.mjs. They are part of a release, so the list is
 * here and not in the database. The colours belong to the picture, whatever an admin picks for the plain cover.
 */
export const coverPictures: Record<string, { src: string; background: string; color: string }> = {
  'gio-dau-mua': { src: '/covers/gio-dau-mua-v1.webp', background: '#c7cbff', color: '#14162b' },
  'kinh-te-hoc-o-cho': { src: '/covers/kinh-te-hoc-o-cho-v1.webp', background: '#ff7a59', color: '#14162b' },
  'may-tinh-nghi-gi': { src: '/covers/may-tinh-nghi-gi-v1.webp', background: '#262b63', color: '#f3f4f8' },
}
