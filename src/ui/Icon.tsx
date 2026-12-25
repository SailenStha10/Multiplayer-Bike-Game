// Line icons drawn on a 24×24 grid, so buttons look the same on every computer.
const PATHS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  riders: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 010 6.5M17.5 14.3c2.2.7 3.5 2.900 3.500 5.700',
  power: 'M12 3v8M7 6a8 8 0 1010 0',
  lamp: 'M11 5C7 5 4 8 4 12s3 7 7 7zM15 8h6M15 12h6M15 16h6',
  left: 'M11 5l-7 7 7 7v-4h9V9h-9z',
  right: 'M13 5l7 7-7 7v-4H4V9h9z',
  gears: 'M6 6v12M12 6v12M18 6v6H6M6 4a1.5 1.500 0 100 .1M12 4a1.5 1.500 0 100 .1M18 4a1.5 1.500 0 100 .1',
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
  horn: 'M4 10v4h4l8 5V5l-8 5zM19 9a4 4 0 010 6',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  wheel: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 15a3 3 0 100-6 3 3 0 000 6z',
  wave: 'M8 13V6a1.500 1.500 0 013 0v5V4.500a1.500 1.500 0 013 0V11V6a1.500 1.500 0 013 0v8c0 4-2.500 7-6 7s-5-2-7-6c-1-2 1.500-3 3-1z',
  reset: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.700M5 3v4h4',
  play: 'M7 5l12 7-12 7z',
  bike: 'M5.500 19a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM18.500 19a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM5.500 15.500L9 9h6l3.500 6.500M9 9l3.500 6.500H5.500M14 5.500h3',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  keys: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  )
}
