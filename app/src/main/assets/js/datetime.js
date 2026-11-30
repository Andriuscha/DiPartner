// Обновление отображения времени
function updateTime() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    // Время в верхней строке состояния (только ч:м:с)
    const topTimeText = `${hours}:${minutes}:${seconds}`;
    document.querySelector('.top-left-time .time-text').textContent = topTimeText;

    // Основное время слева (только ч:м:с)
    document.querySelector('.layout-left .time-text').textContent = topTimeText;
}

const RU_WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const RU_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

// День недели по-русски
function getWeekDay(date) {
    return RU_WEEKDAYS[date.getDay()];
}

// Дата по-русски, например: «Четверг, 19 ноября 2026»
function getRussianDateString(date) {
    return `${getWeekDay(date)}, ${date.getDate()} ${RU_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// Обновление даты
function updateDate() {
    document.getElementById('dateDisplay').textContent = getRussianDateString(new Date());
}

// Лунный календарь (китайский) убран: просто скрываем элемент
function updateLunarDate() {
    const lunarElement = document.getElementById('lunarDisplay');
    if (lunarElement) {
        lunarElement.textContent = '';
        lunarElement.style.display = 'none';
    }
}
