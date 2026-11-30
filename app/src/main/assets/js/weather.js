// Настройки API погоды (основной запрос идёт через нативный мост Android.fetchWeatherAsync)
const WEATHER_API_PRIMARY = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_API_URL = 'https://nominatim.openstreetmap.org/reverse';

// Резервные координаты по умолчанию: Минск (53.9006 с. ш., 27.5590 в. д.)
const DEFAULT_LAT = 53.9006;
const DEFAULT_LON = 27.5590;
const WEATHER_UPDATE_INTERVAL_MS = 15 * 60 * 1000;

let weatherUpdateTimer = null;
let weatherCallbackCounter = 0;
const weatherCallbacks = {};

window.handleWeatherDataCallback = function (callbackId, resultJson) {
    if (weatherCallbacks[callbackId]) {
        const cb = weatherCallbacks[callbackId];
        delete weatherCallbacks[callbackId];
        cb(resultJson);
    }
};

// Получение актуальных координат из Android WebViewBridge
function resolveCurrentCoordinates() {
    if (typeof Android !== 'undefined' && typeof Android.getDeviceLocation === 'function') {
        try {
            const locJson = Android.getDeviceLocation();
            if (locJson) {
                const loc = JSON.parse(locJson);
                if (typeof loc.lat === 'number' && typeof loc.lon === 'number' && !isNaN(loc.lat) && !isNaN(loc.lon)) {
                    return {
                        lat: Number(loc.lat.toFixed(4)),
                        lon: Number(loc.lon.toFixed(4)),
                        source: loc.source || 'android'
                    };
                }
            }
        } catch (e) {
            console.error('Ошибка разбора координат из Android:', e);
        }
    }

    return {
        lat: DEFAULT_LAT,
        lon: DEFAULT_LON,
        source: 'default'
    };
}

// Обновление информации о погоде по реальным координатам
function updateWeatherInfo(showLocationToast) {
    const coords = resolveCurrentCoordinates();
    fetchWeatherData(coords.lat, coords.lon);

    if (showLocationToast) {
        fetchPlaceNameAndNotify(coords.lat, coords.lon);
    }
}

// Определение города/населённого пункта при ручном клике
function fetchPlaceNameAndNotify(lat, lon) {
    const geoUrl = `${GEOCODE_API_URL}?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=ru`;

    if (typeof fetch !== 'undefined') {
        fetch(geoUrl)
            .then(response => response.ok ? response.json() : null)
            .then(data => {
                let place = '';
                if (data && data.address) {
                    place = data.address.city
                        || data.address.town
                        || data.address.village
                        || data.address.suburb
                        || data.address.state
                        || '';
                }
                if (typeof showToast === 'function') {
                    const label = place
                        ? `Погода обновлена: ${place} (${lat.toFixed(2)}, ${lon.toFixed(2)})`
                        : `Погода обновлена (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
                    showToast(label);
                }
            })
            .catch(() => {
                if (typeof showToast === 'function') {
                    showToast(`Погода обновлена (${lat.toFixed(2)}, ${lon.toFixed(2)})`);
                }
            });
    } else if (typeof showToast === 'function') {
        showToast(`Погода обновлена (${lat.toFixed(2)}, ${lon.toFixed(2)})`);
    }
}

// Получение данных о погоде через нативный Java-слой (в обход ограничений WebView)
function fetchWeatherData(lat, lon) {
    if (typeof Android !== 'undefined' && typeof Android.fetchWeatherAsync === 'function') {
        const callbackId = 'weather_cb_' + (++weatherCallbackCounter);
        weatherCallbacks[callbackId] = function (resultJson) {
            try {
                const parsed = JSON.parse(resultJson);
                if (parsed && parsed.ok) {
                    updateWeatherDisplay({
                        temperature: parsed.temperature,
                        weatherCode: parsed.weatherCode
                    });
                } else {
                    updateWeatherDisplay(null);
                }
            } catch (e) {
                console.error('Ошибка разбора ответа погоды от Android:', e);
                updateWeatherDisplay(null);
            }
        };
        Android.fetchWeatherAsync(lat, lon, callbackId);
        return;
    }

    // Резервный прямой fetch для отладки в браузере ПК
    const url = `${WEATHER_API_PRIMARY}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;
    if (typeof fetch !== 'undefined') {
        fetch(url)
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            })
            .then(data => {
                if (data && data.current) {
                    updateWeatherDisplay({
                        temperature: data.current.temperature_2m,
                        weatherCode: data.current.weather_code
                    });
                } else {
                    updateWeatherDisplay(null);
                }
            })
            .catch(() => updateWeatherDisplay(null));
    } else {
        updateWeatherDisplay(null);
    }
}

// Обновление отображения погоды в виджете
function updateWeatherDisplay(weatherData) {
    const temperatureElement = document.querySelector('.temperature');
    const conditionElement = document.querySelector('.condition');
    const weatherIconElement = document.querySelector('.weather-icon');

    if (weatherData && weatherData.temperature !== undefined && weatherData.temperature !== null) {
        if (temperatureElement) {
            const temperature = Math.round(weatherData.temperature);
            temperatureElement.textContent = `${temperature}°`;
        }

        if (conditionElement) {
            conditionElement.textContent = getWeatherDescription(weatherData.weatherCode);
        }

        if (weatherIconElement) {
            const weatherIcon = getWeatherIcon(weatherData.weatherCode);
            weatherIconElement.style.backgroundImage = `url('images/${weatherIcon}')`;
        }
    } else {
        if (temperatureElement) {
            temperatureElement.textContent = '--°';
        }

        if (conditionElement) {
            conditionElement.textContent = 'Нет данных';
        }

        if (weatherIconElement) {
            weatherIconElement.style.backgroundImage = "url('images/nav_weather.png')";
        }
    }
}

// Описание погоды по коду WMO
function getWeatherDescription(weatherCode) {
    const descriptionMap = {
        0: 'Ясно',
        1: 'Малооблачно',
        2: 'Облачно',
        3: 'Пасмурно',
        45: 'Туман',
        48: 'Изморозь',
        51: 'Морось',
        53: 'Морось',
        55: 'Сильная морось',
        56: 'Ледяная морось',
        57: 'Ледяная морось',
        61: 'Небольшой дождь',
        63: 'Дождь',
        65: 'Сильный дождь',
        66: 'Ледяной дождь',
        67: 'Ледяной дождь',
        71: 'Небольшой снег',
        73: 'Снег',
        75: 'Сильный снег',
        77: 'Снежные зёрна',
        80: 'Ливень',
        81: 'Сильный ливень',
        82: 'Шквалистый ливень',
        85: 'Снегопад',
        86: 'Сильный снегопад',
        95: 'Гроза',
        96: 'Гроза с градом',
        99: 'Гроза с градом'
    };

    return descriptionMap[weatherCode] || 'Облачно';
}

// Значок по коду погоды WMO
function getWeatherIcon(weatherCode) {
    if (weatherCode === 0) {
        return 'nav_weather_sunny.png';
    } else if (weatherCode === 1 || weatherCode === 2 || weatherCode === 3) {
        return 'nav_weather_cloudy.png';
    } else if (weatherCode === 45 || weatherCode === 48) {
        return 'nav_weather_foggy.png';
    } else if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) {
        return 'nav_weather_rainy.png';
    } else if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) {
        return 'nav_weather_snowy.png';
    } else if ([95, 96, 99].includes(weatherCode)) {
        return 'nav_weather_thunderstorm.png';
    } else {
        return 'nav_weather.png';
    }
}

// Автоматический запуск и обновление при загрузке страницы
function initWeatherWidget() {
    updateWeatherInfo(false);

    if (weatherUpdateTimer) {
        clearInterval(weatherUpdateTimer);
    }
    weatherUpdateTimer = setInterval(() => updateWeatherInfo(false), WEATHER_UPDATE_INTERVAL_MS);

    const weatherWidget = document.querySelector('.weather-widget');
    if (weatherWidget && !weatherWidget.dataset.weatherClickAdded) {
        weatherWidget.addEventListener('click', function () {
            updateWeatherInfo(true);
        });
        weatherWidget.dataset.weatherClickAdded = 'true';
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWeatherWidget);
} else {
    initWeatherWidget();
}