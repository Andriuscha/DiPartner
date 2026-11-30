
// Загрузка настроек обоев
function loadWallpaperSettings() {
    if (typeof Android !== 'undefined' && Android.getWallpaperSettingsAsync) {
        const callbackId = AsyncCallbackManager.register(function (settingsJson) {
            try {
                const settings = JSON.parse(settingsJson);

                // Устанавливаем состояние флажков
                const wallpaperCarouselCheckbox = document.getElementById('wallpaperCarouselCheckbox');
                if (wallpaperCarouselCheckbox) {
                    wallpaperCarouselCheckbox.checked = settings.wallpaper_carousel;
                }

                const randomModeCheckbox = document.getElementById('randomModeCheckbox');
                if (randomModeCheckbox) {
                    randomModeCheckbox.checked = settings.random_mode !== undefined ? settings.random_mode : false;
                }

                const specifiedModeCheckbox = document.getElementById('specifiedModeCheckbox');
                if (specifiedModeCheckbox) {
                    specifiedModeCheckbox.checked = settings.specified_mode !== undefined ? settings.specified_mode : false;
                }

                // Устанавливаем интервал смены (переводим в секунды)
                const switchIntervalInput = document.getElementById('switchIntervalInput');
                if (switchIntervalInput) {
                    switchIntervalInput.value = settings.switch_interval / 1000;
                }
            } catch (e) {
                console.error('Ошибка при загрузке настроек обоев:', e);
            }
        });
        Android.getWallpaperSettingsAsync(callbackId);
    } else if (typeof Android !== 'undefined' && Android.getWallpaperSettings) {
        // Возвращаемся к синхронному методу
        const settingsJson = Android.getWallpaperSettings();
        const settings = JSON.parse(settingsJson);

        // Устанавливаем состояние флажков
        const wallpaperCarouselCheckbox = document.getElementById('wallpaperCarouselCheckbox');
        if (wallpaperCarouselCheckbox) {
            wallpaperCarouselCheckbox.checked = settings.wallpaper_carousel;
        }

        const randomModeCheckbox = document.getElementById('randomModeCheckbox');
        if (randomModeCheckbox) {
            randomModeCheckbox.checked = settings.random_mode !== undefined ? settings.random_mode : false;
        }

        const specifiedModeCheckbox = document.getElementById('specifiedModeCheckbox');
        if (specifiedModeCheckbox) {
            specifiedModeCheckbox.checked = settings.specified_mode !== undefined ? settings.specified_mode : false;
        }

        // Устанавливаем интервал смены (переводим в секунды)
        const switchIntervalInput = document.getElementById('switchIntervalInput');
        if (switchIntervalInput) {
            switchIntervalInput.value = settings.switch_interval / 1000;
        }
    } else {
        // Тестовые данные
        const wallpaperCarouselCheckbox = document.getElementById('wallpaperCarouselCheckbox');
        if (wallpaperCarouselCheckbox) {
            wallpaperCarouselCheckbox.checked = false;
        }

        const randomModeCheckbox = document.getElementById('randomModeCheckbox');
        if (randomModeCheckbox) {
            randomModeCheckbox.checked = false;
        }

        const specifiedModeCheckbox = document.getElementById('specifiedModeCheckbox');
        if (specifiedModeCheckbox) {
            specifiedModeCheckbox.checked = false;
        }

        const switchIntervalInput = document.getElementById('switchIntervalInput');
        if (switchIntervalInput) {
            switchIntervalInput.value = 15;
        }
    }
}

// Установка фона обоев
function setWallpaperBackground() {
    // Проверяем, запущено ли в среде Android
    // Предпочитаем URL-интерфейс, а не Base64, чтобы онлайн-обои корректно сохранялись локально
    if (typeof Android !== 'undefined' && Android.getRandomWallpaperAsync) {
        // Получаем URL асинхронно
        const callbackId = AsyncCallbackManager.register(function (wallpaperUrl) {
            if (wallpaperUrl && wallpaperUrl !== "") {
                // Предзагружаем новые обои
                const img = new Image();
                img.onload = function () {
                    // Плавное появление нового фона
                    const backgroundElement = document.querySelector('.background-image');
                    if (backgroundElement) {
                        // Добавляем эффект затухания
                        backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                        backgroundElement.style.opacity = '0';

                        // После затухания ставим новые обои и плавно показываем
                        setTimeout(() => {
                            backgroundElement.style.backgroundImage = `url('${wallpaperUrl}')`;
                            backgroundElement.style.opacity = '1';
                        }, 150);
                    }
                };

                img.onerror = function () {
                    // При ошибке загрузки используем обои по умолчанию
                    const backgroundElement = document.querySelector('.background-image');
                    if (backgroundElement) {
                        backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
                    }
                };

                img.src = wallpaperUrl;
            } else {
                // Если URL обоев не получен, используем обои по умолчанию
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
                }
            }
        });
        Android.getRandomWallpaperAsync(callbackId);
    } else if (typeof Android !== 'undefined' && Android.getRandomWallpaper) {
        // Возвращаемся к синхронному способу
        try {
            // Получаем URL случайных обоев из нативного кода
            const wallpaperUrl = Android.getRandomWallpaper();
            if (wallpaperUrl && wallpaperUrl !== "") {
                // Предзагружаем новые обои
                const img = new Image();
                img.onload = function () {
                    // Плавное появление нового фона
                    const backgroundElement = document.querySelector('.background-image');
                    if (backgroundElement) {
                        // Добавляем эффект затухания
                        backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                        backgroundElement.style.opacity = '0';

                        // После затухания ставим новые обои и плавно показываем
                        setTimeout(() => {
                            backgroundElement.style.backgroundImage = `url('${wallpaperUrl}')`;
                            backgroundElement.style.opacity = '1';
                        }, 150);
                    }
                };

                img.onerror = function () {
                    // При ошибке загрузки используем обои по умолчанию
                    const backgroundElement = document.querySelector('.background-image');
                    if (backgroundElement) {
                        backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
                    }
                };

                img.src = wallpaperUrl;
            } else {
                // Если URL обоев не получен, используем обои по умолчанию
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
                }
            }
        } catch (error) {
            // При ошибке используем обои по умолчанию
            const backgroundElement = document.querySelector('.background-image');
            if (backgroundElement) {
                backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
            }
        }
    } else if (typeof Android !== 'undefined' && Android.getRandomWallpaperBase64Async) {
        // Получаем Base64-данные асинхронно
        const callbackId = AsyncCallbackManager.register(function (wallpaperBase64) {
            if (wallpaperBase64 && wallpaperBase64 !== "") {
                // Ставим обои напрямую из Base64
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    // Добавляем эффект затухания
                    backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                    backgroundElement.style.opacity = '0';

                    // После затухания ставим новые обои и плавно показываем
                    setTimeout(() => {
                        backgroundElement.style.backgroundImage = `url('data:image/jpeg;base64,${wallpaperBase64}')`;
                        backgroundElement.style.opacity = '1';
                    }, 150);
                }
            }
        });
        Android.getRandomWallpaperBase64Async(callbackId);
    } else if (typeof Android !== 'undefined' && Android.getRandomWallpaperBase64) {
        // Возвращаемся к синхронному способу
        try {
            // Предпочитаем Base64-интерфейс
            const wallpaperBase64 = Android.getRandomWallpaperBase64();
            if (wallpaperBase64 && wallpaperBase64 !== "") {
                // Ставим обои напрямую из Base64
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    // Добавляем эффект затухания
                    backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                    backgroundElement.style.opacity = '0';

                    // После затухания ставим новые обои и плавно показываем
                    setTimeout(() => {
                        backgroundElement.style.backgroundImage = `url('data:image/jpeg;base64,${wallpaperBase64}')`;
                        backgroundElement.style.opacity = '1';
                    }, 150);
                }
                return;
            }
        } catch (error) {
        }
    } else {
        // Не Android: используем фон по умолчанию
        const backgroundElement = document.querySelector('.background-image');
        if (backgroundElement) {
            backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
        }
    }
}

// Смена обоев теперь управляется бэкендом, фронтенд только показывает
// startWallpaperCarousel и stopWallpaperCarousel удалены

// Убеждаемся, что настройки смены обоев применены
function ensureWallpaperCarouselSettings() {
    // Смена обоев управляется бэкендом, фронтенд больше не держит таймер
    // Бэкенд сам приостанавливает/возобновляет смену по состоянию приложения (передний/фоновый план)
    console.log('Смена обоев управляется бэкендом');
}

// Переключение обоев (асинхронно, не блокирует UI)
function nextWallpaper() {
    // Проверяем, запущено ли в среде Android
    if (typeof Android !== 'undefined' && Android.getRandomWallpaperBase64Async) {
        // Получаем Base64-данные асинхронно
        const callbackId = AsyncCallbackManager.register(function (wallpaperBase64) {
            if (wallpaperBase64 && wallpaperBase64 !== "") {
                // Ставим обои напрямую из Base64
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    // Добавляем эффект затухания
                    backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                    backgroundElement.style.opacity = '0';

                    // После затухания ставим новые обои и плавно показываем
                    setTimeout(() => {
                        backgroundElement.style.backgroundImage = `url('data:image/jpeg;base64,${wallpaperBase64}')`;
                        backgroundElement.style.opacity = '1';
                        showToast('Предыдущие обои');
                    }, 150);
                }
            }
        });
        Android.getRandomWallpaperBase64Async(callbackId);

    }
}

// Переключение обоев (асинхронно, не блокирует UI)
function previousWallpaper() {
    // Проверяем, запущено ли в среде Android
    if (typeof Android !== 'undefined' && Android.getRandomWallpaperBase64Async) {
        // Получаем Base64-данные асинхронно
        const callbackId = AsyncCallbackManager.register(function (wallpaperBase64) {
            if (wallpaperBase64 && wallpaperBase64 !== "") {
                // Ставим обои напрямую из Base64
                const backgroundElement = document.querySelector('.background-image');
                if (backgroundElement) {
                    // Добавляем эффект затухания
                    backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                    backgroundElement.style.opacity = '0';

                    // После затухания ставим новые обои и плавно показываем
                    setTimeout(() => {
                        backgroundElement.style.backgroundImage = `url('data:image/jpeg;base64,${wallpaperBase64}')`;
                        backgroundElement.style.opacity = '1';
                        showToast('Следующие обои');
                    }, 150);
                }
            }
        });
        Android.getRandomWallpaperBase64Async(callbackId);
    }
}
