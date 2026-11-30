// Патч: выдача разрешений в один клик
// Добавляет кнопку выдачи разрешений на вкладку «Система»

document.addEventListener('DOMContentLoaded', function() {
    // Ждём инициализации панели настроек
    setTimeout(function() {
        // Ищем вкладку «Система»
        const systemTab = document.getElementById('apps-tab');
        if (systemTab) {
            // Добавляем обработчик кнопки выдачи разрешений
            const oneClickPermissionBtn = document.getElementById('oneClickPermissionBtn');
            if (oneClickPermissionBtn && !oneClickPermissionBtn.dataset.listenerAdded) {
                oneClickPermissionBtn.addEventListener('click', function () {
                    console.log('Нажата кнопка выдачи разрешений');
                    
                    // Показываем подсказку
                    if (typeof showToast !== 'undefined') {
                        showToast('Выдаю необходимые разрешения...');
                    }
                    
                    // Используем существующий executeAdbCommand для выдачи разрешений
                    if (typeof Android !== 'undefined' && Android.executeAdbCommand) {
                        try {
                            console.log('Выполняю команды выдачи разрешений...');
                            
                            // Выдаём разрешение READ_LOGS
                            Android.executeAdbCommand('adb shell pm grant com.dipartner.desktop android.permission.READ_LOGS');
                            
                            // С небольшой задержкой выдаём разрешение DUMP
                            setTimeout(() => {
                                Android.executeAdbCommand('adb shell pm grant com.dipartner.desktop android.permission.DUMP');
                                
                                if (typeof showToast !== 'undefined') {
                                    showToast('Команды выдачи разрешений отправлены');
                                }
                                
                                console.log('Команды выдачи разрешений выполнены');
                            }, 500);
                            
                        } catch (e) {
                            console.error('Ошибка при выполнении команд выдачи разрешений:', e);
                            if (typeof showToast !== 'undefined') {
                                showToast('Не удалось выдать разрешения: ' + e.message);
                            }
                        }
                    } else {
                        // Если интерфейса нет, показываем сообщение
                        console.log('Выдача разрешений должна быть реализована в нативном коде');
                        alert('Выдача разрешений должна быть реализована в нативном коде');
                    }
                });
                
                // Помечаем, что обработчик добавлен
                oneClickPermissionBtn.dataset.listenerAdded = 'true';
                console.log('Обработчик кнопки выдачи разрешений добавлен');
            }
        }
    }, 2000); // Задержка 2 с, чтобы DOM загрузился полностью
});