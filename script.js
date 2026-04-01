// 1. HTML에서 조작할 핵심 요소(DOM)들을 미리 찾아 변수에 저장합니다.
const gameBoard = document.getElementById('game-board');
const scoreDisplay = document.getElementById('score');
const solveBtn = document.getElementById('solve-btn');
const resetBtn = document.getElementById('reset-btn');

// 2. 사과 게임의 규격 상수 (가로 17칸, 세로 10칸)
const COLS = 17;
const ROWS = 10;

// 3. 상태 관리를 위한 전역 변수들
let isDragging = false; // 마우스 드래그 상태 확인
let startRow = -1, startCol = -1; // 드래그 시작 좌표
let endRow = -1, endCol = -1; // 드래그 끝 좌표
let grid = []; // 170개 블록의 상태를 관리할 2차원 배열
let currentScore = 0; // 현재 점수를 저장할 변수

// 4. 점수를 업데이트하고 화면에 반영하는 함수 (사과 1개당 10점 부여)
function updateScore(points) {
    currentScore += points;
    scoreDisplay.innerText = currentScore;
}

// 5. 게임 초기화 및 렌더링 함수
function initGame() {
    // 이전 게임의 흔적을 모두 지웁니다.
    gameBoard.innerHTML = '';
    grid = [];
    currentScore = 0;
    scoreDisplay.innerText = '0';
    solveBtn.disabled = false;
    solveBtn.innerText = "🤖 오토 솔버 실행";
    
    // 2차원 배열(10행 17열)을 돌며 새로운 숫자 블록을 생성합니다.
    for (let r = 0; r < ROWS; r++) {
        let rowArray = [];
        for (let c = 0; c < COLS; c++) {
            const cell = document.createElement('div');
            cell.classList.add('apple-cell');
            
            // 1~9 사이의 난수 생성
            const randomNumber = Math.floor(Math.random() * 9) + 1;
            cell.textContent = randomNumber;
            
            // HTML dataset에 좌표 저장
            cell.dataset.row = r;
            cell.dataset.col = c;
            
            // 마우스 이벤트 연결 (사용자 수동 조작용)
            cell.addEventListener('mousedown', handleMouseDown);
            cell.addEventListener('mouseenter', handleMouseEnter);
            
            gameBoard.appendChild(cell);
            
            // 논리적 데이터 저장을 위해 객체 형태로 배열에 푸시
            rowArray.push({ element: cell, value: randomNumber, popped: false });
        }
        grid.push(rowArray);
    }
}

// 6. 마우스 조작 관련 함수들
function handleMouseDown(e) {
    if (solveBtn.disabled) return; // 오토 솔버가 실행 중일 때는 수동 드래그 차단
    isDragging = true;
    startRow = parseInt(e.target.dataset.row);
    startCol = parseInt(e.target.dataset.col);
    endRow = startRow;
    endCol = startCol;
    updateSelection();
}

function handleMouseEnter(e) {
    if (!isDragging || solveBtn.disabled) return;
    endRow = parseInt(e.target.dataset.row);
    endCol = parseInt(e.target.dataset.col);
    updateSelection();
}

// 화면 어디서든 마우스를 떼면 드래그 종료 및 합산 검사
document.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    checkSum();
});

// 7. 선택된 영역(직사각형)을 계산하여 시각적으로 파란색을 칠하는 함수
function updateSelection() {
    // 기존 선택 효과 초기화
    document.querySelectorAll('.apple-cell.selected').forEach(cell => cell.classList.remove('selected'));
    
    // 역방향 드래그를 고려하여 최소/최대 좌표 계산
    const minRow = Math.min(startRow, endRow);
    const maxRow = Math.max(startRow, endRow);
    const minCol = Math.min(startCol, endCol);
    const maxCol = Math.max(startCol, endCol);
    
    for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
            const cellData = grid[r][c];
            if (!cellData.popped) {
                cellData.element.classList.add('selected');
            }
        }
    }
}

// 8. 선택 영역의 합을 구하고 10일 경우 블록을 터트리는 로직
function checkSum() {
    const minRow = Math.min(startRow, endRow);
    const maxRow = Math.max(startRow, endRow);
    const minCol = Math.min(startCol, endCol);
    const maxCol = Math.max(startCol, endCol);
    
    let sum = 0;
    let selectedCells = [];
    
    for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
            const cellData = grid[r][c];
            if (!cellData.popped) {
                sum += cellData.value;
                selectedCells.push(cellData);
            }
        }
    }
    
    // 합이 10이면 펑!
    if (sum === 10) {
        selectedCells.forEach(cellData => {
            cellData.popped = true;
            cellData.element.classList.remove('selected');
            cellData.element.classList.add('popped');
        });
        // 지워진 사과 개수 * 1점만큼 점수 증가
        updateScore(selectedCells.length * 1); 
    } else {
        // 10이 아니면 선택만 조용히 해제
        selectedCells.forEach(cellData => {
            cellData.element.classList.remove('selected');
        });
    }
}

// 9. 오토 솔버를 위한 비동기 지연 함수 (Promise 기반)
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 10. AI 오토 솔버 메인 알고리즘 (완전 탐색 + 가지치기)
async function runAutoSolver() {
    solveBtn.disabled = true;
    solveBtn.innerText = "⏳ 탐색 중...";

    let foundMatch = true;

    while (foundMatch) {
        foundMatch = false;

        // 전체 그리드를 순회하며 시작점(r, c) 지정
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c].popped) continue;

                // 시작점에서 만들 수 있는 다양한 크기의 사각형(너비 w, 높이 h) 탐색
                for (let h = 1; h <= ROWS - r; h++) {
                    for (let w = 1; w <= COLS - c; w++) {
                        
                        let sum = 0;
                        let cellsToPop = [];

                        for (let i = 0; i < h; i++) {
                            for (let j = 0; j < w; j++) {
                                let targetCell = grid[r + i][c + j];
                                if (!targetCell.popped) {
                                    sum += targetCell.value;
                                    cellsToPop.push(targetCell);
                                }
                            }
                        }

                        // 최적화(가지치기): 누적 합이 10을 넘으면 더 넓은 범위는 볼 필요 없음
                        if (sum > 10) break;

                        // 정답(10)을 찾았을 때의 로직
                        if (sum === 10) {
                            // 1. 파란색으로 선택 효과 표시
                            cellsToPop.forEach(cellData => cellData.element.classList.add('selected'));
                            
                            // 2. 사용자가 인지할 수 있도록 0.4초 대기
                            await delay(400); 

                            // 3. 터트리기 시각 효과 적용
                            cellsToPop.forEach(cellData => {
                                cellData.popped = true;
                                cellData.element.classList.remove('selected');
                                cellData.element.classList.add('popped');
                            });

                            // 4. 점수 반영 (오토 솔버가 지운 사과 개수 * 1점)
                            updateScore(cellsToPop.length * 1);

                            foundMatch = true;
                            // 5. 다음 탐색 전 0.2초 대기
                            await delay(200);
                            
                            // 6. 화면 상태가 변했으므로 현재 반복문을 모두 탈출하고 while문의 처음부터 다시 탐색
                            break; 
                        }
                    }
                    if (foundMatch) break;
                }
                if (foundMatch) break;
            }
            if (foundMatch) break;
        }
    }

    // 더 이상 10을 만들 수 없을 때 시뮬레이션 종료
    solveBtn.innerText = "✅ 시뮬레이션 종료";
    alert("더 이상 10을 만들 수 있는 조합이 없습니다! 최종 점수: " + currentScore + "점");
}

// 11. 버튼 클릭 이벤트 연결
solveBtn.addEventListener('click', runAutoSolver);
resetBtn.addEventListener('click', initGame);

// 12. 브라우저가 스크립트를 읽었을 때 최초 1회 게임 실행
initGame();