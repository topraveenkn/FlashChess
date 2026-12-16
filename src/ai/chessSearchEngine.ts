export type AIDifficultyId = 'novice-acolyte' | 'knight-templar' | 'grandmaster-archon';

export type SearchPieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type SearchColor = 'w' | 'b';

export interface AIDifficultyOption {
  id: AIDifficultyId;
  name: string;
  shortName: string;
  subtitle: string;
  depthLabel: string;
  heuristicLabel: string;
  searchDepth: number;
  quiescenceDepth: number;
  accentColor: string;
  sigil: string;
}

export const AI_DIFFICULTY_STORAGE_KEY = 'wizard_chess_ai_difficulty';

export const AI_DIFFICULTY_OPTIONS: AIDifficultyOption[] = [
  {
    id: 'novice-acolyte',
    name: 'Novice Acolyte',
    shortName: 'Acolyte',
    subtitle: 'Forgiving casual play with basic material instincts',
    depthLabel: 'Depth 1',
    heuristicLabel: 'Material & Center',
    searchDepth: 1,
    quiescenceDepth: 0,
    accentColor: '#72c2a8',
    sigil: 'ᛟ',
  },
  {
    id: 'knight-templar',
    name: 'Knight Templar',
    shortName: 'Templar',
    subtitle: 'Tactical alpha-beta play with positional awareness',
    depthLabel: 'Depth 2 + Q2',
    heuristicLabel: 'PSTs & King Safety',
    searchDepth: 2,
    quiescenceDepth: 2,
    accentColor: '#d4af37',
    sigil: '⚔',
  },
  {
    id: 'grandmaster-archon',
    name: 'Grandmaster Archon',
    shortName: 'Archon',
    subtitle: 'Deep alpha-beta & quiescence with full positional mastery',
    depthLabel: 'Depth 3 + Q4',
    heuristicLabel: 'Full Positional & Structure',
    searchDepth: 3,
    quiescenceDepth: 4,
    accentColor: '#e06c75',
    sigil: '♔',
  },
];

export function readInitialAIDifficultyId(): AIDifficultyId {
  if (typeof window === 'undefined') return 'knight-templar';
  try {
    const saved = window.localStorage.getItem(AI_DIFFICULTY_STORAGE_KEY);
    if (saved && AI_DIFFICULTY_OPTIONS.some((opt) => opt.id === saved)) {
      return saved as AIDifficultyId;
    }
  } catch {
    // ignore storage errors
  }
  return 'knight-templar';
}

export function getAIDifficultyOption(id: string | null | undefined): AIDifficultyOption {
  return (
    AI_DIFFICULTY_OPTIONS.find((opt) => opt.id === id) || AI_DIFFICULTY_OPTIONS[1]
  );
}

interface SearchCell {
  type: SearchPieceType;
  color: SearchColor;
  hasMoved: boolean;
}

export interface SearchMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  capture: boolean;
  castle?: 'k' | 'q';
  rookFromC?: number;
  rookToC?: number;
}

export interface SearchMoveResult extends SearchMove {
  score: number;
  depthReached: number;
  nodesSearched: number;
  difficultyId: AIDifficultyId;
}

const PIECE_VALUES: Record<SearchPieceType, number> = {
  pawn: 100,
  knight: 320,
  bishop: 335,
  rook: 500,
  queen: 900,
  king: 20000,
};

// Standard White-perspective Piece-Square Tables (row 0 = rank 8, row 7 = rank 1)
const PST_PAWN: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [52, 54, 52, 50, 50, 52, 54, 52],
  [14, 16, 22, 32, 32, 22, 16, 14],
  [6, 8, 14, 28, 28, 14, 8, 6],
  [0, 2, 6, 24, 24, 6, 2, 0],
  [4, -4, -8, 2, 2, -8, -4, 4],
  [6, 10, 10, -18, -18, 10, 10, 6],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT: number[][] = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 4, 4, 0, -20, -40],
  [-30, 4, 14, 18, 18, 14, 4, -30],
  [-30, 6, 18, 24, 24, 18, 6, -30],
  [-30, 2, 16, 22, 22, 16, 2, -30],
  [-30, 6, 12, 16, 16, 12, 6, -30],
  [-40, -20, 0, 6, 6, 0, -20, -40],
  [-50, -36, -28, -28, -28, -28, -36, -50],
];

const PST_BISHOP: number[][] = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 2, 0, 0, 0, 0, 2, -10],
  [-10, 4, 10, 14, 14, 10, 4, -10],
  [-10, 6, 12, 16, 16, 12, 6, -10],
  [-10, 4, 12, 16, 16, 12, 4, -10],
  [-10, 10, 10, 12, 12, 10, 10, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK: number[][] = [
  [0, 0, 2, 6, 6, 2, 0, 0],
  [8, 14, 14, 16, 16, 14, 14, 8],
  [-4, 0, 0, 2, 2, 0, 0, -4],
  [-4, 0, 0, 2, 2, 0, 0, -4],
  [-4, 0, 0, 2, 2, 0, 0, -4],
  [-4, 0, 0, 2, 2, 0, 0, -4],
  [-4, 0, 0, 2, 2, 0, 0, -4],
  [0, 0, 4, 10, 10, 4, 0, 0],
];

const PST_QUEEN: number[][] = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 2, 0, 0, 0, 0, -10],
  [-10, 2, 6, 6, 6, 6, 2, -10],
  [-5, 0, 6, 8, 8, 6, 0, -5],
  [0, 0, 6, 8, 8, 6, 0, -5],
  [-10, 4, 6, 6, 6, 6, 0, -10],
  [-10, 0, 4, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const PST_KING_MID: number[][] = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [18, 22, 0, -4, -4, 0, 22, 18],
  [22, 34, 14, 0, 0, 12, 34, 22],
];

const PST_KING_END: number[][] = [
  [-40, -25, -20, -15, -15, -20, -25, -40],
  [-25, -10, 0, 4, 4, 0, -10, -25],
  [-20, 0, 14, 20, 20, 14, 0, -20],
  [-15, 4, 20, 28, 28, 20, 4, -15],
  [-15, 4, 20, 28, 28, 20, 4, -15],
  [-20, 0, 14, 20, 20, 14, 0, -20],
  [-25, -10, 0, 4, 4, 0, -10, -25],
  [-40, -25, -20, -15, -15, -20, -25, -40],
];

const KNIGHT_JUMPS: ReadonlyArray<[number, number]> = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const ROOK_DIRS: ReadonlyArray<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const BISHOP_DIRS: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function cloneBoardForSearch(
  rawBoard: Array<Array<{ type: string; color: string; hasMoved?: boolean } | null>>
): (SearchCell | null)[][] {
  const board: (SearchCell | null)[][] = new Array(8);
  for (let r = 0; r < 8; r++) {
    const row: (SearchCell | null)[] = new Array(8);
    for (let c = 0; c < 8; c++) {
      const cell = rawBoard[r]?.[c];
      if (cell) {
        row[c] = {
          type: cell.type as SearchPieceType,
          color: (cell.color === 'b' ? 'b' : 'w') as SearchColor,
          hasMoved: Boolean(cell.hasMoved),
        };
      } else {
        row[c] = null;
      }
    }
    board[r] = row;
  }
  return board;
}

function isSquareAttacked(
  board: (SearchCell | null)[][],
  targetR: number,
  targetC: number,
  byColor: SearchColor
): boolean {
  // 1. Pawn attacks
  const pawnSourceRow = byColor === 'w' ? targetR + 1 : targetR - 1;
  if (pawnSourceRow >= 0 && pawnSourceRow < 8) {
    if (targetC - 1 >= 0) {
      const p = board[pawnSourceRow][targetC - 1];
      if (p && p.color === byColor && p.type === 'pawn') return true;
    }
    if (targetC + 1 < 8) {
      const p = board[pawnSourceRow][targetC + 1];
      if (p && p.color === byColor && p.type === 'pawn') return true;
    }
  }

  // 2. Knight attacks
  for (let i = 0; i < KNIGHT_JUMPS.length; i++) {
    const nr = targetR + KNIGHT_JUMPS[i][0];
    const nc = targetC + KNIGHT_JUMPS[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'knight') return true;
    }
  }

  // 3. King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr;
      const nc = targetC + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'king') return true;
      }
    }
  }

  // 4. Orthogonal sliders (Rook / Queen)
  for (let i = 0; i < ROOK_DIRS.length; i++) {
    const [dr, dc] = ROOK_DIRS[i];
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'rook' || p.type === 'queen')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // 5. Diagonal sliders (Bishop / Queen)
  for (let i = 0; i < BISHOP_DIRS.length; i++) {
    const [dr, dc] = BISHOP_DIRS[i];
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'bishop' || p.type === 'queen')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function isKingInCheckFast(board: (SearchCell | null)[][], color: SearchColor): boolean {
  const opp: SearchColor = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'king') {
        return isSquareAttacked(board, r, c, opp);
      }
    }
  }
  return true;
}

interface UndoRecord {
  piece: SearchCell;
  captured: SearchCell | null;
  prevType: SearchPieceType;
  prevHasMoved: boolean;
  castleRook: SearchCell | null;
  castleRookPrevHasMoved: boolean;
}

function applySearchMove(board: (SearchCell | null)[][], m: SearchMove): UndoRecord {
  const piece = board[m.fromR][m.fromC]!;
  const captured = board[m.toR][m.toC];
  const prevType = piece.type;
  const prevHasMoved = piece.hasMoved;

  board[m.fromR][m.fromC] = null;
  board[m.toR][m.toC] = piece;
  piece.hasMoved = true;

  // Pawn auto-promotion to Queen (matches main engine)
  if (piece.type === 'pawn' && (m.toR === 0 || m.toR === 7)) {
    piece.type = 'queen';
  }

  let castleRook: SearchCell | null = null;
  let castleRookPrevHasMoved = false;
  if (m.castle && typeof m.rookFromC === 'number' && typeof m.rookToC === 'number') {
    castleRook = board[m.fromR][m.rookFromC];
    if (castleRook) {
      castleRookPrevHasMoved = castleRook.hasMoved;
      board[m.fromR][m.rookFromC] = null;
      board[m.fromR][m.rookToC] = castleRook;
      castleRook.hasMoved = true;
    }
  }

  return {
    piece,
    captured,
    prevType,
    prevHasMoved,
    castleRook,
    castleRookPrevHasMoved,
  };
}

function undoSearchMove(
  board: (SearchCell | null)[][],
  m: SearchMove,
  undo: UndoRecord
): void {
  undo.piece.type = undo.prevType;
  undo.piece.hasMoved = undo.prevHasMoved;
  board[m.fromR][m.fromC] = undo.piece;
  board[m.toR][m.toC] = undo.captured;

  if (
    m.castle &&
    undo.castleRook &&
    typeof m.rookFromC === 'number' &&
    typeof m.rookToC === 'number'
  ) {
    undo.castleRook.hasMoved = undo.castleRookPrevHasMoved;
    board[m.fromR][m.rookFromC] = undo.castleRook;
    board[m.fromR][m.rookToC] = null;
  }
}

function generateLegalMoves(
  board: (SearchCell | null)[][],
  color: SearchColor,
  capturesOnly = false
): SearchMove[] {
  const opp: SearchColor = color === 'w' ? 'b' : 'w';
  const dir = color === 'w' ? -1 : 1;
  const pseudo: SearchMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color) continue;

      if (piece.type === 'pawn') {
        const nr = r + dir;
        if (nr >= 0 && nr < 8) {
          if (!capturesOnly && !board[nr][c]) {
            pseudo.push({ fromR: r, fromC: c, toR: nr, toC: c, capture: false });
            const startRow = color === 'w' ? 6 : 1;
            const nr2 = r + dir * 2;
            if (r === startRow && !board[nr2][c]) {
              pseudo.push({ fromR: r, fromC: c, toR: nr2, toC: c, capture: false });
            }
          } else if (capturesOnly && (nr === 0 || nr === 7) && !board[nr][c]) {
            // Always consider queen promotions in quiescence
            pseudo.push({ fromR: r, fromC: c, toR: nr, toC: c, capture: false });
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc >= 0 && nc < 8) {
              const target = board[nr][nc];
              if (target && target.color === opp) {
                pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
              }
            }
          }
        }
      } else if (piece.type === 'knight') {
        for (let i = 0; i < KNIGHT_JUMPS.length; i++) {
          const nr = r + KNIGHT_JUMPS[i][0];
          const nc = c + KNIGHT_JUMPS[i][1];
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const target = board[nr][nc];
          if (!target) {
            if (!capturesOnly) pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: false });
          } else if (target.color === opp) {
            pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
          }
        }
      } else if (piece.type === 'king') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
            const target = board[nr][nc];
            if (!target) {
              if (!capturesOnly) pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: false });
            } else if (target.color === opp) {
              pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
            }
          }
        }
        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (!capturesOnly && !piece.hasMoved && r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
          const kRook = board[homeRow][7];
          if (
            kRook &&
            kRook.type === 'rook' &&
            kRook.color === color &&
            !kRook.hasMoved &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            !isSquareAttacked(board, homeRow, 5, opp) &&
            !isSquareAttacked(board, homeRow, 6, opp)
          ) {
            pseudo.push({
              fromR: homeRow,
              fromC: 4,
              toR: homeRow,
              toC: 6,
              capture: false,
              castle: 'k',
              rookFromC: 7,
              rookToC: 5,
            });
          }
          const qRook = board[homeRow][0];
          if (
            qRook &&
            qRook.type === 'rook' &&
            qRook.color === color &&
            !qRook.hasMoved &&
            !board[homeRow][1] &&
            !board[homeRow][2] &&
            !board[homeRow][3] &&
            !isSquareAttacked(board, homeRow, 3, opp) &&
            !isSquareAttacked(board, homeRow, 2, opp)
          ) {
            pseudo.push({
              fromR: homeRow,
              fromC: 4,
              toR: homeRow,
              toC: 2,
              capture: false,
              castle: 'q',
              rookFromC: 0,
              rookToC: 3,
            });
          }
        }
      } else {
        const dirs =
          piece.type === 'rook'
            ? ROOK_DIRS
            : piece.type === 'bishop'
              ? BISHOP_DIRS
              : [...ROOK_DIRS, ...BISHOP_DIRS];
        for (let i = 0; i < dirs.length; i++) {
          const [dr, dc] = dirs[i];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const target = board[nr][nc];
            if (!target) {
              if (!capturesOnly) {
                pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: false });
              }
            } else {
              if (target.color === opp) {
                pseudo.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  const legal: SearchMove[] = [];
  for (let i = 0; i < pseudo.length; i++) {
    const m = pseudo[i];
    const undo = applySearchMove(board, m);
    if (!isKingInCheckFast(board, color)) {
      legal.push(m);
    }
    undoSearchMove(board, m, undo);
  }
  return legal;
}

function scoreMoveOrdering(board: (SearchCell | null)[][], m: SearchMove): number {
  let s = 0;
  const attacker = board[m.fromR][m.fromC];
  const victim = board[m.toR][m.toC];
  if (victim && attacker) {
    // MVV-LVA: prioritize high-value victims captured by low-value attackers
    s += 10000 + PIECE_VALUES[victim.type] * 10 - PIECE_VALUES[attacker.type];
  }
  if (attacker && attacker.type === 'pawn' && (m.toR === 0 || m.toR === 7)) {
    s += 9000;
  }
  if (m.castle) {
    s += 350;
  }
  // Slight preference for central destination squares to improve alpha-beta cutoffs
  const centerDist = Math.abs(3.5 - m.toR) + Math.abs(3.5 - m.toC);
  s += Math.round((7 - centerDist) * 12);
  return s;
}

function getPstValue(
  type: SearchPieceType,
  color: SearchColor,
  r: number,
  c: number,
  isEndgame: boolean
): number {
  const row = color === 'w' ? r : 7 - r;
  switch (type) {
    case 'pawn':
      return PST_PAWN[row][c];
    case 'knight':
      return PST_KNIGHT[row][c];
    case 'bishop':
      return PST_BISHOP[row][c];
    case 'rook':
      return PST_ROOK[row][c];
    case 'queen':
      return PST_QUEEN[row][c];
    case 'king':
      return isEndgame ? PST_KING_END[row][c] : PST_KING_MID[row][c];
  }
}

/**
 * Evaluates the board from White's perspective in centipawns, scaled to the chosen
 * AI difficulty's heuristic sophistication:
 * - novice-acolyte: simple material + mild center/pawn push
 * - knight-templar: material + full PSTs + castling/king safety
 * - grandmaster-archon: tapered PSTs + bishop pair + pawn structure (passed/doubled/isolated)
 *                       + rook open/semi-open files + king pawn shield + mobility
 */
function evaluatePositionWhitePerspective(
  board: (SearchCell | null)[][],
  difficultyId: AIDifficultyId
): number {
  let score = 0;

  if (difficultyId === 'novice-acolyte') {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const sign = p.color === 'w' ? 1 : -1;
        const centerBonus = (7 - (Math.abs(3.5 - r) + Math.abs(3.5 - c))) * 4;
        const pawnAdv = p.type === 'pawn' ? (p.color === 'w' ? 6 - r : r - 1) * 6 : 0;
        score += sign * (PIECE_VALUES[p.type] + centerBonus + pawnAdv);
      }
    }
    return score;
  }

  let nonPawnMaterial = 0;
  let wBishops = 0;
  let bBishops = 0;
  let wKingR = 7;
  let wKingC = 4;
  let bKingR = 0;
  let bKingC = 4;

  const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const wPawns: Array<[number, number]> = [];
  const bPawns: Array<[number, number]> = [];
  const wRooks: Array<[number, number]> = [];
  const bRooks: Array<[number, number]> = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type !== 'pawn' && p.type !== 'king') {
        nonPawnMaterial += PIECE_VALUES[p.type];
      }
      if (p.type === 'bishop') {
        if (p.color === 'w') wBishops++;
        else bBishops++;
      } else if (p.type === 'king') {
        if (p.color === 'w') {
          wKingR = r;
          wKingC = c;
        } else {
          bKingR = r;
          bKingC = c;
        }
      } else if (p.type === 'pawn') {
        if (p.color === 'w') {
          wPawnFiles[c]++;
          wPawns.push([r, c]);
        } else {
          bPawnFiles[c]++;
          bPawns.push([r, c]);
        }
      } else if (p.type === 'rook') {
        if (p.color === 'w') wRooks.push([r, c]);
        else bRooks.push([r, c]);
      }
    }
  }

  const isEndgame = nonPawnMaterial <= 2600;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const sign = p.color === 'w' ? 1 : -1;
      score += sign * (PIECE_VALUES[p.type] + getPstValue(p.type, p.color, r, c, isEndgame));
    }
  }

  // Knight Templar stops after material + PSTs + basic bishop pair
  if (difficultyId === 'knight-templar') {
    if (wBishops >= 2) score += 20;
    if (bBishops >= 2) score -= 20;
    return score;
  }

  // Grandmaster Archon: deep positional & structural heuristics
  if (wBishops >= 2) score += 34;
  if (bBishops >= 2) score -= 34;

  // 1. Doubled & Isolated Pawn Penalties
  for (let f = 0; f < 8; f++) {
    if (wPawnFiles[f] > 1) score -= (wPawnFiles[f] - 1) * 16;
    if (bPawnFiles[f] > 1) score += (bPawnFiles[f] - 1) * 16;

    if (wPawnFiles[f] > 0) {
      const hasNeighbor = (f > 0 && wPawnFiles[f - 1] > 0) || (f < 7 && wPawnFiles[f + 1] > 0);
      if (!hasNeighbor) score -= 14 * wPawnFiles[f];
    }
    if (bPawnFiles[f] > 0) {
      const hasNeighbor = (f > 0 && bPawnFiles[f - 1] > 0) || (f < 7 && bPawnFiles[f + 1] > 0);
      if (!hasNeighbor) score += 14 * bPawnFiles[f];
    }
  }

  // 2. Passed Pawn Bonuses (scaled strongly by rank proximity to promotion)
  const passedBonusByAdv = [0, 12, 20, 34, 56, 86, 130, 0];
  for (let i = 0; i < wPawns.length; i++) {
    const [pr, pc] = wPawns[i];
    let passed = true;
    for (let j = 0; j < bPawns.length; j++) {
      const [br, bc] = bPawns[j];
      if (br < pr && Math.abs(bc - pc) <= 1) {
        passed = false;
        break;
      }
    }
    if (passed) {
      const adv = 6 - pr;
      score += passedBonusByAdv[Math.max(0, Math.min(6, adv))] * (isEndgame ? 1.4 : 1);
    }
  }
  for (let i = 0; i < bPawns.length; i++) {
    const [pr, pc] = bPawns[i];
    let passed = true;
    for (let j = 0; j < wPawns.length; j++) {
      const [wr, wc] = wPawns[j];
      if (wr > pr && Math.abs(wc - pc) <= 1) {
        passed = false;
        break;
      }
    }
    if (passed) {
      const adv = pr - 1;
      score -= passedBonusByAdv[Math.max(0, Math.min(6, adv))] * (isEndgame ? 1.4 : 1);
    }
  }

  // 3. Rook Open & Semi-Open File Dominion
  for (let i = 0; i < wRooks.length; i++) {
    const [, rc] = wRooks[i];
    if (wPawnFiles[rc] === 0) {
      score += bPawnFiles[rc] === 0 ? 24 : 12;
    }
  }
  for (let i = 0; i < bRooks.length; i++) {
    const [, rc] = bRooks[i];
    if (bPawnFiles[rc] === 0) {
      score -= wPawnFiles[rc] === 0 ? 24 : 12;
    }
  }

  // 4. Middlegame King Pawn Shield Safety
  if (!isEndgame) {
    if (wKingR === 7 && (wKingC <= 2 || wKingC >= 5)) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const sc = wKingC + dc;
        if (sc >= 0 && sc < 8) {
          const p6 = board[6][sc];
          const p5 = board[5][sc];
          if (p6 && p6.color === 'w' && p6.type === 'pawn') shield += 14;
          else if (p5 && p5.color === 'w' && p5.type === 'pawn') shield += 7;
        }
      }
      score += shield;
    }
    if (bKingR === 0 && (bKingC <= 2 || bKingC >= 5)) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const sc = bKingC + dc;
        if (sc >= 0 && sc < 8) {
          const p1 = board[1][sc];
          const p2 = board[2][sc];
          if (p1 && p1.color === 'b' && p1.type === 'pawn') shield += 14;
          else if (p2 && p2.color === 'b' && p2.type === 'pawn') shield += 7;
        }
      }
      score -= shield;
    }
  }

  // 5. Center Control Micro-Evaluation (attacks on d4/e4/d5/e5)
  const centralSquares: ReadonlyArray<[number, number]> = [
    [3, 3],
    [3, 4],
    [4, 3],
    [4, 4],
  ];
  for (let i = 0; i < centralSquares.length; i++) {
    const [cr, cc] = centralSquares[i];
    if (isSquareAttacked(board, cr, cc, 'w')) score += 8;
    if (isSquareAttacked(board, cr, cc, 'b')) score -= 8;
  }

  return score;
}

interface SearchContext {
  difficultyId: AIDifficultyId;
  nodes: number;
  maxNodes: number;
  deadlineMs: number;
  aborted: boolean;
}

function quiescence(
  board: (SearchCell | null)[][],
  alpha: number,
  beta: number,
  sideToMove: SearchColor,
  qDepthLeft: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && (ctx.nodes >= ctx.maxNodes || performance.now() >= ctx.deadlineMs)) {
    ctx.aborted = true;
    return 0;
  }

  const sign = sideToMove === 'w' ? 1 : -1;
  const standPat = sign * evaluatePositionWhitePerspective(board, ctx.difficultyId);

  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepthLeft <= 0) return alpha;

  const tacticalMoves = generateLegalMoves(board, sideToMove, true);
  if (tacticalMoves.length === 0) return alpha;

  tacticalMoves.sort((a, b) => scoreMoveOrdering(board, b) - scoreMoveOrdering(board, a));

  const nextSide: SearchColor = sideToMove === 'w' ? 'b' : 'w';
  for (let i = 0; i < tacticalMoves.length; i++) {
    const m = tacticalMoves[i];
    const undo = applySearchMove(board, m);
    const score = -quiescence(board, -beta, -alpha, nextSide, qDepthLeft - 1, ctx);
    undoSearchMove(board, m, undo);

    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  board: (SearchCell | null)[][],
  depth: number,
  alpha: number,
  beta: number,
  sideToMove: SearchColor,
  ply: number,
  quiescenceDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && (ctx.nodes >= ctx.maxNodes || performance.now() >= ctx.deadlineMs)) {
    ctx.aborted = true;
    return 0;
  }

  const legalMoves = generateLegalMoves(board, sideToMove, false);
  if (legalMoves.length === 0) {
    if (isKingInCheckFast(board, sideToMove)) {
      // Checkmate — prefer faster mates
      return -(50000 - ply * 100);
    }
    return 0; // Stalemate
  }

  if (depth <= 0) {
    if (quiescenceDepth > 0) {
      return quiescence(board, alpha, beta, sideToMove, quiescenceDepth, ctx);
    }
    const sign = sideToMove === 'w' ? 1 : -1;
    return sign * evaluatePositionWhitePerspective(board, ctx.difficultyId);
  }

  legalMoves.sort((a, b) => scoreMoveOrdering(board, b) - scoreMoveOrdering(board, a));

  const nextSide: SearchColor = sideToMove === 'w' ? 'b' : 'w';
  let best = -Infinity;

  for (let i = 0; i < legalMoves.length; i++) {
    const m = legalMoves[i];
    const undo = applySearchMove(board, m);
    const val = -negamax(board, depth - 1, -beta, -alpha, nextSide, ply + 1, quiescenceDepth, ctx);
    undoSearchMove(board, m, undo);

    if (ctx.aborted) return 0;
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }

  return best;
}

/**
 * Selects the best legal move for `color` using the configured AI difficulty's
 * search depth, quiescence depth, and heuristic profile.
 */
export function selectBestMoveForDifficulty(
  rawBoard: Array<Array<{ type: string; color: string; hasMoved?: boolean } | null>>,
  color: SearchColor,
  difficultyId: AIDifficultyId
): SearchMoveResult | null {
  const board = cloneBoardForSearch(rawBoard);
  const rootMoves = generateLegalMoves(board, color, false);
  if (rootMoves.length === 0) return null;

  const option = getAIDifficultyOption(difficultyId);
  const nextSide: SearchColor = color === 'w' ? 'b' : 'w';

  if (rootMoves.length === 1) {
    return {
      ...rootMoves[0],
      score: 0,
      depthReached: 1,
      nodesSearched: 1,
      difficultyId: option.id,
    };
  }

  const maxNodes =
    option.id === 'grandmaster-archon' ? 42000 : option.id === 'knight-templar' ? 14000 : 2500;
  const budgetMs =
    option.id === 'grandmaster-archon' ? 280 : option.id === 'knight-templar' ? 140 : 60;

  const ctx: SearchContext = {
    difficultyId: option.id,
    nodes: 0,
    maxNodes,
    deadlineMs: performance.now() + budgetMs,
    aborted: false,
  };

  rootMoves.sort((a, b) => scoreMoveOrdering(board, b) - scoreMoveOrdering(board, a));

  let bestScoredMoves: Array<{ move: SearchMove; score: number }> = [];
  let completedDepth = 1;

  // Iterative deepening from 1..option.searchDepth so even under tight node budgets we always have a full best move
  for (let d = 1; d <= option.searchDepth; d++) {
    const iterScores: Array<{ move: SearchMove; score: number }> = [];
    let alpha = -Infinity;
    const beta = Infinity;

    for (let i = 0; i < rootMoves.length; i++) {
      const m = rootMoves[i];
      const undo = applySearchMove(board, m);
      const score = -negamax(
        board,
        d - 1,
        -beta,
        -alpha,
        nextSide,
        1,
        d === option.searchDepth ? option.quiescenceDepth : Math.min(1, option.quiescenceDepth),
        ctx
      );
      undoSearchMove(board, m, undo);

      if (ctx.aborted) break;

      iterScores.push({ move: m, score });
      if (score > alpha) {
        alpha = score;
      }
    }

    if (!ctx.aborted && iterScores.length === rootMoves.length) {
      iterScores.sort((a, b) => b.score - a.score);
      bestScoredMoves = iterScores;
      completedDepth = d;
      // Reorder rootMoves using previous iteration scores to supercharge alpha-beta pruning on next depth
      for (let i = 0; i < iterScores.length; i++) {
        rootMoves[i] = iterScores[i].move;
      }
      // Early exit if forced checkmate found
      if (iterScores[0].score > 40000) break;
    } else {
      break;
    }
  }

  if (bestScoredMoves.length === 0) {
    return {
      ...rootMoves[0],
      score: 0,
      depthReached: 1,
      nodesSearched: ctx.nodes,
      difficultyId: option.id,
    };
  }

  // Apply difficulty-appropriate move selection personality
  let chosen = bestScoredMoves[0];

  if (option.id === 'novice-acolyte') {
    // Novice Acolyte plays with gentle human imprecision unless a checkmate is on the board
    if (bestScoredMoves[0].score < 40000) {
      const noisy = bestScoredMoves.map((item) => ({
        ...item,
        jittered: item.score + (Math.random() - 0.5) * 95,
      }));
      noisy.sort((a, b) => b.jittered - a.jittered);
      chosen = noisy[0];
    }
  } else if (option.id === 'knight-templar') {
    // Knight Templar picks among moves within 16 centipawns of optimal for natural variety
    const topScore = bestScoredMoves[0].score;
    const nearBest = bestScoredMoves.filter((item) => topScore - item.score <= 16);
    chosen = nearBest[Math.floor(Math.random() * nearBest.length)] || bestScoredMoves[0];
  } else {
    // Grandmaster Archon plays ruthlessly accurately (only ties within 3 centipawns randomize)
    const topScore = bestScoredMoves[0].score;
    const nearBest = bestScoredMoves.filter((item) => topScore - item.score <= 3);
    chosen = nearBest[Math.floor(Math.random() * nearBest.length)] || bestScoredMoves[0];
  }

  return {
    ...chosen.move,
    score: Math.round(chosen.score),
    depthReached: completedDepth,
    nodesSearched: ctx.nodes,
    difficultyId: option.id,
  };
}
