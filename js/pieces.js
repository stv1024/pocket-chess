/**
 * pieces.js - SVG piece definitions
 * Cute cartoon-style chess pieces
 */

const PIECE_COLORS = {
  white: { fill: '#ECEFF1', stroke: '#3949AB', accent: '#90CAF9' },
  black: { fill: '#283593', stroke: '#90CAF9', accent: '#BBDEFB' }
};

function getPieceSVG(type, color) {
  const c = PIECE_COLORS[color];
  const fill = c.fill;
  const stroke = c.stroke;
  const sw = 2; // stroke-width

  let body = '';

  switch (type) {
    case 'P': // Pawn
      body = `
        <circle cx="22.5" cy="10" r="6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M18,16 L14,33 L31,33 L27,16 Q22.5,20 18,16Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <rect x="11" y="33" width="23" height="5" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
      break;

    case 'R': // Rook
      body = `
        <rect x="12" y="33" width="21" height="5" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="14" y="15" width="17" height="19" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="11" y="8" width="6" height="9" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="20" y="8" width="5" height="9" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="28" y="8" width="6" height="9" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="12" y="14" width="21" height="5" rx="1" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
      break;

    case 'N': // Knight
      body = `
        <path d="M 12,36 L 12,32 C 11,25 9,20 10,14 C 11,8 16,5 22,7 C 26,5 30,8 29,12 L 26,12 L 26,15 C 28,17 30,20 29,25 L 33,36 Z"
          fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="20" cy="13" r="2.5" fill="${stroke}"/>
        <path d="M14,20 Q18,16 22,18" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>
      `;
      break;

    case 'B': // Bishop
      body = `
        <ellipse cx="22.5" cy="37" rx="10" ry="4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <ellipse cx="22.5" cy="24" rx="7" ry="13" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="22.5" cy="9" r="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <line x1="20" y1="7" x2="25" y2="11" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <line x1="25" y1="7" x2="20" y2="11" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
      `;
      break;

    case 'Q': // Queen
      body = `
        <ellipse cx="22.5" cy="37" rx="11" ry="4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="15" y="28" width="15" height="10" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <ellipse cx="22.5" cy="26" rx="9" ry="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="22.5" cy="19" r="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="14" cy="23" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="22.5" cy="21" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="31" cy="23" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
      break;

    case 'K': // King
      body = `
        <ellipse cx="22.5" cy="37" rx="11" ry="4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="15" y="28" width="15" height="10" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <ellipse cx="22.5" cy="26" rx="9" ry="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="20" y="7" width="5" height="18" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="14" y="11" width="17" height="5" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="100%" height="100%" style="display:block;pointer-events:none;">${body}</svg>`;
}

// Unicode symbols for captured pieces display
function getPieceUnicode(type, color) {
  const white = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' };
  const black = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  return color === 'white' ? white[type] : black[type];
}
