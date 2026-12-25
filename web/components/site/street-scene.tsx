const COPPER = '#d9734a';

/** Two neighboring houses joined by a copper pipe under the street, and the plumber's van. */
export function StreetScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 300" aria-hidden className={className}>
      <path d="M0 0h640v300H0Z" fill="#0d565f" />
      <circle cx="548" cy="58" r="30" fill="#f3d9c6" opacity=".9" />
      <path d="M0 176c70-44 128-38 190-12s120 8 184-18 160-30 266 14v60H0Z" fill="#14666f" />

      {/* Left house, cut open to show its pipes */}
      <path d="M44 122h164v96H44Z" fill="#f7f3ee" />
      <path d="M126 122h82v96h-82Z" fill="#e6ded4" />
      <path d="M28 126 126 52l98 74Z" fill="#c2532a" />
      <path d="M126 52l98 74h-98Z" fill="#a34321" />
      <path d="M168 60h18v42l-18-14Z" fill="#8c3a1d" />
      <rect x="62" y="140" width="42" height="36" rx="3" fill="#8ccbd0" />
      <path d="M83 140v36M62 158h42" stroke="#f7f3ee" strokeWidth="4" />
      <rect x="150" y="146" width="34" height="56" rx="8" fill="#fff" />
      <rect x="150" y="146" width="12" height="56" rx="6" fill="#d3e5e5" />
      <circle cx="170" cy="188" r="4" fill={COPPER} />
      <path
        d="M167 146v-10h26v82"
        fill="none"
        stroke={COPPER}
        strokeWidth="6"
        strokeLinejoin="round"
      />

      {/* Right house, next door */}
      <path d="M430 112h170v106H430Z" fill="#f7f3ee" />
      <path d="M520 112h80v106h-80Z" fill="#e6ded4" />
      <path d="M414 116 446 58h138l32 58Z" fill="#2b7f88" />
      <path d="M520 58h64l32 58h-96Z" fill="#236b73" />
      <rect x="450" y="134" width="46" height="34" rx="3" fill="#8ccbd0" />
      <path d="M473 134v34" stroke="#f7f3ee" strokeWidth="4" />
      <path d="M540 146h36v72h-36Z" fill="#c2532a" />
      <circle cx="568" cy="184" r="3" fill="#f7f3ee" />

      {/* Ground and the pipe that joins the houses */}
      <path d="M0 216h640v84H0Z" fill="#07363c" />
      <path d="M0 216h640v10H0Z" fill="#2b7f88" />
      <path
        d="M193 214v36a14 14 0 0 0 14 14h252a14 14 0 0 0 14-14v-36"
        fill="none"
        stroke={COPPER}
        strokeWidth="12"
      />
      <path
        d="M190 226v24a17 17 0 0 0 17 17"
        fill="none"
        stroke="#f0a582"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M214 261h238" stroke="#f0a582" strokeWidth="3" strokeLinecap="round" />
      <path d="M322 254h20v20h-20Z" fill="#a34321" />
      <path d="M184 236h18v8h-18ZM464 236h18v8h-18Z" fill="#a34321" />

      {/* Van */}
      <ellipse cx="322" cy="219" rx="82" ry="5" fill="#07363c" opacity=".5" />
      <path d="M246 142h100v68h-100Z" fill="#fff" />
      <path d="M346 158h26c5 0 9 2 12 7l14 21v24h-52Z" fill="#fff" />
      <path d="M246 190h152v20H246Z" fill="#c2532a" />
      <path d="M354 166h17c3 0 5 1 7 4l10 16h-34Z" fill="#8ccbd0" />
      <path d="M296 149c8 9 12 15 12 21a12 12 0 0 1-24 0c0-6 4-12 12-21Z" fill="#0b4a52" />
      <path d="M254 136h84" stroke="#f0a582" strokeWidth="6" strokeLinecap="round" />
      <g fill="#10292d">
        <circle cx="274" cy="210" r="14" />
        <circle cx="368" cy="210" r="14" />
      </g>
      <g fill="#d5e0df">
        <circle cx="274" cy="210" r="6" />
        <circle cx="368" cy="210" r="6" />
      </g>
    </svg>
  );
}
