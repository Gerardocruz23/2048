document.addEventListener('DOMContentLoaded', () => {
    // Referencias DOM
    const tileContainer = document.getElementById('tile-container');
    const scoreElement = document.getElementById('score');
    const bestScoreElement = document.getElementById('best-score');
    const startScreen = document.getElementById('start-screen');
    const gameContainer = document.getElementById('game-container');
    
    // Modales
    const gameOverOverlay = document.getElementById('game-over-overlay');
    const finalScoreElement = document.getElementById('final-score');
    const gameWinOverlay = document.getElementById('game-win-overlay');
    const winScoreElement = document.getElementById('win-score');
    
    // Configuración de Estado y Animación
    const ANIMATION_DURATION = 120; // ms
    let grid = Array(4).fill(null).map(() => Array(4).fill(null));
    let score = 0;
    let bestScore = localStorage.getItem('2048-premium-best') || 0;
    let isAnimating = false;
    let tileIdCounter = 0;
    
    // Estados de progreso del juego
    let hasWon = false;
    let keepPlaying = false;

    bestScoreElement.textContent = bestScore;

    // Event Listeners Botones
    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('restart-btn').addEventListener('click', initGame);
    document.getElementById('retry-btn').addEventListener('click', initGame);
    document.getElementById('keep-playing-btn').addEventListener('click', continuePlaying);

    function startGame() {
        startScreen.classList.remove('active');
        gameContainer.classList.remove('hidden');
        initGame();
    }

    function initGame() {
        grid = Array(4).fill(null).map(() => Array(4).fill(null));
        tileContainer.innerHTML = '';
        score = 0;
        updateScore();
        
        // Reset de estados visuales y lógicos
        gameOverOverlay.classList.remove('active');
        gameWinOverlay.classList.remove('active');
        hasWon = false;
        keepPlaying = false;
        isAnimating = false;
        
        addRandomTile();
        addRandomTile();
    }

    function continuePlaying() {
        keepPlaying = true;
        gameWinOverlay.classList.remove('active');
    }

    function getTilePosition(r, c) {
        return {
            x: `calc(${c} * (var(--cell-size) + var(--gap)) + var(--gap))`,
            y: `calc(${r} * (var(--cell-size) + var(--gap)) + var(--gap))`
        };
    }

    function createTile(r, c, value, isNew = true) {
        const id = tileIdCounter++;
        const el = document.createElement('div');
        
        el.classList.add('tile', value > 2048 ? 'tile-super' : `tile-${value}`);
        if (isNew) el.classList.add('tile-new');
        el.textContent = value;
        el.id = `tile-${id}`;
        
        const pos = getTilePosition(r, c);
        el.style.transform = `translate(${pos.x}, ${pos.y})`;
        
        tileContainer.appendChild(el);
        
        if (isNew) {
            setTimeout(() => el.classList.remove('tile-new'), 200);
        }

        return { id, r, c, value, el };
    }

    function addRandomTile() {
        let emptyCells = [];
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (grid[r][c] === null) emptyCells.push({ r, c });
            }
        }
        if (emptyCells.length > 0) {
            let { r, c } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
            let value = Math.random() < 0.9 ? 2 : 4;
            grid[r][c] = createTile(r, c, value);
        }
    }

    function updateScore(points = 0) {
        score += points;
        scoreElement.textContent = score;
        if (score > bestScore) {
            bestScore = score;
            bestScoreElement.textContent = bestScore;
            localStorage.setItem('2048-premium-best', bestScore);
        }
    }

    function slideAndMergeLogic(row) {
        let filtered = row.filter(cell => cell !== null);
        let newRow = [];
        let pointsEarned = 0;

        let i = 0;
        while (i < filtered.length) {
            if (i + 1 < filtered.length && filtered[i].value === filtered[i + 1].value) {
                let newValue = filtered[i].value * 2;
                pointsEarned += newValue;
                newRow.push({
                    type: 'merge',
                    source1: filtered[i],
                    source2: filtered[i + 1],
                    value: newValue
                });
                i += 2;
            } else {
                newRow.push({
                    type: 'move',
                    source: filtered[i],
                    value: filtered[i].value
                });
                i++;
            }
        }
        
        while (newRow.length < 4) newRow.push(null);
        return { newRow, pointsEarned };
    }

    function move(direction) {
        if (isAnimating) return;

        let moved = false;
        let pointsThisTurn = 0;
        let animations = []; 
        let newGrid = Array(4).fill(null).map(() => Array(4).fill(null));

        for (let i = 0; i < 4; i++) {
            let line = [];
            for (let j = 0; j < 4; j++) {
                if (direction === 'Left') line.push(grid[i][j]);
                else if (direction === 'Right') line.push(grid[i][3 - j]);
                else if (direction === 'Up') line.push(grid[j][i]);
                else if (direction === 'Down') line.push(grid[3 - j][i]);
            }

            let result = slideAndMergeLogic(line);
            let processedLine = result.newRow;
            pointsThisTurn += result.pointsEarned;

            for (let j = 0; j < 4; j++) {
                let r = (direction === 'Left' || direction === 'Right') ? i : (direction === 'Up' ? j : 3 - j);
                let c = (direction === 'Up' || direction === 'Down') ? i : (direction === 'Left' ? j : 3 - j);
                
                let item = processedLine[j];
                
                if (item) {
                    if (item.type === 'move') {
                        newGrid[r][c] = item.source;
                        if (item.source.r !== r || item.source.c !== c) {
                            moved = true;
                            item.source.r = r;
                            item.source.c = c;
                            animations.push({ type: 'move', tile: item.source, destR: r, destC: c });
                        }
                    } else if (item.type === 'merge') {
                        moved = true;
                        animations.push({
                            type: 'merge',
                            source1: item.source1,
                            source2: item.source2,
                            destR: r,
                            destC: c,
                            newValue: item.value
                        });
                        newGrid[r][c] = 'pending_merge'; 
                    }
                }
            }
        }

        if (moved) {
            isAnimating = true;

            animations.forEach(anim => {
                const pos = getTilePosition(anim.destR, anim.destC);
                if (anim.type === 'move') {
                    anim.tile.el.style.transform = `translate(${pos.x}, ${pos.y})`;
                } else if (anim.type === 'merge') {
                    anim.source1.el.style.transform = `translate(${pos.x}, ${pos.y})`;
                    anim.source2.el.style.transform = `translate(${pos.x}, ${pos.y})`;
                }
            });

            if (navigator.vibrate) navigator.vibrate(15);

            setTimeout(() => {
                let reached2048ThisTurn = false;

                animations.forEach(anim => {
                    if (anim.type === 'merge') {
                        anim.source1.el.remove();
                        anim.source2.el.remove();
                        
                        let newTile = createTile(anim.destR, anim.destC, anim.newValue, false);
                        newTile.el.classList.add('tile-merged');
                        newGrid[anim.destR][anim.destC] = newTile;
                        
                        if (anim.newValue === 2048) {
                            reached2048ThisTurn = true;
                        }

                        setTimeout(() => newTile.el.classList.remove('tile-merged'), 250);
                    }
                });

                grid = newGrid;
                updateScore(pointsThisTurn);
                addRandomTile();
                isAnimating = false;
                
                if (reached2048ThisTurn && !hasWon && !keepPlaying) {
                    hasWon = true;
                    winScoreElement.textContent = score;
                    gameWinOverlay.classList.remove('hidden'); // Escudo protector
                    gameWinOverlay.classList.add('active');
                    if (navigator.vibrate) navigator.vibrate([30, 50, 30, 50, 30]); 
                } else {
                    checkGameOver();
                }

            }, ANIMATION_DURATION);
        }
    }

    function checkGameOver() {
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (grid[r][c] === null) return;
            }
        }
        
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                let currentVal = grid[r][c].value;
                if (r < 3 && currentVal === grid[r+1][c].value) return;
                if (c < 3 && currentVal === grid[r][c+1].value) return;
            }
        }

        finalScoreElement.textContent = score;
        gameOverOverlay.classList.remove('hidden'); // Escudo protector
        gameOverOverlay.classList.add('active');
        if (navigator.vibrate) navigator.vibrate([30, 50, 30]); 
    }

    // ================= CONTROLES =================

    document.addEventListener('keydown', (e) => {
        if (isAnimating || gameOverOverlay.classList.contains('active') || gameWinOverlay.classList.contains('active')) return;
        
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move('Up');
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move('Down');
        else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move('Left');
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move('Right');
    });

    let touchStartX = 0;
    let touchStartY = 0;
    const swipeThreshold = 35; 

    const boardNode = document.querySelector('.board-container');
    
    boardNode.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
    }, {passive: false});

    boardNode.addEventListener('touchmove', (e) => {
        e.preventDefault(); 
    }, {passive: false});

    boardNode.addEventListener('touchend', (e) => {
        if (isAnimating || gameOverOverlay.classList.contains('active') || gameWinOverlay.classList.contains('active')) return;

        let touchEndX = e.changedTouches[0].screenX;
        let touchEndY = e.changedTouches[0].screenY;
        
        let diffX = touchEndX - touchStartX;
        let diffY = touchEndY - touchStartY;
        
        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (Math.abs(diffX) > swipeThreshold) {
                diffX > 0 ? move('Right') : move('Left');
            }
        } else {
            if (Math.abs(diffY) > swipeThreshold) {
                diffY > 0 ? move('Down') : move('Up');
            }
        }
    }, {passive: false});
});
