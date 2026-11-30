// Показать диалог выбора приложения-карты
function showMapAppSelectionDialog(buttonId) {
    // Создаём элемент диалога
    const dialog = document.createElement('div');
    dialog.className = 'modal';
    dialog.style.display = 'block';
    dialog.innerHTML = `
        <div class="modal-content" style="width: 300px; height: auto; margin: 15% auto;">
            <div class="modal-header" style="padding: 15px; background-color: rgba(30, 30, 30, 0.8);">
                <span class="close" id="closeDialog" style="float: right; font-size: 28px; font-weight: bold; cursor: pointer;">&times;</span>
                <h2 style="margin: 0; font-size: 18px;">Выбор приложения-карты</h2>
            </div>
            <div class="modal-body" style="padding: 20px; text-align: center;">
                <p style="margin: 10px 0; font-size: 14px; color: #aaa;">Выберите приложение-карту для настройки</p>
                <div id="appListContainer" style="max-height: 300px; overflow-y: auto; margin: 10px 0;">
                    <!-- Список приложений создаётся через JavaScript -->
                </div>
                <div style="margin-top: 20px;">
                    <button id="cancelBtn" class="setting-button" style="margin: 0 10px; background-color: #666;">Отмена</button>
                </div>
            </div>
        </div>
    `;

    // Добавляем на страницу
    document.body.appendChild(dialog);

    // Получаем элементы кнопок
    const closeDialog = dialog.querySelector('#closeDialog');
    const cancelBtn = dialog.querySelector('#cancelBtn');
    const appListContainer = dialog.querySelector('#appListContainer');

    // Функция закрытия диалога
    function closeDialogFunc() {
        document.body.removeChild(dialog);
    }

    // Привязываем события
    closeDialog.addEventListener('click', closeDialogFunc);
    cancelBtn.addEventListener('click', closeDialogFunc);

    // Закрытие по клику вне диалога
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            closeDialogFunc();
        }
    });

    // Загружаем список приложений-карт
    loadMapAppListForSelection(buttonId, appListContainer);
}

// Загрузка списка приложений-карт для выбора
function loadMapAppListForSelection(buttonId, container) {
    // Очищаем содержимое
    container.innerHTML = '<p>Загрузка...</p>';

    if (typeof Android !== 'undefined' && Android.getAppList) {
        try {
            // Получаем список приложений из нативного кода
            const appListJson = Android.getAppList();
            const appsData = JSON.parse(appListJson);

            // Формируем список приложений-карт
            generateMapAppListForSelection(buttonId, appsData, container);
        } catch (e) {
            container.innerHTML = '<p>Не удалось загрузить список приложений</p>';
        }
    } else {
        // Не Android: используем тестовые данные
        const mockAppsData = generateMapAppData();
        generateMapAppListForSelection(buttonId, mockAppsData, container);
    }
}

// Формирование списка приложений-карт для выбора
function generateMapAppListForSelection(buttonId, appsData, container) {
    // Очищаем содержимое
    container.innerHTML = '';

    // Создаём список приложений
    const appList = document.createElement('div');
    appList.style.display = 'grid';
    appList.style.gridTemplateColumns = 'repeat(3, 1fr)';
    appList.style.gap = '10px';
    appList.style.marginTop = '10px';

    // Ключевые слова, связанные с картами
    const mapKeywords = ['地图', '导航', '高德', '百度', '腾讯', '谷歌', 'Map', 'Navigation', 'Карты', 'Навигатор', 'Яндекс', 'Yandex', '2ГИС', '2GIS', 'Waze'];

    // Перебираем приложения, отбираем связанные с картами
    let mapApps = [];
    for (const letter in appsData) {
        if (appsData.hasOwnProperty(letter) && appsData[letter].length > 0) {
            appsData[letter].forEach(app => {
                // Проверяем, содержит ли название ключевые слова карт
                const appName = app.name.toLowerCase();
                const isMapApp = mapKeywords.some(keyword =>
                    appName.includes(keyword.toLowerCase())
                );

                if (isMapApp) {
                    mapApps.push(app);
                }
            });
        }
    }

    // Если приложений-карт нет, показываем первые 12
    if (mapApps.length === 0) {
        for (const letter in appsData) {
            if (appsData.hasOwnProperty(letter) && appsData[letter].length > 0 && mapApps.length < 12) {
                appsData[letter].forEach(app => {
                    if (mapApps.length < 12) {
                        mapApps.push(app);
                    }
                });
            }
        }
    }

    // Формируем список приложений
    mapApps.forEach(app => {
        const appItem = document.createElement('div');
        appItem.className = 'app-item';
        appItem.style.display = 'flex';
        appItem.style.flexDirection = 'column';
        appItem.style.alignItems = 'center';
        appItem.style.cursor = 'pointer';
        appItem.style.padding = '10px';
        appItem.style.borderRadius = '5px';
        appItem.style.transition = 'background-color 0.3s';

        appItem.innerHTML = `
            <div class="app-icon" style="background-image: url('${app.icon}'); width: 50px; height: 50px; background-size: contain; background-repeat: no-repeat; background-position: center; margin-bottom: 5px;"></div>
            <div class="app-name" style="font-size: 12px; text-align: center; word-break: break-word; max-width: 80px;">${app.name}</div>
        `;

        // Добавляем обработчик клика
        appItem.addEventListener('click', function () {
            // Выбор приложения-карты
            // Сохраняем выбранное приложение
            if (typeof Android !== 'undefined' && Android.saveConfigApp) {
                try {
                    Android.saveConfigApp(buttonId, app.name, app.packageName, app.icon);
                    // Настройка приложения-карты сохранена

                    // Закрываем диалог
                    const dialog = document.querySelector('.modal');
                    if (dialog) {
                        document.body.removeChild(dialog);
                    }

                    // Показываем сообщение об успехе
                    showSuccessMessage(`Настроено: ${getButtonDisplayName(buttonId)} → ${app.name}`);
                } catch (e) {
                    showErrorMessage('Не удалось сохранить приложение');
                }
            }
        });

        // Эффект при наведении
        appItem.addEventListener('mouseenter', function () {
            this.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
        });

        appItem.addEventListener('mouseleave', function () {
            this.style.backgroundColor = 'transparent';
        });

        appList.appendChild(appItem);
    });

    container.appendChild(appList);
}

// Тестовые данные приложений-карт
function generateMapAppData() {
    // Тестовые данные приложений-карт
    const mapApps = {
        'Я': [
            { name: 'Яндекс Навигатор', packageName: 'ru.yandex.yandexnavi', icon: 'images/ic_launcher.png' },
            { name: 'Яндекс Карты', packageName: 'ru.yandex.yandexmaps', icon: 'images/ic_launcher.png' }
        ],
        '2': [
            { name: '2ГИС', packageName: 'ru.dublgis.dgismobile', icon: 'images/ic_launcher.png' }
        ],
        'G': [
            { name: 'Google Карты', packageName: 'com.google.android.apps.maps', icon: 'images/ic_launcher.png' }
        ]
    };

    return mapApps;
}