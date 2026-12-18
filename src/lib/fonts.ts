import pacifico from '@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?inline'
import nunito700 from '@fontsource/nunito/files/nunito-latin-700-normal.woff2?inline'
import nunito900 from '@fontsource/nunito/files/nunito-latin-900-normal.woff2?inline'
import nunito800 from '@fontsource/nunito/files/nunito-latin-800-normal.woff2?inline'
import hand from '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?inline'

/** Fonts embedded into exported SVGs so PDFs and images look the same as the screen. */
export const EMBED_FONT_CSS = [
  `@font-face{font-family:'Pacifico';src:url(${pacifico}) format('woff2');font-weight:400}`,
  `@font-face{font-family:'Nunito';src:url(${nunito700}) format('woff2');font-weight:700}`,
  `@font-face{font-family:'Nunito';src:url(${nunito800}) format('woff2');font-weight:800}`,
  `@font-face{font-family:'Nunito';src:url(${nunito900}) format('woff2');font-weight:900}`,
  `@font-face{font-family:'Patrick Hand';src:url(${hand}) format('woff2');font-weight:400}`,
].join('')
