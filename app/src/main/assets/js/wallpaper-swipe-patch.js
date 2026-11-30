// Файл-патч анимации свайпа обоев
// Заменяет прежнюю простую реализацию свайпа

// Подменяем прежнюю функцию addTouchSwipeListener
window.addTouchSwipeListener = function() {
    // Свайп обоев теперь обрабатывает WallpaperSwipeManager
    console.log('Обработчик свайпа обоев управляется WallpaperSwipeManager');
};

// Убеждаемся, что WallpaperSwipeManager инициализирован
document.addEventListener('DOMContentLoaded', function() {
    if (typeof WallpaperSwipeManager !== 'undefined' && !window.wallpaperSwipeManager) {
        window.wallpaperSwipeManager = new WallpaperSwipeManager();
    }
});