// Заглушка интерфейса Android
// В среде без Android даёт заглушки интерфейса для удобства разработки и тестов

// Проверяем, запущено ли приложение в среде Android
if (typeof Android === 'undefined') {
    // Создаём заглушку объекта Android
    window.Android = {
        // Интерфейс визуализации музыки
        startMusicVisualization: function() {
            // Имитация запуска визуализации музыки
        },
        
        stopMusicVisualization: function() {
            // Имитация остановки визуализации музыки
        },
        
        // Интерфейс управления музыкой
        playPauseMusic: function() {
            // Имитация воспроизведения музыки
        },
        
        nextMusic: function() {
            // Имитация паузы музыки
        },
        
        // Другие интерфейсы...
        isMusicPlaying: function() {
            return isMusicPlayingState;
        }
    };
    
    // Имитация состояния воспроизведения
    let isMusicPlayingState = false;
    
    // Имитация переключения воспроизведение/пауза
    setInterval(function() {
        isMusicPlayingState = !isMusicPlayingState;
    }, 5000);
} else {
    // Рабочая среда: заглушка интерфейса Android отключена
}

// Файл-заглушка интерфейса Android для разработки и тестирования

// Заглушки включаются только в среде разработки
const isDevelopment = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

// Имитация состояния воспроизведения
let isMusicPlayingState = false;
let lastFrequencyData = null; // Предыдущие данные частот
let simulationInterval = null; // Таймер генерации тестовых данных

// Функция генерации тестовых данных частот
function generateFrequencyData() {
    // Генерируем случайные, но упорядоченные данные для имитации частот звука
    const frequencyData = [];
    const time = Date.now();
    
    for (let i = 0; i < 64; i++) { // Длина как у реальных данных
        // Накладываем несколько волн, имитируя настоящую музыку
        const wave1 = Math.abs(Math.sin(time / 300 + i / 10) * 60);
        const wave2 = Math.abs(Math.sin(time / 150 + i / 20) * 30);
        const wave3 = Math.abs(Math.cos(time / 200 + i / 15) * 20);
        
        // Складываем волны и добавляем базовое значение
        let value = wave1 + wave2 + wave3 + 20;
        
        // Добавляем случайность, имитируя неравномерность музыки
        value += Math.random() * 15;
        
        // Ограничиваем значение допустимым диапазоном
        value = Math.max(0, Math.min(100, value));
        
        frequencyData.push(Math.floor(value));
    }
    
    return frequencyData;
}

// Запуск имитации воспроизведения
function startMusicSimulation() {
    // Работает только в среде разработки
    if (!isDevelopment) return;
    
    if (simulationInterval) {
        clearInterval(simulationInterval);
    }
    
    // Каждые 150 мс генерируем тестовые данные
    simulationInterval = setInterval(() => {
        if (isMusicPlayingState && typeof window.updateMusicVisualization === 'function') {
            const frequencyData = generateFrequencyData();
            window.updateMusicVisualization(frequencyData);
        }
    }, 150);
}

// Остановка имитации воспроизведения
function stopMusicSimulation() {
    // Работает только в среде разработки
    if (!isDevelopment) return;
    
    if (simulationInterval) {
        clearInterval(simulationInterval);
        simulationInterval = null;
    }
    lastFrequencyData = null; // Очищаем предыдущие данные
}

// Заглушка объекта Android — создаётся только в среде разработки
if (isDevelopment) {
    // Заглушка объекта Android
    window.Android = {
        // Имитация состояния воспроизведения
        isMusicPlaying: function() {
            // В реальном приложении это даёт нативный код Android
            return isMusicPlayingState;
        },
        
        // Имитация: доступна ли визуализация музыки
        isMusicVisualizerAvailable: function() {
            // В реальном приложении это даёт нативный код Android
            return true;
        },
        
        // Имитация запуска визуализации музыки
        startMusicVisualizer: function() {
            // В реальном приложении это даёт нативный код Android
            isMusicPlayingState = true;
            startMusicSimulation(); // Запускаем генерацию тестовых данных
        },
        
        // Имитация остановки визуализации музыки
        stopMusicVisualizer: function() {
            // В реальном приложении это даёт нативный код Android
            isMusicPlayingState = false;
            stopMusicSimulation(); // Останавливаем генерацию тестовых данных
        },
        
        // Имитация получения данных частот
        getMusicFrequencyData: function() {
            // Данные частот возвращаются только во время воспроизведения
            if (!isMusicPlayingState) {
                return [];
            }
            
            // Генерируем тестовые данные частот
            const frequencyData = generateFrequencyData();
            
            // Проверяем, не совпадают ли данные с предыдущими, чтобы не возвращать одно и то же
            if (lastFrequencyData && JSON.stringify(lastFrequencyData) === JSON.stringify(frequencyData)) {
                return []; // Возвращаем пустой массив, чтобы не перерисовывать
            }
            
            // Сохраняем текущие данные как предыдущие
            lastFrequencyData = frequencyData;
            
            // В реальном приложении настоящие данные частот даёт нативный код Android
            return frequencyData;
        },
        
        // Имитация воспроизведения музыки
        playMusic: function() {
            isMusicPlayingState = true;
            startMusicSimulation(); // Запускаем генерацию тестовых данных
        },
        
        // Имитация паузы музыки
        pauseMusic: function() {
            isMusicPlayingState = false;
            stopMusicSimulation(); // Останавливаем генерацию тестовых данных
        }
    };

    // Добавляем обработчик клавиатуры для тестов
    document.addEventListener('keydown', function(event) {
        // Пробел переключает воспроизведение/паузу
        if (event.code === 'Space') {
            event.preventDefault(); // Отменяем действие по умолчанию
            if (isMusicPlayingState) {
                Android.pauseMusic();
            } else {
                Android.playMusic();
            }
        }
    });
} else {
}