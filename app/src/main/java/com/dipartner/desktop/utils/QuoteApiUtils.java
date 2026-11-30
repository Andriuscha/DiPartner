package com.dipartner.desktop.utils;

import java.util.Calendar;
import java.util.Random;

/**
 * Генератор голосовых приветствий при запуске на русском языке
 */
public class QuoteApiUtils {
    private static final String[] ROAD_WISHES = {
            "Счастливого пути и свободных дорог!",
            "Хорошей поездки и зелёного света!",
            "Удачи на дороге, будьте внимательны за рулём!",
            "Приятной дороги и отличного настроения!",
            "Системы автомобиля готовы. Счастливого пути!"
    };

    public interface QuoteListener {
        void onQuoteReceived(String quote);
    }

    public void getDailyQuote(QuoteListener listener) {
        if (listener == null) return;

        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        String timeGreeting;
        if (hour >= 5 && hour < 12) {
            timeGreeting = "Доброе утро! ";
        } else if (hour >= 12 && hour < 18) {
            timeGreeting = "Добрый день! ";
        } else if (hour >= 18 && hour < 23) {
            timeGreeting = "Добрый вечер! ";
        } else {
            timeGreeting = "Доброй ночи! ";
        }

        String wish = ROAD_WISHES[new Random().nextInt(ROAD_WISHES.length)];
        listener.onQuoteReceived(timeGreeting + wish);
    }
}