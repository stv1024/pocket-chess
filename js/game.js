/**
 * game.js - Game controller and rendering
 */
class Game {
  constructor(mode) {
    this.mode = mode; // 'pvp' or 'pve'
    this.engine = new ChessEngine();
    this.ai = mode === 'pve' ? new ChessAI(this.engine) : null;
    this.audio = new AudioManager();

    this.selectedSquare = null;
    this.validMoves = [];
    this.gameState = 'playing'; // 'playing', 'promotion', 'gameover', 'ai_thinking'
    this.pendingPromotionMove = null;
    this.lastMove = null;

    this.boardEl = document.getElementById('board');
    this.turnIndicator = document.getElementById('turn-indicator');
    this.turnText = document.getElementById('turn-text');
    this.capturedByWhiteEl = document.getElementById('captured-by-white');
    this.capturedByBlackEl = document.getElementById('captured-by-black');
    this.undoBtn = document.getElementById('btn-undo');
    this.restartBtn = document.getElementById('btn-restart');
    this.aiThinking = document.getElementById('ai-thinking');

    this.renderBoard();
    this.renderPieces();
    this.updateUI();

    this.undoBtn.addEventListener('click', () => this.undo());
    this.restartBtn.addEventListener('click', () => this.restart());
  }

  renderBoard() {
    this.boardEl.innerHTML = '';
    this.squares = [];
    for (let row = 0; row < 8; row++) {
      this.squares[row] = [];
      for (let col = 0; col < 8; col++) {
        const sq = document.createElement('div');
        sq.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
        sq.dataset.row = row;
        sq.dataset.col = col;
        sq.addEventListener('click', () => this.handleSquareClick(row, col));
        this.boardEl.appendChild(sq);
        this.squares[row][col] = sq;
      }
    }
  }

  renderPieces() {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = this.squares[row][col];
        const piece = this.engine.getPiece(row, col);
        // Clear old piece content but keep highlights
        const oldPiece = sq.querySelector('.piece-svg');
        if (oldPiece) oldPiece.remove();

        if (piece) {
          const wrapper = document.createElement('div');
          wrapper.className = 'piece-svg';
          wrapper.innerHTML = getPieceSVG(piece.type, piece.color);
          sq.appendChild(wrapper);
        }
      }
    }
  }

  updateHighlights() {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = this.squares[row][col];
        sq.classList.remove('selected', 'valid-move', 'valid-capture', 'last-move', 'in-check');

        // Remove old valid move dots
        const dot = sq.querySelector('.valid-dot');
        if (dot) dot.remove();
      }
    }

    // Last move highlight
    if (this.lastMove) {
      const { from, to } = this.lastMove;
      this.squares[from.row][from.col].classList.add('last-move');
      this.squares[to.row][to.col].classList.add('last-move');
    }

    // Selected square
    if (this.selectedSquare) {
      const { row, col } = this.selectedSquare;
      this.squares[row][col].classList.add('selected');
    }

    // Valid move dots
    for (const move of this.validMoves) {
      const { row, col } = move.to;
      const sq = this.squares[row][col];
      const hasEnemy = !!this.engine.getPiece(row, col);

      if (hasEnemy || move.flags.enPassant) {
        sq.classList.add('valid-capture');
      } else {
        sq.classList.add('valid-move');
        const dot = document.createElement('div');
        dot.className = 'valid-dot';
        sq.appendChild(dot);
      }
    }

    // King in check highlight
    const currentColor = this.engine.currentTurn;
    if (this.engine.isInCheck(currentColor)) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.engine.getPiece(r, c);
          if (p && p.type === 'K' && p.color === currentColor) {
            this.squares[r][c].classList.add('in-check');
          }
        }
      }
    }
  }

  updateUI() {
    const color = this.engine.currentTurn;
    this.turnIndicator.style.background = color === 'white' ? '#fff' : '#1A237E';
    this.turnIndicator.style.border = color === 'white' ? '2px solid #3949AB' : '2px solid #90CAF9';

    if (this.gameState === 'ai_thinking') {
      this.turnText.textContent = 'AI思考中...';
    } else {
      this.turnText.textContent = color === 'white' ? '白方回合' : '黑方回合';
    }

    // Captured pieces
    this.capturedByWhiteEl.textContent = this.engine.capturedByWhite
      .map(p => getPieceUnicode(p.type, p.color)).join(' ');
    this.capturedByBlackEl.textContent = this.engine.capturedByBlack
      .map(p => getPieceUnicode(p.type, p.color)).join(' ');

    // Undo button: in PvE, need at least 2 moves; in PvP at least 1
    const minMoves = this.mode === 'pve' ? 2 : 1;
    this.undoBtn.disabled = this.engine.history.length < minMoves || this.gameState !== 'playing';

    if (this.aiThinking) {
      this.aiThinking.style.display = this.gameState === 'ai_thinking' ? 'flex' : 'none';
    }
  }

  handleSquareClick(row, col) {
    if (this.gameState !== 'playing') return;

    this.audio.ensure();

    const piece = this.engine.getPiece(row, col);
    const currentColor = this.engine.currentTurn;

    // In PvE, only allow clicking when it's white's turn
    if (this.mode === 'pve' && currentColor === 'black') return;

    // Check if clicking on a valid move destination
    if (this.selectedSquare) {
      const move = this.validMoves.find(m => m.to.row === row && m.to.col === col);
      if (move) {
        if (move.flags.promotion) {
          this.showPromotionModal(move, currentColor);
        } else {
          this.executeMove(move, null);
        }
        return;
      }
    }

    // Click on own piece - select it
    if (piece && piece.color === currentColor) {
      if (this.selectedSquare && this.selectedSquare.row === row && this.selectedSquare.col === col) {
        this.deselectPiece();
      } else {
        this.selectPiece(row, col);
      }
    } else {
      this.deselectPiece();
    }
  }

  selectPiece(row, col) {
    this.selectedSquare = { row, col };
    this.validMoves = this.engine.getLegalMoves(row, col);
    this.audio.playSelect();
    this.updateHighlights();

    // Animate selected piece
    const sq = this.squares[row][col];
    sq.classList.add('piece-bounce');
    setTimeout(() => sq.classList.remove('piece-bounce'), 300);
  }

  deselectPiece() {
    this.selectedSquare = null;
    this.validMoves = [];
    this.updateHighlights();
  }

  executeMove(move, promotionType) {
    const isCapture = !!this.engine.getPiece(move.to.row, move.to.col) || move.flags.enPassant;

    this.engine.makeMove(move, promotionType || 'Q');
    this.lastMove = move;
    this.selectedSquare = null;
    this.validMoves = [];

    this.renderPieces();
    this.updateHighlights();

    // Play sounds
    if (isCapture) {
      this.audio.playCapture();
    } else {
      this.audio.playMove();
    }

    if (promotionType) {
      this.audio.playPromotion();
    }

    // Check for check/checkmate/stalemate
    const nextColor = this.engine.currentTurn;
    const status = this.engine.getGameStatus(nextColor);

    if (status === 'checkmate') {
      const winner = nextColor === 'white' ? 'black' : 'white';
      setTimeout(() => {
        this.gameState = 'gameover';
        this.updateUI();
        if (winner === 'white') {
          this.audio.playVictory();
        } else {
          this.audio.playDefeat();
        }
        this.showGameOverModal(winner);
      }, 300);
      return;
    } else if (status === 'stalemate') {
      setTimeout(() => {
        this.gameState = 'gameover';
        this.updateUI();
        this.showGameOverModal('draw');
      }, 300);
      return;
    } else if (this.engine.isInCheck(nextColor)) {
      this.audio.playCheck();
    }

    this.updateUI();

    // AI move in PvE
    if (this.mode === 'pve' && nextColor === 'black') {
      this.triggerAIMove();
    }
  }

  showPromotionModal(move, color) {
    this.gameState = 'promotion';
    this.pendingPromotionMove = move;

    const modal = document.getElementById('promotion-modal');
    const choices = modal.querySelector('.promotion-choices');
    choices.innerHTML = '';

    const types = ['Q', 'R', 'B', 'N'];
    const labels = { Q: '后', R: '车', B: '象', N: '马' };

    for (const type of types) {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.innerHTML = `
        <div class="promo-piece">${getPieceSVG(type, color)}</div>
        <span>${labels[type]}</span>
      `;
      btn.addEventListener('click', () => this.choosePromotion(type));
      choices.appendChild(btn);
    }

    modal.classList.add('active');
  }

  choosePromotion(type) {
    const modal = document.getElementById('promotion-modal');
    modal.classList.remove('active');

    const move = this.pendingPromotionMove;
    this.pendingPromotionMove = null;
    this.gameState = 'playing';

    this.executeMove(move, type);
  }

  triggerAIMove() {
    this.gameState = 'ai_thinking';
    this.updateUI();

    setTimeout(() => {
      const bestMove = this.ai.getBestMove();

      if (!bestMove) {
        // AI has no moves - game over detection handled above but just in case
        this.gameState = 'playing';
        this.updateUI();
        return;
      }

      const isCapture = !!this.engine.getPiece(bestMove.to.row, bestMove.to.col) || bestMove.flags.enPassant;
      this.engine.makeMove(bestMove, 'Q');
      this.lastMove = bestMove;

      this.renderPieces();
      this.updateHighlights();

      if (isCapture) {
        this.audio.playCapture();
      } else {
        this.audio.playMove();
      }

      const nextColor = this.engine.currentTurn; // white's turn now
      const status = this.engine.getGameStatus(nextColor);

      if (status === 'checkmate') {
        this.gameState = 'gameover';
        this.updateUI();
        setTimeout(() => {
          this.audio.playDefeat();
          this.showGameOverModal('black'); // AI wins
        }, 300);
        return;
      } else if (status === 'stalemate') {
        this.gameState = 'gameover';
        this.updateUI();
        setTimeout(() => {
          this.showGameOverModal('draw');
        }, 300);
        return;
      } else if (this.engine.isInCheck(nextColor)) {
        this.audio.playCheck();
      }

      this.gameState = 'playing';
      this.updateUI();
    }, 300);
  }

  undo() {
    if (this.gameState !== 'playing') return;
    if (this.mode === 'pve') {
      // Undo AI move + human move
      if (this.engine.history.length < 2) return;
      this.engine.undoMove();
      this.engine.undoMove();
    } else {
      if (this.engine.history.length < 1) return;
      this.engine.undoMove();
    }

    // Restore last move highlight
    const last = this.engine.history[this.engine.history.length - 1];
    this.lastMove = last ? last.move : null;

    this.selectedSquare = null;
    this.validMoves = [];

    this.renderPieces();
    this.updateHighlights();
    this.updateUI();
  }

  restart() {
    this.engine.reset();
    if (this.ai) this.ai = new ChessAI(this.engine);
    this.selectedSquare = null;
    this.validMoves = [];
    this.gameState = 'playing';
    this.pendingPromotionMove = null;
    this.lastMove = null;

    // Close any modals
    document.getElementById('gameover-modal').classList.remove('active');
    document.getElementById('promotion-modal').classList.remove('active');

    this.renderPieces();
    this.updateHighlights();
    this.updateUI();
  }

  checkGameOver() {
    // Called after each move - now handled inline in executeMove
  }

  showGameOverModal(winner) {
    const modal = document.getElementById('gameover-modal');
    const title = modal.querySelector('.gameover-title');
    const subtitle = modal.querySelector('.gameover-subtitle');

    if (winner === 'draw') {
      title.textContent = '平局！';
      subtitle.textContent = '逼和，双方势均力敌';
    } else if (winner === 'white') {
      title.textContent = '白方获胜！';
      subtitle.textContent = this.mode === 'pve' ? '恭喜你击败了AI！' : '白方棋高一筹';
    } else {
      title.textContent = '黑方获胜！';
      subtitle.textContent = this.mode === 'pve' ? 'AI获胜，再接再厉！' : '黑方棋高一筹';
    }

    modal.classList.add('active');
  }
}

// Screen management
let currentGame = null;

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function startGame(mode) {
  showScreen('screen-game');
  currentGame = new Game(mode);
}

function goHome() {
  showScreen('screen-menu');
  currentGame = null;
  // Close any modals
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

document.addEventListener('DOMContentLoaded', () => {
  // Menu buttons
  document.getElementById('btn-pvp').addEventListener('click', () => startGame('pvp'));
  document.getElementById('btn-pve').addEventListener('click', () => startGame('pve'));
  document.getElementById('btn-home').addEventListener('click', () => goHome());

  // Gameover modal buttons
  document.getElementById('btn-gameover-restart').addEventListener('click', () => {
    document.getElementById('gameover-modal').classList.remove('active');
    currentGame.restart();
  });
  document.getElementById('btn-gameover-home').addEventListener('click', () => {
    document.getElementById('gameover-modal').classList.remove('active');
    goHome();
  });

  showScreen('screen-menu');
});
