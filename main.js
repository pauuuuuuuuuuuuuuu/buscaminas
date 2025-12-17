// Buscaminas - implementación simple en JavaScript
// Interfaz en español. Click izquierdo: abrir. Click derecho: marcar/desmarcar bandera.

const presets = {
  beginner: { rows: 9, cols: 9, mines: 10 },
  intermediate: { rows: 16, cols: 16, mines: 40 },
  expert: { rows: 16, cols: 30, mines: 99 }
};

let state = {
  rows: 9,
  cols: 9,
  mines: 10,
  board: [],
  started: false,
  timer: null,
  time: 0,
  minesLeft: 10,
  gameOver: false,
  revealed: 0,
  bestTime: { beginner: Infinity, intermediate: Infinity, expert: Infinity }
};

// DOM
const boardEl = document.getElementById('board');
const difficultyEl = document.getElementById('difficulty');
const newGameBtn = document.getElementById('newGame');
const toggleFsBtn = document.getElementById('toggleFullscreen');
const minesLeftEl = document.getElementById('minesLeft');
const timerEl = document.getElementById('timer');
const revealedEl = document.getElementById('revealed');
const messageEl = document.getElementById('message');
const customControls = document.getElementById('custom-controls');
const rowsInput = document.getElementById('rows');
const colsInput = document.getElementById('cols');
const minesInput = document.getElementById('mines');
const menuEl = document.getElementById('menu');
const footerEl = document.querySelector('footer');

difficultyEl.addEventListener('change', e => {
  if (e.target.value === 'custom') customControls.classList.remove('hidden');
  else customControls.classList.add('hidden');
  // persistir la dificultad seleccionada
  try{ localStorage.setItem('difficulty', e.target.value); }catch(e){}
});

newGameBtn.addEventListener('click', () => {
  const diff = difficultyEl.value;
  if (diff === 'custom') {
    state.rows = Math.max(5, Number(rowsInput.value) || 9);
    state.cols = Math.max(5, Number(colsInput.value) || 9);
    state.mines = Math.max(1, Math.min(state.rows*state.cols-1, Number(minesInput.value) || 10));
  } else {
    Object.assign(state, presets[diff]);
  }
  state.minesLeft = state.mines;
  startNewGame();
});

toggleFsBtn.addEventListener('click', () => toggleFullscreen());

window.addEventListener('resize', ()=>{ updateCellSize(); });

document.addEventListener('keydown', (e)=>{
  // tecla R para reiniciar, F para pantalla completa
  if (e.key === 'r' || e.key === 'R') newGameBtn.click();
  if (e.key === 'f' || e.key === 'F') toggleFullscreen();
});

function startNewGame(){
  stopTimer();
  state.board = [];
  state.started = false;
  state.time = 0;
  state.gameOver = false;
  state.revealed = 0;
  messageEl.textContent = '';
  minesLeftEl.textContent = state.mines;
  revealedEl.textContent = '0';
  timerEl.textContent = `0s`;
  buildEmptyBoard(state.rows, state.cols);
  renderBoard();
}

function buildEmptyBoard(rows, cols){
  for(let r=0;r<rows;r++){
    const row = [];
    for(let c=0;c<cols;c++){
      row.push({ r, c, isMine:false, adjacent:0, revealed:false, flagged:false });
    }
    state.board.push(row);
  }
}

function placeMines(firstR, firstC){
  const rows = state.rows, cols = state.cols, mines = state.mines;
  let placed = 0;
  while(placed < mines){
    const r = Math.floor(Math.random()*rows);
    const c = Math.floor(Math.random()*cols);
    if (state.board[r][c].isMine) continue;
    // avoid placing on first clicked cell
    if (r===firstR && c===firstC) continue;
    state.board[r][c].isMine = true;
    placed++;
  }
  // compute adjacent counts
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      if (state.board[r][c].isMine) continue;
      state.board[r][c].adjacent = neighbors(r,c).filter(n=>n.isMine).length;
    }
  }
}

function neighbors(r,c){
  const res = [];
  for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
    if (dr===0 && dc===0) continue;
    const rr = r+dr, cc = c+dc;
    if (rr>=0 && rr<state.rows && cc>=0 && cc<state.cols) res.push(state.board[rr][cc]);
  }
  return res;
}

function renderBoard(){
  boardEl.innerHTML = '';
  boardEl.style.setProperty('--cols', state.cols);
  boardEl.style.gridTemplateColumns = `repeat(${state.cols}, var(--cell-size))`;
  for(let r=0;r<state.rows;r++){
    for(let c=0;c<state.cols;c++){
      const cell = state.board[r][c];
      const btn = document.createElement('button');
      btn.className = 'cell';
      btn.dataset.r = r; btn.dataset.c = c;
      btn.addEventListener('click', onLeftClick);
      btn.addEventListener('dblclick', onDoubleClick);
      btn.addEventListener('contextmenu', onRightClick);
      // mobile: long press to flag
      let pressTimer = null;
      btn.addEventListener('touchstart', e=>{ pressTimer = setTimeout(()=>{ toggleFlag(r,c); }, 600); });
      btn.addEventListener('touchend', e=>{ if(pressTimer) clearTimeout(pressTimer); });

      cell.el = btn;
      updateCellElement(cell);
      boardEl.appendChild(btn);
    }
  }
  // ajustar tamaño de celdas al espacio disponible
  updateCellSize();
}

function updateCellElement(cell){
  const el = cell.el;
  el.className = 'cell';
  if (cell.revealed) el.classList.add('revealed');
  if (cell.flagged) el.classList.add('flag');
  if (cell.revealed && cell.isMine) el.classList.add('mine');
  el.textContent = '';
  if (cell.revealed){
    if (cell.isMine) el.textContent = '💣';
    else if (cell.adjacent>0){ el.textContent = cell.adjacent; el.classList.add('number-'+cell.adjacent); }
  } else if (cell.flagged){ el.textContent = '🇺🇸'; }
}

function playExplosionEffect(el){
  // Animación de explosión
  el.classList.add('exploding');
  setTimeout(()=>{ el.classList.remove('exploding'); }, 600);
  
  // Crear partículas volando
  const rect = el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  
  const particles = ['💥', '⚡', '✨', '🔥'];
  for (let i = 0; i < 6; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.textContent = particles[Math.floor(Math.random() * particles.length)];
    particle.style.left = centerX + 'px';
    particle.style.top = centerY + 'px';
    
    const angle = (Math.PI * 2 * i) / 6;
    const distance = 80 + Math.random() * 40;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 40;
    
    particle.style.setProperty('--tx', tx + 'px');
    particle.style.setProperty('--ty', ty + 'px');
    
    document.body.appendChild(particle);
    
    setTimeout(()=>{ particle.remove(); }, 800);
  }
}

function onLeftClick(e){
  if (state.gameOver) return;
  const r = Number(this.dataset.r), c = Number(this.dataset.c);
  if (!state.started){ 
    placeMines(r,c); 
    startTimer(); 
    state.started = true;
    // En el primer clic, hacer flood-fill automático desde esa casilla
    // para garantizar que se revelen múltiples casillas
    revealWithFloodFill(r, c);
  } else {
    reveal(r,c);
  }
}

function revealWithFloodFill(r, c){
  // Revelar la casilla inicial y recursivamente todas las adyacentes sin minas
  const cell = state.board[r][c];
  if (cell.revealed || cell.flagged) return;
  
  // Nunca revelar minas directamente en el primer clic
  if (cell.isMine) return;
  
  cell.revealed = true;
  state.revealed++;
  revealedEl.textContent = state.revealed;
  updateCellElement(cell);
  playExplosionEffect(cell.el);
  
  // Si no hay minas adyacentes, revelar recursivamente los vecinos
  if (cell.adjacent === 0){
    neighbors(r,c).forEach(n=>{ if(!n.revealed && !n.flagged && !n.isMine) revealWithFloodFill(n.r, n.c); });
  } else {
    // Si la casilla tiene números, buscar vecinos con 0 minas y revelar sus zonas
    neighbors(r,c).forEach(n=>{ 
      if (!n.revealed && !n.flagged && n.adjacent === 0 && !n.isMine) {
        revealWithFloodFill(n.r, n.c);
      }
    });
  }
  
  checkWin();
}

function onRightClick(e){
  e.preventDefault();
  if (state.gameOver) return;
  const r = Number(this.dataset.r), c = Number(this.dataset.c);
  toggleFlag(r,c);
}

function onDoubleClick(e){
  if (state.gameOver) return;
  const r = Number(this.dataset.r), c = Number(this.dataset.c);
  const cell = state.board[r][c];
  // Si la celda no está revelada, no hacer nada
  if (!cell.revealed) return;
  // Si hay números adyacentes sin revelar y las banderas coinciden con minas, revelar todos
  const adj = neighbors(r, c);
  const flaggedCount = adj.filter(n => n.flagged).length;
  if (flaggedCount === cell.adjacent && cell.adjacent > 0){
    adj.forEach(n => { if (!n.revealed && !n.flagged) reveal(n.r, n.c); });
  }
}

function reveal(r,c){
  const cell = state.board[r][c];
  if (cell.revealed || cell.flagged) return;
  cell.revealed = true;
  state.revealed++;
  revealedEl.textContent = state.revealed;
  updateCellElement(cell);
  playExplosionEffect(cell.el);
  if (cell.isMine){
    // lose
    revealAllMines();
    gameOver(false);
    return;
  }
  if (cell.adjacent === 0){
    neighbors(r,c).forEach(n=>{ if(!n.revealed) reveal(n.r,n.c); });
  }
  checkWin();
}

function toggleFlag(r,c){
  const cell = state.board[r][c];
  if (cell.revealed) return;
  cell.flagged = !cell.flagged;
  state.minesLeft += cell.flagged ? -1 : 1;
  minesLeftEl.textContent = state.minesLeft;
  updateCellElement(cell);
  
  // Forzar re-animación si se acaba de marcar
  if (cell.flagged) {
    const el = cell.el;
    // Remover y re-añadir la clase para que la animación se ejecute de nuevo
    el.classList.remove('flag');
    void el.offsetWidth; // Trigger reflow
    el.classList.add('flag');
  }
  
  checkWin();
}

function revealAllMines(){
  for(let r=0;r<state.rows;r++) for(let c=0;c<state.cols;c++){
    const cell = state.board[r][c];
    if (cell.isMine) { cell.revealed = true; updateCellElement(cell); }
  }
}

function checkWin(){
  let revealedCount = 0;
  for(let r=0;r<state.rows;r++) for(let c=0;c<state.cols;c++){
    if (state.board[r][c].revealed && !state.board[r][c].isMine) revealedCount++;
  }
  if (revealedCount === state.rows*state.cols - state.mines){
    gameOver(true);
  }
}

function gameOver(won){
  state.gameOver = true;
  stopTimer();
  if (won){ 
    // Guardar mejor tiempo
    const diff = difficultyEl.value;
    if (diff !== 'custom' && state.time < state.bestTime[diff]){
      state.bestTime[diff] = state.time;
      saveBestTimes();
    }
    messageEl.textContent = `🎉 ¡Has ganado en ${state.time}s!`; 
    messageEl.style.color = '#51cf66';
  }
  else { 
    messageEl.textContent = '💥 ¡Has perdido!';
    messageEl.style.color = '#ff6b6b';
  }
}

function saveBestTimes(){
  localStorage.setItem('bestTimes', JSON.stringify(state.bestTime));
}

function loadBestTimes(){
  const saved = localStorage.getItem('bestTimes');
  if (saved) state.bestTime = JSON.parse(saved);
}

function startTimer(){
  stopTimer();
  state.time = 0;
  timerEl.textContent = `0s`;
  state.timer = setInterval(()=>{ state.time++; timerEl.textContent = `${state.time}s`; }, 1000);
}

function stopTimer(){ if (state.timer) clearInterval(state.timer); state.timer = null; }

// initialize default
document.addEventListener('DOMContentLoaded', ()=>{
  // Cargar mejores tiempos
  loadBestTimes();
  // cargar dificultad guardada (si existe)
  try{
    const savedDiff = localStorage.getItem('difficulty');
    if (savedDiff && presets[savedDiff]){
      difficultyEl.value = savedDiff;
      customControls.classList.add('hidden');
      Object.assign(state, presets[savedDiff]);
    } else if (savedDiff === 'custom'){
      difficultyEl.value = 'custom';
      customControls.classList.remove('hidden');
      // keep defaults in inputs
    } else {
      // defecto
      Object.assign(state, presets.beginner);
    }
  }catch(e){ Object.assign(state, presets.beginner); }
  state.minesLeft = state.mines;
  minesLeftEl.textContent = state.minesLeft;
  startNewGame();
});

// --- Pantalla completa y ajuste de tamaño ---
function toggleFullscreen(){
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err=>{
      console.warn('Error al entrar en pantalla completa:', err);
    });
  } else {
    document.exitFullscreen().catch(err=>{});
  }
}

document.addEventListener('fullscreenchange', ()=>{
  if (document.fullscreenElement) {
    toggleFsBtn.textContent = 'Salir pantalla completa';
    document.body.classList.add('is-fullscreen');
  }
  else {
    toggleFsBtn.textContent = 'Pantalla completa';
    document.body.classList.remove('is-fullscreen');
  }
  // recalcular tamaño
  updateCellSize();
});

function updateCellSize(){
  // espacio disponible: usar el contenedor .board-wrap para ajustar con precisión
  const gap = 4; // debe coincidir con CSS gap
  const wrap = document.querySelector('.board-wrap');
  let availableWidth = window.innerWidth;
  let availableHeight = window.innerHeight;
  if (wrap){
    const rect = wrap.getBoundingClientRect();
    availableWidth = rect.width - 40; // restar padding interno
    availableHeight = rect.height - 40;
  } else {
    const menuH = menuEl ? menuEl.getBoundingClientRect().height : 0;
    const footerH = footerEl ? footerEl.getBoundingClientRect().height : 0;
    availableWidth = window.innerWidth - 24;
    availableHeight = window.innerHeight - menuH - footerH - 24;
  }
  const cols = state.cols || 9, rows = state.rows || 9;
  const totalGapW = (cols - 1) * gap;
  const totalGapH = (rows - 1) * gap;
  const cellW = Math.floor((availableWidth - totalGapW) / cols);
  const cellH = Math.floor((availableHeight - totalGapH) / rows);
  // limitar tamaño de celda
  let size = Math.max(14, Math.min(cellW, cellH, 84));
  if (isNaN(size) || size < 14) size = 14;
  document.documentElement.style.setProperty('--cell-size', `${size}px`);
}

