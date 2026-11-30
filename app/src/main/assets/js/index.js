const AsyncCallbackManager = {
    callbacks: {},
    counter: 0,

    generateId: function () {
        return 'callback_' + (++this.counter);
    },

    register: function (callback) {
        const id = this.generateId();
        this.callbacks[id] = callback;
        return id;
    },

    execute: function (id, result) {
        if (this.callbacks[id]) {
            this.callbacks[id](result);
            delete this.callbacks[id];
        }
    }
};

let isLoadingSettings = false;
let categoryCheckboxEventsInitialized = false;

function addClickEffect() {
    const buttons = document.querySelectorAll('.control-button, .control-icon, .ac-control, .ac-hcs, .nav-button');

    buttons.forEach(button => {
        button.addEventListener('mousedown', function () {
            this.classList.add('button-pressed');
        });
        button.addEventListener('mouseup', function () {
            this.classList.remove('button-pressed');
        });
        button.addEventListener('mouseleave', function () {
            this.classList.remove('button-pressed');
        });
        button.addEventListener('touchstart', function () {
            this.classList.add('button-pressed');
        });
        button.addEventListener('touchend', function () {
            this.classList.remove('button-pressed');
        });
        button.addEventListener('touchcancel', function () {
            this.classList.remove('button-pressed');
        });
    });

    const musicPauseBtn = document.getElementById('musicPauseBtn');
    if (musicPauseBtn) {
        musicPauseBtn.addEventListener('click', function () {
            const musicControl = document.querySelector('.music-control');
            if (musicControl) {
                if (musicControl.classList.contains('playing')) {
                    musicControl.classList.remove('playing');
                } else {
                    musicControl.classList.add('playing');
                    setTimeout(() => {
                        musicControl.classList.remove('playing');
                    }, 3000);
                }
            }
        });
    }
}

function initSettingsModal() {
    const settingsBtn = document.getElementById('settingsBtn');
    const closeSettings = document.getElementById('closeSettings');
    const settingsModal = document.getElementById('settingsModal');
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    settingsBtn.addEventListener('click', function () {
        if (settingsModal.style.display === 'block') {
            hideSettingsModal();
        } else {
            showSettingsModal();
        }
    });

    closeSettings.addEventListener('click', function () {
        hideSettingsModal();
    });

    tabButtons.forEach(button => {
        button.addEventListener('click', function () {
            const tabId = this.getAttribute('data-tab');

            tabButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');

            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(`${tabId}-tab`).classList.add('active');

            if (tabId === 'components') {
                loadComponentConfigs();
            }

            if (tabId === 'apps') {
                initRestartAppButton();
            }
        });
    });

    const wallpaperCarouselCheckbox = document.getElementById('wallpaperCarouselCheckbox');
    if (wallpaperCarouselCheckbox && !wallpaperCarouselCheckbox.dataset.listenerAdded) {
        wallpaperCarouselCheckbox.addEventListener('change', function () {
            if (typeof Android !== 'undefined' && Android.saveWallpaperCarouselSetting) {
                const result = Android.saveWallpaperCarouselSetting(this.checked);
                if (result) {
                    showToast('Настройки смены обоев сохранены');
                    ensureWallpaperCarouselSettings();
                } else {
                    showToast('Не удалось сохранить настройки смены обоев');
                }
            }
        });
        wallpaperCarouselCheckbox.dataset.listenerAdded = 'true';
    }

    const randomModeCheckbox = document.getElementById('randomModeCheckbox');
    if (randomModeCheckbox && !randomModeCheckbox.dataset.listenerAdded) {
        randomModeCheckbox.addEventListener('change', function () {
            if (isLoadingSettings) return;

            if (typeof Android !== 'undefined' && Android.saveRandomModeSetting) {
                const result = Android.saveRandomModeSetting(this.checked);
                if (result) {
                    showToast('Режим «случайные обои» сохранён');
                    if (typeof Android !== 'undefined' && Android.sendWallpaperSettingsChangedBroadcast) {
                        try {
                            Android.sendWallpaperSettingsChangedBroadcast();
                        } catch (e) {
                            console.log('Не удалось отправить широковещательное сообщение об изменении обоев');
                        }
                    }
                } else {
                    showToast('Не удалось сохранить режим «случайные обои»');
                }
            }
        });
        randomModeCheckbox.dataset.listenerAdded = 'true';
    }

    const specifiedModeCheckbox = document.getElementById('specifiedModeCheckbox');
    if (specifiedModeCheckbox && !specifiedModeCheckbox.dataset.listenerAdded) {
        specifiedModeCheckbox.addEventListener('change', function () {
            if (isLoadingSettings) return;

            if (typeof Android !== 'undefined' && Android.saveSpecifiedModeSetting) {
                const result = Android.saveSpecifiedModeSetting(this.checked);
                if (result) {
                    showToast('Режим «выбранные обои» сохранён');
                    if (typeof Android !== 'undefined' && Android.sendWallpaperSettingsChangedBroadcast) {
                        try {
                            Android.sendWallpaperSettingsChangedBroadcast();
                        } catch (e) {
                            console.log('Не удалось отправить широковещательное сообщение об изменении обоев');
                        }
                    }
                } else {
                    showToast('Не удалось сохранить режим «выбранные обои»');
                }
            }
        });
        specifiedModeCheckbox.dataset.listenerAdded = 'true';
    }

    const switchIntervalInput = document.getElementById('switchIntervalInput');
    if (switchIntervalInput && !switchIntervalInput.dataset.listenerAdded) {
        switchIntervalInput.addEventListener('change', function () {
            if (typeof Android !== 'undefined' && Android.saveWallpaperSwitchInterval) {
                const interval = parseInt(this.value) * 1000;
                const result = Android.saveWallpaperSwitchInterval(interval);
                if (result) {
                    showToast('Интервал смены обоев сохранён');
                } else {
                    showToast('Не удалось сохранить интервал смены обоев');
                }
            }
        });
        switchIntervalInput.dataset.listenerAdded = 'true';
    }

    window.addEventListener('click', function (event) {
        if (event.target === settingsModal) {
            hideSettingsModal();
        }
    });
}

function loadWallpaperSettings() {
    isLoadingSettings = true;
    if (typeof Android !== 'undefined' && Android.getWallpaperSettingsAsync) {
        const callbackId = AsyncCallbackManager.register(function (settingsJson) {
            try {
                const settings = JSON.parse(settingsJson);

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

                const switchIntervalInput = document.getElementById('switchIntervalInput');
                if (switchIntervalInput) {
                    switchIntervalInput.value = settings.switch_interval / 1000;
                }

                loadEnabledCategories();

                if (switchIntervalInput) {
                    if (settings.wallpaper_carousel) {
                        switchIntervalInput.parentElement.style.display = 'flex';
                    } else {
                        switchIntervalInput.parentElement.style.display = 'none';
                    }
                }

                loadSystemSettings(settings);
            } catch (e) {
                console.error('Ошибка при загрузке настроек обоев:', e);
            } finally {
                isLoadingSettings = false;
            }
        });
        Android.getWallpaperSettingsAsync(callbackId);
    } else if (typeof Android !== 'undefined' && Android.getWallpaperSettings) {
        isLoadingSettings = true;
        try {
            const settingsJson = Android.getWallpaperSettings();
            const settings = JSON.parse(settingsJson);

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

            const switchIntervalInput = document.getElementById('switchIntervalInput');
            if (switchIntervalInput) {
                switchIntervalInput.value = settings.switch_interval / 1000;
            }

            loadEnabledCategories();

            if (switchIntervalInput) {
                if (settings.wallpaper_carousel) {
                    switchIntervalInput.parentElement.style.display = 'flex';
                } else {
                    switchIntervalInput.parentElement.style.display = 'none';
                }
            }

            loadSystemSettings(settings);
        } catch (e) {
            console.error('Ошибка при загрузке настроек обоев:', e);
        } finally {
            isLoadingSettings = false;
        }
    }
}

function loadSystemSettings(settings) {
    const bydAutoStartCheckbox = document.getElementById('bydAutoStartCheckbox');
    if (bydAutoStartCheckbox) {
        bydAutoStartCheckbox.checked = settings.byd_auto_start !== undefined ? settings.byd_auto_start : false;
    }

    const bootGreetingCheckbox = document.getElementById('bootGreetingCheckbox');
    if (bootGreetingCheckbox) {
        bootGreetingCheckbox.checked = settings.boot_greeting !== undefined ? settings.boot_greeting : false;
    }
}

function loadEnabledCategories() {
    if (typeof Android !== 'undefined' && Android.getEnabledCategoriesAsync) {
        const callbackId = AsyncCallbackManager.register(function (enabledCategoriesJson) {
            try {
                const enabledCategories = JSON.parse(enabledCategoriesJson);
                const checkboxes = document.querySelectorAll('.category-checkbox');
                checkboxes.forEach(checkbox => {
                    const categoryId = checkbox.getAttribute('data-category-id');
                    checkbox.checked = enabledCategories.includes(categoryId);
                });
            } catch (e) {
                console.error('Ошибка при загрузке активных категорий:', e);
            }
        });
        Android.getEnabledCategoriesAsync(callbackId);
    } else if (typeof Android !== 'undefined' && Android.getEnabledCategories) {
        try {
            const enabledCategoriesJson = Android.getEnabledCategories();
            const enabledCategories = JSON.parse(enabledCategoriesJson);
            const checkboxes = document.querySelectorAll('.category-checkbox');
            checkboxes.forEach(checkbox => {
                const categoryId = checkbox.getAttribute('data-category-id');
                checkbox.checked = enabledCategories.includes(categoryId);
            });
        } catch (e) {
            console.error('Ошибка при загрузке активных категорий:', e);
        }
    }
}

function initCategoryCheckboxEvents() {
    const checkboxes = document.querySelectorAll('.category-checkbox');
    checkboxes.forEach(checkbox => {
        if (!checkbox.dataset.listenerAdded) {
            checkbox.addEventListener('click', function () {
                const categoryId = this.getAttribute('data-category-id');
                const enabled = this.checked;

                if (typeof Android !== 'undefined' && Android.updateCategoryEnabledAsync) {
                    const callbackId = AsyncCallbackManager.register(function (result) {
                        if (result === "true") {
                            showToast('Категория сохранена');
                        } else {
                            showToast('Не удалось сохранить категорию');
                        }
                    });
                    Android.updateCategoryEnabledAsync(categoryId, enabled, callbackId);
                } else if (typeof Android !== 'undefined' && Android.updateCategoryEnabled) {
                    Android.updateCategoryEnabled(categoryId, enabled);
                    showToast('Категория сохранена');
                }
            });
            checkbox.dataset.listenerAdded = 'true';
        }
    });
}

function initRestartAppButton() {
    const restartAppBtn = document.getElementById('restartAppBtn');

    if (restartAppBtn && !restartAppBtn.dataset.listenerAdded) {
        restartAppBtn.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.restartApp) {
                Android.restartApp();
            } else {
                alert('Функция перезапуска будет реализована в нативном коде');
            }
        });
        restartAppBtn.dataset.listenerAdded = 'true';
    }

    const setDefaultDesktopBtn = document.getElementById('setDefaultDesktopBtn');

    if (setDefaultDesktopBtn && !setDefaultDesktopBtn.dataset.listenerAdded) {
        setDefaultDesktopBtn.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.setDefaultDesktopViaAdb) {
                try {
                    Android.setDefaultDesktopViaAdb();
                } catch (e) {
                    console.error('Ошибка при установке рабочего стола по умолчанию:', e);
                    alert('Ошибка при установке рабочего стола по умолчанию: ' + e.message);
                }
            } else if (typeof Android !== 'undefined' && Android.setDefaultDesktop) {
                Android.setDefaultDesktop();
            } else {
                alert('Функция выбора рабочего стола по умолчанию будет реализована в нативном коде');
            }
        });
        setDefaultDesktopBtn.dataset.listenerAdded = 'true';
    }

    const bydAutoStartCheckbox = document.getElementById('bydAutoStartCheckbox');
    if (bydAutoStartCheckbox && !bydAutoStartCheckbox.dataset.listenerAdded) {
        bydAutoStartCheckbox.addEventListener('change', function () {
            if (typeof Android !== 'undefined' && Android.saveBydAutoStartSetting) {
                const result = Android.saveBydAutoStartSetting(this.checked);
                if (result) {
                    showToast('Автозапуск рабочего стола сохранён');
                } else {
                    showToast('Не удалось сохранить автозапуск рабочего стола');
                }
            }
        });
        bydAutoStartCheckbox.dataset.listenerAdded = 'true';
    }

    const bootGreetingCheckbox = document.getElementById('bootGreetingCheckbox');
    if (bootGreetingCheckbox && !bootGreetingCheckbox.dataset.listenerAdded) {
        bootGreetingCheckbox.addEventListener('change', function () {
            if (typeof Android !== 'undefined' && Android.saveBootGreetingSetting) {
                const result = Android.saveBootGreetingSetting(this.checked);
                if (result) {
                    showToast('Приветствие при запуске сохранено');
                } else {
                    showToast('Не удалось сохранить приветствие при запуске');
                }
            }
        });
        bootGreetingCheckbox.dataset.listenerAdded = 'true';
    }
}

function initADBButton() {
    const adbAuthorizationBtn = document.getElementById('adbAuthorizationBtn');
    if (adbAuthorizationBtn && !adbAuthorizationBtn.dataset.listenerAdded) {
        adbAuthorizationBtn.addEventListener('click', function () {
            showToast('Запрашиваю авторизацию ADB...');

            if (typeof Android !== 'undefined' && Android.triggerWirelessAdbAuthorization) {
                Android.triggerWirelessAdbAuthorization();
            } else if (typeof Android !== 'undefined' && Android.triggerUsbDebugAuthorization) {
                Android.triggerUsbDebugAuthorization();
            } else if (typeof Android !== 'undefined' && Android.enableAdbDebugging) {
                Android.enableAdbDebugging();
            } else {
                alert('Авторизация ADB-отладки будет реализована в нативном коде');
            }
        });
        adbAuthorizationBtn.dataset.listenerAdded = 'true';
    }

    const adbAuthorizationBtn2 = document.getElementById('adbAuthorizationBtn2');
    if (adbAuthorizationBtn2 && !adbAuthorizationBtn2.dataset.listenerAdded) {
        adbAuthorizationBtn2.addEventListener('click', function () {
            showToast('Выдаю разрешения через ADB...');

            if (typeof Android !== 'undefined' && Android.executeAdbPermissionGrant) {
                Android.executeAdbPermissionGrant();
            } else {
                alert('Выдача разрешений через ADB недоступна');
            }
        });
        adbAuthorizationBtn2.dataset.listenerAdded = 'true';
    }

    const adbTestBtn = document.getElementById('adbTestBtn');
    if (adbTestBtn && !adbTestBtn.dataset.listenerAdded) {
        adbTestBtn.addEventListener('click', function () {
            window.location.href = 'wireless_adb_test.html';
        });
        adbTestBtn.dataset.listenerAdded = 'true';
    }
}

function showSettingsModal() {
    hideAppsModal();

    document.getElementById('settingsModal').style.display = 'block';
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(btn => btn.classList.remove('active'));
    document.querySelector('.tab-button[data-tab="wallpaper"]').classList.add('active');

    tabContents.forEach(content => content.classList.remove('active'));
    document.getElementById('wallpaper-tab').classList.add('active');

    loadWallpaperSettings();
    loadComponentConfigs();
    initRestartAppButton();
    initADBButton();
    initCategoryCheckboxEvents();
    resetAutoCloseTimer();

    const settingsModal = document.getElementById('settingsModal');
    const interactiveElements = settingsModal.querySelectorAll('button, .tab-button, input, select, #closeSettings');
    interactiveElements.forEach(element => {
        element.addEventListener('click', resetAutoCloseTimer);
    });

    settingsModal.addEventListener('scroll', resetAutoCloseTimer);
}

function hideSettingsModal() {
    document.getElementById('settingsModal').style.display = 'none';
    clearAutoCloseTimer();
}

window.handleSaveSpecifiedModeSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleSaveRandomModeSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleSaveWallpaperCarouselSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleSaveWallpaperSwitchIntervalCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleSaveSwitchIntervalSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleGetWallpaperSettingsCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleUpdateCategoryEnabledCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleGetWallpaperCategoriesCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleSaveComponentConfigCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleGetAllComponentConfigsCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleRefreshAppListCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleGetMusicRhythmSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleSaveMusicRhythmSettingCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result === 'true');
};
window.handleGetRandomWallpaperBase64Callback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleGetRandomWallpaperCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleGetAppListCallback = function (callbackId, result) {
    AsyncCallbackManager.execute(callbackId, result);
};
window.handleWallpaperUpdateNotification = function () {
    setWallpaperBackground();
};

window.handleGetEnabledCategoriesCallback = function (callbackId, enabledCategoriesJson) {
    try {
        const enabledCategories = JSON.parse(enabledCategoriesJson);
        const checkboxes = document.querySelectorAll('.category-checkbox');
        checkboxes.forEach(checkbox => {
            const categoryId = checkbox.getAttribute('data-category-id');
            checkbox.checked = enabledCategories.includes(categoryId);
        });
    } catch (e) {
        console.error('Ошибка при загрузке активных категорий:', e);
    }
};

function initComponentVisibility() {
    if (typeof Android !== 'undefined' && Android.getAllComponentConfigs) {
        try {
            const configsJson = Android.getAllComponentConfigs();
            const configs = JSON.parse(configsJson);

            updateComponentVisibility('music_component', configs.music_component === true);
            updateComponentVisibility('map_component', configs.map_component === true);
            updateComponentVisibility('app_component', configs.app_component === true);
            updateComponentVisibility('tire_pressure_component', configs.tire_pressure_component === true);
            updateComponentVisibility('weather_component', configs.weather_component === true);
        } catch (e) {
            console.error('Ошибка при инициализации видимости виджетов:', e);
        }
    }
}

let componentConfigListenersAdded = false;

function loadComponentConfigs() {
    if (typeof Android !== 'undefined' && Android.getAllComponentConfigs) {
        try {
            const configsJson = Android.getAllComponentConfigs();
            const configs = JSON.parse(configsJson);

            document.getElementById('musicComponentCheckbox').checked = configs.music_component === true;
            document.getElementById('mapComponentCheckbox').checked = configs.map_component === true;
            document.getElementById('appComponentCheckbox').checked = configs.app_component === true;
            document.getElementById('tirePressureComponentCheckbox').checked = configs.tire_pressure_component === true;
            document.getElementById('weatherComponentCheckbox').checked = configs.weather_component === true;

            if (!componentConfigListenersAdded) {
                addComponentConfigEventListeners();
                componentConfigListenersAdded = true;
            }
        } catch (e) {
            console.error('Ошибка при загрузке настроек виджетов:', e);
        }
    }
}

function addComponentConfigEventListeners() {
    document.getElementById('musicComponentCheckbox').addEventListener('change', function () {
        if (typeof Android !== 'undefined' && Android.saveComponentConfig) {
            const result = Android.saveComponentConfig('music_component', this.checked);
            if (result) {
                showToast('Настройки виджета музыки сохранены');
                updateComponentVisibility('music_component', this.checked);
            } else {
                showToast('Не удалось сохранить настройки виджета музыки');
            }
        }
    });

    document.getElementById('mapComponentCheckbox').addEventListener('change', function () {
        if (typeof Android !== 'undefined' && Android.saveComponentConfig) {
            const result = Android.saveComponentConfig('map_component', this.checked);
            if (result) {
                showToast('Настройки виджета карты сохранены');
                updateComponentVisibility('map_component', this.checked);
            } else {
                showToast('Не удалось сохранить настройки виджета карты');
            }
        }
    });

    document.getElementById('appComponentCheckbox').addEventListener('change', function () {
        if (typeof Android !== 'undefined' && Android.saveComponentConfig) {
            const result = Android.saveComponentConfig('app_component', this.checked);
            if (result) {
                showToast('Настройки виджета приложений сохранены');
                updateComponentVisibility('app_component', this.checked);
            } else {
                showToast('Не удалось сохранить настройки виджета приложений');
            }
        }
    });

    document.getElementById('tirePressureComponentCheckbox').addEventListener('change', function () {
        if (typeof Android !== 'undefined' && Android.saveComponentConfig) {
            const result = Android.saveComponentConfig('tire_pressure_component', this.checked);
            if (result) {
                showToast('Настройки виджета давления в шинах сохранены');
                updateComponentVisibility('tire_pressure_component', this.checked);
            } else {
                showToast('Не удалось сохранить настройки виджета давления в шинах');
            }
        }
    });

    document.getElementById('weatherComponentCheckbox').addEventListener('change', function () {
        if (typeof Android !== 'undefined' && Android.saveComponentConfig) {
            const result = Android.saveComponentConfig('weather_component', this.checked);
            if (result) {
                showToast('Настройки виджета погоды сохранены');
                updateComponentVisibility('weather_component', this.checked);
            } else {
                showToast('Не удалось сохранить настройки виджета погоды');
            }
        }
    });
}

function updateComponentVisibility(componentName, isVisible) {
    let selector = '';
    let element = null;

    switch (componentName) {
        case 'music_component':
            selector = '.widget-group:nth-child(2)';
            break;
        case 'map_component':
            selector = '.widget-group:nth-child(1)';
            break;
        case 'app_component':
            selector = '.widget-group:nth-child(3)';
            break;
        case 'tire_pressure_component':
            selector = '.widget-group:nth-child(4)';
            break;
        case 'weather_component':
            selector = '.widget-group:nth-child(5)';
            break;
    }

    if (selector) {
        element = document.querySelector(selector);
    }
    if (element) {
        if (selector.includes('.widget-group')) {
            element.style.display = isVisible ? 'inline-flex' : 'none';
        } else {
            element.style.display = isVisible ? 'block' : 'none';
        }
    }
}

function generateAppData() {
    return {
        'C': [
            { name: 'Chrome', packageName: 'com.android.chrome', icon: 'images/ic_launcher.png' }
        ],
        'F': [
            { name: 'Firefox', packageName: 'org.mozilla.firefox', icon: 'images/ic_launcher.png' }
        ],
        'M': [
            { name: 'Murglar', packageName: 'com.badmanners.murglar2', icon: 'images/ic_launcher.png' }
        ],
        'Я': [
            { name: 'Яндекс Навигатор', packageName: 'ru.yandex.yandexnavi', icon: 'images/ic_launcher.png' },
            { name: 'Яндекс Музыка', packageName: 'ru.yandex.music', icon: 'images/ic_launcher.png' }
        ]
    };
}

function initAlphabetNav() {
    const alphabetList = document.getElementById('alphabetList');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    alphabetList.innerHTML = '';

    for (let i = 0; i < alphabet.length; i++) {
        const letter = alphabet[i];
        const li = document.createElement('li');
        li.textContent = letter;
        li.setAttribute('data-letter', letter);
        li.addEventListener('click', function () {
            const section = document.getElementById(`section-${letter}`);
            if (section) {
                section.scrollIntoView({ behavior: 'smooth' });
            }
        });
        alphabetList.appendChild(li);
    }
}

function initAlphabetNavFromData(appsData) {
    const alphabetList = document.getElementById('alphabetList');
    alphabetList.innerHTML = '';

    const fragment = document.createDocumentFragment();

    for (const letter in appsData) {
        if (appsData.hasOwnProperty(letter) && appsData[letter].length > 0) {
            const li = document.createElement('li');
            li.textContent = letter;
            li.setAttribute('data-letter', letter);
            li.addEventListener('click', function () {
                const section = document.getElementById(`section-${letter}`);
                if (section) {
                    section.scrollIntoView({ behavior: 'smooth' });
                }
            });
            fragment.appendChild(li);
        }
    }

    alphabetList.appendChild(fragment);
}

function renderAppsList(appsData) {
    const appsList = document.getElementById('appsList');
    appsList.innerHTML = '';

    const fragment = document.createDocumentFragment();

    for (const letter in appsData) {
        if (appsData.hasOwnProperty(letter) && appsData[letter].length > 0) {
            const section = document.createElement('div');
            section.className = 'app-section';
            section.id = `section-${letter}`;

            const title = document.createElement('h3');
            title.className = 'app-section-title';
            title.textContent = letter;
            section.appendChild(title);

            const grid = document.createElement('div');
            grid.className = 'app-grid';

            appsData[letter].forEach(app => {
                const appItem = document.createElement('div');
                appItem.className = 'app-item';
                appItem.setAttribute('data-package', app.packageName);
                appItem.innerHTML = `
                    <div class="app-icon" style="background-image: url('${app.icon}');"></div>
                    <div class="app-name">${app.name}</div>
                `;

                appItem.addEventListener('click', function () {
                    if (typeof Android !== 'undefined' && Android.launchApp) {
                        Android.launchApp(app.packageName);
                    } else {
                        alert(`Запуск приложения: ${app.name}\nПакет: ${app.packageName}`);
                    }
                });

                let pressTimer;
                appItem.addEventListener('touchstart', function (e) {
                    pressTimer = setTimeout(() => {
                        showAddToQuickAppsDialog(app);
                    }, 1000);
                });

                appItem.addEventListener('touchend', function () {
                    clearTimeout(pressTimer);
                });

                appItem.addEventListener('touchmove', function () {
                    clearTimeout(pressTimer);
                });

                appItem.addEventListener('contextmenu', function (e) {
                    e.preventDefault();
                    showAddToQuickAppsDialog(app);
                });

                grid.appendChild(appItem);
            });

            section.appendChild(grid);
            fragment.appendChild(section);
        }
    }

    appsList.appendChild(fragment);
}

function initAppsModal() {
    const appsBtn = document.getElementById('appsBtn');
    const closeApps = document.getElementById('closeApps');
    const appsModal = document.getElementById('appsModal');
    const appSearch = document.getElementById('appSearch');
    const appsLoading = document.getElementById('appsLoading');
    const appsList = document.getElementById('appsList');

    let cachedAppsData = null;
    let lastAppListLoadTime = 0;
    const APP_LIST_CACHE_DURATION = 5 * 60 * 1000;

    function setAppListCache(appListJson) {
        try {
            if (appListJson && appListJson !== "") {
                cachedAppsData = JSON.parse(appListJson);
                lastAppListLoadTime = Date.now();
            }
        } catch (e) {
            console.error('Ошибка разбора предзагруженного списка приложений:', e);
        }
    }

    window.setAppListCache = setAppListCache;

    appsBtn.addEventListener('click', function () {
        if (appsModal.style.display === 'block') {
            hideAppsModal();
        } else {
            showAppsModal();
            appsList.style.display = 'none';
            appsLoading.style.display = 'block';

            setTimeout(() => {
                loadAppList();
            }, 1);
        }
    });

    closeApps.addEventListener('click', function () {
        hideAppsModal();
    });

    window.addEventListener('click', function (event) {
        if (event.target === appsModal) {
            hideAppsModal();
        }
    });

    appSearch.addEventListener('input', function () {
        const searchTerm = this.value.toLowerCase();
        const appItems = document.querySelectorAll('.app-item');

        appItems.forEach(item => {
            const appName = item.querySelector('.app-name').textContent.toLowerCase();
            if (appName.includes(searchTerm)) {
                item.style.display = 'flex';
            } else {
                item.style.display = 'none';
            }
        });
    });

    function loadAppList() {
        const now = Date.now();

        if (cachedAppsData && (now - lastAppListLoadTime) < APP_LIST_CACHE_DURATION) {
            initAlphabetNavFromData(cachedAppsData);
            renderAppsList(cachedAppsData);
            loadQuickApps();
            appsLoading.style.display = 'none';
            appsList.style.display = 'block';
            return;
        }

        if (typeof Android !== 'undefined' && Android.getAppListAsync) {
            const callbackId = AsyncCallbackManager.register(function (appListJson) {
                try {
                    const appsData = JSON.parse(appListJson);
                    cachedAppsData = appsData;
                    lastAppListLoadTime = now;

                    initAlphabetNavFromData(appsData);
                    renderAppsList(appsData);
                } catch (e) {
                    console.error('Ошибка при получении списка приложений:', e);
                    const appsData = generateAppData();
                    cachedAppsData = appsData;
                    lastAppListLoadTime = now;

                    initAlphabetNav();
                    renderAppsList(appsData);
                }

                loadQuickApps();
                appsLoading.style.display = 'none';
                appsList.style.display = 'block';
            });
            Android.getAppListAsync(callbackId);
        } else {
            const appsData = generateAppData();
            initAlphabetNav();
            renderAppsList(appsData);
            loadQuickApps();
            appsLoading.style.display = 'none';
            appsList.style.display = 'block';
        }
    }
}

function showAppsModal() {
    hideSettingsModal();
    document.getElementById('appsModal').style.display = 'block';
    resetAutoCloseTimer();

    const appsModal = document.getElementById('appsModal');
    const interactiveElements = appsModal.querySelectorAll('button, .app-item, #alphabetList li, #closeApps');
    interactiveElements.forEach(element => {
        element.addEventListener('click', resetAutoCloseTimer);
    });

    appsModal.addEventListener('scroll', resetAutoCloseTimer);
}

function hideAppsModal() {
    document.getElementById('appsModal').style.display = 'none';
    clearAutoCloseTimer();
}

let currentDialog = null;
let autoCloseTimer = null;

function resetAutoCloseTimer() {
    if (autoCloseTimer) {
        clearTimeout(autoCloseTimer);
    }

    autoCloseTimer = setTimeout(() => {
        const appsModal = document.getElementById('appsModal');
        const settingsModal = document.getElementById('settingsModal');

        if (appsModal && appsModal.style.display === 'block') {
            hideAppsModal();
        } else if (settingsModal && settingsModal.style.display === 'block') {
            hideSettingsModal();
        }
        showToast('Нет действий — закрываю');
    }, 30000);
}

function clearAutoCloseTimer() {
    if (autoCloseTimer) {
        clearTimeout(autoCloseTimer);
        autoCloseTimer = null;
    }
}

function showAddToQuickAppsDialog(app) {
    if (currentDialog) {
        return;
    }

    let isQuickApp = false;
    if (typeof Android !== 'undefined' && Android.isQuickApp) {
        isQuickApp = Android.isQuickApp(app.packageName);
    }

    if (isQuickApp) {
        showRemoveFromQuickAppsDialog(app);
        return;
    }

    const dialog = document.createElement('div');
    dialog.className = 'modal confirm-dialog';
    dialog.innerHTML = `
        <div class="modal-content confirm-dialog-content">
            <div class="confirm-dialog-header">
                <h2>Быстрый запуск</h2>
            </div>
            <div class="confirm-dialog-body">
                <div class="app-icon" style="background-image: url('${app.icon}');"></div>
                <p class="app-name">${app.name}</p>
                <p class="confirm-message">Добавить приложение на панель быстрого запуска?</p>
            </div>
            <div class="confirm-dialog-footer">
                <button id="cancelBtn" class="dialog-button cancel-button">Отмена</button>
                <button id="confirmBtn" class="dialog-button confirm-button">Добавить</button>
            </div>
        </div>
    `;

    document.body.appendChild(dialog);
    currentDialog = dialog;

    const confirmBtn = dialog.querySelector('#confirmBtn');
    const cancelBtn = dialog.querySelector('#cancelBtn');

    function closeDialogFunc() {
        if (!currentDialog) return;

        dialog.classList.add('closing');
        setTimeout(() => {
            if (dialog.parentNode) {
                dialog.parentNode.removeChild(dialog);
            }
            currentDialog = null;
        }, 300);
    }

    cancelBtn.addEventListener('click', closeDialogFunc);

    confirmBtn.addEventListener('click', function () {
        if (typeof Android !== 'undefined' && Android.addQuickApp) {
            Android.addQuickApp(app.name, app.packageName, app.icon);
            loadQuickApps();
        }
        closeDialogFunc();
    });

    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            closeDialogFunc();
        }
    });

    dialog.querySelector('.modal-content').addEventListener('click', function (event) {
        event.stopPropagation();
    });
}

function showRemoveFromQuickAppsDialog(app) {
    if (currentDialog) {
        return;
    }

    const dialog = document.createElement('div');
    dialog.className = 'modal confirm-dialog';
    dialog.innerHTML = `
        <div class="modal-content confirm-dialog-content">
            <div class="confirm-dialog-header">
                <h2>Удаление с панели</h2>
            </div>
            <div class="confirm-dialog-body">
                <div class="app-icon" style="background-image: url('${app.icon}');"></div>
                <p class="app-name">${app.name}</p>
                <p class="confirm-message">Убрать приложение с панели быстрого запуска?</p>
            </div>
            <div class="confirm-dialog-footer">
                <button id="cancelBtn" class="dialog-button cancel-button">Отмена</button>
                <button id="confirmBtn" class="dialog-button confirm-button">Удалить</button>
            </div>
        </div>
    `;

    document.body.appendChild(dialog);
    currentDialog = dialog;

    const confirmBtn = dialog.querySelector('#confirmBtn');
    const cancelBtn = dialog.querySelector('#cancelBtn');

    function closeDialogFunc() {
        if (!currentDialog) return;

        dialog.classList.add('closing');
        setTimeout(() => {
            if (dialog.parentNode) {
                dialog.parentNode.removeChild(dialog);
            }
            currentDialog = null;
        }, 300);
    }

    cancelBtn.addEventListener('click', closeDialogFunc);

    confirmBtn.addEventListener('click', function () {
        if (typeof Android !== 'undefined' && Android.removeQuickApp) {
            Android.removeQuickApp(app.packageName);
            loadQuickApps();
        }
        closeDialogFunc();
    });

    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            closeDialogFunc();
        }
    });

    dialog.querySelector('.modal-content').addEventListener('click', function (event) {
        event.stopPropagation();
    });
}

function loadQuickApps() {
    const quickAppsContainer = document.getElementById('quickAppsContainer');
    const quickAppsWidget = document.querySelector('.quick-apps-widget');

    quickAppsContainer.innerHTML = '';

    if (typeof Android !== 'undefined' && Android.getQuickAppList) {
        try {
            const quickAppsJson = Android.getQuickAppList();
            const quickApps = JSON.parse(quickAppsJson);

            if (quickApps.length === 0) {
                if (quickAppsWidget) {
                    quickAppsWidget.style.display = 'none';
                }
                return;
            }

            if (quickAppsWidget) {
                quickAppsWidget.style.display = 'flex';
            }

            quickApps.forEach(app => {
                const appItem = document.createElement('div');
                appItem.className = 'quick-app-item';
                appItem.setAttribute('data-package', app.packageName);
                appItem.innerHTML = `
                    <div class="quick-app-icon" style="background-image: url('${app.icon}');"></div>
                    <div class="quick-app-name">${app.name}</div>
                `;

                appItem.addEventListener('click', function () {
                    if (typeof Android !== 'undefined' && Android.launchApp) {
                        Android.launchApp(app.packageName);
                    }
                });

                let pressTimer;
                appItem.addEventListener('touchstart', function (e) {
                    pressTimer = setTimeout(() => {
                        showRemoveFromQuickAppsDialog(app);
                    }, 1000);
                });

                appItem.addEventListener('touchend', function () {
                    clearTimeout(pressTimer);
                });

                appItem.addEventListener('touchmove', function () {
                    clearTimeout(pressTimer);
                });

                appItem.addEventListener('contextmenu', function (e) {
                    e.preventDefault();
                    showRemoveFromQuickAppsDialog(app);
                });

                quickAppsContainer.appendChild(appItem);
            });
        } catch (e) {
            console.error('Ошибка при загрузке списка быстрого запуска:', e);
            if (quickAppsWidget) {
                quickAppsWidget.style.display = 'none';
            }
        }
    } else {
        if (quickAppsWidget) {
            quickAppsWidget.style.display = 'none';
        }
    }
}

function addTouchSwipeListener() {
    console.log('Обработка свайпов обоев передана WallpaperSwipeManager');
}

let isConfigurableButtonsInitialized = false;

function initConfigurableButtons() {
    if (isConfigurableButtonsInitialized) {
        return;
    }

    isConfigurableButtonsInitialized = true;
    const configurableButtons = document.querySelectorAll('[data-configurable="true"]');

    configurableButtons.forEach(button => {
        const buttonId = button.id;

        let pressTimer;
        button.addEventListener('touchstart', function (e) {
            pressTimer = setTimeout(() => {
                showMapAppSelectionDialog(buttonId);
            }, 1000);
        });

        button.addEventListener('touchend', function () {
            clearTimeout(pressTimer);
        });

        button.addEventListener('touchmove', function () {
            clearTimeout(pressTimer);
        });

        button.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            showMapAppSelectionDialog(buttonId);
        });

        button.addEventListener('click', function () {
            if (buttonId === 'goHomeBtn') {
                if (typeof Android !== 'undefined' && Android.navigateToHome) {
                    Android.navigateToHome();
                }
                return;
            }

            if (buttonId === 'goCompanyBtn') {
                if (typeof Android !== 'undefined' && Android.navigateToCompany) {
                    Android.navigateToCompany();
                }
                return;
            }

            if (typeof Android !== 'undefined' && Android.getConfigApp) {
                try {
                    const appInfoJson = Android.getConfigApp(buttonId);
                    if (appInfoJson && appInfoJson !== "{}") {
                        const appInfo = JSON.parse(appInfoJson);
                        if (appInfo.package_name) {
                            Android.launchApp(appInfo.package_name);
                        } else {
                            showMapAppSelectionDialog(buttonId);
                        }
                    } else {
                        showMapAppSelectionDialog(buttonId);
                    }
                } catch (e) {
                    showMapAppSelectionDialog(buttonId);
                }
            } else {
                showMapAppSelectionDialog(buttonId);
            }
        });
    });

    const mapIcon = document.querySelector('.map-icon');
    if (mapIcon) {
        mapIcon.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.launchApp) {
                try {
                    Android.launchApp("ru.yandex.yandexnavi");
                } catch (e) {
                    console.error('Ошибка запуска Яндекс Навигатора:', e);
                    if (typeof Android !== 'undefined' && Android.showToast) {
                        Android.showToast("Не удалось запустить Яндекс Навигатор");
                    }
                }
            } else {
                alert("Эта функция доступна только на устройствах Android");
            }
        });
    }

    const bydBtn = document.getElementById('bydBtn');
    if (bydBtn) {
        bydBtn.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.launchBydHome) {
                try {
                    Android.launchBydHome();
                } catch (e) {
                }
            }
        });
    }

    const tasksBtn = document.getElementById('tasksBtn');
    if (tasksBtn) {
        tasksBtn.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.openRecentTasks) {
                try {
                    Android.openRecentTasks();
                } catch (e) {
                    console.error('Ошибка открытия недавних приложений:', e);
                }
            } else if (typeof Android !== 'undefined' && Android.openRecents) {
                try {
                    Android.openRecents();
                } catch (e) {
                    console.error('Ошибка открытия недавних приложений:', e);
                }
            } else {
                alert('Многозадачность недоступна');
            }
        });
    }

    const acControls = document.querySelector('.center-controls');
    if (acControls) {
        acControls.addEventListener('click', function (e) {
            const target = e.target;

            if (target.id === 'acControl' || target.closest('#acControl')) {
                toggleAirConditioning();
                return;
            }
            if (target.id === 'acMinus' || target.closest('#acMinus')) {
                decreaseTemperature();
                return;
            }
            if (target.id === 'acPlus' || target.closest('#acPlus')) {
                increaseTemperature();
                return;
            }
            if (target.id === 'acArrow1' || target.closest('#acArrow1')) {
                decreaseWindLevel();
                return;
            }
            if (target.id === 'acArrow2' || target.closest('#acArrow2')) {
                increaseWindLevel();
                return;
            }
            if (target.id === 'acWindMinus' || target.closest('#acWindMinus')) {
                decreaseTemperature();
                return;
            }
            if (target.id === 'acWindPlus' || target.closest('#acWindPlus')) {
                increaseTemperature();
                return;
            }
            if (target.id === 'acHcs' || target.closest('#acHcs')) {
                toggleDefrost();
                return;
            }

            if (target.classList.contains('ac-control') ||
                target.classList.contains('ac-hcs') ||
                target.classList.contains('wind-display') ||
                target.closest('.ac-control') ||
                target.closest('.ac-hcs') ||
                target.closest('.wind-display')) {
                if (typeof Android !== 'undefined' && Android.launchBydAir) {
                    try {
                        Android.launchBydAir();
                    } catch (e) {
                    }
                }
            }
        });
    }
}

function getButtonDisplayName(buttonId) {
    switch (buttonId) {
        case 'goHomeBtn':
            return 'Кнопка «Домой»';
        case 'goCompanyBtn':
            return 'Кнопка «Работа»';
        default:
            return buttonId;
    }
}

function decreaseWindLevel() {
    if (typeof Android !== 'undefined' && Android.adjustWindLevel) {
        try {
            Android.adjustWindLevel(-1);
        } catch (e) {
            console.error('Ошибка уменьшения скорости обдува:', e);
        }
    }

    const currentLevel = getCurrentWindLevel();
    const newLevel = Math.max(0, currentLevel - 1);
    setWindLevel(newLevel);
}

function increaseWindLevel() {
    if (typeof Android !== 'undefined' && Android.adjustWindLevel) {
        try {
            Android.adjustWindLevel(1);
        } catch (e) {
            console.error('Ошибка увеличения скорости обдува:', e);
        }
    }

    const currentLevel = getCurrentWindLevel();
    const newLevel = Math.min(7, currentLevel + 1);
    setWindLevel(newLevel);
}

function setWindLevel(level) {
    const windLevelElement = document.querySelector('.wind-level');
    if (windLevelElement && level >= 0 && level <= 7) {
        windLevelElement.style.backgroundImage = `url('images/wind_level_0${level}.png')`;
    }
}

function getCurrentWindLevel() {
    const windLevelElement = document.querySelector('.wind-level');
    if (windLevelElement) {
        const backgroundImage = windLevelElement.style.backgroundImage;
        const match = backgroundImage.match(/wind_level_(\d+)\.png/);
        if (match) {
            return parseInt(match[1]);
        }
    }
    return 6;
}

function decreaseTemperature() {
    if (typeof Android !== 'undefined' && Android.adjustTemperature) {
        try {
            Android.adjustTemperature(-1);
        } catch (e) {
            console.error('Ошибка уменьшения температуры:', e);
        }
    }

    const airTextElements = document.querySelectorAll('.air-text');
    airTextElements.forEach(element => {
        const currentTempStr = element.textContent.replace("°", "");
        try {
            const currentTemp = parseInt(currentTempStr);
            if (!isNaN(currentTemp)) {
                const newTemp = currentTemp - 1;
                element.textContent = newTemp + "°";
            }
        } catch (e) {
        }
    });
}

function increaseTemperature() {
    if (typeof Android !== 'undefined' && Android.adjustTemperature) {
        try {
            Android.adjustTemperature(1);
        } catch (e) {
            console.error('Ошибка увеличения температуры:', e);
        }
    }

    const airTextElements = document.querySelectorAll('.air-text');
    airTextElements.forEach(element => {
        const currentTempStr = element.textContent.replace("°", "");
        try {
            const currentTemp = parseInt(currentTempStr);
            if (!isNaN(currentTemp)) {
                const newTemp = currentTemp + 1;
                element.textContent = newTemp + "°";
            }
        } catch (e) {
        }
    });
}

function toggleAirConditioning() {
    if (typeof Android !== 'undefined' && Android.toggleAirConditioning) {
        try {
            Android.toggleAirConditioning();
        } catch (e) {
            console.error('Ошибка переключения климат-контроля:', e);
        }
    }

    const acControl = document.getElementById('acControl');
    if (acControl) {
        const currentImage = acControl.style.backgroundImage;

        if (currentImage.includes('nav_air.png')) {
            acControl.style.backgroundImage = "url('images/nav_air_close.png')";
            acControl.classList.remove('rotate-animation');
        } else {
            acControl.style.backgroundImage = "url('images/nav_air.png')";
            acControl.classList.add('rotate-animation');
        }
    }
}

function toggleDefrost() {
    if (typeof Android !== 'undefined' && Android.toggleDefrost) {
        try {
            Android.toggleDefrost();
        } catch (e) {
            console.error('Ошибка переключения обогрева лобового стекла:', e);
        }
    }
}

window.initializeAcStatus = function (acData) {
    try {
        const acControl = document.getElementById('acControl');
        if (acControl) {
            if (acData.acOn) {
                acControl.style.backgroundImage = "url('images/nav_air.png')";
                acControl.classList.add('rotate-animation');
            } else {
                acControl.style.backgroundImage = "url('images/nav_air_close.png')";
                acControl.classList.remove('rotate-animation');
            }
        }

        const airTextElements = document.querySelectorAll('.air-text');
        airTextElements.forEach(element => {
            element.textContent = acData.temperature + "°";
        });

        const windLevelElement = document.querySelector('.wind-level');
        if (windLevelElement && acData.windLevel >= 0 && acData.windLevel <= 7) {
            windLevelElement.style.backgroundImage = `url('images/wind_level_0${acData.windLevel}.png')`;
        }

        const acHcs = document.getElementById('acHcs');
        if (acHcs) {
            acHcs.style.opacity = acData.defrostOn ? '1' : '0.5';
        }
    } catch (e) {
        console.error('Ошибка инициализации состояния климат-контроля:', e);
    }
};

function checkWifiStatus() {
    const wifiIcon = document.getElementById('wifiIcon');

    if (typeof Android !== 'undefined' && Android.isWifiConnected) {
        try {
            const isConnected = Android.isWifiConnected();
            if (isConnected) {
                wifiIcon.style.display = 'block';
                wifiIcon.classList.add('connected');
            } else {
                wifiIcon.style.display = 'none';
                wifiIcon.classList.remove('connected');
            }
        } catch (error) {
            wifiIcon.style.display = 'none';
            wifiIcon.classList.remove('connected');
        }
    } else {
        wifiIcon.style.display = 'none';
        wifiIcon.classList.remove('connected');
    }
}

function checkBluetoothStatus() {
    const bluetoothIcon = document.getElementById('bluetoothIcon');

    if (typeof Android !== 'undefined' && Android.isBluetoothConnected) {
        try {
            const isConnected = Android.isBluetoothConnected();
            if (isConnected) {
                bluetoothIcon.style.display = 'block';
                bluetoothIcon.classList.add('connected');
            } else {
                bluetoothIcon.style.display = 'none';
                bluetoothIcon.classList.remove('connected');
            }
        } catch (error) {
            bluetoothIcon.style.display = 'none';
            bluetoothIcon.classList.remove('connected');
        }
    } else {
        bluetoothIcon.style.display = 'none';
        bluetoothIcon.classList.remove('connected');
    }
}

function updateNetworkAndBluetoothStatus() {
    checkWifiStatus();
    checkBluetoothStatus();
}

function initHorizontalScroll() {
    const horizontalScroll = document.querySelector('.horizontal-scroll');

    if (horizontalScroll) {
        horizontalScroll.style.overflowX = 'auto';

        let startX = 0;
        let scrollLeft = 0;

        horizontalScroll.addEventListener('touchstart', (e) => {
            startX = e.touches[0].pageX - horizontalScroll.offsetLeft;
            scrollLeft = horizontalScroll.scrollLeft;
        });

        horizontalScroll.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const x = e.touches[0].pageX - horizontalScroll.offsetLeft;
            const walk = (x - startX) * 2;
            horizontalScroll.scrollLeft = scrollLeft - walk;
        });

        let isDown = false;

        horizontalScroll.addEventListener('mousedown', (e) => {
            isDown = true;
            startX = e.pageX - horizontalScroll.offsetLeft;
            scrollLeft = horizontalScroll.scrollLeft;
        });

        horizontalScroll.addEventListener('mouseleave', () => {
            isDown = false;
        });

        horizontalScroll.addEventListener('mouseup', () => {
            isDown = false;
        });

        horizontalScroll.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - horizontalScroll.offsetLeft;
            const walk = (x - startX) * 2;
            horizontalScroll.scrollLeft = scrollLeft - walk;
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const backgroundElement = document.querySelector('.background-image');
    if (backgroundElement) {
        backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
    }

    registerTimeUpdateListener();
    addClickEffect();
    initSettingsModal();
    initAppsModal();
    loadQuickApps();
    initConfigurableButtons();
    addTouchSwipeListener();
    initHorizontalScroll();

    const wifiIcon = document.getElementById('wifiIcon');
    const bluetoothIcon = document.getElementById('bluetoothIcon');
    if (wifiIcon) wifiIcon.style.display = 'none';
    if (bluetoothIcon) bluetoothIcon.style.display = 'none';

    updateNetworkAndBluetoothStatus();
    setInterval(updateNetworkAndBluetoothStatus, 5000);

    initWallpaperDoubleClick();
    initComponentVisibility();
    initCustomAudioPlayer();
    initMusicControls();

    const vinylContainer = document.querySelector('.vinyl-record-container');
    if (vinylContainer) {
        vinylContainer.addEventListener('click', function () {
            if (typeof Android !== 'undefined' && Android.launchMusicPlayer) {
                Android.launchMusicPlayer();
            }
        });
    }

    if (typeof updateWeatherInfo === 'function') {
        updateWeatherInfo();
    }

    updateMusicPlayPauseIcon();
    setInterval(updateMusicPlayPauseIcon, 1000);

    updateMusicProgress();
    setInterval(updateMusicProgress, 1000);

    addTimeDisplayClickEvent();
});

function initWallpaperDoubleClick() {
    const backgroundContainer = document.querySelector('.background-container');
    let lastClickTime = 0;
    let isWallpaperLocked = false;
    let longPressTimer = null;

    if (backgroundContainer) {
        backgroundContainer.addEventListener('click', function () {
            const currentTime = new Date().getTime();
            const timeSinceLastClick = currentTime - lastClickTime;

            if (timeSinceLastClick < 300 && timeSinceLastClick > 0) {
                isWallpaperLocked = !isWallpaperLocked;

                if (isWallpaperLocked) {
                    if (typeof Android !== 'undefined' && Android.pauseWallpaperCarousel) {
                        Android.pauseWallpaperCarousel();
                        showToast('Обои зафиксированы');
                    }
                } else {
                    if (typeof Android !== 'undefined' && Android.resumeWallpaperCarousel) {
                        Android.resumeWallpaperCarousel();
                        showToast('Обои разблокированы, смена возобновлена');
                    }
                }
                lastClickTime = 0;
            } else {
                lastClickTime = currentTime;
            }
        });

        backgroundContainer.addEventListener('mousedown', function () {
            longPressTimer = setTimeout(function () {
                handleWallpaperLongPress();
            }, 800);
        });

        backgroundContainer.addEventListener('mouseup', function () {
            clearTimeout(longPressTimer);
        });

        backgroundContainer.addEventListener('mouseleave', function () {
            clearTimeout(longPressTimer);
        });

        backgroundContainer.addEventListener('touchstart', function () {
            longPressTimer = setTimeout(function () {
                handleWallpaperLongPress();
            }, 800);
        });

        backgroundContainer.addEventListener('touchend', function () {
            clearTimeout(longPressTimer);
        });

        backgroundContainer.addEventListener('touchcancel', function () {
            clearTimeout(longPressTimer);
        });
    }
}

function handleWallpaperLongPress() {
    try {
        if (typeof Android !== 'undefined' && Android.deleteCurrentWallpaper) {
            const result = Android.deleteCurrentWallpaper();
            if (result) {
                showToast('Обои удалены');
                if (typeof Android !== 'undefined' && Android.getRandomWallpaperBase64Async) {
                    const callbackId = AsyncCallbackManager.register(function (wallpaperBase64) {
                        if (wallpaperBase64 && wallpaperBase64 !== "") {
                            const backgroundElement = document.querySelector('.background-image');
                            if (backgroundElement) {
                                backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
                                backgroundElement.style.opacity = '0';
                                setTimeout(() => {
                                    backgroundElement.style.backgroundImage = `url('data:image/jpeg;base64,${wallpaperBase64}')`;
                                    backgroundElement.style.opacity = '1';
                                }, 150);
                            }
                        }
                    });
                    Android.getRandomWallpaperBase64Async(callbackId);
                }
            } else {
                showToast('Не удалось удалить обои или текущие обои нельзя удалить');
            }
        }
    } catch (error) {
        console.error('Ошибка при удержании обоев:', error);
        showToast('Ошибка операции');
    }
}

function addTimeDisplayClickEvent() {
    const timeDisplay = document.getElementById('timeDisplay');
    if (timeDisplay) {
        timeDisplay.addEventListener('click', function () {
            toggleWallpaperCarousel();
        });
    }

    const topLeftTime = document.querySelector('.top-left-time');
    if (topLeftTime) {
        topLeftTime.addEventListener('click', function () {
            toggleWallpaperCarousel();
        });
    }
}

function toggleWallpaperCarousel() {
    try {
        if (typeof Android !== 'undefined' && Android.getWallpaperSettings) {
            const settingsJson = Android.getWallpaperSettings();
            const settings = JSON.parse(settingsJson);
            const newCarouselState = !settings.wallpaper_carousel;

            if (Android.saveWallpaperCarouselSetting) {
                const result = Android.saveWallpaperCarouselSetting(newCarouselState);
                if (result) {
                    if (newCarouselState) {
                        showToast('Смена обоев включена');
                    } else {
                        restoreDefaultWallpaper();
                        showToast('Возвращены обои по умолчанию, смена обоев отключена');
                    }
                } else {
                    showToast('Не удалось сохранить настройки');
                }
            }
        }
    } catch (error) {
        console.error('Ошибка переключения смены обоев:', error);
        showToast('Ошибка операции');
    }
}

function restoreDefaultWallpaper() {
    const backgroundElement = document.querySelector('.background-image');
    if (backgroundElement) {
        backgroundElement.style.transition = 'opacity 0.3s ease-in-out';
        backgroundElement.style.opacity = '0';

        setTimeout(() => {
            backgroundElement.style.backgroundImage = "url('images/default_bg_1.jpg')";
            backgroundElement.style.opacity = '1';
        }, 150);
    }
}

function updateMusicProgress() {
    try {
        if (typeof Android !== 'undefined' && Android.getMusicProgressInfo) {
            const progressInfoJson = Android.getMusicProgressInfo();
            const progressInfo = JSON.parse(progressInfoJson);

            const progressBarFill = document.querySelector('.music-progress-filled') || document.querySelector('.progress-fill');
            const currentTimeElement = document.querySelector('.music-current-time') || document.querySelector('.current-time');
            const totalTimeElement = document.querySelector('.music-total-time');

            const progressPercent = progressInfo.duration > 0
                ? (progressInfo.currentPosition / progressInfo.duration) * 100
                : 0;

            if (progressBarFill) {
                progressBarFill.style.width = progressPercent + '%';
            }

            const formatTime = (ms) => {
                if (!ms || ms <= 0) return '00:00';
                const totalSeconds = Math.floor(ms / 1000);
                const minutes = Math.floor(totalSeconds / 60);
                const seconds = totalSeconds % 60;
                return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
            };

            if (currentTimeElement) {
                currentTimeElement.textContent = formatTime(progressInfo.currentPosition);
            }

            if (totalTimeElement) {
                totalTimeElement.textContent = formatTime(progressInfo.duration);
            }
        }
    } catch (error) {
        console.error('Ошибка обновления прогресса воспроизведения:', error);
    }
}

function updateMusicPlayPauseIcon() {
    try {
        if (typeof Android !== 'undefined' && Android.isMusicPlaying) {
            const isPlaying = Android.isMusicPlaying();
            const playPauseBtn = document.getElementById('play-pause-btn');

            if (playPauseBtn) {
                const img = playPauseBtn.querySelector('img');
                if (img) {
                    img.src = isPlaying ? 'images/nav_music_pause1.png' : 'images/nav_music_play.png';
                    img.alt = isPlaying ? 'Пауза' : 'Играть';
                } else {
                    playPauseBtn.innerHTML = isPlaying
                        ? '<img src="images/nav_music_pause1.png" alt="Пауза">'
                        : '<img src="images/nav_music_play.png" alt="Играть">';
                }
            }
        }
    } catch (error) {
    }
}

function toggleProgressLoop(enableLoop) {
    const progressBar = document.querySelector('.music-progress-bar') || document.querySelector('.progress-bar');
    if (!progressBar) return;

    if (enableLoop) {
        progressBar.classList.add('looping');
    } else {
        progressBar.classList.remove('looping');
    }
}

function initMusicControls() {
}

function registerTimeUpdateListener() {
    window.updateTimeDisplay = function (timeData) {
        if (typeof timeData === 'object' && timeData !== null) {
            if (timeData.time) {
                const timeElements = document.querySelectorAll('.top-left-time .time-text, .layout-left .time-text');
                timeElements.forEach(element => {
                    if (element) element.textContent = timeData.time;
                });
            }

            if (timeData.date) {
                const dateElement = document.getElementById('dateDisplay');
                if (dateElement) dateElement.textContent = getRussianDateString(new Date());
            }

            if (timeData.lunarDate) {
                const lunarElement = document.getElementById('lunarDisplay');
                if (lunarElement) lunarElement.style.display = 'none';
            }
        } else if (arguments.length === 3) {
            const time = arguments[0];
            const date = arguments[1];
            const lunarDate = arguments[2];

            if (time) {
                const timeElements = document.querySelectorAll('.top-left-time .time-text, .layout-left .time-text');
                timeElements.forEach(element => {
                    if (element) element.textContent = time;
                });
            }

            if (date) {
                const dateElement = document.getElementById('dateDisplay');
                if (dateElement) dateElement.textContent = getRussianDateString(new Date());
            }

            if (lunarDate) {
                const lunarElement = document.getElementById('lunarDisplay');
                if (lunarElement) lunarElement.style.display = 'none';
            }
        }
    };

    window.updateMusicPlaybackState = function (isPlaying) {
    };
}