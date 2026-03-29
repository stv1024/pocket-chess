/**
 * ai.js - Minimax AI with alpha-beta pruning
 * AI plays as 'black', depth 3
 */
class ChessAI {
  constructor(engine) {
    this.engine = engine;

    // Piece values
    this.pieceValues = {
      P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000
    };

    // Piece-square tables (from white's perspective, row 0 = rank 8, row 7 = rank 1)
    this.pst = {
      P: [
        [ 0,  0,  0,  0,  0,  0,  0,  0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [ 5,  5, 10, 25, 25, 10,  5,  5],
        [ 0,  0,  0, 20, 20,  0,  0,  0],
        [ 5, -5,-10,  0,  0,-10, -5,  5],
        [ 5, 10, 10,-20,-20, 10, 10,  5],
        [ 0,  0,  0,  0,  0,  0,  0,  0]
      ],
      N: [
        [-50,-40,-30,-30,-30,-30,-40,-50],
        [-40,-20,  0,  0,  0,  0,-20,-40],
        [-30,  0, 10, 15, 15, 10,  0,-30],
        [-30,  5, 15, 20, 20, 15,  5,-30],
        [-30,  0, 15, 20, 20, 15,  0,-30],
        [-30,  5, 10, 15, 15, 10,  5,-30],
        [-40,-20,  0,  5,  5,  0,-20,-40],
        [-50,-40,-30,-30,-30,-30,-40,-50]
      ],
      B: [
        [-20,-10,-10,-10,-10,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5, 10, 10,  5,  0,-10],
        [-10,  5,  5, 10, 10,  5,  5,-10],
        [-10,  0, 10, 10, 10, 10,  0,-10],
        [-10, 10, 10, 10, 10, 10, 10,-10],
        [-10,  5,  0,  0,  0,  0,  5,-10],
        [-20,-10,-10,-10,-10,-10,-10,-20]
      ],
      R: [
        [ 0,  0,  0,  0,  0,  0,  0,  0],
        [ 5, 10, 10, 10, 10, 10, 10,  5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [ 0,  0,  0,  5,  5,  0,  0,  0]
      ],
      Q: [
        [-20,-10,-10, -5, -5,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5,  5,  5,  5,  0,-10],
        [ -5,  0,  5,  5,  5,  5,  0, -5],
        [  0,  0,  5,  5,  5,  5,  0, -5],
        [-10,  5,  5,  5,  5,  5,  0,-10],
        [-10,  0,  5,  0,  0,  0,  0,-10],
        [-20,-10,-10, -5, -5,-10,-10,-20]
      ],
      K: [
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-20,-30,-30,-40,-40,-30,-30,-20],
        [-10,-20,-20,-20,-20,-20,-20,-10],
        [ 20, 20,  0,  0,  0,  0, 20, 20],
        [ 20, 30, 10,  0,  0, 10, 30, 20]
      ]
    };
  }

  getPSTValue(type, color, row, col) {
    const table = this.pst[type];
    if (!table) return 0;
    // White uses PST as-is (row 7 = rank 1 = white back rank)
    // Black mirrors vertically
    const r = color === 'white' ? row : 7 - row;
    return table[r][col];
  }

  evaluate() {
    // Positive = good for white, negative = good for black
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.engine.board[r][c];
        if (!piece) continue;
        const val = this.pieceValues[piece.type] + this.getPSTValue(piece.type, piece.color, r, c);
        score += piece.color === 'white' ? val : -val;
      }
    }
    return score;
  }

  getAllMoves(color) {
    return this.engine.getAllLegalMoves(color);
  }

  // Order moves: captures first (improves alpha-beta pruning)
  orderMoves(moves) {
    return moves.sort((a, b) => {
      const aCapture = this.engine.board[a.to.row][a.to.col] ? 1 : 0;
      const bCapture = this.engine.board[b.to.row][b.to.col] ? 1 : 0;
      return bCapture - aCapture;
    });
  }

  minimax(depth, alpha, beta, isMaximizing) {
    if (depth === 0) {
      return this.evaluate();
    }

    const color = isMaximizing ? 'white' : 'black';
    const moves = this.orderMoves(this.getAllMoves(color));

    if (moves.length === 0) {
      // No moves: checkmate or stalemate
      if (this.engine.isInCheck(color)) {
        // Checkmate - very bad for the side to move
        return isMaximizing ? -100000 - depth : 100000 + depth;
      }
      return 0; // Stalemate
    }

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const move of moves) {
        const promotionType = move.flags.promotion ? 'Q' : undefined;
        this.engine.makeMove(move, promotionType);
        const evalScore = this.minimax(depth - 1, alpha, beta, false);
        this.engine.undoMove();
        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of moves) {
        const promotionType = move.flags.promotion ? 'Q' : undefined;
        this.engine.makeMove(move, promotionType);
        const evalScore = this.minimax(depth - 1, alpha, beta, true);
        this.engine.undoMove();
        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  getBestMove() {
    const moves = this.orderMoves(this.getAllMoves('black'));
    if (moves.length === 0) return null;

    let bestMove = null;
    let bestScore = Infinity; // Black minimizes

    for (const move of moves) {
      const promotionType = move.flags.promotion ? 'Q' : undefined;
      this.engine.makeMove(move, promotionType);
      const score = this.minimax(2, -Infinity, Infinity, true); // depth 3 total (1 + 2)
      this.engine.undoMove();

      if (score < bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }

    return bestMove;
  }
}
