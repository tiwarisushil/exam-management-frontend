import { useId } from 'react';

const palette = {
  Arithmetic: ['#61b4ff', '#2258e7', '#163da5'],
  Algebra: ['#b995ff', '#7143dc', '#4b27b1'],
  Geometry: ['#ffce57', '#f69317', '#dd650e'],
  Statistics: ['#49daca', '#059e95', '#077372'],
  'Applied Mathematics': ['#ff96a9', '#f14964', '#c7224b'],
  Biology: ['#8bdb72', '#36a852', '#19754b'],
};
export function SubjectArt({ name }) {
  const id = useId();
  const [light, mid, dark] = palette[name] ?? palette.Arithmetic;
  const ink = 'url(#' + id + ')';
  const shapes = {
    Arithmetic: (
      <g transform="rotate(-12 36 36)">
        <rect x="14" y="7" rx="8" width="44" height="62" fill={dark} />
        <rect x="14" y="4" rx="8" width="44" height="61" fill={ink} />
        <rect x="20" y="10" rx="3" width="32" height="15" fill="#eaf8ff" />
        <path stroke="#4177ca" strokeWidth="2.5" d="M33 20h14" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect
            key={i}
            x={20 + (i % 3) * 12}
            y={31 + Math.floor(i / 3) * 10}
            width="8"
            height="7"
            rx="2"
            fill={i === 8 ? '#ffce48' : '#fff'}
          />
        ))}
      </g>
    ),
    Algebra: (
      <g transform="rotate(-8 36 36)">
        <path
          d="M9 23Q21 9 29 27L33 34L41 23Q46 17 51 23L39 41L44 51Q46 55 52 49L56 55Q43 69 36 57L30 47L21 59Q15 65 10 58L25 39L20 29Q18 25 12 30Z"
          fill={dark}
          transform="translate(0 4)"
        />
        <path
          d="M9 23Q21 9 29 27L33 34L41 23Q46 17 51 23L39 41L44 51Q46 55 52 49L56 55Q43 69 36 57L30 47L21 59Q15 65 10 58L25 39L20 29Q18 25 12 30Z"
          fill={ink}
        />
        <path
          d="M49 13Q53 4 61 9Q66 14 59 20L51 26H64"
          fill="none"
          stroke={mid}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    ),
    Geometry: (
      <g transform="rotate(-9 36 36)">
        <path
          d="M7 8Q7 4 11 8L65 60Q68 65 63 65H11Q7 65 7 61ZM20 36V53H38Z"
          fillRule="evenodd"
          fill={dark}
        />
        <path
          d="M7 5Q7 1 11 5L65 57Q68 62 63 62H11Q7 62 7 58ZM20 33V50H38Z"
          fillRule="evenodd"
          fill={ink}
        />
        <path d="M7 21h6m-6 8h4m-4 8h6m-6 8h4m-4 8h6" stroke="#b45808" strokeWidth="2" />
        <g transform="rotate(36 46 26)">
          <rect x="42" y="3" width="9" height="42" rx="2" fill="#405ee1" />
          <path fill="#ffb993" d="M42 45h9l-4.5 11Z" />
          <path stroke="white" strokeWidth="2" d="M42 10h9" />
          <path stroke="#7999ff" strokeWidth="3" d="M45 12V44" />
        </g>
      </g>
    ),
    Statistics: (
      <g>
        {[24, 36, 50].map((h, i) => (
          <g key={h} transform={'translate(' + (7 + i * 20) + ' ' + (64 - h) + ')'}>
            <rect width="15" height={h} rx="3" fill={ink} />
            <path d={'M11 0l5 -3v' + h + 'l-5 3Z'} fill={dark} />
            <path d="M0 0l5 -3h11l-5 3Z" fill={light} />
          </g>
        ))}
        <path
          d="M6 29l14 -13 10 3L45 6m-10 0h10v10"
          stroke={mid}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    ),
    'Applied Mathematics': (
      <g transform="rotate(-10 36 36)">
        <circle cx="33" cy="39" r="28" fill={dark} />
        <circle cx="31" cy="36" r="28" fill={ink} />
        <circle cx="31" cy="36" r="19" fill="none" stroke="#fff" strokeWidth="6" />
        <circle cx="31" cy="36" r="7" fill="#fff" />
        <path d="M31 36L58 13" stroke="#343d73" strokeWidth="4" strokeLinecap="round" />
        <path d="M49 20V10L61 2V11L70 12L58 21Z" fill="#ffb223" />
      </g>
    ),
    Biology: (
      <g transform="rotate(32 36 36)">
        {[11, 19, 27, 45, 53, 61].map((y, i) => (
          <path
            key={y}
            d={'M' + [19, 22, 26, 26, 22, 19][i] + ' ' + y + 'H' + [53, 50, 46, 46, 50, 53][i]}
            stroke={i % 2 ? light : '#54bfe3'}
            strokeWidth="4"
            strokeLinecap="round"
          />
        ))}
        <path
          d="M18 4C18 39 54 33 54 68"
          stroke={ink}
          strokeWidth="8"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M54 4C54 39 18 33 18 68"
          stroke={mid}
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 72 72" width="58" height="58" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".8" y2="1">
          <stop stopColor={light} />
          <stop offset="1" stopColor={mid} />
        </linearGradient>
      </defs>
      {shapes[name] ?? shapes.Arithmetic}
    </svg>
  );
}
