import { memo } from 'react';
import type { BattleArenaId } from '../types/battle';

export const ArenaSkyBackdrop = memo(function ArenaSkyBackdrop({ arena }: { arena: BattleArenaId }) {
  switch (arena) {
    case 'grassland':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="grass-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1d5f94" />
              <stop offset="48%" stopColor="#5aa0ca" />
              <stop offset="88%" stopColor="#b5e0c2" />
              <stop offset="100%" stopColor="#dcfce7" />
            </linearGradient>
            <radialGradient id="sun-grass" cx="78%" cy="22%" r="40%">
              <stop offset="0%" stopColor="#fffef0" stopOpacity="0.98" />
              <stop offset="22%" stopColor="#fde68a" stopOpacity="0.6" />
              <stop offset="55%" stopColor="#fcd34d" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="cloud-grass" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="70%" stopColor="#e2eff8" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#9ec2dc" stopOpacity="0.6" />
            </linearGradient>
          </defs>
          <rect width="800" height="320" fill="url(#grass-sky-grad)" />
          <rect width="800" height="320" fill="url(#sun-grass)" />
          {/* Warm sun flare rays */}
          <polygon points="624,70 430,260 540,260" fill="#fef9c3" opacity="0.09" />
          <polygon points="624,70 670,260 775,260" fill="#fef9c3" opacity="0.07" />
          <circle cx="624" cy="70" r="24" fill="#fffbeb" opacity="0.95" />
          {/* Layered sunlit Unova cumulus clouds */}
          <g fill="url(#cloud-grass)">
            <ellipse cx="145" cy="76" rx="78" ry="20" />
            <ellipse cx="182" cy="64" rx="48" ry="20" />
            <ellipse cx="106" cy="74" rx="38" ry="15" />

            <ellipse cx="435" cy="54" rx="90" ry="21" />
            <ellipse cx="478" cy="43" rx="52" ry="18" />
            <ellipse cx="388" cy="54" rx="40" ry="15" />

            <ellipse cx="705" cy="112" rx="64" ry="15" opacity="0.8" />
            <ellipse cx="735" cy="104" rx="38" ry="12" opacity="0.8" />
          </g>
          {/* High wispy cirrus streaks */}
          <path d="M220 26 Q320 20 400 28 M40 38 Q115 32 180 40" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'cave':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="cave-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#090812" />
              <stop offset="55%" stopColor="#1b1830" />
              <stop offset="100%" stopColor="#2e294e" />
            </linearGradient>
            <radialGradient id="cave-glow" cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
              <stop offset="48%" stopColor="#6366f1" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#05050a" stopOpacity="0.5" />
            </radialGradient>
            <radialGradient id="cave-orb" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
              <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="320" fill="url(#cave-sky-grad)" />
          <rect width="800" height="320" fill="url(#cave-glow)" />
          {/* Ambient Chargestone electric motes & halos */}
          {[
            { x: 130, y: 68, r: 10 },
            { x: 255, y: 98, r: 8 },
            { x: 392, y: 54, r: 14 },
            { x: 525, y: 90, r: 9 },
            { x: 662, y: 62, r: 12 },
            { x: 724, y: 118, r: 7 },
            { x: 76, y: 120, r: 8 },
          ].map((m, idx) => (
            <circle key={idx} cx={m.x} cy={m.y} r={m.r} fill="url(#cave-orb)" />
          ))}
        </svg>
      );

    case 'city':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="city-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0b152b" />
              <stop offset="45%" stopColor="#1e3a6d" />
              <stop offset="78%" stopColor="#4f6c9e" />
              <stop offset="100%" stopColor="#e69e6c" />
            </linearGradient>
            <radialGradient id="city-sunset" cx="50%" cy="82%" r="55%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
              <stop offset="45%" stopColor="#f97316" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="320" fill="url(#city-sky-grad)" />
          <rect width="800" height="260" fill="url(#city-sunset)" />
          {/* Dusk crescent moon & stars */}
          <circle cx="672" cy="56" r="17" fill="#fef3c7" opacity="0.92" />
          <circle cx="679" cy="51" r="15" fill="#132548" />
          <g fill="#f8fafc">
            <circle cx="92" cy="34" r="1.4" opacity="0.7" />
            <circle cx="204" cy="24" r="1.6" opacity="0.8" />
            <circle cx="318" cy="46" r="1.2" opacity="0.65" />
            <circle cx="436" cy="28" r="1.5" opacity="0.75" />
            <circle cx="522" cy="40" r="1.3" opacity="0.6" />
            <circle cx="590" cy="60" r="1.1" opacity="0.55" />
            <circle cx="748" cy="36" r="1.4" opacity="0.7" />
          </g>
          {/* Warm dusk cloud bands */}
          <ellipse cx="195" cy="116" rx="115" ry="12" fill="#fdba74" opacity="0.16" />
          <ellipse cx="565" cy="128" rx="135" ry="14" fill="#fb923c" opacity="0.14" />
        </svg>
      );

    case 'league':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="league-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#120c24" />
              <stop offset="52%" stopColor="#2b1e54" />
              <stop offset="100%" stopColor="#4c3382" />
            </linearGradient>
            <radialGradient id="league-rose" cx="50%" cy="38%" r="48%">
              <stop offset="0%" stopColor="#fae8ff" stopOpacity="0.48" />
              <stop offset="35%" stopColor="#c084fc" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="320" fill="url(#league-sky-grad)" />
          <rect width="800" height="320" fill="url(#league-rose)" />
          {/* Grand Rose Window light beams */}
          <polygon points="400,114 235,290 565,290" fill="#e9d5ff" opacity="0.08" />
          <polygon points="400,114 315,290 485,290" fill="#fde68a" opacity="0.06" />
          <g stroke="#f3e8ff" strokeOpacity="0.22" strokeWidth="2" fill="none">
            <circle cx="400" cy="114" r="82" />
            <circle cx="400" cy="114" r="56" />
            <circle cx="400" cy="114" r="26" />
            <path d="M400 32 L400 196 M318 114 L482 114 M342 56 L458 172 M458 56 L342 172" />
          </g>
        </svg>
      );

    case 'desert':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="desert-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#6b3419" />
              <stop offset="48%" stopColor="#b06935" />
              <stop offset="100%" stopColor="#ecc383" />
            </linearGradient>
            <radialGradient id="desert-sun" cx="28%" cy="24%" r="44%">
              <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.96" />
              <stop offset="32%" stopColor="#fbbf24" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="320" fill="url(#desert-sky-grad)" />
          <rect width="800" height="320" fill="url(#desert-sun)" />
          <circle cx="224" cy="76" r="24" fill="#fef3c7" opacity="0.92" />
          {/* Warm desert light shafts */}
          <polygon points="212,82 120,250 265,250" fill="#fde68a" opacity="0.1" />
          <polygon points="236,80 340,250 470,250" fill="#fde68a" opacity="0.07" />
          <path d="M370 54 Q490 46 610 58 M480 86 Q600 78 725 88" stroke="#fef3c7" strokeOpacity="0.18" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="snow-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#132a47" />
              <stop offset="48%" stopColor="#35628a" />
              <stop offset="100%" stopColor="#badbf2" />
            </linearGradient>
            <linearGradient id="aurora" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
              <stop offset="30%" stopColor="#34d399" stopOpacity="0.34" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="800" height="320" fill="url(#snow-sky-grad)" />
          <path d="M35 84 Q220 22 415 72 T765 50 L765 114 Q560 134 390 104 T35 122 Z" fill="url(#aurora)" />
          <path d="M120 62 Q305 18 495 58 T750 38 L750 86 Q550 100 380 76 T120 90 Z" fill="url(#aurora)" opacity="0.55" />
          <circle cx="655" cy="54" r="22" fill="#f8fafc" opacity="0.92" />
          <circle cx="655" cy="54" r="34" fill="#e0f2fe" opacity="0.2" />
          <g fill="#f8fafc" opacity="0.68">
            <circle cx="95" cy="40" r="1.4" />
            <circle cx="195" cy="28" r="1.2" />
            <circle cx="315" cy="42" r="1.5" />
            <circle cx="465" cy="24" r="1.3" />
            <circle cx="560" cy="44" r="1.4" />
            <circle cx="745" cy="30" r="1.2" />
          </g>
        </svg>
      );
  }
});

export const ArenaMidgroundBackdrop = memo(function ArenaMidgroundBackdrop({ arena }: { arena: BattleArenaId }) {
  switch (arena) {
    case 'grassland':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="grass-far-mtn" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#42726c" />
              <stop offset="100%" stopColor="#264d43" />
            </linearGradient>
            <linearGradient id="grass-mid-hill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#386b3e" />
              <stop offset="100%" stopColor="#1e4226" />
            </linearGradient>
            <linearGradient id="grass-mist" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#d1fae5" stopOpacity="0" />
              <stop offset="100%" stopColor="#d1fae5" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          {/* Far Victory Road mountains */}
          <path
            d="M0 188 L112 132 L212 168 L328 118 L435 162 L548 122 L675 168 L800 134 L800 224 L0 224 Z"
            fill="url(#grass-far-mtn)"
            opacity="0.82"
          />
          {/* Mountain sunlit highlights */}
          <path d="M328 118 L368 164 L340 168 L314 148 Z" fill="#86efac" opacity="0.16" />
          <path d="M548 122 L592 168 L562 172 L536 150 Z" fill="#86efac" opacity="0.16" />

          {/* Valley mist */}
          <rect x="0" y="152" width="800" height="48" fill="url(#grass-mist)" />

          {/* Rolling Route 10 meadow hills */}
          <path
            d="M0 194 Q155 150 320 180 T635 168 T800 186 L800 232 L0 232 Z"
            fill="url(#grass-mid-hill)"
          />
          {/* Sunlit hill crest strip */}
          <path
            d="M0 194 Q155 150 320 180 T635 168 T800 186"
            stroke="#86efac"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            fill="none"
          />

          {/* Distant Route 10 Pokémon League Stone Gatehouse */}
          <g>
            <rect x="374" y="148" width="52" height="36" fill="#2c3e35" />
            <rect x="380" y="156" width="12" height="28" fill="#18261f" />
            <rect x="408" y="156" width="12" height="28" fill="#18261f" />
            <polygon points="366,150 400,134 434,150" fill="#475569" />
            <polygon points="374,148 400,137 426,148" fill="#94a3b8" opacity="0.45" />
            <circle cx="400" cy="144" r="3" fill="#fbbf24" opacity="0.9" />
          </g>

          {/* Layered textured pines & leafy trees (left & right) */}
          <g>
            <polygon points="10,202 44,126 78,202" fill="#14331d" />
            <polygon points="18,202 44,132 58,202" fill="#235430" opacity="0.65" />
            <polygon points="55,204 92,114 130,204" fill="#183d22" />
            <polygon points="62,204 92,122 108,204" fill="#2b6438" opacity="0.65" />
            <polygon points="106,204 142,138 178,204" fill="#14331d" />
            <circle cx="206" cy="170" r="24" fill="#1b4726" />
            <circle cx="201" cy="166" r="18" fill="#2c6939" opacity="0.7" />
            <circle cx="230" cy="177" r="18" fill="#20512c" />

            <polygon points="562,204 596,136 630,204" fill="#183d22" />
            <polygon points="612,204 652,114 692,204" fill="#14331d" />
            <polygon points="620,204 652,122 666,204" fill="#296036" opacity="0.6" />
            <polygon points="670,204 708,130 746,204" fill="#183d22" />
            <polygon points="724,204 762,140 800,204" fill="#14331d" />
            <circle cx="545" cy="178" r="17" fill="#1b4726" />
            <circle cx="541" cy="174" r="11" fill="#2e6f3d" opacity="0.65" />
          </g>

          {/* Route 10 Wooden Guardrail Fence with warm top highlight */}
          <g>
            <line x1="235" y1="184" x2="555" y2="184" stroke="#9a6b44" strokeWidth="3.5" />
            <line x1="235" y1="183" x2="555" y2="183" stroke="#d4a373" strokeWidth="1" opacity="0.6" />
            <line x1="235" y1="194" x2="555" y2="194" stroke="#7c5230" strokeWidth="3.5" />
            {[245, 295, 345, 395, 445, 495, 545].map((x) => (
              <g key={x}>
                <line x1={x} y1="177" x2={x} y2="205" stroke="#6d4729" strokeWidth="5" />
                <line x1={x - 1} y1="177" x2={x - 1} y2="205" stroke="#b07d52" strokeWidth="1.5" />
              </g>
            ))}
          </g>
        </svg>
      );

    case 'cave':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="crystal-body" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="55%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
            <radialGradient id="crystal-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Ceiling stalactites & depth ledges */}
          <path
            d="M0 0 L800 0 L800 98 L738 42 L668 106 L598 30 L524 94 L452 28 L382 88 L306 24 L228 96 L146 34 L68 100 L0 46 Z"
            fill="#0b0917"
            opacity="0.94"
          />
          <path
            d="M0 0 L800 0 L800 54 L710 26 L615 58 L510 20 L400 52 L295 22 L195 56 L95 24 L0 52 Z"
            fill="#19162e"
            opacity="0.7"
          />
          {/* Far cavern rock ridge */}
          <path
            d="M0 214 L84 144 L178 184 L286 156 L402 182 L530 152 L646 186 L740 140 L800 200 L800 240 L0 240 Z"
            fill="#171429"
          />
          <path
            d="M84 144 L132 184 L178 184 L125 162 Z M530 152 L578 184 L554 190 L514 170 Z"
            fill="#2d264f"
            opacity="0.7"
          />

          {/* Iconic Chargestone Cavern floating magnetic crystals */}
          <ellipse cx="164" cy="138" rx="64" ry="72" fill="url(#crystal-halo)" />
          <g>
            <polygon points="132,146 164,80 196,146 164,196" fill="url(#crystal-body)" />
            <polygon points="164,80 196,146 164,196" fill="#38bdf8" opacity="0.55" />
            <polygon points="148,144 164,94 180,144" fill="#e0f2fe" opacity="0.72" />
            <polygon points="118,162 128,136 138,162 128,180" fill="#0ea5e9" opacity="0.7" />
          </g>

          <ellipse cx="638" cy="130" rx="70" ry="78" fill="url(#crystal-halo)" />
          <g>
            <polygon points="600,138 638,64 676,138 638,192" fill="url(#crystal-body)" />
            <polygon points="638,64 676,138 638,192" fill="#38bdf8" opacity="0.55" />
            <polygon points="620,136 638,80 656,136" fill="#f0f9ff" opacity="0.78" />
            <polygon points="676,158 688,128 700,158 688,180" fill="#0ea5e9" opacity="0.7" />
          </g>

          {/* Center floating shards + electric arc */}
          <polygon points="366,136 382,102 398,136 382,162" fill="url(#crystal-body)" opacity="0.78" />
          <path
            d="M164 80 L190 56 L220 68 L242 52 M638 64 L610 44 L582 56 L558 42"
            stroke="#bae6fd"
            strokeWidth="1.6"
            fill="none"
            opacity="0.75"
          />
        </svg>
      );

    case 'city':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="harbor-water" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0f2342" />
              <stop offset="100%" stopColor="#1e3c6b" />
            </linearGradient>
            <linearGradient id="steel-pylon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>
          {/* Shimmering Castelia harbor water */}
          <rect x="0" y="176" width="800" height="46" fill="url(#harbor-water)" opacity="0.88" />
          <g stroke="#fbbf24" strokeOpacity="0.28" strokeWidth="1.5">
            <line x1="90" y1="186" x2="122" y2="186" />
            <line x1="348" y1="192" x2="386" y2="192" />
            <line x1="628" y1="188" x2="668" y2="188" />
          </g>

          {/* Castelia City far skyline silhouettes */}
          <g fill="#101b33">
            <rect x="24" y="96" width="42" height="100" />
            <rect x="74" y="56" width="46" height="140" />
            <rect x="86" y="42" width="22" height="14" />
            <rect x="130" y="84" width="38" height="112" />
            <rect x="290" y="106" width="36" height="90" />
            <rect x="336" y="88" width="44" height="108" />
            <rect x="444" y="100" width="40" height="96" />
            <rect x="614" y="66" width="48" height="130" />
            <rect x="670" y="86" width="44" height="110" />
            <rect x="724" y="108" width="46" height="88" />
          </g>

          {/* Warm lit Castelia skyscraper windows */}
          <g fill="#fde68a" opacity="0.65">
            <rect x="82" y="68" width="5" height="6" />
            <rect x="94" y="68" width="5" height="6" />
            <rect x="106" y="68" width="5" height="6" />
            <rect x="82" y="82" width="5" height="6" />
            <rect x="106" y="96" width="5" height="6" />
            <rect x="138" y="96" width="5" height="6" />
            <rect x="150" y="110" width="5" height="6" />
            <rect x="344" y="98" width="5" height="5" />
            <rect x="358" y="110" width="5" height="5" />
            <rect x="454" y="112" width="5" height="5" />
            <rect x="622" y="78" width="6" height="6" />
            <rect x="640" y="92" width="6" height="6" />
            <rect x="622" y="106" width="6" height="6" />
            <rect x="682" y="98" width="5" height="6" />
            <rect x="696" y="112" width="5" height="6" />
          </g>

          {/* Skyarrow Bridge twin steel towers & red beacons */}
          <g>
            <rect x="208" y="34" width="15" height="172" fill="url(#steel-pylon)" />
            <rect x="234" y="34" width="15" height="172" fill="url(#steel-pylon)" />
            <rect x="206" y="42" width="45" height="8" fill="#475569" />
            <rect x="208" y="92" width="41" height="7" fill="#334155" />
            <circle cx="215" cy="31" r="3" fill="#ef4444" />
            <circle cx="241" cy="31" r="3" fill="#ef4444" />

            <rect x="550" y="34" width="15" height="172" fill="url(#steel-pylon)" />
            <rect x="576" y="34" width="15" height="172" fill="url(#steel-pylon)" />
            <rect x="548" y="42" width="45" height="8" fill="#475569" />
            <rect x="550" y="92" width="41" height="7" fill="#334155" />
            <circle cx="557" cy="31" r="3" fill="#ef4444" />
            <circle cx="583" cy="31" r="3" fill="#ef4444" />
          </g>

          {/* Suspension cables + glowing deck lamps */}
          <g stroke="#cbd5e1" strokeWidth="1.6" opacity="0.62" fill="none">
            <path d="M0 135 Q120 155 215 42 Q400 170 557 42 Q680 155 800 135" />
            <path d="M0 142 Q120 162 241 42 Q400 176 583 42 Q680 162 800 142" />
            {[70, 120, 170, 290, 345, 400, 455, 510, 630, 680, 730].map((x) => (
              <line key={x} x1={x} y1="115" x2={x} y2="195" strokeOpacity="0.32" strokeWidth="1" />
            ))}
          </g>
          {[140, 270, 400, 530, 660].map((x) => (
            <g key={x}>
              <circle cx={x} cy="190" r="8" fill="#fde047" opacity="0.22" />
              <circle cx={x} cy="190" r="2.2" fill="#fef08a" opacity="0.9" />
            </g>
          ))}
        </svg>
      );

    case 'league':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="league-pillar" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#17112c" />
              <stop offset="45%" stopColor="#352661" />
              <stop offset="100%" stopColor="#140e26" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="800" height="212" fill="#130d24" opacity="0.58" />
          {/* Vaulted gothic archway + stained glass trim */}
          <path
            d="M280 212 L280 108 Q400 28 520 108 L520 212 Z"
            fill="#3b1d75"
            opacity="0.34"
            stroke="#d8b4fe"
            strokeOpacity="0.52"
            strokeWidth="2.5"
          />
          <path d="M300 212 L300 116 Q400 48 500 116 L500 212" fill="none" stroke="#fbbf24" strokeOpacity="0.32" strokeWidth="1.5" />

          {/* Ceremonial Unova League banners */}
          <g stroke="#fbbf24" strokeOpacity="0.58" strokeWidth="1.5">
            <polygon points="150,28 196,28 196,144 173,164 150,144" fill="#581c87" />
            <circle cx="173" cy="84" r="11" fill="none" stroke="#fde68a" strokeWidth="1.5" />
            <line x1="162" y1="84" x2="184" y2="84" stroke="#fde68a" strokeWidth="1.5" />

            <polygon points="604,28 650,28 650,144 627,164 604,144" fill="#581c87" />
            <circle cx="627" cy="84" r="11" fill="none" stroke="#fde68a" strokeWidth="1.5" />
            <line x1="616" y1="84" x2="638" y2="84" stroke="#fde68a" strokeWidth="1.5" />
          </g>

          {/* Fluted marble League columns + gilded capitals & glowing sconces */}
          {[72, 224, 534, 686].map((x) => (
            <g key={x}>
              <rect x={x} y="16" width="44" height="194" fill="url(#league-pillar)" />
              <rect x={x + 8} y="16" width="6" height="194" fill="#6d56ab" opacity="0.45" />
              <rect x={x + 26} y="16" width="4" height="194" fill="#0d081c" opacity="0.5" />
              <rect x={x - 6} y="16" width="56" height="12" fill="#5b4399" />
              <rect x={x - 6} y="26" width="56" height="3" fill="#fbbf24" opacity="0.5" />
              <rect x={x - 6} y="198" width="56" height="14" fill="#4c3982" />
              <circle cx={x + 22} cy="112" r="12" fill="#fde68a" opacity="0.16" />
              <circle cx={x + 22} cy="112" r="3" fill="#fef08a" opacity="0.85" />
            </g>
          ))}
        </svg>
      );

    case 'desert':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="dune-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c47e41" />
              <stop offset="100%" stopColor="#7a461e" />
            </linearGradient>
          </defs>
          {/* Layered wind-carved sand dunes */}
          <path d="M0 198 Q180 142 365 182 T720 162 L800 182 L800 226 L0 226 Z" fill="url(#dune-grad)" opacity="0.82" />
          <path d="M0 208 Q250 170 460 196 T800 178 L800 230 L0 230 Z" fill="#824c22" opacity="0.72" />

          {/* Relic Castle stepped sandstone ziggurat */}
          <g>
            <rect x="292" y="135" width="216" height="75" fill="#6b3e1d" />
            <rect x="292" y="135" width="216" height="5" fill="#b77942" opacity="0.65" />
            <rect x="324" y="104" width="152" height="34" fill="#7c4a24" />
            <rect x="324" y="104" width="152" height="4" fill="#d49558" opacity="0.55" />
            <rect x="356" y="78" width="88" height="28" fill="#8a5429" />
            <rect x="376" y="144" width="48" height="66" fill="#261307" />
            {/* Glowing inner sanctuary brazier light */}
            <ellipse cx="400" cy="186" rx="18" ry="12" fill="#f59e0b" opacity="0.28" />
          </g>

          {/* Carved sandstone obelisks with golden Unova glyphs & fire sconces */}
          <g>
            <polygon points="84,210 100,80 136,80 152,210" fill="#7c4a24" />
            <polygon points="100,80 118,54 136,80" fill="#a86a38" />
            <rect x="112" y="100" width="12" height="12" fill="#fbbf24" opacity="0.65" />
            <rect x="112" y="122" width="12" height="8" fill="#fbbf24" opacity="0.5" />
            <circle cx="118" cy="146" r="10" fill="#fb923c" opacity="0.22" />

            <polygon points="648,210 664,92 700,92 716,210" fill="#7c4a24" />
            <polygon points="664,92 682,66 700,92" fill="#a86a38" />
            <rect x="676" y="112" width="12" height="12" fill="#fbbf24" opacity="0.65" />
            <circle cx="682" cy="148" r="10" fill="#fb923c" opacity="0.22" />
          </g>
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 800 320" preserveAspectRatio="none" className="h-full w-full">
          {/* Faceted alpine peaks with sunlit/shadow slopes */}
          <polygon points="0,212 135,84 275,212" fill="#1b3554" />
          <polygon points="135,84 275,212 135,212" fill="#13263e" opacity="0.6" />
          <polygon points="135,84 185,134 148,144 122,126 105,136" fill="#e2e8f0" opacity="0.9" />

          <polygon points="170,212 345,58 520,212" fill="#234469" />
          <polygon points="345,58 520,212 345,212" fill="#17304d" opacity="0.6" />
          <polygon points="345,58 408,116 362,124 335,104 302,122" fill="#f8fafc" opacity="0.94" />

          <polygon points="462,212 640,72 800,212" fill="#1b3554" />
          <polygon points="640,72 800,212 640,212" fill="#13263e" opacity="0.6" />
          <polygon points="640,72 694,122 652,130 626,112 595,126" fill="#e2e8f0" opacity="0.9" />

          {/* Dragonspiral Tower ancient pagoda */}
          <g>
            <rect x="596" y="76" width="42" height="128" fill="#16263d" />
            <rect x="604" y="76" width="8" height="128" fill="#284266" opacity="0.6" />
            <polygon points="578,154 617,138 656,154" fill="#94a3b8" />
            <polygon points="580,118 617,102 654,118" fill="#cbd5e1" />
            <polygon points="582,82 617,44 652,82" fill="#f1f5f9" />
            <line x1="617" y1="26" x2="617" y2="46" stroke="#fbbf24" strokeWidth="2.5" />
            <circle cx="617" cy="24" r="7" fill="#7dd3fc" opacity="0.35" />
            <circle cx="617" cy="24" r="2.5" fill="#e0f2fe" />
          </g>
        </svg>
      );
  }
});

export const ArenaGroundFloor = memo(function ArenaGroundFloor({ arena }: { arena: BattleArenaId }) {
  return (
    <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="h-full w-full">
      <defs>
        <linearGradient id={`ground-horizon-${arena}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Atmospheric horizon blend */}
      <rect x="0" y="0" width="800" height="24" fill={`url(#ground-horizon-${arena})`} />

      {/* 1-point perspective grid */}
      <g
        stroke={arena === 'snow' || arena === 'city' ? '#ffffff' : '#000000'}
        strokeOpacity={arena === 'league' ? 0.34 : 0.14}
        strokeWidth="1.5"
      >
        <line x1="340" y1="0" x2="100" y2="180" />
        <line x1="370" y1="0" x2="265" y2="180" />
        <line x1="430" y1="0" x2="535" y2="180" />
        <line x1="460" y1="0" x2="700" y2="180" />
        <line x1="0" y1="34" x2="800" y2="34" strokeOpacity="0.1" />
        <line x1="0" y1="82" x2="800" y2="82" strokeOpacity="0.12" />
        <line x1="0" y1="138" x2="800" y2="138" strokeOpacity="0.14" />
      </g>

      {arena === 'grassland' && (
        <>
          {/* Sunlit meadow clearing & sandy Route 10 trail */}
          <path d="M355 0 L445 0 L565 180 L235 180 Z" fill="#a88c5c" opacity="0.22" />
          <ellipse cx="400" cy="96" rx="345" ry="54" fill="#7ec262" opacity="0.24" />
          {/* Wildflower clusters & grass silhouettes */}
          <g fill="#fef08a" opacity="0.65">
            <circle cx="92" cy="112" r="2.2" />
            <circle cx="118" cy="126" r="2" />
            <circle cx="678" cy="94" r="2.2" />
            <circle cx="712" cy="118" r="2" />
          </g>
          <g fill="#1c3d1b" opacity="0.72">
            <path d="M18 180 L28 148 L36 180 M34 180 L46 142 L54 180 M52 180 L62 154 L70 180" />
            <path d="M734 180 L744 150 L752 180 M752 180 L764 144 L772 180 M770 180 L780 154 L788 180" />
          </g>
        </>
      )}

      {arena === 'cave' && (
        <>
          <ellipse cx="400" cy="94" rx="260" ry="42" fill="#38bdf8" opacity="0.1" />
          {/* Cracked cavern floor seams & crystal shards */}
          <path d="M120 140 L215 95 L290 120 M520 110 L615 88 L690 145" stroke="#0b0816" strokeWidth="2" opacity="0.5" fill="none" />
          <g fill="#38bdf8" opacity="0.34">
            <polygon points="44,160 62,126 78,160" />
            <polygon points="716,146 734,114 750,146" />
          </g>
        </>
      )}

      {arena === 'city' && (
        <>
          <rect x="0" y="0" width="800" height="11" fill="#64748b" opacity="0.42" />
          <ellipse cx="400" cy="28" rx="220" ry="18" fill="#fbbf24" opacity="0.12" />
          <ellipse cx="220" cy="96" rx="80" ry="20" fill="#fde047" opacity="0.08" />
          <ellipse cx="580" cy="96" rx="80" ry="20" fill="#fde047" opacity="0.08" />
          <g stroke="#fde047" strokeWidth="3.5" strokeDasharray="18 14" opacity="0.68">
            <line x1="400" y1="4" x2="400" y2="178" />
          </g>
        </>
      )}

      {arena === 'league' && (
        <>
          {/* Reflective Champion Court & Pokéball medallion */}
          <ellipse cx="400" cy="92" rx="195" ry="48" fill="#6d28d9" opacity="0.14" stroke="#c4b5fd" strokeOpacity="0.42" strokeWidth="2.5" />
          <line x1="205" y1="92" x2="595" y2="92" stroke="#fbbf24" strokeOpacity="0.3" strokeWidth="2" />
          <ellipse cx="400" cy="92" rx="38" ry="14" fill="#a855f7" opacity="0.28" stroke="#fde68a" strokeOpacity="0.55" strokeWidth="1.8" />
        </>
      )}

      {arena === 'desert' && (
        <>
          <g stroke="#fde68a" strokeOpacity="0.24" fill="none" strokeWidth="2">
            <path d="M30 48 Q210 34 385 52 T770 44" />
            <path d="M10 124 Q240 104 470 128 T790 114" />
          </g>
          <ellipse cx="400" cy="92" rx="170" ry="34" fill="#f59e0b" opacity="0.09" />
        </>
      )}

      {arena === 'snow' && (
        <>
          <ellipse cx="400" cy="92" rx="210" ry="44" fill="#e0f2fe" opacity="0.16" />
          <g fill="#f8fafc" opacity="0.32">
            <ellipse cx="145" cy="148" rx="145" ry="26" />
            <ellipse cx="660" cy="134" rx="150" ry="24" />
          </g>
        </>
      )}
    </svg>
  );
});
