/**
 * Модуль музыкального плеера
 */

// ==================== Переменные аудио и визуализации ====================
let audioContext = null;
let analyser = null;
let animationFrameId = null;
let floats = [];
let source = null;

let canvas = null;
let canvasCtx = null;

const FLOAT_HEIGHT = 4;
const DROP_DISTANCE = 1;
const BAR_GAP = 2;
const FFT_SIZE = 256;

// ==================== Визуализация ====================

function updateMusicVisualization(frequencyDataString) {
    let frequencyData = [];
    try {
        if (frequencyDataString) {
            frequencyData = JSON.parse(frequencyDataString);
        }
    } catch (e) {
        return;
    }

    if (!frequencyData || frequencyData.length === 0) {
        clearCanvas();
        return;
    }

    if (!canvas || !canvasCtx) {
        return;
    }

    const bars = frequencyData.slice(0, 50);

    clearCanvas();
    drawFloats(bars);
    drawBars(bars);
}

window.updateMusicVisualization = updateMusicVisualization;

// ==================== Управление состоянием музыки ====================
let musicStatus = {
    musicName: 'Тишина... музыка ждёт',
    isPlaying: false,
    currentPosition: 0,
    duration: 0
};

function updateMusicStatus(status) {
    try {
        musicStatus = {
            musicName: status.musicName || 'Тишина... музыка ждёт',
            isPlaying: status.isPlaying || false,
            currentPosition: status.currentPosition || 0,
            duration: status.duration || 0
        };

        updateMusicUI();
        setTimeout(() => {
            updateMusicUI();
        }, 100);
    } catch (error) {
        console.error('Ошибка обновления статуса музыки:', error);
    }
}

function updateMusicUI() {
    const currentSongNameElement = document.getElementById('current-song-name');
    const musicHeader = document.querySelector('.music-header');

    if (currentSongNameElement && musicHeader) {
        currentSongNameElement.textContent = musicStatus.musicName;

        const isOverflow = currentSongNameElement.scrollWidth > currentSongNameElement.offsetWidth;
        if (isOverflow) {
            currentSongNameElement.classList.add('marquee');
        } else {
            currentSongNameElement.classList.remove('marquee');
        }
    }

    updateMusicProgressBar();
    updateMusicPlayState();
}

function updateMusicProgressBar() {
    const progressBar = document.querySelector('.music-progress-bar');
    const progressFilled = document.querySelector('.music-progress-filled');
    const currentTimeElement = document.querySelector('.music-current-time');
    const totalTimeElement = document.querySelector('.music-total-time');

    if (!progressBar || !progressFilled) return;

    const progressPercent = musicStatus.duration > 0
        ? (musicStatus.currentPosition / musicStatus.duration) * 100
        : 0;

    progressFilled.style.width = progressPercent + '%';

    if (currentTimeElement) {
        if (musicStatus.currentPosition === 0 && musicStatus.duration === 0 && musicStatus.isPlaying) {
            currentTimeElement.textContent = '--:--';
        } else {
            currentTimeElement.textContent = formatMusicTime(musicStatus.currentPosition);
        }
    }
    if (totalTimeElement) {
        if (musicStatus.duration === 0 && musicStatus.isPlaying) {
            totalTimeElement.textContent = '--:--';
        } else {
            totalTimeElement.textContent = formatMusicTime(musicStatus.duration);
        }
    }
}

function updateMusicPlayState() {
    const playPauseBtn = document.getElementById('play-pause-btn');
    const vinylRecord = document.querySelector('.vinyl-record');
    const tonearm = document.getElementById('tonearm');

    if (!playPauseBtn) return;

    if (musicStatus.isPlaying) {
        playPauseBtn.innerHTML = '<img src="images/nav_music_pause1.png" alt="Пауза">';
        if (vinylRecord) vinylRecord.classList.add('spinning');
        if (tonearm) tonearm.classList.add('playing');
    } else {
        playPauseBtn.innerHTML = '<img src="images/nav_music_play.png" alt="Играть">';
        if (vinylRecord) vinylRecord.classList.remove('spinning');
        if (tonearm) tonearm.classList.remove('playing');
    }
}

function formatMusicTime(ms) {
    if (!ms || ms <= 0) return '00:00';

    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

function hasNotificationAccess() {
    if (typeof Android !== 'undefined' && Android.hasNotificationAccess) {
        return Android.hasNotificationAccess();
    }
    return false;
}

function isMusicTimeSupported() {
    if (hasNotificationAccess() && musicStatus.duration > 0) {
        return true;
    }
    if (musicStatus.isPlaying && musicStatus.currentPosition === 0 && musicStatus.duration === 0) {
        return false;
    }
    return true;
}

window.updateMusicStatus = updateMusicStatus;

function clearFloats() {
    floats = [];
}

function clearCanvas() {
    if (!canvas || !canvasCtx) return;

    canvasCtx.fillStyle = 'rgb(29,19,62)';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawFloats(dataArray) {
    if (!canvas || !canvasCtx) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    const barWidth = canvasWidth / dataArray.length;
    let x = 0;

    dataArray.forEach((item, index) => {
        floats[index] = floats[index] || { height: FLOAT_HEIGHT, y: canvasHeight - FLOAT_HEIGHT };
        const pushHeight = item + FLOAT_HEIGHT;
        const dropHeight = floats[index].height - DROP_DISTANCE;
        floats[index].height = Math.max(dropHeight, pushHeight);
        floats[index].y = canvasHeight - floats[index].height;
    });

    floats.forEach((floatItem) => {
        canvasCtx.fillStyle = '#3e47a0';
        canvasCtx.fillRect(x, floatItem.y, barWidth, FLOAT_HEIGHT);
        x += barWidth + BAR_GAP;
    });
}

function drawBars(dataArray) {
    if (!canvas || !canvasCtx) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    const barWidth = canvasWidth / dataArray.length;
    let x = 0;

    dataArray.forEach((dataItem) => {
        const gradient = canvasCtx.createLinearGradient(canvasWidth / 2, canvasHeight / 2, canvasWidth / 2, canvasHeight);
        gradient.addColorStop(0, '#68b3ec');
        gradient.addColorStop(0.5, '#4b5fc9');
        gradient.addColorStop(1, '#68b3ec');

        canvasCtx.fillStyle = gradient;
        canvasCtx.fillRect(x, canvasHeight - dataItem, barWidth, dataItem);
        x += barWidth + BAR_GAP;
    });
}

function drawEachFrame() {
    if (!analyser) return;

    animationFrameId = requestAnimationFrame(drawEachFrame);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const bars = dataArray.slice(0, 50);

    clearCanvas();
    drawFloats(bars);
    drawBars(bars);
}

function visualize() {
    clearFloats();

    try {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        analyser = audioContext.createAnalyser();
        analyser.connect(audioContext.destination);
        analyser.fftSize = FFT_SIZE;

        drawEachFrame();
    } catch (err) {
        console.error('Ошибка инициализации аудиовизуализации:', err);
    }
}

// ==================== Инициализация плеера ====================
function initCustomAudioPlayer() {
    const playPauseBtn = document.getElementById('play-pause-btn');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const volumeBtn = document.getElementById('volume-btn');
    const progressBar = document.querySelector('.music-progress-bar') || document.querySelector('.progress-bar');
    const progressFilled = document.querySelector('.music-progress-filled');
    const progressDot = document.querySelector('.progress-dot');
    const vinylRecord = document.querySelector('.vinyl-record');
    const tonearm = document.getElementById('tonearm');

    let duration = 180;
    let currentTime = 0;
    let isPlaying = false;
    let progressInterval = null;

    function updateProgressBar() {
        const progressPercent = (currentTime / duration) * 100;
        if (progressDot) {
            progressDot.style.left = progressPercent + '%';
        }
        if (progressFilled) {
            progressFilled.style.width = progressPercent + '%';
        }
        if (progressBar) {
            progressBar.style.setProperty('--progress', progressPercent + '%');
        }
    }

    function updateCurrentSongName() {
        try {
            if (typeof Android !== 'undefined' && Android.getCurrentMusicName) {
                const songName = Android.getCurrentMusicName();
                const currentSongNameElement = document.getElementById('current-song-name');
                if (currentSongNameElement) {
                    currentSongNameElement.textContent = songName || 'Тишина... музыка ждёт';
                }
            }
        } catch (error) {
            console.error('Ошибка обновления названия трека:', error);
        }
    }

    function updatePlayingState() {
        try {
            if (typeof Android !== 'undefined' && Android.getMusicProgressInfo) {
                const progressInfoJson = Android.getMusicProgressInfo();
                const progressInfo = JSON.parse(progressInfoJson);
                const actualIsPlaying = progressInfo.isPlaying;

                if (progressInfo.duration > 0) {
                    duration = progressInfo.duration / 1000;
                    currentTime = progressInfo.currentPosition / 1000;
                    musicStatus.duration = progressInfo.duration;
                    musicStatus.currentPosition = progressInfo.currentPosition;
                    updateMusicProgressBar();
                }

                if (actualIsPlaying !== isPlaying) {
                    isPlaying = actualIsPlaying;
                    musicStatus.isPlaying = isPlaying;
                    updateMusicPlayState();
                }
            }
        } catch (error) {
            console.error('Ошибка обновления состояния воспроизведения:', error);
        }
    }

    if (playPauseBtn) {
        playPauseBtn.addEventListener('click', function () {
            try {
                if (typeof Android !== 'undefined' && Android.playPause) {
                    Android.playPause();
                    isPlaying = !isPlaying;
                    musicStatus.isPlaying = isPlaying;
                    updateMusicPlayState();

                    setTimeout(updatePlayingState, 200);
                    setTimeout(updatePlayingState, 500);
                    setTimeout(updatePlayingState, 1000);
                } else {
                    isPlaying = !isPlaying;
                    musicStatus.isPlaying = isPlaying;
                    updateMusicPlayState();

                    if (isPlaying) {
                        progressInterval = setInterval(() => {
                            if (isPlaying) {
                                currentTime = currentTime < duration ? currentTime + 1 : 0;
                                updateProgressBar();
                            }
                        }, 1000);
                    } else {
                        clearInterval(progressInterval);
                    }
                }
            } catch (error) {
                console.error('Ошибка воспроизведения/паузы:', error);
            }
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', function () {
            try {
                if (typeof Android !== 'undefined' && Android.playPrevious) {
                    Android.playPrevious();
                    updateCurrentSongName();
                    setTimeout(updatePlayingState, 100);
                } else {
                    isPlaying = false;
                    musicStatus.isPlaying = false;
                    clearInterval(progressInterval);
                    updateMusicPlayState();
                    currentTime = 0;
                    updateProgressBar();
                }
            } catch (error) {
                console.error('Ошибка переключения на предыдущий трек:', error);
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', function () {
            try {
                if (typeof Android !== 'undefined' && Android.playNext) {
                    Android.playNext();
                    updateCurrentSongName();
                    setTimeout(updatePlayingState, 100);
                } else {
                    isPlaying = false;
                    musicStatus.isPlaying = false;
                    clearInterval(progressInterval);
                    updateMusicPlayState();
                    currentTime = 0;
                    updateProgressBar();
                }
            } catch (error) {
                console.error('Ошибка переключения на следующий трек:', error);
            }
        });
    }

    if (volumeBtn) {
        volumeBtn.addEventListener('click', function () {
            try {
                if (typeof Android !== 'undefined' && Android.toggleMute) {
                    Android.toggleMute();
                } else {
                    showToast('Громкость');
                }
            } catch (error) {
                console.error('Ошибка управления громкостью:', error);
            }
        });
    }

    if (progressBar) {
        progressBar.addEventListener('click', function (e) {
            try {
                const progressBarWidth = progressBar.offsetWidth;
                if (!progressBarWidth) return;

                const clickPosition = e.offsetX;
                const progressPercent = (clickPosition / progressBarWidth) * 100;

                if (progressDot) {
                    progressDot.style.left = progressPercent + '%';
                }
                if (progressFilled) {
                    progressFilled.style.width = progressPercent + '%';
                }
                progressBar.style.setProperty('--progress', progressPercent + '%');

                currentTime = (progressPercent / 100) * duration;

                if (typeof Android !== 'undefined' && Android.seekTo) {
                    Android.seekTo(Math.floor(currentTime * 1000));
                }
            } catch (error) {
                console.error('Ошибка перемотки:', error);
            }
        });
    }

    updateProgressBar();
    updateCurrentSongName();
    updatePlayingState();

    setTimeout(updatePlayingState, 500);
    setTimeout(updatePlayingState, 1000);
    setTimeout(updatePlayingState, 2000);

    setInterval(updateCurrentSongName, 2000);
    setInterval(updatePlayingState, 500);
}

function toggleProgressLoop(isPlaying) {
    const progressBar = document.querySelector('.music-progress-bar') || document.querySelector('.progress-bar');
    if (!progressBar) return;

    if (isPlaying) {
        progressBar.classList.add('looping');
    } else {
        progressBar.classList.remove('looping');
    }
}

function updateMusicName() {
    if (typeof Android !== 'undefined' && Android.getCurrentMusicName) {
        const musicName = Android.getCurrentMusicName();
        const musicNameElement = document.querySelector('.music-name');
        if (musicNameElement && musicName) {
            musicNameElement.textContent = musicName;
        }
    }
}