// Показать подсказку о свайпе
function showSwipeHint(message) {
    
    // Проверяем, есть ли уже подсказка, и удаляем её
    const existingHint = document.getElementById('swipeHint');
    if (existingHint) {
        existingHint.remove();
    }
    
    // Создаём элемент подсказки
    const hintElement = document.createElement('div');
    hintElement.id = 'swipeHint';
    hintElement.textContent = message;
    hintElement.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background-color: rgba(0, 0, 0, 0.7);
        color: white;
        padding: 15px 25px;
        border-radius: 8px;
        font-size: 16px;
        z-index: 1000;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.3s;
        text-align: center;
        min-width: 120px;
    `;
    
    // Добавляем на страницу
    document.body.appendChild(hintElement);
    
    // Показываем подсказку
    setTimeout(() => {
        hintElement.style.opacity = '1';
    }, 10);
    
    // Через 1,5 с скрываем и удаляем подсказку
    setTimeout(() => {
        hintElement.style.opacity = '0';
        setTimeout(() => {
            if (hintElement.parentNode) {
                hintElement.parentNode.removeChild(hintElement);
            }
        }, 300);
    }, 1500);
}

// Показать всплывающее сообщение (Toast)
function showToast(message, duration = 2000) {
    
    // Проверяем, есть ли уже Toast, и удаляем его
    const existingToast = document.getElementById('toastMessage');
    if (existingToast) {
        existingToast.remove();
    }
    
    // Создаём элемент Toast
    const toastElement = document.createElement('div');
    toastElement.id = 'toastMessage';
    toastElement.textContent = message;
    toastElement.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background-color: rgba(0, 0, 0, 0.7);
        color: white;
        padding: 12px 20px;
        border-radius: 20px;
        font-size: 14px;
        z-index: 1000;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.3s;
        text-align: center;
        min-width: 100px;
        max-width: 80%;
        word-wrap: break-word;
    `;
    
    // Добавляем на страницу
    document.body.appendChild(toastElement);
    
    // Показываем Toast
    setTimeout(() => {
        toastElement.style.opacity = '1';
    }, 10);
    
    // Через заданное время скрываем и удаляем Toast
    setTimeout(() => {
        toastElement.style.opacity = '0';
        setTimeout(() => {
            if (toastElement.parentNode) {
                toastElement.parentNode.removeChild(toastElement);
            }
        }, 300);
    }, duration);
}


// Показать сообщение об успехе
function showSuccessMessage(message) {
    showMessage(message, '#4CAF50');
}

// Показать сообщение об ошибке
function showErrorMessage(message) {
    showMessage(message, '#F44336');
}

// Показать сообщение
function showMessage(message, backgroundColor) {
    // Создаём элемент сообщения
    const messageElement = document.createElement('div');
    messageElement.textContent = message;
    messageElement.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background-color: ${backgroundColor};
        color: white;
        padding: 15px 25px;
        border-radius: 5px;
        font-size: 16px;
        z-index: 10000;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.3s;
    `;

    // Добавляем на страницу
    document.body.appendChild(messageElement);

    // Показать сообщение
    setTimeout(() => {
        messageElement.style.opacity = '1';
    }, 10);

    // Через 2 с скрываем и удаляем сообщение
    setTimeout(() => {
        messageElement.style.opacity = '0';
        setTimeout(() => {
            if (messageElement.parentNode) {
                messageElement.parentNode.removeChild(messageElement);
            }
        }, 300);
    }, 2000);
}