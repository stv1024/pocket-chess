/**
 * ChessEngine - Complete chess rules engine
 * board[0][0] = a8 (black queen rook), board[7][4] = e1 (white king)
 */
class ChessEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = this.createInitialBoard();
    this.currentTurn = 'white';
    this.enPassantTarget = null; // {row, col} square behind double-pushed pawn
    this.castlingRights = {
      white: { kingside: true, queenside: true },
      black: { kingside: true, queenside: true }
    };
    this.hasMoved = {
      whiteKing: false,
      blackKing: false,
      whiteRookA: false, // a1
      whiteRookH: false, // h1
      blackRookA: false, // a8
      blackRookH: false  // h8
    };
    this.history = [];
    this.capturedByWhite = []; // pieces white captured
    this.capturedByBlack = []; // pieces black captured
  }

  createInitialBoard() {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));

    // Black pieces (row 0 = rank 8)
    const backRank = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (let col = 0; col < 8; col++) {
      board[0][col] = { type: backRank[col], color: 'black' };
      board[1][col] = { type: 'P', color: 'black' };
      board[6][col] = { type: 'P', color: 'white' };
      board[7][col] = { type: backRank[col], color: 'white' };
    }

    return board;
  }

  getPiece(row, col) {
    if (row < 0 || row > 7 || col < 0 || col > 7) return null;
    return this.board[row][col];
  }

  // Get pseudo-legal moves (no castling check for attack calculation)
  getPseudoLegalMoves(row, col, forAttack = false) {
    const piece = this.getPiece(row, col);
    if (!piece) return [];

    const moves = [];
    const { type, color } = piece;
    const dir = color === 'white' ? -1 : 1; // white moves up (decreasing row), black moves down

    const addMove = (toRow, toCol, flags = {}) => {
      if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7) return false;
      const target = this.board[toRow][toCol];
      if (target && target.color === color) return false;
      moves.push({ from: { row, col }, to: { row: toRow, col: toCol }, flags });
      return !target; // returns true if square was empty (can continue sliding)
    };

    const slide = (dRow, dCol) => {
      let r = row + dRow, c = col + dCol;
      while (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
        const target = this.board[r][c];
        if (target) {
          if (target.color !== color) {
            moves.push({ from: { row, col }, to: { row: r, col: c }, flags: {} });
          }
          break;
        }
        moves.push({ from: { row, col }, to: { row: r, col: c }, flags: {} });
        r += dRow;
        c += dCol;
      }
    };

    switch (type) {
      case 'P': {
        if (forAttack) {
          // Only diagonal attacks for attack calculation
          moves.push({ from: { row, col }, to: { row: row + dir, col: col - 1 }, flags: {} });
          moves.push({ from: { row, col }, to: { row: row + dir, col: col + 1 }, flags: {} });
        } else {
          // Forward move
          const oneStep = row + dir;
          if (oneStep >= 0 && oneStep <= 7 && !this.board[oneStep][col]) {
            const isPromotion = (color === 'white' && oneStep === 0) || (color === 'black' && oneStep === 7);
            moves.push({ from: { row, col }, to: { row: oneStep, col }, flags: { promotion: isPromotion } });

            // Double push from starting rank
            const startRow = color === 'white' ? 6 : 1;
            const twoStep = row + dir * 2;
            if (row === startRow && !this.board[twoStep][col]) {
              moves.push({ from: { row, col }, to: { row: twoStep, col }, flags: { doublePush: true } });
            }
          }

          // Captures
          for (const dc of [-1, 1]) {
            const tc = col + dc;
            const tr = row + dir;
            if (tr >= 0 && tr <= 7 && tc >= 0 && tc <= 7) {
              const target = this.board[tr][tc];
              if (target && target.color !== color) {
                const isPromotion = (color === 'white' && tr === 0) || (color === 'black' && tr === 7);
                moves.push({ from: { row, col }, to: { row: tr, col: tc }, flags: { promotion: isPromotion } });
              }
              // En passant
              if (this.enPassantTarget && tr === this.enPassantTarget.row && tc === this.enPassantTarget.col) {
                moves.push({ from: { row, col }, to: { row: tr, col: tc }, flags: { enPassant: true } });
              }
            }
          }
        }
        break;
      }

      case 'N': {
        const knightMoves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of knightMoves) addMove(row + dr, col + dc);
        break;
      }

      case 'B':
        slide(-1,-1); slide(-1,1); slide(1,-1); slide(1,1);
        break;

      case 'R':
        slide(-1,0); slide(1,0); slide(0,-1); slide(0,1);
        break;

      case 'Q':
        slide(-1,-1); slide(-1,1); slide(1,-1); slide(1,1);
        slide(-1,0); slide(1,0); slide(0,-1); slide(0,1);
        break;

      case 'K': {
        const kingMoves = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for (const [dr, dc] of kingMoves) addMove(row + dr, col + dc);

        if (!forAttack) {
          // Castling - handled in getLegalMoves
          this._addCastlingMoves(moves, row, col, color);
        }
        break;
      }
    }

    return moves;
  }

  _addCastlingMoves(moves, row, col, color) {
    const kingStartRow = color === 'white' ? 7 : 0;
    const kingStartCol = 4;

    if (row !== kingStartRow || col !== kingStartCol) return;
    if (this.isInCheck(color)) return;

    const kingKey = color === 'white' ? 'whiteKing' : 'blackKing';
    if (this.hasMoved[kingKey]) return;

    // Kingside
    const rookHKey = color === 'white' ? 'whiteRookH' : 'blackRookH';
    if (!this.hasMoved[rookHKey]) {
      const r = kingStartRow;
      if (!this.board[r][5] && !this.board[r][6]) {
        if (!this.isSquareAttacked(r, 5, this._opponent(color)) &&
            !this.isSquareAttacked(r, 6, this._opponent(color))) {
          moves.push({ from: { row, col }, to: { row: r, col: 6 }, flags: { castling: 'kingside' } });
        }
      }
    }

    // Queenside
    const rookAKey = color === 'white' ? 'whiteRookA' : 'blackRookA';
    if (!this.hasMoved[rookAKey]) {
      const r = kingStartRow;
      if (!this.board[r][3] && !this.board[r][2] && !this.board[r][1]) {
        if (!this.isSquareAttacked(r, 3, this._opponent(color)) &&
            !this.isSquareAttacked(r, 2, this._opponent(color))) {
          moves.push({ from: { row, col }, to: { row: r, col: 2 }, flags: { castling: 'queenside' } });
        }
      }
    }
  }

  // Pure attack squares (no en passant, no castling) for isSquareAttacked
  getAttacks(row, col) {
    return this.getPseudoLegalMoves(row, col, true);
  }

  // Legal moves: filter out those that leave king in check
  getLegalMoves(row, col) {
    const pseudo = this.getPseudoLegalMoves(row, col, false);
    return pseudo.filter(move => !this._leavesKingInCheck(move));
  }

  _leavesKingInCheck(move) {
    // Temporarily apply move and check if king is in check
    const piece = this.board[move.from.row][move.from.col];
    const captured = this.board[move.to.row][move.to.col];
    const savedEP = this.enPassantTarget;

    // Apply move
    this.board[move.to.row][move.to.col] = piece;
    this.board[move.from.row][move.from.col] = null;

    let epCapturePiece = null;
    let epCapturePos = null;
    if (move.flags.enPassant) {
      epCapturePos = { row: move.from.row, col: move.to.col };
      epCapturePiece = this.board[epCapturePos.row][epCapturePos.col];
      this.board[epCapturePos.row][epCapturePos.col] = null;
    }

    let rookFrom = null, rookTo = null, rookPiece = null;
    if (move.flags.castling) {
      const r = move.from.row;
      if (move.flags.castling === 'kingside') {
        rookFrom = { row: r, col: 7 };
        rookTo = { row: r, col: 5 };
      } else {
        rookFrom = { row: r, col: 0 };
        rookTo = { row: r, col: 3 };
      }
      rookPiece = this.board[rookFrom.row][rookFrom.col];
      this.board[rookTo.row][rookTo.col] = rookPiece;
      this.board[rookFrom.row][rookFrom.col] = null;
    }

    const inCheck = this.isInCheck(piece.color);

    // Undo
    this.board[move.from.row][move.from.col] = piece;
    this.board[move.to.row][move.to.col] = captured;
    this.enPassantTarget = savedEP;

    if (epCapturePos) {
      this.board[epCapturePos.row][epCapturePos.col] = epCapturePiece;
    }
    if (rookFrom) {
      this.board[rookFrom.row][rookFrom.col] = rookPiece;
      this.board[rookTo.row][rookTo.col] = null;
    }

    return inCheck;
  }

  isSquareAttacked(row, col, byColor) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (!piece || piece.color !== byColor) continue;
        const attacks = this.getAttacks(r, c);
        if (attacks.some(m => m.to.row === row && m.to.col === col)) return true;
      }
    }
    return false;
  }

  isInCheck(color) {
    // Find the king
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (piece && piece.type === 'K' && piece.color === color) {
          return this.isSquareAttacked(r, c, this._opponent(color));
        }
      }
    }
    return false;
  }

  makeMove(move, promotionType = 'Q') {
    const piece = this.board[move.from.row][move.from.col];
    const capturedPiece = this.board[move.to.row][move.to.col];
    const savedEP = this.enPassantTarget ? { ...this.enPassantTarget } : null;
    const savedCastling = JSON.parse(JSON.stringify(this.castlingRights));
    const savedHasMoved = JSON.parse(JSON.stringify(this.hasMoved));

    let epCapturePiece = null;
    let epCapturePos = null;
    let rookFrom = null;
    let rookTo = null;
    let rookPiece = null;

    // Apply main move
    this.board[move.to.row][move.to.col] = piece;
    this.board[move.from.row][move.from.col] = null;

    // Handle special moves
    if (move.flags.enPassant) {
      epCapturePos = { row: move.from.row, col: move.to.col };
      epCapturePiece = this.board[epCapturePos.row][epCapturePos.col];
      this.board[epCapturePos.row][epCapturePos.col] = null;
    }

    if (move.flags.castling) {
      const r = move.from.row;
      if (move.flags.castling === 'kingside') {
        rookFrom = { row: r, col: 7 };
        rookTo = { row: r, col: 5 };
      } else {
        rookFrom = { row: r, col: 0 };
        rookTo = { row: r, col: 3 };
      }
      rookPiece = this.board[rookFrom.row][rookFrom.col];
      this.board[rookTo.row][rookTo.col] = rookPiece;
      this.board[rookFrom.row][rookFrom.col] = null;
    }

    if (move.flags.promotion) {
      this.board[move.to.row][move.to.col] = { type: promotionType, color: piece.color };
    }

    // Update en passant target
    this.enPassantTarget = null;
    if (move.flags.doublePush) {
      const epRow = move.from.row + (piece.color === 'white' ? -1 : 1);
      this.enPassantTarget = { row: epRow, col: move.from.col };
    }

    // Update hasMoved flags
    if (piece.type === 'K') {
      if (piece.color === 'white') this.hasMoved.whiteKing = true;
      else this.hasMoved.blackKing = true;
    }
    if (piece.type === 'R') {
      if (piece.color === 'white') {
        if (move.from.row === 7 && move.from.col === 0) this.hasMoved.whiteRookA = true;
        if (move.from.row === 7 && move.from.col === 7) this.hasMoved.whiteRookH = true;
      } else {
        if (move.from.row === 0 && move.from.col === 0) this.hasMoved.blackRookA = true;
        if (move.from.row === 0 && move.from.col === 7) this.hasMoved.blackRookH = true;
      }
    }

    // Update captured pieces
    const actualCapture = capturedPiece || epCapturePiece;
    if (actualCapture) {
      if (piece.color === 'white') {
        this.capturedByWhite.push(actualCapture);
      } else {
        this.capturedByBlack.push(actualCapture);
      }
    }

    // Save history entry
    const histEntry = {
      move,
      fromPiece: piece,
      capturedPiece,
      capturedPos: capturedPiece ? { row: move.to.row, col: move.to.col } : null,
      enPassantTarget: savedEP,
      castlingRights: savedCastling,
      hasMoved: savedHasMoved,
      enPassantCapturedPiece: epCapturePiece,
      enPassantCapturedPos: epCapturePos,
      rookFrom,
      rookTo,
      rookPiece,
      promotionType: move.flags.promotion ? promotionType : null,
      capturedByWhiteLength: this.capturedByWhite.length - (piece.color === 'white' && actualCapture ? 1 : 0),
      capturedByBlackLength: this.capturedByBlack.length - (piece.color === 'black' && actualCapture ? 1 : 0),
    };

    this.history.push(histEntry);
    this.currentTurn = this._opponent(this.currentTurn);

    return histEntry;
  }

  undoMove() {
    if (this.history.length === 0) return null;

    const entry = this.history.pop();
    const { move, fromPiece, capturedPiece, capturedPos,
            enPassantTarget, hasMoved,
            enPassantCapturedPiece, enPassantCapturedPos,
            rookFrom, rookTo, rookPiece } = entry;

    // Restore piece to original position
    this.board[move.from.row][move.from.col] = fromPiece;
    this.board[move.to.row][move.to.col] = null;

    // Restore captured piece
    if (capturedPiece && capturedPos) {
      this.board[capturedPos.row][capturedPos.col] = capturedPiece;
    }

    // Restore en passant captured pawn
    if (enPassantCapturedPiece && enPassantCapturedPos) {
      this.board[enPassantCapturedPos.row][enPassantCapturedPos.col] = enPassantCapturedPiece;
    }

    // Restore rook for castling
    if (rookFrom && rookTo && rookPiece) {
      this.board[rookFrom.row][rookFrom.col] = rookPiece;
      this.board[rookTo.row][rookTo.col] = null;
    }

    // Restore state
    this.enPassantTarget = enPassantTarget;
    this.hasMoved = hasMoved;
    this.currentTurn = this._opponent(this.currentTurn);

    // Restore captured pieces arrays
    if (fromPiece.color === 'white' && (entry.capturedPiece || entry.enPassantCapturedPiece)) {
      this.capturedByWhite.pop();
    } else if (fromPiece.color === 'black' && (entry.capturedPiece || entry.enPassantCapturedPiece)) {
      this.capturedByBlack.pop();
    }

    return entry;
  }

  getAllLegalMoves(color) {
    const moves = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (piece && piece.color === color) {
          const legal = this.getLegalMoves(r, c);
          moves.push(...legal);
        }
      }
    }
    return moves;
  }

  _opponent(color) {
    return color === 'white' ? 'black' : 'white';
  }

  // Get game status: 'playing', 'checkmate', 'stalemate'
  getGameStatus(color) {
    const legalMoves = this.getAllLegalMoves(color);
    if (legalMoves.length === 0) {
      if (this.isInCheck(color)) return 'checkmate';
      return 'stalemate';
    }
    return 'playing';
  }
}
