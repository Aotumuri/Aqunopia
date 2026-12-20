// Original single-stroke instrument symbols in a 24-unit view.
const glyphs = {
  brand:'M1 12Q4 4 12 8Q20 4 23 12Q18 9 15 13Q13 15 12 20Q11 15 9 13Q6 9 1 12Z M4 13Q8 13 10 17 M20 13Q16 13 14 17 M12 9V13',
  lens:'M3 15C3 11 21 11 21 15C21 19 3 19 3 15ZM1 18Q2 21 12 21T23 18 M12 2L7 11L12 9L17 11Z M12 11V15',
  lamp:'M4 17l9-9 3 3-9 9z M11 10l2-6 7 7-6 2 M17 4l1-2 M21 8l2-1 M20 5l2-2',
  auto:'M20 12a8 8 0 11-8-8 M16 3l5 2-2 5 M21 5l-7 6 M9 15l1.4-4.4L15 9l-1.5 4.5z',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
  book:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1z M12 6v14 M5 9h4 M15 9h4 M5 12h3',
  photo:'M3 7h4l2-3h6l2 3h4a1 1 0 011 1v11a1 1 0 01-1 1H3a1 1 0 01-1-1V8a1 1 0 011-1z M16 13a4 4 0 11-8 0 4 4 0 018 0 M19 10h.2',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  quiet:'M3 9h4l5-4v14l-5-4H3z M17 9l5 6 M22 9l-5 6',
  pause:'M8 5v14 M16 5v14',play:'M7 4l13 8-13 8z',
  settings:'M4 6h7m4 0h5 M4 12h2m4 0h10 M4 18h9m4 0h3 M15 6a2 2 0 11-4 0 2 2 0 014 0 M10 12a2 2 0 11-4 0 2 2 0 014 0 M17 18a2 2 0 11-4 0 2 2 0 014 0',
  close:'M5 5l14 14 M19 5L5 19',
  hide:'M3 3l18 18 M8 5q8-3 14 7l-3 4 M16 18Q8 22 2 12l3-4 M10 10a3 3 0 004 4',
  keys:'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M9 9a3 3 0 116 0c0 2-3 2-3 5 M12 17v.2',
  fullscreen:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  plus:'M5 12h14 M12 5v14',minus:'M5 12h14',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6 M5.5 10A4.5 4.5 0 0 1 10 5.5',
  clock:'M15 3A9.5 9.5 0 1 1 9 3 M12 2v2 M12 7v5l4 3',
  chevron:'M6 9l6 6 6-6',
  sun:'M2 14h20 M6 14a6 6 0 0112 0 M12 2v3 M4 5l2 2 M20 5l-2 2 M5 17h8 M15 17h4 M9 20h6',
  fish:'M6 13C10 6 16 6 22 11C18 18 11 18 6 13L2 17V8Z M16 8Q13 12 16 16 M18 11h.2 M8 10l2-5 4 2 M10 16l2 3 3-3',
  beyond:'M5 16a8 8 0 1114-7 M19 15q-4 6-11 4 M5 21l8-11 M8 12l6-4-1 7 M18 18l3 2 M3 4l2 2',
  descend:'M2 5q2-2 5 0t5 0 5 0 5 0 M5 9l7 5 7-5 M5 15l7 5 7-5',
  route:'M6 16a3 3 0 110 6 3 3 0 010-6 M18 2a3 3 0 110 6 3 3 0 010-6 M18 8q0 5-6 4t-6 4 M4 7h5 M6.5 4.5v5',
  wave:'M2 9q2-3 5 0t5 0 5 0 5 0 M2 15q2-3 5 0t5 0 5 0 5 0',
  marker:'M20 10a8 8 0 10-16 0q0 5 8 12 8-7 8-12 M15 10a3 3 0 11-6 0 3 3 0 016 0',
  thermometer:'M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0 M12 10v7 M17 6h3 M17 9h2',
  pencil:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
  share:'M5 11v9h14v-9 M12 15V3 M7 8l5-5 5 5',
  star:'M12 2l3 6.7 7 .8-5.3 4.9 1.5 7-6.2-3.6-6.2 3.6 1.5-7L2 9.5l7-.8z',
  arrow:'M3 12h18 M14 5l7 7-7 7',
  bearing:'M12 3l8 18-8-5-8 5z',
  back:'M21 12H3 M10 5l-7 7 7 7',
  box:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  focus:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6 M15 12a3 3 0 11-6 0 3 3 0 016 0',
}
export type Icon = keyof typeof glyphs
export function icon(key: Icon) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns,'svg'), path = document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',glyphs[key])
  svg.append(path)
  return svg
}
