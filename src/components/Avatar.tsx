import React from 'react';
import type { UserAvatar } from '../../shared/types.ts';

interface AvatarProps {
  avatar: UserAvatar;
  name: string;
  size?: number;
  className?: string;
}

interface AvatarBackdropProps {
  avatar: UserAvatar;
  name: string;
  className?: string;
}

/**
 * Original bold graphic-novel / indie-zine illustrated portraits.
 * Thick ink outlines, dramatic hard-edge cel shading, modern streetwear,
 * eyewear, headphones, and expressive silhouettes.
 */
function PortraitArtwork({ presetId }: { presetId: string }) {
  const ink = '#141517';

  switch (presetId) {
    case 'maya': // Wolfcut — layered wolfcut bob, chunky silver hoops, winged liner, mock-neck
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          {/* Back wolfcut silhouette */}
          <path d="M22 44C20 20 79 18 78 44L82 72L68 68L66 78L34 78L32 68L18 72Z" fill="#17171B" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          {/* Mock-neck jacket */}
          <path d="M14 102C14 78 30 72 50 72C70 72 86 78 86 102Z" fill="#1D1E22" stroke={ink} strokeWidth="2.6" />
          <path d="M36 74L50 86L64 74" fill="none" stroke="#E7E4DC" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="42" y="64" width="16" height="12" rx="4" fill="#C98A68" stroke={ink} strokeWidth="2.2" />
          {/* Shadow under chin */}
          <path d="M42 64H58V69C54 71.5 46 71.5 42 69Z" fill="#000" opacity="0.18" />
          {/* Face */}
          <path d="M32 45C32 29 68 29 68 45V53C68 63 60 69 50 69C40 69 32 63 32 53Z" fill="#EBB696" stroke={ink} strokeWidth="2.6" />
          {/* Subtle blush / graphic cheekbone shade */}
          <path d="M33 52C36 59 40 65 48 67C39 67 33 61 33 52Z" fill="#000" opacity="0.09" />
          {/* Curtain bangs */}
          <path d="M27 46C30 24 70 23 73 46C65 36 54 36 50 43C46 36 35 36 27 46Z" fill="#17171B" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Silver hoop earrings */}
          <circle cx="29" cy="59" r="5" fill="none" stroke="#EAEAE6" strokeWidth="2.2" />
          <circle cx="71" cy="59" r="5" fill="none" stroke="#EAEAE6" strokeWidth="2.2" />
          {/* Sharp brows + winged eyes */}
          <path d="M36 45L45 43.8" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M64 45L55 43.8" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="42" cy="50.5" rx="3.4" ry="2.5" fill={ink} />
          <ellipse cx="58" cy="50.5" rx="3.4" ry="2.5" fill={ink} />
          <path d="M38.5 49.3L35.5 47.6" stroke={ink} strokeWidth="2" strokeLinecap="round" />
          <path d="M61.5 49.3L64.5 47.6" stroke={ink} strokeWidth="2" strokeLinecap="round" />
          <circle cx="43.1" cy="49.7" r="1.05" fill="#FFFFFF" />
          <circle cx="59.1" cy="49.7" r="1.05" fill="#FFFFFF" />
          {/* Nose & smirk */}
          <path d="M50 50.5V56L47.5 57.2" stroke={ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M44 61.5C48 63.6 53 63.4 57 60.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        </>
      );

    case 'alex': // Producer — middle-part curtains, wire frames, overshirt, silver chain
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M13 102C13 77 29 71 50 71C71 71 87 77 87 102Z" fill="#2A3038" stroke={ink} strokeWidth="2.6" />
          <polygon points="36,72 50,94 64,72" fill="#EDEBE4" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Silver chain */}
          <path d="M41 75C45 83 55 83 59 75" fill="none" stroke="#DCDCD8" strokeWidth="2" strokeLinecap="round" />
          <rect x="43" y="63" width="14" height="12" rx="4" fill="#C48964" stroke={ink} strokeWidth="2.2" />
          {/* Ears */}
          <circle cx="30" cy="51.5" r="4.5" fill="#DDA682" stroke={ink} strokeWidth="2.4" />
          <circle cx="70" cy="51.5" r="4.5" fill="#DDA682" stroke={ink} strokeWidth="2.4" />
          {/* Head */}
          <path d="M32 43C32 27 68 27 68 43V53C68 63 60 69 50 69C40 69 32 63 32 53Z" fill="#E3AF8B" stroke={ink} strokeWidth="2.6" />
          <path d="M33 54C35 61 40 66 47 68C39 67.5 33 62 33 54Z" fill="#000" opacity="0.1" />
          {/* Curtains hair */}
          <path d="M27 48C25 22 75 20 73 48L67 44C62 33 55 32 50 40C45 32 38 33 33 44Z" fill="#241D1A" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          {/* Wire glasses */}
          <rect x="35.5" y="46.5" width="12.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" stroke={ink} strokeWidth="2.2" />
          <rect x="52" y="46.5" width="12.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" stroke={ink} strokeWidth="2.2" />
          <line x1="48" y1="50.5" x2="52" y2="50.5" stroke={ink} strokeWidth="2.2" />
          <circle cx="41.8" cy="51" r="2.2" fill={ink} />
          <circle cx="58.2" cy="51" r="2.2" fill={ink} />
          <circle cx="42.7" cy="50.1" r="0.85" fill="#FFFFFF" />
          <circle cx="59.1" cy="50.1" r="0.85" fill="#FFFFFF" />
          {/* Nose & half grin */}
          <path d="M50 52V57.2L47.8 58" stroke={ink} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M44 62C48 63.8 53 63.5 56 61.2" stroke={ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'chloe': // Vinyl — double space buns, chunky headphones around neck, ribbed knit
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          {/* Space buns */}
          <circle cx="29" cy="27" r="10.5" fill="#1C181B" stroke={ink} strokeWidth="2.6" />
          <circle cx="71" cy="27" r="10.5" fill="#1C181B" stroke={ink} strokeWidth="2.6" />
          {/* Ribbed turtleneck */}
          <path d="M15 102C15 78 30 71 50 71C70 71 85 78 85 102Z" fill="#2E443B" stroke={ink} strokeWidth="2.6" />
          <rect x="43" y="64" width="14" height="10" rx="3" fill="#B67B58" stroke={ink} strokeWidth="2.2" />
          {/* Headphones resting on neck */}
          <path d="M32 70C36 82 64 82 68 70" fill="none" stroke="#18191C" strokeWidth="4.2" strokeLinecap="round" />
          <rect x="26" y="68" width="11" height="14" rx="5" fill="#ECEAE2" stroke={ink} strokeWidth="2.4" />
          <rect x="63" y="68" width="11" height="14" rx="5" fill="#ECEAE2" stroke={ink} strokeWidth="2.4" />
          {/* Face */}
          <path d="M33 44C33 28 67 28 67 44V53C67 62 60 68 50 68C40 68 33 62 33 53Z" fill="#CF916B" stroke={ink} strokeWidth="2.6" />
          <path d="M31 44C31 25 69 25 69 44C62 34 38 34 31 44Z" fill="#1C181B" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Eyes & tiny shine */}
          <path d="M37 45.2C40 43.2 44 43.2 46 44.5" stroke={ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M63 45.2C60 43.2 56 43.2 54 44.5" stroke={ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <circle cx="41.8" cy="50.5" r="2.7" fill={ink} />
          <circle cx="58.2" cy="50.5" r="2.7" fill={ink} />
          <circle cx="42.8" cy="49.5" r="1" fill="#FFFFFF" />
          <circle cx="59.2" cy="49.5" r="1" fill="#FFFFFF" />
          <path d="M50 51.5V56.2L48 57" stroke={ink} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M44 61.2C47.5 63.5 52.5 63.5 56 61.2" stroke={ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'ben': // Beanie — cuffed fisherman beanie, layered hoodie + flannel, cool smirk
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M13 102C13 77 29 70 50 70C71 70 87 77 87 102Z" fill="#2B2E33" stroke={ink} strokeWidth="2.6" />
          <path d="M36 71L50 96L64 71" fill="#B5493A" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="43" y="62" width="14" height="12" rx="4" fill="#8C593B" stroke={ink} strokeWidth="2.2" />
          <circle cx="31" cy="52" r="4.2" fill="#A86E4B" stroke={ink} strokeWidth="2.4" />
          <circle cx="69" cy="52" r="4.2" fill="#A86E4B" stroke={ink} strokeWidth="2.4" />
          <path d="M33 43C33 30 67 30 67 43V53C67 63 60 69 50 69C40 69 33 63 33 53Z" fill="#AD724E" stroke={ink} strokeWidth="2.6" />
          {/* Cuffed beanie */}
          <path d="M29 37C29 19 71 19 71 37Z" fill="#18191C" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="26.5" y="33" width="47" height="10" rx="4.5" fill="#25282D" stroke={ink} strokeWidth="2.6" />
          <line x1="36" y1="34" x2="36" y2="42" stroke="#18191C" strokeWidth="1.6" />
          <line x1="50" y1="34" x2="50" y2="42" stroke="#18191C" strokeWidth="1.6" />
          <line x1="64" y1="34" x2="64" y2="42" stroke="#18191C" strokeWidth="1.6" />
          {/* Heavy brows & eyes */}
          <path d="M36 47.5L46 48.2" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M64 47.5L54 48.2" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="42" cy="52.5" r="2.4" fill={ink} />
          <circle cx="58" cy="52.5" r="2.4" fill={ink} />
          <circle cx="42.9" cy="51.6" r="0.9" fill="#FFFFFF" />
          <circle cx="58.9" cy="51.6" r="0.9" fill="#FFFFFF" />
          <path d="M44 62C49 64.2 54 63.2 57 60.5" stroke={ink} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'zoe': // Director — angled beret, rectangular shades, high collar coat
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M15 102C15 77 30 71 50 71C70 71 85 77 85 102Z" fill="#1C1D21" stroke={ink} strokeWidth="2.6" />
          <path d="M41 71H59V80C56 84 44 84 41 80Z" fill="#E8E4DA" stroke={ink} strokeWidth="2.2" />
          <rect x="43" y="63" width="14" height="10" rx="3" fill="#CE9775" stroke={ink} strokeWidth="2.2" />
          <path d="M27 48C27 32 73 32 73 48L76 70H24Z" fill="#2A1F1D" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M33 44C33 30 67 30 67 44V53C67 62 60 68 50 68C40 68 33 62 33 53Z" fill="#E9B491" stroke={ink} strokeWidth="2.6" />
          {/* Tilted beret */}
          <ellipse cx="47" cy="31" rx="25" ry="11" transform="rotate(-11 47 31)" fill="#9E352B" stroke={ink} strokeWidth="2.6" />
          <path d="M44 19.5L46 15.5" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          {/* Sleek narrow rectangular shades */}
          <rect x="33.5" y="47" width="14.5" height="7.5" rx="2" fill="#141517" stroke={ink} strokeWidth="2" />
          <rect x="52" y="47" width="14.5" height="7.5" rx="2" fill="#141517" stroke={ink} strokeWidth="2" />
          <line x1="48" y1="50" x2="52" y2="50" stroke={ink} strokeWidth="2.4" />
          <line x1="36.5" y1="49" x2="41.5" y2="52.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="55" y1="49" x2="60" y2="52.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
          {/* Confident mouth */}
          <path d="M44.5 61C48 62.5 52 62.5 55.5 61" stroke={ink} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        </>
      );

    case 'leo': // Curly — bold textured curls, quarter-zip fleece, sharp brows
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          {/* Curly crown */}
          <circle cx="32" cy="34" r="11" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          <circle cx="43" cy="24" r="11" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          <circle cx="57" cy="24" r="11" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          <circle cx="68" cy="34" r="11" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          <circle cx="29" cy="45" r="8" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          <circle cx="71" cy="45" r="8" fill="#1E1A18" stroke={ink} strokeWidth="2.4" />
          {/* Quarter-zip collar */}
          <path d="M13 102C13 77 29 70 50 70C71 70 87 77 87 102Z" fill="#3B4F43" stroke={ink} strokeWidth="2.6" />
          <line x1="50" y1="73" x2="50" y2="95" stroke="#EDEAE2" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="50" cy="83" r="2.2" fill="#EDEAE2" />
          <rect x="43" y="62" width="14" height="12" rx="4" fill="#9E6846" stroke={ink} strokeWidth="2.2" />
          <path d="M33 44C33 30 67 30 67 44V53C67 63 60 69 50 69C40 69 33 63 33 53Z" fill="#BE845D" stroke={ink} strokeWidth="2.6" />
          {/* Fill top curls nicely */}
          <path d="M31 44C33 30 43 26 50 32C57 26 67 30 69 44C62 36 55 36 50 39C45 36 38 36 31 44Z" fill="#1E1A18" />
          {/* Eyes & brows */}
          <path d="M37 46C40 44.5 44 44.5 46 46" stroke={ink} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M54 46C56 44.5 60 44.5 63 46" stroke={ink} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <circle cx="41.8" cy="51.2" r="2.5" fill={ink} />
          <circle cx="58.2" cy="51.2" r="2.5" fill={ink} />
          <circle cx="42.8" cy="50.3" r="0.95" fill="#FFFFFF" />
          <circle cx="59.2" cy="50.3" r="0.95" fill="#FFFFFF" />
          <path d="M44 61.5C47.5 64 52.5 64 56 61.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        </>
      );

    case 'nina': // Headset — chunky studio headphones, boom mic, bleached front streak
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M14 102C14 78 30 71 50 71C70 71 86 78 86 102Z" fill="#233742" stroke={ink} strokeWidth="2.6" />
          <rect x="43" y="63" width="14" height="12" rx="4" fill="#9E6548" stroke={ink} strokeWidth="2.2" />
          <path d="M26 48C26 24 74 24 74 48" fill="none" stroke="#141517" strokeWidth="6" strokeLinecap="round" />
          <path d="M33 44C33 29 67 29 67 44V53C67 62 60 68 50 68C40 68 33 62 33 53Z" fill="#BA7B59" stroke={ink} strokeWidth="2.6" />
          <path d="M30 46C31 28 69 27 70 46C62 36 42 35 30 46Z" fill="#17171B" stroke={ink} strokeWidth="2.2" />
          {/* Stylish silver/cream front streak */}
          <path d="M36 33C39 36 39 41 37 46" stroke="#ECEAE2" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          {/* Chunky earcups */}
          <rect x="21" y="42" width="11" height="20" rx="5.5" fill="#EDEBE4" stroke={ink} strokeWidth="2.5" />
          <rect x="68" y="42" width="11" height="20" rx="5.5" fill="#EDEBE4" stroke={ink} strokeWidth="2.5" />
          <path d="M71 57L56 63.5" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="55" cy="63.5" r="2.8" fill={ink} />
          <circle cx="42" cy="51" r="2.5" fill={ink} />
          <circle cx="58" cy="51" r="2.5" fill={ink} />
          <circle cx="43" cy="50" r="0.95" fill="#FFFFFF" />
          <circle cx="59" cy="50" r="0.95" fill="#FFFFFF" />
          <path d="M44 60.5C47.5 62.6 52.5 62.6 56 60.5" stroke={ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'sam': // Cap — low dad cap, bomber collar, relaxed energy
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M13 102C13 77 29 70 50 70C71 70 87 77 87 102Z" fill="#2A2B2F" stroke={ink} strokeWidth="2.6" />
          <path d="M35 71C40 79 60 79 65 71" fill="none" stroke="#EAEAE4" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="43" y="62" width="14" height="12" rx="4" fill="#D59E79" stroke={ink} strokeWidth="2.2" />
          <circle cx="31" cy="52" r="4.2" fill="#EAB693" stroke={ink} strokeWidth="2.4" />
          <circle cx="69" cy="52" r="4.2" fill="#EAB693" stroke={ink} strokeWidth="2.4" />
          <path d="M33 44C33 30 67 30 67 44V53C67 63 60 69 50 69C40 69 33 63 33 53Z" fill="#EAB693" stroke={ink} strokeWidth="2.6" />
          {/* Unstructured low dad cap */}
          <path d="M27 38C27 21 73 21 73 38Z" fill="#2D323A" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M24 38C36 42.5 64 42.5 76 38L73 34H27Z" fill="#181A1E" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="50" cy="24" r="2.2" fill="#EAEAE4" />
          {/* Slight cap shadow on forehead */}
          <path d="M33 40H67V45H33Z" fill="#000" opacity="0.12" />
          <circle cx="42" cy="51.5" r="2.4" fill={ink} />
          <circle cx="58" cy="51.5" r="2.4" fill={ink} />
          <circle cx="42.9" cy="50.6" r="0.9" fill="#FFFFFF" />
          <circle cx="58.9" cy="50.6" r="0.9" fill="#FFFFFF" />
          <path d="M44 61C48 63.6 53 63.2 56.5 60.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        </>
      );

    case 'fox': // Fox — edgy indie-zine geometric fox with ear notch & hoodie collar
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M14 102C14 78 30 71 50 71C70 71 86 78 86 102Z" fill="#1E2126" stroke={ink} strokeWidth="2.6" />
          <polygon points="22,52 29,15 48,37" fill="#C95632" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="78,52 71,15 52,37" fill="#C95632" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="29,43 32,26 42,38" fill="#F2EDE4" />
          <polygon points="71,43 68,26 58,38" fill="#F2EDE4" />
          <polygon points="22,52 50,31 78,52 50,76" fill="#C95632" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="22,52 44,60 50,76" fill="#F2EDE4" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="78,52 56,60 50,76" fill="#F2EDE4" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          {/* Ear ring */}
          <circle cx="24.5" cy="30" r="3" fill="none" stroke="#F2EDE4" strokeWidth="1.9" />
          {/* Cool half-lidded eyes */}
          <path d="M35 49L44.5 51.5L36 53.5Z" fill={ink} />
          <path d="M65 49L55.5 51.5L64 53.5Z" fill={ink} />
          <polygon points="44.5,64 55.5,64 50,71" fill={ink} />
        </>
      );

    case 'cat': // Cat — sleek midnight ink cat with silver ear cuff & sharp yellow eyes
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M16 102C16 78 30 71 50 71C70 71 84 78 84 102Z" fill="#2B2C32" stroke={ink} strokeWidth="2.6" />
          <polygon points="23,51 27,16 47,36" fill="#17171B" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="77,51 73,16 53,36" fill="#17171B" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="30,44 32,27 42,37" fill="#D9B684" />
          <polygon points="70,44 68,27 58,37" fill="#D9B684" />
          <circle cx="75.5" cy="31" r="3.2" fill="none" stroke="#ECEAE2" strokeWidth="2" />
          <ellipse cx="50" cy="54" rx="24" ry="20.5" fill="#17171B" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="39.5" cy="50" rx="5.2" ry="3.4" fill="#E8D19A" />
          <ellipse cx="60.5" cy="50" rx="5.2" ry="3.4" fill="#E8D19A" />
          <rect x="38.2" y="47.2" width="2.6" height="5.6" rx="1.3" fill={ink} />
          <rect x="59.2" y="47.2" width="2.6" height="5.6" rx="1.3" fill={ink} />
          <polygon points="46,59 54,59 50,63.5" fill="#E8D19A" />
          <path d="M43 65.5C47 67.5 53 67.5 57 65.5" stroke="#ECEAE2" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'bear': // Bear — bold print-style bear with knit cap & clean ink shapes
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M13 102C13 77 29 70 50 70C71 70 87 77 87 102Z" fill="#2A3E36" stroke={ink} strokeWidth="2.6" />
          <circle cx="29" cy="34" r="10.5" fill="#5A3A28" stroke={ink} strokeWidth="2.6" />
          <circle cx="71" cy="34" r="10.5" fill="#5A3A28" stroke={ink} strokeWidth="2.6" />
          <circle cx="29" cy="34" r="4.8" fill="#A67A5A" />
          <circle cx="71" cy="34" r="4.8" fill="#A67A5A" />
          <ellipse cx="50" cy="53" rx="24" ry="21.5" fill="#5A3A28" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="50" cy="60.5" rx="11.5" ry="8.5" fill="#E4C6A3" stroke={ink} strokeWidth="2" />
          {/* Stylish dark shades */}
          <rect x="35" y="45" width="12.5" height="8" rx="3.5" fill="#141517" stroke={ink} strokeWidth="1.8" />
          <rect x="52.5" y="45" width="12.5" height="8" rx="3.5" fill="#141517" stroke={ink} strokeWidth="1.8" />
          <line x1="47.5" y1="48.5" x2="52.5" y2="48.5" stroke={ink} strokeWidth="2.2" />
          <ellipse cx="50" cy="57" rx="4.4" ry="3.2" fill={ink} />
          <path d="M44.5 63.5C48 65.5 52 65.5 55.5 63.5" stroke={ink} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );

    case 'owl':
    default: // Owl — bold poster-graphic owl with crisp expressive eyes
      return (
        <>
          <circle cx="50" cy="48" r="40" fill="#000" opacity="0.06" />
          <path d="M16 102C16 77 31 70 50 70C69 70 84 77 84 102Z" fill="#232B34" stroke={ink} strokeWidth="2.6" />
          <polygon points="25,42 30,19 45,35" fill="#2D3642" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="75,42 70,19 55,35" fill="#2D3642" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <ellipse cx="50" cy="54" rx="24" ry="22.5" fill="#2D3642" stroke={ink} strokeWidth="2.6" />
          <circle cx="39.5" cy="49.5" r="11" fill="#F2EDE4" stroke={ink} strokeWidth="2.4" />
          <circle cx="60.5" cy="49.5" r="11" fill="#F2EDE4" stroke={ink} strokeWidth="2.4" />
          <circle cx="40.5" cy="49.5" r="5" fill={ink} />
          <circle cx="59.5" cy="49.5" r="5" fill={ink} />
          <circle cx="42" cy="47.8" r="1.5" fill="#FFFFFF" />
          <circle cx="61" cy="47.8" r="1.5" fill="#FFFFFF" />
          <polygon points="44.5,57 55.5,57 50,67.5" fill="#D99B3E" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        </>
      );
  }
}

export const Avatar: React.FC<AvatarProps> = ({ avatar, name, size = 44, className = '' }) => {
  const radiusClass = size >= 80 ? 'rounded-2xl' : 'rounded-xl';

  if (avatar.customImageUrl) {
    return (
      <img
        src={avatar.customImageUrl}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`shrink-0 object-cover ${radiusClass} ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={name}
      className={`shrink-0 ${radiusClass} ${className}`}
      style={{ backgroundColor: avatar.bgColor || '#9DB7B1' }}
    >
      <PortraitArtwork presetId={avatar.presetId} />
    </svg>
  );
};

/**
 * Full-bleed edge-to-edge avatar backdrop covering the entire walkie-talkie screen.
 */
export const AvatarBackdrop: React.FC<AvatarBackdropProps> = ({
  avatar,
  name,
  className = '',
}) => {
  if (avatar.customImageUrl) {
    return (
      <img
        src={avatar.customImageUrl}
        alt={name}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden ${className}`}
      style={{ backgroundColor: avatar.bgColor || '#9DB7B1' }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMax slice"
        role="img"
        aria-label={name}
        className="h-full w-full max-w-[920px]"
      >
        <PortraitArtwork presetId={avatar.presetId} />
      </svg>
    </div>
  );
};
