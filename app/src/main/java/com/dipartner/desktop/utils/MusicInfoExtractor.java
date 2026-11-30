package com.dipartner.desktop.utils;

import android.content.ComponentName;
import android.content.Context;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MusicInfoExtractor {
    private static final String TAG = "MusicInfoExtractor";
    private static final Set<String> PREFERRED_PLAYERS = new HashSet<>(Arrays.asList(
            "ru.yandex.music",
            "com.badmanners.murglar2"
    ));

    private Context context;

    public MusicInfoExtractor(Context context) {
        this.context = context;
    }

    public MusicInfo getMusicInfoViaAPI() {
        MusicInfo info = new MusicInfo();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                MediaSessionManager mediaSessionManager = (MediaSessionManager) context.getSystemService(Context.MEDIA_SESSION_SERVICE);
                if (mediaSessionManager != null) {
                    ComponentName notificationListener = new ComponentName(
                            context,
                            com.dipartner.desktop.service.MusicNotificationListenerService.class
                    );
                    List<MediaController> controllers = mediaSessionManager.getActiveSessions(notificationListener);
                    if (controllers != null && !controllers.isEmpty()) {
                        MediaController selectedController = selectBestController(controllers);
                        if (selectedController != null) {
                            PlaybackState playbackState = selectedController.getPlaybackState();
                            if (playbackState != null) {
                                info.isPlaying = (playbackState.getState() == PlaybackState.STATE_PLAYING);
                                info.currentPosition = playbackState.getPosition();
                                long updateTime = playbackState.getLastPositionUpdateTime();
                                if (updateTime > 0 && info.isPlaying) {
                                    long elapsedTime = SystemClock.elapsedRealtime() - updateTime;
                                    info.currentPosition += (long) (elapsedTime * playbackState.getPlaybackSpeed());
                                }
                            }

                            MediaMetadata metadata = selectedController.getMetadata();
                            if (metadata != null) {
                                CharSequence title = metadata.getText(MediaMetadata.METADATA_KEY_TITLE);
                                CharSequence artist = metadata.getText(MediaMetadata.METADATA_KEY_ARTIST);
                                if (title != null && !title.toString().trim().isEmpty()) {
                                    String titleStr = title.toString().trim();
                                    if (artist != null && !artist.toString().trim().isEmpty()) {
                                        info.musicName = artist.toString().trim() + " — " + titleStr;
                                    } else {
                                        info.musicName = titleStr;
                                    }
                                }
                                info.duration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION);
                            }
                        }
                    }
                }
            } catch (SecurityException e) {
                Log.e(TAG, "Недостаточно прав для доступа к MediaSession: " + e.getMessage());
            } catch (Exception e) {
                Log.e(TAG, "Ошибка получения информации о музыке через API: " + e.getMessage());
            }
        }

        return info;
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

    public MusicInfo getMusicInfoViaDumpsys() {
        MusicInfo info = new MusicInfo();

        BufferedReader reader = null;
        Process process = null;
        try {
            process = new ProcessBuilder()
                    .command("sh", "-c", "dumpsys media_session")
                    .redirectErrorStream(true)
                    .start();

            reader = new BufferedReader(
                    new InputStreamReader(process.getInputStream(), "UTF-8"));

            StringBuilder output = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                output.append(line).append("\n");
            }

            info = parseDumpsysOutput(output.toString());

        } catch (IOException e) {
            Log.e(TAG, "Ошибка выполнения dumpsys: " + e.getMessage());
        } catch (Exception e) {
            Log.e(TAG, "Ошибка dumpsys: " + e.getMessage());
        } finally {
            if (reader != null) {
                try {
                    reader.close();
                } catch (IOException e) {
                    Log.e(TAG, "Ошибка закрытия reader", e);
                }
            }
            if (process != null) {
                process.destroy();
            }
        }

        return info;
    }

    private MusicInfo parseDumpsysOutput(String output) {
        MusicInfo info = new MusicInfo();
        String[] lines = output.split("\n");

        boolean sessionActive = false;
        String sessionPackage = null;
        String sessionTitle = null;
        int sessionState = 0;
        long sessionPosition = 0;
        long sessionDuration = 0;

        Pattern statePattern = Pattern.compile("\\{state=(\\d+)");
        Pattern positionPattern = Pattern.compile("position=(\\d+)");
        Pattern durationPattern = Pattern.compile("duration=(\\d+)");

        for (String rawLine : lines) {
            String line = rawLine.trim();

            int slashIdx = line.indexOf('/');
            if (slashIdx > 0 && !line.contains("=")) {
                if (sessionActive && sessionTitle != null && !sessionTitle.isEmpty()) {
                    boolean isPreferred = sessionPackage != null && PREFERRED_PLAYERS.contains(sessionPackage);
                    if (sessionState == 3 && (isPreferred || !info.isPlaying)) {
                        info.musicName = sessionTitle;
                        info.isPlaying = true;
                        info.currentPosition = sessionPosition;
                        info.duration = sessionDuration;
                        if (isPreferred) {
                            return info;
                        }
                    } else if (!info.isPlaying && "Тишина... музыка ждёт".equals(info.musicName)) {
                        info.musicName = sessionTitle;
                        info.isPlaying = (sessionState == 3);
                        info.currentPosition = sessionPosition;
                        info.duration = sessionDuration;
                    }
                }

                String beforeSlash = line.substring(0, slashIdx).trim();
                String[] parts = beforeSlash.split("\\s+");
                sessionPackage = parts.length >= 2 ? parts[1] : parts[0];
                sessionActive = false;
                sessionTitle = null;
                sessionState = 0;
                sessionPosition = 0;
                sessionDuration = 0;
                continue;
            }

            if (line.contains("active=true")) {
                sessionActive = true;
            }

            if (line.contains("metadata: size=")) {
                int descIdx = line.indexOf("description=");
                if (descIdx != -1) {
                    String desc = line.substring(descIdx + "description=".length());
                    int commaIdx = desc.indexOf(',');
                    if (commaIdx != -1) {
                        desc = desc.substring(0, commaIdx);
                    }
                    desc = desc.trim();
                    if (!desc.isEmpty() && !"null".equalsIgnoreCase(desc)) {
                        sessionTitle = desc;
                    }
                }
                Matcher durMatcher = durationPattern.matcher(line);
                if (durMatcher.find()) {
                    sessionDuration = Long.parseLong(durMatcher.group(1));
                }
            }

            if (line.contains("state=PlaybackState")) {
                Matcher stateMatcher = statePattern.matcher(line);
                if (stateMatcher.find()) {
                    sessionState = Integer.parseInt(stateMatcher.group(1));
                }
                Matcher posMatcher = positionPattern.matcher(line);
                if (posMatcher.find()) {
                    sessionPosition = Long.parseLong(posMatcher.group(1));
                }
            }
        }

        if (sessionActive && sessionTitle != null && !sessionTitle.isEmpty()) {
            boolean isPreferred = sessionPackage != null && PREFERRED_PLAYERS.contains(sessionPackage);
            if (sessionState == 3 && (isPreferred || !info.isPlaying)) {
                info.musicName = sessionTitle;
                info.isPlaying = true;
                info.currentPosition = sessionPosition;
                info.duration = sessionDuration;
            } else if (!info.isPlaying && "Тишина... музыка ждёт".equals(info.musicName)) {
                info.musicName = sessionTitle;
                info.isPlaying = (sessionState == 3);
                info.currentPosition = sessionPosition;
                info.duration = sessionDuration;
            }
        }

        return info;
    }

    public static class MusicInfo {
        public String musicName = "Тишина... музыка ждёт";
        public long currentPosition = 0;
        public long duration = 0;
        public boolean isPlaying = false;

        @Override
        public String toString() {
            return "MusicInfo{" +
                    "musicName='" + musicName + '\'' +
                    ", currentPosition=" + currentPosition +
                    ", duration=" + duration +
                    ", isPlaying=" + isPlaying +
                    '}';
        }
    }
}