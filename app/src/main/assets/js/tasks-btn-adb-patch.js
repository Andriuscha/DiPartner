// Патч: ADB-команда для кнопки многозадачности
// Добавляет поддержку ADB-команды для tasksBtn

document.addEventListener('DOMContentLoaded', function() {
    // Ждём, пока отработает штатный обработчик кнопки многозадачности, и добавляем свой
    setTimeout(function() {
        const tasksBtn = document.getElementById('tasksBtn');
        if (tasksBtn) {
            // Удаляем прежние обработчики событий (если есть)
            const newTasksBtn = tasksBtn.cloneNode(true);
            tasksBtn.parentNode.replaceChild(newTasksBtn, tasksBtn);
            
            // Добавляем новый обработчик
            newTasksBtn.addEventListener('click', function() {
                console.log('Нажата кнопка многозадачности');
                
                // Сначала пробуем ADB-команду
                if (typeof Android !== 'undefined' && Android.executeAdbCommand) {
                    try {
                        console.log('Пробуем открыть экран многозадачности через ADB-команду');
                        Android.executeAdbCommand('input keyevent 187');
                    } catch (e) {
                        console.error('Не удалось выполнить ADB-команду:', e);
                        // Возвращаемся к прежнему способу
                        if (typeof Android !== 'undefined' && Android.openRecents) {
                            Android.openRecents();
                        }
                    }
                } else if (typeof Android !== 'undefined' && Android.openRecentsViaAdb) {
                    // Если есть специальный ADB-метод
                    try {
                        Android.openRecentsViaAdb();
                    } catch (e) {
                        console.error('Не удалось выполнить ADB-метод:', e);
                        if (typeof Android !== 'undefined' && Android.openRecents) {
                            Android.openRecents();
                        }
                    }
                } else if (typeof Android !== 'undefined' && Android.openRecents) {
                    // Используем прежний способ
                    Android.openRecents();
                } else {
                    console.log('Нет доступного способа открыть многозадачность');
                }
            });
            
            console.log('Поддержка ADB-команды для кнопки многозадачности добавлена');
        }
    }, 1000);
});