/**
 * "Make a level" as a drawing (LearnGo): a mat with a zone and its house, a flower bed, a robot, and
 * a big plus. No words in it. The robot and the plus move a little while it is pointed at
 * (globals.css), never when the device asks for less motion.
 */
export function MakeLevelPicture() {
  return (
    <svg
      viewBox="0 0 300 210"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="300" height="210" fill="#bfe6cf" />
      <path d="M62 60L250 44l34 132L34 192z" fill="#fff" />
      <path
        d="M55 92l203-14M47 126l218-12M40 160l236-15M108 56l-14 131M155 52l-2 131M202 48l12 131"
        stroke="#dfe5ea"
        strokeWidth="2"
      />
      <path d="M196 62l42-4 9 34-46 4z" fill="#34a853" />
      <path d="M206 52l14-14 16 11v20l-30 2z" fill="#f2efe8" />
      <path d="M200 55l20-20 21 15-5 6-15-10-15 14z" fill="#d1551d" />
      <path d="M112 108l54-4 7 40-62 5z" fill="#e0433a" />
      <g fill="#ffd34d">
        <circle cx="126" cy="118" r="5" />
        <circle cx="146" cy="116" r="5" />
        <circle cx="160" cy="128" r="5" />
        <circle cx="130" cy="136" r="5" />
        <circle cx="149" cy="138" r="5" />
      </g>
      <g className="learn-make-robot">
        <rect x="57" y="135" width="34" height="28" rx="7" fill="#22304a" />
        <rect x="62" y="140" width="24" height="13" rx="4" fill="#7ff0ff" />
        <circle cx="61" cy="165" r="8" fill="#2a3340" />
        <circle cx="87" cy="165" r="8" fill="#2a3340" />
      </g>
      <g className="learn-make-plus">
        <circle cx="236" cy="152" r="27" fill="#1f8a4c" />
        <path d="M236 139v26M223 152h26" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      </g>
    </svg>
  );
}
