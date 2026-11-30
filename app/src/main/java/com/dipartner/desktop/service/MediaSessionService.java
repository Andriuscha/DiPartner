package com.dipartner.desktop.service;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Binder;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.SystemClock;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import com.dipartner.desktop.R;
import com.dipartner.desktop.utils.MusicInfoExtractor;

import java.io.BufferedReader;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MediaSessionService extends Service {
    private static final String TAG = "MediaSessionMonitor";
    private static final String CHANNEL_ID = "MusicMonitorChannel";
    private static final int NOTIFICATION_ID = 1001;
    private static final int MONITOR_INTERVAL = 2000;

    public static final String DEFAULT_MUSIC_TEXT = "Тишина... музыка ждёт";

    private static final Set<String> PREFERRED_PLAYERS = new HashSet<>(Arrays.asList(
            "ru.yandex.music",
            "com.badmanners.murglar2"
    ));

    private HandlerThread monitorThread;
    private Handler monitorHandler;
    private Process dumpsysProcess;
    private boolean isRunning = false;

    private final IBinder binder = new LocalBinder();
    public static String currentMusicName = DEFAULT_MUSIC_TEXT;
    public static long currentPosition = 0;
    public static long duration = 0;
    public static boolean isPlaying = false;

    private long lastUpdateTime = 0;
    private long lastPosition = 0;

    public long getCurrentSmoothPosition() {
        if (isPlaying && lastUpdateTime > 0 && lastPosition > 0) {
            long currentTime = System.currentTimeMillis();
            long timePassed = currentTime - lastUpdateTime;
            return lastPosition + timePassed;
        }
        return currentPosition;
    }

    public class LocalBinder extends Binder {
        public MediaSessionService getService() {
            return MediaSessionService.this;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        monitorThread = new HandlerThread("MediaSession-Monitor-Thread");
        monitorThread.start();
        monitorHandler = new Handler(monitorThread.getLooper());
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFICATION_ID, buildForegroundNotification());
        startMonitoring();
        schedulePeriodicRestart();
        return START_STICKY;
    }

    private void startMonitoring() {
        if (isRunning) return;
        isRunning = true;
        monitorHandler.post(this::runMediaSessionDump);
    }

    private void schedulePeriodicRestart() {
        monitorHandler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (isRunning) {
                    stopMonitoring();
                    startMonitoring();
                    schedulePeriodicRestart();
                }
            }
        }, 300000);
    }

    private void runMediaSessionDump() {
        try {
            if (!updateMediaSessionInfoViaAPI()) {
                updateMediaSessionInfoViaDumpsys();
            }
        } catch (Exception e) {
            Log.e(TAG, "Ошибка получения информации о музыке", e);
        } finally {
            if (isRunning) {
                monitorHandler.postDelayed(this::runMediaSessionDump, MONITOR_INTERVAL);
            }
        }
    }

    private void updateMusicInfo(MusicInfoExtractor.MusicInfo info) {
        boolean musicNameChanged = !info.musicName.equals(currentMusicName);

        if (musicNameChanged) {
            currentMusicName = info.musicName;
            sendMusicNotification();
        }

        currentPosition = info.currentPosition;
        duration = info.duration > 0 ? info.duration : 270000;
        isPlaying = info.isPlaying;

        notifyFrontendMusicUpdate();
    }

    private void notifyFrontendMusicUpdate() {
        try {
            long smoothPosition = getCurrentSmoothPosition();
            com.dipartner.desktop.MainActivity.updateMusicStatus(
                    currentMusicName,
                    isPlaying,
                    smoothPosition,
                    duration
            );
        } catch (Exception e) {
            Log.e(TAG, "Ошибка обновления статуса музыки в WebView: " + e.getMessage());
        }
    }

    private boolean updateMediaSessionInfoViaAPI() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
            return false;
        }
        try {
            MediaSessionManager mediaSessionManager = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (mediaSessionManager == null) {
                return false;
            }

            ComponentName notificationListener = new ComponentName(
                    this,
                    MusicNotificationListenerService.class
            );
            List<MediaController> controllers = mediaSessionManager.getActiveSessions(notificationListener);
            if (controllers == null || controllers.isEmpty()) {
                return false;
            }

            MediaController selectedController = selectBestController(controllers);
            if (selectedController == null) {
                return false;
            }

            boolean newIsPlaying = false;
            long newPosition = 0;
            PlaybackState playbackState = selectedController.getPlaybackState();
            if (playbackState != null) {
                newIsPlaying = (playbackState.getState() == PlaybackState.STATE_PLAYING);
                newPosition = playbackState.getPosition();
                long updateTime = playbackState.getLastPositionUpdateTime();
                if (updateTime > 0 && newIsPlaying) {
                    long elapsedTime = SystemClock.elapsedRealtime() - updateTime;
                    newPosition += (long) (elapsedTime * playbackState.getPlaybackSpeed());
                }
            }

            String newMusicName = DEFAULT_MUSIC_TEXT;
            long newDuration = 0;
            MediaMetadata metadata = selectedController.getMetadata();
            if (metadata != null) {
                CharSequence title = metadata.getText(MediaMetadata.METADATA_KEY_TITLE);
                CharSequence artist = metadata.getText(MediaMetadata.METADATA_KEY_ARTIST);
                if (title != null && !title.toString().trim().isEmpty()) {
                    String titleStr = title.toString().trim();
                    if (artist != null && !artist.toString().trim().isEmpty()) {
                        newMusicName = artist.toString().trim() + " — " + titleStr;
                    } else {
                        newMusicName = titleStr;
                    }
                }
                newDuration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION);
            }

            boolean musicNameChanged = !newMusicName.equals(currentMusicName);
            currentMusicName = newMusicName;
            isPlaying = newIsPlaying;
            currentPosition = Math.max(0, newPosition);
            duration = Math.max(0, newDuration);

            if (isPlaying && currentPosition > 0) {
                lastUpdateTime = System.currentTimeMillis();
                lastPosition = currentPosition;
            } else {
                lastUpdateTime = 0;
                lastPosition = 0;
            }

            if (musicNameChanged && isPlaying && !DEFAULT_MUSIC_TEXT.equals(currentMusicName)) {
                sendMusicNotification();
            }

            notifyFrontendMusicUpdate();
            return true;
        } catch (SecurityException e) {
            Log.w(TAG, "Нет разрешения NotificationListener, переход на dumpsys: " + e.getMessage());
            return false;
        } catch (Exception e) {
            Log.e(TAG, "Ошибка получения медиасессии через API: " + e.getMessage());
            return false;
        }
    }

    private MediaController selectBestController(List<MediaController> controllers) {
        MediaController fallbackPlaying = null;
        MediaController fallbackPreferred = null;
        MediaController fallbackAny = null;

        for (MediaController controller : controllers) {
            String pkg = controller.getPackageName();
            if (pkg == null) continue;

            PlaybackState state = controller.getPlaybackState();
            boolean playing = state != null && state.getState() == PlaybackState.STATE_PLAYING;
            boolean isPreferred = PREFERRED_PLAYERS.contains(pkg);

            if (playing && isPreferred) {
                return controller;
            }
            if (playing && fallbackPlaying == null) {
                fallbackPlaying = controller;
            }
            if (isPreferred && fallbackPreferred == null) {
                fallbackPreferred = controller;
            }
            if (fallbackAny == null) {
                fallbackAny = controller;
            }
        }

        if (fallbackPlaying != null) return fallbackPlaying;
        if (fallbackPreferred != null) return fallbackPreferred;
        return fallbackAny;
    }

    private void updateMediaSessionInfoViaDumpsys() {
        BufferedReader reader = null;
        Process process = null;
        try {
            process = new ProcessBuilder()
                    .command("sh", "-c", "dumpsys media_session | cat")
                    .redirectErrorStream(true)
                    .start();

            reader = new BufferedReader(
                    new InputStreamReader(process.getInputStream(), "UTF-8"));

            StringBuilder output = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                output.append(line).append("\n");
            }

            parseMediaSessionOutput(output.toString());

        } catch (IOException e) {
            Log.e(TAG, "Ошибка выполнения dumpsys: " + e.getMessage());
        } finally {
            closeQuietly(reader);
            if (process != null) {
                process.destroy();
            }
        }
    }

    private boolean isSessionHeaderLine(String line) {
        if (line.startsWith("Tag ")
                || line.startsWith("MediaCenterService ")
                || line.startsWith("BluetoothMediaBrowserService ")
                || line.contains("MediaSessionService")
                || line.contains("KwMediaSessionService")) {
            return true;
        }
        // Заголовки стандартных Android-плееров в dumpsys: "ru.yandex.music/..." или "com.badmanners.murglar2/..."
        int slashIdx = line.indexOf('/');
        if (slashIdx > 0 && !line.contains("=")) {
            String beforeSlash = line.substring(0, slashIdx).trim();
            return beforeSlash.contains(".") && !beforeSlash.contains(" ");
        }
        return false;
    }

    private String extractPackageNameFromHeader(String line) {
        int slashIdx = line.indexOf('/');
        if (slashIdx <= 0) {
            return null;
        }
        String fullSession = line.substring(0, slashIdx).trim();
        String[] nameParts = fullSession.split("\\s+");
        if (nameParts.length >= 2) {
            return nameParts[1];
        } else if (nameParts.length == 1 && nameParts[0].contains(".")) {
            return nameParts[0];
        }
        return null;
    }

    private void parseMediaSessionOutput(String output) {
        boolean musicNameChanged = false;
        String newMusicName = DEFAULT_MUSIC_TEXT;
        boolean newIsPlaying = false;
        long newPosition = 0;
        long newDuration = 0;
        boolean foundPreferredPlaying = false;

        String[] lines = output.split("\n");
        String currentSessionPackage = null;
        boolean currentSessionActive = false;
        String currentSessionMetadata = null;
        String currentSessionState = null;

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();

            if (isSessionHeaderLine(line)) {
                if (currentSessionPackage != null && currentSessionActive && currentSessionMetadata != null && currentSessionState != null) {
                    String metadataDesc = extractDescriptionFromMetadata(currentSessionMetadata);
                    if (metadataDesc != null && !metadataDesc.isEmpty()) {
                        int playbackState = extractPlaybackState(currentSessionState);
                        long position = extractPlaybackPosition(currentSessionState);
                        long sessionDuration = extractDurationFromMetadata(currentSessionMetadata);

                        if (sessionDuration <= 0) {
                            sessionDuration = getDurationFromExternalSource(currentSessionPackage);
                        }

                        boolean isPreferred = PREFERRED_PLAYERS.contains(currentSessionPackage);

                        if (playbackState == 3) {
                            if (!foundPreferredPlaying || isPreferred) {
                                newMusicName = metadataDesc;
                                musicNameChanged = !newMusicName.equals(currentMusicName);
                                newIsPlaying = true;
                                newPosition = position;
                                newDuration = sessionDuration;
                                if (isPreferred) {
                                    foundPreferredPlaying = true;
                                }
                            }
                        } else if (playbackState == 2 && !newIsPlaying && (newMusicName.equals(DEFAULT_MUSIC_TEXT) || isPreferred)) {
                            newMusicName = metadataDesc;
                            musicNameChanged = !newMusicName.equals(currentMusicName);
                            newIsPlaying = false;
                            newPosition = position;
                            newDuration = sessionDuration;
                        }
                    }
                }

                currentSessionPackage = extractPackageNameFromHeader(line);
                currentSessionActive = false;
                currentSessionMetadata = null;
                currentSessionState = null;
            }

            if (line.contains("active=true")) {
                currentSessionActive = true;
            }

            if (line.contains("metadata: size=")) {
                currentSessionMetadata = line;
            }

            if (line.contains("state=PlaybackState")) {
                currentSessionState = line;
            }
        }

        if (currentSessionPackage != null && currentSessionActive && currentSessionMetadata != null && currentSessionState != null) {
            String metadataDesc = extractDescriptionFromMetadata(currentSessionMetadata);
            if (metadataDesc != null && !metadataDesc.isEmpty()) {
                int playbackState = extractPlaybackState(currentSessionState);
                long position = extractPlaybackPosition(currentSessionState);
                long sessionDuration = extractDurationFromMetadata(currentSessionMetadata);

                if (sessionDuration <= 0) {
                    sessionDuration = getDurationFromExternalSource(currentSessionPackage);

                    if (sessionDuration > 0 && Math.abs(sessionDuration - position) < 5000) {
                        sessionDuration = 200000;
                    } else if (sessionDuration > 1800000) {
                        sessionDuration = 200000;
                    } else if (sessionDuration <= 0) {
                        sessionDuration = 200000;
                    }
                }

                boolean isPreferred = PREFERRED_PLAYERS.contains(currentSessionPackage);

                if (playbackState == 3 && (!foundPreferredPlaying || isPreferred)) {
                    newMusicName = metadataDesc;
                    musicNameChanged = !newMusicName.equals(currentMusicName);
                    newIsPlaying = true;
                    newPosition = position;
                    newDuration = sessionDuration;
                } else if (playbackState == 2 && !newIsPlaying && (newMusicName.equals(DEFAULT_MUSIC_TEXT) || isPreferred)) {
                    newMusicName = metadataDesc;
                    musicNameChanged = !newMusicName.equals(currentMusicName);
                    newIsPlaying = false;
                    newPosition = position;
                    newDuration = sessionDuration;
                }
            }
        }

        if (newIsPlaying && newPosition > 0) {
            long currentTime = System.currentTimeMillis();
            if (lastUpdateTime > 0 && lastPosition > 0) {
                long timePassed = currentTime - lastUpdateTime;
                newPosition = lastPosition + timePassed;
            }
            lastUpdateTime = currentTime;
            lastPosition = newPosition;
        } else {
            lastUpdateTime = 0;
            lastPosition = 0;
        }

        currentMusicName = newMusicName;
        isPlaying = newIsPlaying;
        currentPosition = newPosition;
        duration = newDuration;

        if (musicNameChanged && isPlaying && !DEFAULT_MUSIC_TEXT.equals(currentMusicName)) {
            sendMusicNotification();
        }

        notifyFrontendMusicUpdate();
    }

    private String extractDescriptionFromMetadata(String metadataLine) {
        if (metadataLine == null) return null;

        int descIndex = metadataLine.indexOf("description=");
        if (descIndex != -1) {
            String descPart = metadataLine.substring(descIndex + "description=".length());
            int commaIndex = descPart.indexOf(",");
            if (commaIndex != -1) {
                descPart = descPart.substring(0, commaIndex);
            }
            descPart = descPart.trim();
            if (descPart.startsWith("\"") && descPart.endsWith("\"")) {
                descPart = descPart.substring(1, descPart.length() - 1);
            }
            if (!descPart.isEmpty() && !"null".equalsIgnoreCase(descPart)) {
                return descPart;
            }
        }

        return null;
    }

    private int extractPlaybackState(String stateLine) {
        if (stateLine == null) return 0;

        int stateIndex = stateLine.indexOf("state=");
        if (stateIndex != -1) {
            String statePart = stateLine.substring(stateIndex + "state=".length());
            if (!statePart.isEmpty() && (statePart.startsWith("(") || Character.isLetter(statePart.charAt(0)))) {
                int parenEnd = statePart.indexOf(")");
                if (parenEnd != -1) {
                    statePart = statePart.substring(parenEnd + 1);
                }
            }

            StringBuilder numBuilder = new StringBuilder();
            for (char c : statePart.toCharArray()) {
                if (Character.isDigit(c)) {
                    numBuilder.append(c);
                } else if (numBuilder.length() > 0) {
                    break;
                }
            }

            if (numBuilder.length() > 0) {
                try {
                    return Integer.parseInt(numBuilder.toString());
                } catch (NumberFormatException e) {
                    return 0;
                }
            }
        }
        return 0;
    }

    private long extractPlaybackPosition(String stateLine) {
        if (stateLine == null) return 0;

        int posIndex = stateLine.indexOf("position=");
        if (posIndex != -1) {
            String posPart = stateLine.substring(posIndex + "position=".length());
            StringBuilder numBuilder = new StringBuilder();
            boolean isNegative = false;

            if (posPart.startsWith("-")) {
                isNegative = true;
                posPart = posPart.substring(1);
            }

            for (char c : posPart.toCharArray()) {
                if (Character.isDigit(c)) {
                    numBuilder.append(c);
                } else if (numBuilder.length() > 0) {
                    break;
                }
            }

            if (numBuilder.length() > 0) {
                try {
                    long value = Long.parseLong(numBuilder.toString());
                    return isNegative ? -value : value;
                } catch (NumberFormatException e) {
                    return 0;
                }
            }
        }
        return 0;
    }

    private long extractDurationFromMetadata(String metadataLine) {
        if (metadataLine == null) return 0;

        int durIndex = metadataLine.indexOf("duration=");
        if (durIndex != -1) {
            String durPart = metadataLine.substring(durIndex + "duration=".length());
            StringBuilder numBuilder = new StringBuilder();

            for (char c : durPart.toCharArray()) {
                if (Character.isDigit(c)) {
                    numBuilder.append(c);
                } else if (numBuilder.length() > 0) {
                    break;
                }
            }

            if (numBuilder.length() > 0) {
                try {
                    return Long.parseLong(numBuilder.toString());
                } catch (NumberFormatException e) {
                    return 0;
                }
            }
        }
        return 0;
    }

    private void sendMusicNotification() {
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Сейчас играет")
                .setContentText(currentMusicName)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(false)
                .build();

        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.notify(NOTIFICATION_ID, notification);
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Уведомления о музыке", NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Отображение текущего трека");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildForegroundNotification() {
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Мониторинг музыки")
                .setContentText("Служба работает")
                .setSmallIcon(R.mipmap.ic_launcher)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setOngoing(true)
                .build();
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        stopMonitoring();
        if (monitorThread != null) {
            monitorThread.quitSafely();
        }
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return binder;
    }

    private void stopMonitoring() {
        isRunning = false;
        if (dumpsysProcess != null) {
            dumpsysProcess.destroy();
        }
    }

    public String getCurrentMusicName() {
        return currentMusicName;
    }

    public long getCurrentPosition() {
        return currentPosition;
    }

    public long getDuration() {
        return duration;
    }

    public boolean isPlaying() {
        return isPlaying;
    }

    private long getDurationFromExternalSource(String packageName) {
        if (packageName == null || packageName.isEmpty()) {
            return 0;
        }

        long extDuration = getDurationFromSystemAPI();
        if (extDuration > 0) {
            return extDuration;
        }

        try {
            Process process = new ProcessBuilder()
                    .command("sh", "-c", "dumpsys media_session | grep -A 30 \"" + packageName + "\"")
                    .redirectErrorStream(true)
                    .start();

            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(process.getInputStream(), "UTF-8"));

            String line;
            StringBuilder output = new StringBuilder();
            while ((line = reader.readLine()) != null) {
                output.append(line).append("\n");
            }

            reader.close();
            process.destroy();

            String outputStr = output.toString();

            String[] keywords = {"duration", "trackDuration", "totalTime", "length", "durationMillis"};
            for (String keyword : keywords) {
                int index = outputStr.toLowerCase().indexOf(keyword);
                if (index != -1) {
                    int start = Math.max(0, index - 30);
                    int end = Math.min(outputStr.length(), index + 100);
                    String context = outputStr.substring(start, end);

                    java.util.regex.Pattern pattern = java.util.regex.Pattern.compile("(?:" + keyword + "\\s*[=:>]?\\s*)(\\d{2,6})");
                    java.util.regex.Matcher matcher = pattern.matcher(context.toLowerCase());
                    if (matcher.find()) {
                        try {
                            long number = Long.parseLong(matcher.group(1));
                            if (number >= 30 && number <= 900) {
                                return number * 1000;
                            } else if (number >= 30000 && number <= 600000) {
                                return number;
                            }
                        } catch (NumberFormatException e) {
                        }
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Ошибка получения длительности трека: " + e.getMessage());
        }

        return 0;
    }

    private long getDurationFromSystemAPI() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                MediaSessionManager mediaSessionManager = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
                if (mediaSessionManager != null) {
                    List<MediaController> controllers = mediaSessionManager.getActiveSessions(null);
                    if (controllers != null && !controllers.isEmpty()) {
                        for (MediaController controller : controllers) {
                            PlaybackState playbackState = controller.getPlaybackState();
                            if (playbackState != null && playbackState.getState() == PlaybackState.STATE_PLAYING) {
                                MediaMetadata metadata = controller.getMetadata();
                                if (metadata != null) {
                                    long metaDuration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION);
                                    if (metaDuration > 0) {
                                        return metaDuration;
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (Exception e) {
                Log.w(TAG, "Ошибка получения длительности через API: " + e.getMessage());
            }
        }

        return 0;
    }

    private void closeQuietly(Closeable closable) {
        if (closable != null) {
            try {
                closable.close();
            } catch (IOException e) {
                Log.e(TAG, "Ошибка закрытия потока", e);
            }
        }
    }
}