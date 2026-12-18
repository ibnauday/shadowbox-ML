import type { ReactElement } from 'react'
import type { ElementDef } from '../lib/types'

// Built-in element artwork, each drawn in a 100x100 box.
// These stand in for the real stickers, PVC, laser and 3D pieces until
// the workshop uploads photos of its own elements in Admin > Elements.
const S = { stroke: '#3b2a20', strokeWidth: 2 }

export const ART: Record<string, ReactElement> = {
  heart: <path d="M50 88 C10 60 6 34 22 22 C34 13 46 20 50 30 C54 20 66 13 78 22 C94 34 90 60 50 88Z" fill="#e0314b" {...S} />,
  hearts: (
    <g>
      <path d="M38 80 C8 58 6 38 18 29 C28 22 36 28 38 35 C41 28 49 22 58 29 C70 38 68 58 38 80Z" fill="#f08aa0" {...S} />
      <path d="M64 66 C42 50 41 35 50 28 C57 23 63 27 64 33 C66 27 72 23 79 28 C88 35 87 50 64 66Z" fill="#e0314b" {...S} />
    </g>
  ),
  bow: (
    <g {...S}>
      <path d="M50 50 L12 28 Q6 50 12 72 Z" fill="#d7263d" />
      <path d="M50 50 L88 28 Q94 50 88 72 Z" fill="#d7263d" />
      <path d="M44 54 L34 90 L44 84 L50 92 L50 56Z M56 54 L66 90 L56 84 L50 92 L50 56Z" fill="#b51d31" />
      <rect x="42" y="42" width="16" height="16" rx="5" fill="#e8475c" />
    </g>
  ),
  trophy: (
    <g {...S}>
      <path d="M30 14 H70 V40 Q70 62 50 64 Q30 62 30 40Z" fill="#f2c230" />
      <path d="M30 22 H16 Q14 44 32 46 M70 22 H84 Q86 44 68 46" fill="none" strokeWidth={4} stroke="#d9a514" />
      <rect x="44" y="64" width="12" height="12" fill="#d9a514" />
      <rect x="30" y="76" width="40" height="14" rx="2" fill="#7a4a2a" />
      <path d="M44 30 l6 -6 6 6 -6 18z" fill="#fff6c8" stroke="none" />
    </g>
  ),
  star: <path d="M50 8 L61 38 L93 38 L67 57 L77 89 L50 70 L23 89 L33 57 L7 38 L39 38Z" fill="#f6c431" {...S} />,
  cake: (
    <g {...S}>
      <rect x="18" y="50" width="64" height="38" rx="4" fill="#f7b8c8" />
      <path d="M18 60 Q26 68 34 60 Q42 68 50 60 Q58 68 66 60 Q74 68 82 60" fill="none" stroke="#fff" strokeWidth={4} />
      <rect x="10" y="86" width="80" height="6" rx="3" fill="#c9a27c" />
      <rect x="47" y="30" width="6" height="20" fill="#7ec8e3" />
      <path d="M50 16 Q57 24 50 30 Q43 24 50 16Z" fill="#ffb020" />
    </g>
  ),
  balloons: (
    <g {...S}>
      <path d="M40 60 Q36 80 46 96 M64 56 Q66 78 52 96" fill="none" strokeWidth={1.5} />
      <ellipse cx="38" cy="36" rx="20" ry="25" fill="#ef476f" />
      <ellipse cx="64" cy="32" rx="19" ry="24" fill="#4cc9f0" />
      <ellipse cx="52" cy="54" rx="15" ry="19" fill="#ffd166" />
    </g>
  ),
  gift: (
    <g {...S}>
      <rect x="16" y="40" width="68" height="48" rx="3" fill="#8e7cc3" />
      <rect x="12" y="30" width="76" height="14" rx="3" fill="#a493d6" />
      <rect x="45" y="30" width="10" height="58" fill="#ffd166" />
      <path d="M50 30 Q30 6 26 22 Q26 30 50 30 Q74 30 74 22 Q70 6 50 30Z" fill="#ffd166" />
    </g>
  ),
  plant: (
    <g {...S}>
      <path d="M50 60 Q20 50 22 22 Q44 30 50 60Z" fill="#5aa65a" />
      <path d="M50 60 Q80 48 80 18 Q56 28 50 60Z" fill="#76c06d" />
      <path d="M50 60 Q46 30 52 10 Q62 34 50 60Z" fill="#4f9a4f" />
      <path d="M30 60 H70 L64 92 H36Z" fill="#e8dcc8" />
    </g>
  ),
  bouquet: (
    <g {...S}>
      <path d="M36 50 L50 94 L64 50Z" fill="#f4e1c1" />
      <circle cx="36" cy="38" r="11" fill="#ef6f8f" />
      <circle cx="58" cy="30" r="12" fill="#e0314b" />
      <circle cx="66" cy="50" r="10" fill="#f7a8c0" />
      <circle cx="46" cy="54" r="9" fill="#fff" />
      <circle cx="28" cy="56" r="7" fill="#9bd27a" />
      <path d="M44 74 Q50 68 56 74" fill="none" stroke="#e0314b" strokeWidth={4} />
    </g>
  ),
  rose: (
    <g {...S}>
      <path d="M50 48 V94" strokeWidth={4} />
      <path d="M50 74 Q34 66 30 76 Q42 82 50 74Z" fill="#5aa65a" />
      <path d="M30 30 Q30 52 50 54 Q70 52 70 30 Q60 38 50 26 Q40 38 30 30Z" fill="#d7263d" />
      <path d="M40 30 Q50 14 60 30 Q50 40 40 30Z" fill="#e8475c" />
    </g>
  ),
  crown: <path d="M14 76 L10 30 L32 50 L50 20 L68 50 L90 30 L86 76Z" fill="#f2c230" {...S} />,
  camera: (
    <g {...S}>
      <rect x="10" y="32" width="80" height="54" rx="8" fill="#f3a6b9" />
      <rect x="34" y="22" width="30" height="14" rx="3" fill="#e88aa2" />
      <circle cx="50" cy="59" r="17" fill="#3b2a20" />
      <circle cx="50" cy="59" r="9" fill="#7ec8e3" />
    </g>
  ),
  cricket: (
    <g {...S}>
      <path d="M62 8 L72 14 L40 78 L28 72Z" fill="#d9b382" />
      <path d="M28 72 L40 78 L34 92 L22 86Z" fill="#3b2a20" />
      <circle cx="72" cy="74" r="12" fill="#d7263d" />
      <path d="M62 70 Q72 74 82 70" fill="none" stroke="#fff" />
    </g>
  ),
  football: (
    <g {...S}>
      <circle cx="50" cy="52" r="38" fill="#fff" />
      <path d="M50 36 L63 46 L58 62 H42 L37 46Z" fill="#3b2a20" />
      <path d="M50 36 V16 M63 46 L82 40 M58 62 L68 80 M42 62 L32 80 M37 46 L18 40" />
    </g>
  ),
  tea: (
    <g {...S}>
      <path d="M18 40 H74 V66 Q74 84 56 84 H36 Q18 84 18 66Z" fill="#fff" />
      <path d="M74 48 Q90 48 88 60 Q86 70 74 68" fill="none" strokeWidth={4} />
      <rect x="22" y="46" width="48" height="10" fill="#c98b4a" stroke="none" />
      <path d="M36 32 Q30 22 38 14 M52 32 Q46 22 54 12" fill="none" stroke="#bbb" />
      <rect x="10" y="84" width="72" height="6" rx="3" fill="#e8dcc8" />
    </g>
  ),
  coffee: (
    <g {...S}>
      <path d="M24 26 H76 L70 90 H30Z" fill="#f4e1c1" />
      <rect x="20" y="18" width="60" height="10" rx="3" fill="#6b3e26" />
      <rect x="27" y="48" width="46" height="18" fill="#6b3e26" stroke="none" />
    </g>
  ),
  plane: <path d="M50 8 Q56 8 56 20 V40 L92 60 V68 L56 58 V80 L68 88 V94 L50 89 L32 94 V88 L44 80 V58 L8 68 V60 L44 40 V20 Q44 8 50 8Z" fill="#7ec8e3" {...S} />,
  globe: (
    <g {...S}>
      <circle cx="50" cy="42" r="30" fill="#4cc9f0" />
      <path d="M36 26 Q46 30 42 40 Q34 46 40 56 M58 20 Q66 32 58 40 Q62 50 72 48" fill="none" stroke="#2e8b57" strokeWidth={6} />
      <path d="M50 72 V84 M30 90 H70" strokeWidth={4} />
    </g>
  ),
  clock: (
    <g {...S}>
      <circle cx="50" cy="50" r="38" fill="#fff" strokeWidth={5} />
      <path d="M50 50 V26 M50 50 L66 58" strokeWidth={4} />
      <circle cx="50" cy="50" r="3" fill="#3b2a20" />
    </g>
  ),
  pram: (
    <g {...S}>
      <path d="M18 44 H82 Q82 74 50 74 Q18 74 18 44Z" fill="#f7b8c8" />
      <path d="M18 44 Q18 14 50 14 V44Z" fill="#e88aa2" />
      <path d="M82 44 L90 30" strokeWidth={4} />
      <circle cx="30" cy="86" r="8" fill="#fff" />
      <circle cx="70" cy="86" r="8" fill="#fff" />
    </g>
  ),
  moon: (
    <g {...S}>
      <path d="M62 10 A40 40 0 1 0 90 70 A32 32 0 1 1 62 10Z" fill="#f2c230" />
      <path d="M72 30 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="#f2c230" />
    </g>
  ),
  lantern: (
    <g {...S}>
      <path d="M50 4 V14" />
      <path d="M38 14 H62 L70 28 H30Z" fill="#d9a514" />
      <path d="M30 28 H70 Q76 60 64 84 H36 Q24 60 30 28Z" fill="#2a9d8f" />
      <path d="M50 40 Q58 56 50 70 Q42 56 50 40Z" fill="#ffd166" />
      <rect x="34" y="84" width="32" height="8" fill="#d9a514" />
    </g>
  ),
  xmas: (
    <g {...S}>
      <path d="M50 8 L80 48 H64 L86 78 H14 L36 48 H20Z" fill="#2e8b57" />
      <rect x="44" y="78" width="12" height="14" fill="#7a4a2a" />
      <circle cx="40" cy="58" r="4" fill="#e0314b" />
      <circle cx="62" cy="66" r="4" fill="#ffd166" />
      <circle cx="52" cy="38" r="4" fill="#4cc9f0" />
    </g>
  ),
  paw: (
    <g fill="#7a4a2a" {...S}>
      <ellipse cx="50" cy="66" rx="22" ry="18" />
      <ellipse cx="24" cy="42" rx="9" ry="12" />
      <ellipse cx="40" cy="26" rx="9" ry="12" />
      <ellipse cx="60" cy="26" rx="9" ry="12" />
      <ellipse cx="76" cy="42" rx="9" ry="12" />
    </g>
  ),
  gradcap: (
    <g {...S}>
      <path d="M50 18 L94 38 L50 58 L6 38Z" fill="#2b2d42" />
      <path d="M26 48 V70 Q50 84 74 70 V48 L50 58Z" fill="#3d405b" />
      <path d="M86 42 V70" stroke="#f2c230" strokeWidth={3} />
      <circle cx="86" cy="72" r="4" fill="#f2c230" />
    </g>
  ),
  books: (
    <g {...S}>
      <rect x="14" y="70" width="72" height="16" rx="2" fill="#2a9d8f" />
      <rect x="20" y="54" width="62" height="16" rx="2" fill="#e76f51" />
      <rect x="16" y="38" width="66" height="16" rx="2" fill="#264653" />
      <rect x="24" y="22" width="54" height="16" rx="2" fill="#f4a261" />
    </g>
  ),
  music: (
    <g {...S} fill="#3b2a20">
      <path d="M38 76 V22 L80 12 V64" fill="none" strokeWidth={6} />
      <ellipse cx="30" cy="78" rx="12" ry="9" />
      <ellipse cx="72" cy="66" rx="12" ry="9" />
    </g>
  ),
  laptop: (
    <g {...S}>
      <rect x="18" y="20" width="64" height="44" rx="4" fill="#3d405b" />
      <rect x="23" y="25" width="54" height="34" fill="#7ec8e3" />
      <path d="M8 70 H92 L86 80 H14Z" fill="#c0c4cc" />
    </g>
  ),
  stethoscope: (
    <g {...S} fill="none" strokeWidth={5}>
      <path d="M30 12 V40 Q30 62 50 62 Q70 62 70 40 V12" />
      <path d="M50 62 V76 Q50 90 66 90 Q80 90 80 76 V66" />
      <circle cx="80" cy="60" r="8" fill="#7ec8e3" strokeWidth={3} />
    </g>
  ),
  ring: (
    <g {...S}>
      <circle cx="50" cy="62" r="26" fill="none" stroke="#f2c230" strokeWidth={8} />
      <path d="M38 34 L44 20 H56 L62 34 L50 44Z" fill="#cfefff" />
    </g>
  ),
  scooter: (
    <g {...S}>
      <path d="M22 70 Q20 46 46 46 H60 L66 26 H74 L70 46 Q86 52 84 70Z" fill="#f2c230" />
      <circle cx="26" cy="78" r="10" fill="#3b2a20" />
      <circle cx="78" cy="78" r="10" fill="#3b2a20" />
      <rect x="40" y="40" width="22" height="8" rx="3" fill="#7a4a2a" />
    </g>
  ),
}

export const BUILTIN_ELEMENTS: ElementDef[] = [
  ['heart', 'Red heart', 'Love', 'pvc', 0],
  ['hearts', 'Twin hearts', 'Love', 'pvc', 0],
  ['bow', 'Satin bow', 'Love', 'print', 0],
  ['rose', 'Rose', 'Love', 'pvc', 0],
  ['ring', 'Ring', 'Love', '3d', 150],
  ['trophy', 'Gold trophy', 'Celebrate', '3d', 150],
  ['star', 'Gold star', 'Celebrate', 'laser', 0],
  ['crown', 'Crown', 'Celebrate', 'laser', 0],
  ['cake', 'Birthday cake', 'Celebrate', '3d', 200],
  ['balloons', 'Balloons', 'Celebrate', 'pvc', 0],
  ['gift', 'Gift box', 'Celebrate', '3d', 150],
  ['plant', 'Potted plant', 'Decor', '3d', 120],
  ['bouquet', 'Mini bouquet', 'Decor', 'print', 0],
  ['clock', 'Wall clock', 'Decor', 'laser', 0],
  ['books', 'Book stack', 'Decor', '3d', 120],
  ['camera', 'Camera', 'Hobby', 'pvc', 0],
  ['cricket', 'Cricket bat & ball', 'Hobby', '3d', 200],
  ['football', 'Football', 'Hobby', '3d', 150],
  ['tea', 'Tea cup', 'Hobby', '3d', 150],
  ['coffee', 'Coffee cup', 'Hobby', 'pvc', 0],
  ['music', 'Music note', 'Hobby', 'laser', 0],
  ['plane', 'Aeroplane', 'Hobby', 'laser', 0],
  ['globe', 'Globe', 'Hobby', '3d', 200],
  ['scooter', 'Scooter', 'Hobby', 'pvc', 0],
  ['gradcap', 'Graduation cap', 'Profession', '3d', 150],
  ['laptop', 'Laptop', 'Profession', '3d', 150],
  ['stethoscope', 'Stethoscope', 'Profession', 'laser', 0],
  ['pram', 'Baby pram', 'Family', '3d', 200],
  ['paw', 'Paw print', 'Family', 'laser', 0],
  ['moon', 'Eid moon & star', 'Festival', 'laser', 0],
  ['lantern', 'Eid lantern', 'Festival', '3d', 150],
  ['xmas', 'Christmas tree', 'Festival', '3d', 150],
].map(([id, name, group, material, price]) => ({
  id: id as string,
  name: name as string,
  group: group as string,
  material: material as ElementDef['material'],
  price: price as number,
  available: true,
}))

export const MATERIAL_LABEL: Record<string, string> = {
  print: 'Printed sticker',
  pvc: 'PVC cut-out',
  laser: '2D laser cut',
  '3d': '3D printed (premium)',
}
