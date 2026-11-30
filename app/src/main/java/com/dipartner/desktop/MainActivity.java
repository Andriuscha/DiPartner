package com.dipartner.desktop;

import android.Manifest;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.ServiceConnection;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ImageView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.dipartner.desktop.adb.AdbCommandProcessor;
import com.dipartner.desktop.adb.UsbDebugConnection;
import com.dipartner.desktop.bridge.WebViewBridge;
import com.dipartner.desktop.database.AppDatabaseHelper;
import com.dipartner.desktop.database.ComponentConfigDatabaseHelper;
import com.dipartner.desktop.database.ConfigAppDatabaseHelper;
import com.dipartner.desktop.database.QuickAppDatabaseHelper;
import com.dipartner.desktop.database.WallpaperCategoryDatabaseHelper;
import com.dipartner.desktop.database.WallpaperSettingsDatabaseHelper;
import com.dipartner.desktop.overlay.NavigatorPipController;
import com.dipartner.desktop.service.MediaSessionService;
import com.dipartner.desktop.utils.AppUtils;
import com.dipartner.desktop.utils.InitManager;
import com.dipartner.desktop.utils.MusicVisualizer;
import com.dipartner.desktop.utils.QuoteApiUtils;
import com.dipartner.desktop.utils.ServiceManager;
import com.dipartner.desktop.utils.TaskManager;
import com.dipartner.desktop.utils.WallpaperDownloadUtils;

import net.sourceforge.pinyin4j.PinyinHelper;
import net.sourceforge.pinyin4j.format.HanyuPinyinCaseType;
import net.sourceforge.pinyin4j.format.HanyuPinyinOutputFormat;
import net.sourceforge.pinyin4j.format.HanyuPinyinToneType;
import net.sourceforge.pinyin4j.format.HanyuPinyinVCharType;
import net.sourceforge.pinyin4j.format.exception.BadHanyuPinyinOutputFormatCombination;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

public class MainActivity extends AppCompatActivity {
    public static final String ACTION_WALLPAPER_SETTINGS_CHANGED = "com.dipartner.desktop.WALLPAPER_SETTINGS_CHANGED";

    private static final int REQUEST_CODE_OVERLAY_PERMISSION = 1001;
    private static final int REQUEST_SET_DEFAULT_LAUNCHER = 1003;
    private static final int REQUEST_OVERLAY_PERMISSION = 1004;
    private static final int REQUEST_STORAGE_PERMISSION = 1005;
    private static final int REQUEST_MANAGE_STORAGE = 1006;
    private static final int REQUEST_TTS_PERMISSION = 1008;

    public ImageView backgroundImageView;
    public static MainActivity instance;
    public WebView webView;

    public AppDatabaseHelper dbHelper;
    public QuickAppDatabaseHelper quickAppDbHelper;
    public WallpaperCategoryDatabaseHelper wallpaperDbHelper;
    public WallpaperSettingsDatabaseHelper wallpaperSettingsDbHelper;
    public ConfigAppDatabaseHelper configAppDbHelper;
    public ComponentConfigDatabaseHelper componentConfigDbHelper;

    public MusicVisualizer musicVisualizer;
    public MediaSessionService mediaSessionService;
    public AudioManager audioManager;
    private MusicPlaybackReceiver musicPlaybackReceiver;
    public boolean isMusicPlaying = false;
    public Runnable musicCheckRunnable;
    public boolean isMediaSessionServiceBound = false;

    public WebViewBridge webViewBridge;
    private TextToSpeech textToSpeech;
    public QuoteApiUtils quoteApiUtils;
    public UsbDebugConnection usbDebugConnection;
    private String preloadedAppList;

    public Runnable wallpaperRunnable;
    public boolean isWallpaperCarouselEnabled = false;
    public int wallpaperSwitchInterval = 15000;
    public boolean isAppInForeground = false;

    public boolean bydAutoStartEnabled = false;
    public boolean bootGreetingEnabled = false;
    public Runnable bydAutoStartRunnable;
    public Runnable bootGreetingRunnable;

    public boolean isUsingDefaultWallpaper = true;
    public String currentWallpaperPath = "";

    private Handler timeUpdateHandler = new Handler();
    private Handler delayedStartHandler = new Handler();
    private Runnable timeUpdateRunnable = new Runnable() {
        @Override
        public void run() {
            try {
                if (webViewBridge != null && webView != null) {
                    Locale ruLocale = new Locale("ru", "RU");
                    java.text.SimpleDateFormat timeFormat = new java.text.SimpleDateFormat("HH:mm:ss", ruLocale);
                    java.text.SimpleDateFormat dateFormat = new java.text.SimpleDateFormat("dd.MM.yyyy", ruLocale);
                    java.util.Date now = new java.util.Date();

                    String time = timeFormat.format(now);
                    String date = getWeekDay(now) + ", " + dateFormat.format(now);
                    String lunarDate = "";

                    webViewBridge.updateTimeDisplay(time, date, lunarDate);
                }
            } catch (Exception e) {
                Log.e("MainActivity", "Ошибка обновления времени", e);
            } finally {
                timeUpdateHandler.postDelayed(this, 1000);
            }
        }
    };

    private WallpaperSettingsChangedReceiver wallpaperSettingsChangedReceiver;
    private InitManager initManager;
    private TaskManager taskManager;
    private ServiceManager serviceManager;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE);
        super.onCreate(savedInstanceState);
        instance = this;

        initManager = new InitManager(this);
        taskManager = new TaskManager(this);
        serviceManager = new ServiceManager(this);

        initManager.initCoreComponents();
        initManager.initDatabaseHelpers();
        initSettings();
        initWebView();
        preloadAppList();
        initManager.initReceivers();
        initManager.initComponents();
        initManager.initPermissions();
        registerMusicPlaybackReceiver();
        initManager.initServices();
        initManager.startTasks();
    }

    @Override
    protected void onStart() {
        super.onStart();
        isAppInForeground = true;
        resumeWallpaperCarousel();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
        setFullscreenMode();
        NavigatorPipController.getInstance(this).onLauncherResumed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        isAppInForeground = false;
        taskManager.pauseWallpaperCarousel();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        NavigatorPipController.getInstance(this).hidePip();
        stopTimeUpdate();
        taskManager.stopWallpaperCarousel();
        taskManager.stopMusicPlaybackCheck();
        taskManager.cancelDelayedStartupTasks();
        serviceManager.unbindAllServices();
        unregisterReceivers();

        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
            textToSpeech = null;
        }

        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        instance = null;
    }

    @Override
    public void onBackPressed() {
        Intent startMain = new Intent(Intent.ACTION_MAIN);
        startMain.addCategory(Intent.CATEGORY_HOME);
        startMain.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(startMain);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_OVERLAY_PERMISSION || requestCode == REQUEST_CODE_OVERLAY_PERMISSION) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
                Toast.makeText(this, "Разрешение на отображение поверх окон не предоставлено", Toast.LENGTH_SHORT).show();
            } else {
                NavigatorPipController.getInstance(this).onOverlayPermissionGranted();
            }
        } else if (requestCode == REQUEST_MANAGE_STORAGE) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                if (Environment.isExternalStorageManager()) {
                    createDirectoriesInRoot();
                } else {
                    Toast.makeText(this, "Предоставьте доступ ко всем файлам", Toast.LENGTH_SHORT).show();
                }
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 1007) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                Log.d("MainActivity", "Разрешение на запись аудио предоставлено");
            } else {
                Log.d("MainActivity", "Разрешение на запись аудио отклонено");
            }
        }
        if (requestCode == REQUEST_STORAGE_PERMISSION) {
            if (grantResults.length >= 2 &&
                    grantResults[0] == PackageManager.PERMISSION_GRANTED &&
                    grantResults[1] == PackageManager.PERMISSION_GRANTED) {
                createDirectoriesInRoot();
            } else {
                Toast.makeText(this, "Доступ к хранилищу отклонён, работа с папкой обоев невозможна", Toast.LENGTH_SHORT).show();
            }
        }
    }

    public void triggerRecentApps() {
        new Thread(() -> {
            try {
                AdbCommandProcessor processor = new AdbCommandProcessor(this);
                boolean ok = processor.executeCommand("input keyevent KEYCODE_APP_SWITCH");
                if (!ok) {
                    runOnUiThread(() -> {
                        try {
                            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
                            homeIntent.addCategory(Intent.CATEGORY_HOME);
                            homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(homeIntent);
                        } catch (Exception ignored) {
                        }
                    });
                }
            } catch (Exception e) {
                Log.e("MainActivity", "Ошибка вызова списка недавних приложений", e);
            }
        }).start();
    }

    private void initDatabaseHelpers() {
        dbHelper = AppDatabaseHelper.getInstance(this);
        quickAppDbHelper = QuickAppDatabaseHelper.getInstance(this);
        wallpaperDbHelper = WallpaperCategoryDatabaseHelper.getInstance(this);
        wallpaperSettingsDbHelper = WallpaperSettingsDatabaseHelper.getInstance(this);
        configAppDbHelper = ConfigAppDatabaseHelper.getInstance(this);
        componentConfigDbHelper = ComponentConfigDatabaseHelper.getInstance(this);
    }

    public void initWallpaperSettingsReceiver() {
        wallpaperSettingsChangedReceiver = new WallpaperSettingsChangedReceiver();
        IntentFilter wallpaperSettingsFilter = new IntentFilter(ACTION_WALLPAPER_SETTINGS_CHANGED);
        registerReceiver(wallpaperSettingsChangedReceiver, wallpaperSettingsFilter);
    }

    public void initRestartAppReceiver() {
        RestartAppReceiver restartAppReceiver = new RestartAppReceiver();
        IntentFilter restartAppFilter = new IntentFilter("com.dipartner.desktop.RESTART_APP");
        registerReceiver(restartAppReceiver, restartAppFilter);
    }

    private void initWebView() {
        webView = new WebView(this);
        setContentView(webView);

        if (webViewBridge == null) {
            webViewBridge = new WebViewBridge(this, webView);
        }

        WebSettings webSettings = webView.getSettings();
        webSettings.setJavaScriptEnabled(true);
        webSettings.setDomStorageEnabled(true);
        webSettings.setAllowFileAccess(true);
        webSettings.setBuiltInZoomControls(false);
        webSettings.setDisplayZoomControls(false);
        webSettings.setUseWideViewPort(true);
        webSettings.setLoadWithOverviewMode(true);

        webView.addJavascriptInterface(webViewBridge, "Android");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                view.loadUrl("javascript:registerTimeUpdateListener()");
                webViewBridge.initializeAcStatus();
            }
        });

        webView.loadUrl("file:///android_asset/index.html");
    }

    public void initTextToSpeech() {
        try {
            checkTTSEngines();
            createTTSInstance();
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка инициализации TTS", e);
        }
    }

    private void checkTTSEngines() {
        Intent checkTTSIntent = new Intent();
        checkTTSIntent.setAction(TextToSpeech.Engine.ACTION_CHECK_TTS_DATA);
        PackageManager pm = getPackageManager();
        List<ResolveInfo> ttsEngines = pm.queryIntentActivities(checkTTSIntent, 0);
        Log.d("MainActivity", "Доступно движков TTS: " + ttsEngines.size());
    }

    private void createTTSInstance() {
        createDefaultTtsInstance();
    }

    private void createDefaultTtsInstance() {
        textToSpeech = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status == TextToSpeech.SUCCESS) {
                    setupTTSLanguage();
                } else {
                    Log.e("MainActivity", "Не удалось инициализировать TTS, код: " + status);
                }
            }
        });
    }

    private void setupTTSLanguage() {
        Locale ruLocale = new Locale("ru", "RU");
        int result = textToSpeech.setLanguage(ruLocale);

        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            Log.w("MainActivity", "Русский язык не поддерживается TTS, пробуем английский");
            setupEnglishLanguage();
        } else {
            configureTTSParams();
        }
    }

    private void setupEnglishLanguage() {
        int englishResult = textToSpeech.setLanguage(Locale.ENGLISH);
        if (englishResult == TextToSpeech.LANG_AVAILABLE || englishResult == TextToSpeech.LANG_COUNTRY_AVAILABLE) {
            configureTTSParams();
        }
    }

    private void configureTTSParams() {
        textToSpeech.setSpeechRate(0.95f);
        textToSpeech.setPitch(1.0f);
    }

    public void initMusicVisualizer() {
        try {
            createMusicVisualizer();
            setupVisualizerListener();
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка инициализации визуализатора музыки", e);
        }
    }

    private void createMusicVisualizer() {
        musicVisualizer = new MusicVisualizer(this);
    }

    private void setupVisualizerListener() {
        musicVisualizer.setOnVisualizerUpdateListener(new MusicVisualizer.OnVisualizerUpdateListener() {
            private long lastUpdate = 0;
            private static final long MIN_UPDATE_INTERVAL = 200;

            @Override
            public void onVisualizerUpdate(byte[] waveform, byte[] frequency) {
                long currentTime = System.currentTimeMillis();
                if (currentTime - lastUpdate < MIN_UPDATE_INTERVAL) {
                    return;
                }
                lastUpdate = currentTime;

                if (webView != null && (waveform != null || frequency != null)) {
                    runOnUiThread(() -> updateVisualizationData(waveform, frequency));
                }
            }
        });
    }

    private void updateVisualizationData(byte[] waveform, byte[] frequency) {
        String data = generateVisualizationData(waveform, frequency);
        sendVisualizationDataToFrontend(data);
    }

    private String generateVisualizationData(byte[] waveform, byte[] frequency) {
        if (frequency != null && frequency.length > 0) {
            return generateFrequencyData(frequency);
        } else if (waveform != null && waveform.length > 0) {
            return generateWaveformData(waveform);
        }
        return "";
    }

    private String generateFrequencyData(byte[] frequency) {
        StringBuilder sb = new StringBuilder();
        sb.append("[");
        for (int i = 0; i < Math.min(frequency.length, 64); i++) {
            int adjustedValue = (frequency[i] & 0xFF) / 3;
            sb.append(adjustedValue);
            if (i < Math.min(frequency.length, 64) - 1) {
                sb.append(",");
            }
        }
        sb.append("]");
        return sb.toString();
    }

    private String generateWaveformData(byte[] waveform) {
        StringBuilder sb = new StringBuilder();
        sb.append("[");
        for (int i = 0; i < Math.min(waveform.length, 64); i++) {
            int adjustedValue = (waveform[i] & 0xFF) / 5;
            sb.append(adjustedValue);
            if (i < Math.min(waveform.length, 64) - 1) {
                sb.append(",");
            }
        }
        sb.append("]");
        return sb.toString();
    }

    private void sendVisualizationDataToFrontend(String data) {
        String jsCode = "javascript:updateMusicVisualization('" + data + "')";
        webView.evaluateJavascript(jsCode, null);
    }

    private void registerMusicPlaybackReceiver() {
        musicPlaybackReceiver = new MusicPlaybackReceiver();
        IntentFilter filter = new IntentFilter();
        filter.addAction("com.android.music.metachanged");
        filter.addAction("com.android.music.playstatechanged");
        filter.addAction("com.android.music.playbackcomplete");
        filter.addAction("com.android.music.queuechanged");
        filter.addAction("com.htc.music.metachanged");
        filter.addAction("fm.last.android.metachanged");
        filter.addAction("com.sec.android.Music.metachanged");
        filter.addAction("com.nullsoft.winamp.metachanged");
        filter.addAction("com.amazon.mp3.metachanged");
        filter.addAction("com.miui.player.metachanged");
        filter.addAction("com.real.IMP.metachanged");
        filter.addAction("com.sonyericsson.music.metachanged");
        filter.addAction("com.rdio.android.metachanged");
        filter.addAction("com.samsung.MusicPlayer.metachanged");
        filter.addAction("com.andrew.apollo.metachanged");

        registerReceiver(musicPlaybackReceiver, filter);
    }

    public void startMusicPlaybackCheck() {
        taskManager.startMusicPlaybackCheck();
    }

    public void checkMusicPlaybackState() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                boolean isMusicActive = am.isMusicActive();
                updateMusicPlaybackState(isMusicActive);
            }
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка проверки состояния воспроизведения", e);
        }
    }

    private void updateMusicPlaybackState(boolean isPlaying) {
        if (isPlaying != isMusicPlaying) {
            isMusicPlaying = isPlaying;

            if (webView != null) {
                runOnUiThread(() -> {
                    String jsCode = "javascript:if(typeof window.updateMusicPlaybackState === 'function') { window.updateMusicPlaybackState("
                            + isPlaying + "); }";
                    webView.evaluateJavascript(jsCode, null);
                });
            }

            if (isPlaying && musicVisualizer != null) {
                try {
                    musicVisualizer.startVisualizer();
                } catch (Exception e) {
                    Log.e("MainActivity", "Ошибка запуска визуализатора", e);
                }
            } else if (!isPlaying && musicVisualizer != null) {
                try {
                    musicVisualizer.stopVisualizer();
                } catch (Exception e) {
                    Log.e("MainActivity", "Ошибка остановки визуализатора", e);
                }
            }
        }
    }

    public static void updateMusicStatus(String musicName, boolean isPlaying, long currentPosition, long duration) {
        if (instance != null && instance.webView != null) {
            instance.runOnUiThread(() -> {
                try {
                    org.json.JSONObject musicStatus = new org.json.JSONObject();
                    musicStatus.put("musicName", musicName);
                    musicStatus.put("isPlaying", isPlaying);
                    musicStatus.put("currentPosition", currentPosition);
                    musicStatus.put("duration", duration);

                    String jsCode = "javascript:if(typeof window.updateMusicStatus === 'function') { window.updateMusicStatus("
                            + musicStatus.toString() + "); }";
                    instance.webView.evaluateJavascript(jsCode, null);
                } catch (Exception e) {
                    Log.e("MainActivity", "Ошибка передачи статуса музыки в WebView", e);
                }
            });
        }
    }

    @SuppressWarnings("rawtypes")
    public void startWallpaperCarousel() {
        try {
            Map settings = wallpaperSettingsDbHelper.getAllSettings();
            isWallpaperCarouselEnabled = (boolean) settings.get("wallpaper_carousel");
            wallpaperSwitchInterval = (int) settings.get("switch_interval");
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка чтения настроек обоев", e);
            isWallpaperCarouselEnabled = false;
            wallpaperSwitchInterval = 15000;
        }

        taskManager.startWallpaperCarousel();
    }

    public void pauseWallpaperCarousel() {
        taskManager.pauseWallpaperCarousel();
    }

    public void resumeWallpaperCarousel() {
        if (isWallpaperCarouselEnabled) {
            startWallpaperCarousel();
        }
    }

    public boolean deleteCurrentWallpaper() {
        try {
            if (!canDeleteCurrentWallpaper()) {
                return false;
            }

            File deletedDir = prepareDeletedDirectory();
            if (deletedDir == null) {
                return false;
            }

            return performWallpaperDeletion(deletedDir);
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка удаления обоев", e);
            return false;
        }
    }

    private boolean canDeleteCurrentWallpaper() {
        if (isUsingDefaultWallpaper) {
            return false;
        }
        if (currentWallpaperPath == null || currentWallpaperPath.isEmpty()) {
            return false;
        }
        File currentWallpaperFile = new File(currentWallpaperPath);
        if (!currentWallpaperFile.exists()) {
            return false;
        }
        String fstartPath = Environment.getExternalStorageDirectory() + "/dipartner";
        return currentWallpaperPath.startsWith(fstartPath);
    }

    private File prepareDeletedDirectory() {
        File deletedDir = new File(Environment.getExternalStorageDirectory(), "fstart_deleted");
        if (!deletedDir.exists()) {
            if (!deletedDir.mkdirs()) {
                return null;
            }
        }
        return deletedDir;
    }

    private boolean performWallpaperDeletion(File deletedDir) {
        File currentWallpaperFile = new File(currentWallpaperPath);
        String fileName = System.currentTimeMillis() + "_" + currentWallpaperFile.getName();
        File deletedFile = new File(deletedDir, fileName);

        boolean success = currentWallpaperFile.renameTo(deletedFile);
        if (success) {
            currentWallpaperPath = "";
            return true;
        }
        return false;
    }

    public void startTimeUpdate() {
        timeUpdateHandler.post(timeUpdateRunnable);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private void initSettings() {
        try {
            Map settings = wallpaperSettingsDbHelper.getAllSettings();
            bydAutoStartEnabled = (boolean) settings.getOrDefault("byd_auto_start", false);
            bootGreetingEnabled = (boolean) settings.getOrDefault("boot_greeting", false);
        } catch (Exception e) {
            bydAutoStartEnabled = false;
            bootGreetingEnabled = false;
        }
    }

    private void preloadAppList() {
        new Thread(() -> {
            try {
                String appList = new AndroidInterface(this).getAppList();
                preloadedAppList = appList;

                if (webView != null && appList != null && !appList.isEmpty()) {
                    runOnUiThread(() -> {
                        webView.post(() -> {
                            try {
                                String javascript = String.format("javascript:setAppListCache('%s')",
                                        appList.replace("'", "\\'"));
                                webView.loadUrl(javascript);
                            } catch (Exception e) {
                                Log.e("MainActivity", "Ошибка передачи списка приложений", e);
                            }
                        });
                    });
                }
            } catch (Exception e) {
                Log.e("MainActivity", "Ошибка предзагрузки списка приложений", e);
            }
        }).start();
    }

    public void scheduleDelayedStartupTasks() {
        taskManager.scheduleDelayedStartupTasks();
    }

    public void requestAudioPermission() {
        if (ContextCompat.checkSelfPermission(this,
                Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.RECORD_AUDIO }, 1007);
        }
    }

    public void requestStoragePermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (!Environment.isExternalStorageManager()) {
                showManageStorageDialog();
            } else {
                createDirectoriesInRoot();
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (ContextCompat.checkSelfPermission(this,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
                    || ContextCompat.checkSelfPermission(this,
                    Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE,
                        Manifest.permission.READ_EXTERNAL_STORAGE }, REQUEST_STORAGE_PERMISSION);
            } else {
                createDirectoriesInRoot();
            }
        } else {
            createDirectoriesInRoot();
        }
    }

    private void showManageStorageDialog() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && Environment.isExternalStorageManager()) {
            createDirectoriesInRoot();
            return;
        }

        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Требуется доступ к хранилищу")
                        .setMessage("Разрешение необходимо для сохранения настроек и обоев рабочего стола")
                        .setPositiveButton("Разрешить", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                                    try {
                                        Intent intent = new Intent(
                                                Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION);
                                        Uri uri = Uri.fromParts("package", getPackageName(), null);
                                        intent.setData(uri);
                                        startActivityForResult(intent, REQUEST_MANAGE_STORAGE);
                                    } catch (Exception e) {
                                        Intent intent = new Intent();
                                        intent.setAction(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
                                        startActivityForResult(intent, REQUEST_MANAGE_STORAGE);
                                    }
                                } else {
                                    ActivityCompat.requestPermissions(MainActivity.this,
                                            new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE,
                                                    Manifest.permission.READ_EXTERNAL_STORAGE },
                                            REQUEST_STORAGE_PERMISSION);
                                }
                            }
                        })
                        .setNegativeButton("Отмена", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                dialog.dismiss();
                                Toast.makeText(MainActivity.this, "Доступ к хранилищу не выдан, часть функций может быть недоступна", Toast.LENGTH_LONG).show();
                            }
                        })
                        .setCancelable(false)
                        .show();
            }
        });
    }

    private void createDirectoriesInRoot() {
        File rootDir = Environment.getExternalStorageDirectory();

        if (!Environment.MEDIA_MOUNTED.equals(Environment.getExternalStorageState())) {
            Toast.makeText(this, "Внешнее хранилище недоступно", Toast.LENGTH_SHORT).show();
            return;
        }

        File targetDir = new File(rootDir, "dipartner");

        File parentDir = targetDir.getParentFile();
        if (parentDir != null && !parentDir.exists()) {
            if (!parentDir.mkdirs()) {
                Toast.makeText(this, "Не удалось создать родительский каталог: " + parentDir.getAbsolutePath(), Toast.LENGTH_LONG).show();
                return;
            }
        }

        if (!targetDir.exists()) {
            boolean created = targetDir.mkdirs();
            if (created) {
                Toast.makeText(this, "Каталог создан: " + targetDir.getAbsolutePath(), Toast.LENGTH_SHORT).show();
                createTestFile(targetDir);
            } else {
                Toast.makeText(this, "Не удалось создать каталог: " + targetDir.getAbsolutePath() + ", проверьте разрешения", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void createTestFile(File parentDir) {
        File testFile = new File(parentDir, "test.txt");
        try {
            boolean created = testFile.createNewFile();
            if (created) {
                try (FileWriter writer = new FileWriter(testFile)) {
                    writer.write("This is a test file in root directory.");
                }
            }
        } catch (IOException e) {
            Toast.makeText(this, "Ошибка создания тестового файла: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    private void speakText(String text) {
        if (textToSpeech == null) {
            return;
        }

        if (textToSpeech.isSpeaking()) {
            return;
        }

        try {
            textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, null);
        } catch (Exception e) {
            Log.e("MainActivity", "Ошибка воспроизведения TTS", e);
        }
    }

    public void playRandomGreeting() {
        if (quoteApiUtils != null) {
            quoteApiUtils.getDailyQuote(new QuoteApiUtils.QuoteListener() {
                @Override
                public void onQuoteReceived(String quote) {
                    if (quote != null && !quote.isEmpty()) {
                        runOnUiThread(() -> {
                            Toast.makeText(MainActivity.this, quote, Toast.LENGTH_LONG).show();
                            speakText(quote);
                        });
                    }
                }
            });
        }
    }

    public void launchBydHome() {
        new Thread(() -> {
            try {
                String packageName = "com.android.launcher3";
                String activityName = "com.android.launcher3.Launcher";

                String command = "am start -n " + packageName + "/" + activityName
                        + " -f 0x00000004 -f 0x00008000 -f 0x00000080 && input keyevent KEYCODE_HOME";

                AdbCommandProcessor processor = new AdbCommandProcessor(this);
                boolean success = processor.executeCommand(command);

                if (success) {
                    runOnUiThread(() -> {
                        Toast.makeText(MainActivity.this, "Штатный рабочий стол запущен", Toast.LENGTH_SHORT).show();
                    });
                } else {
                    runOnUiThread(() -> {
                        Toast.makeText(MainActivity.this, "Не удалось запустить штатный стол: нет подключения ADB", Toast.LENGTH_SHORT).show();
                    });
                }
            } catch (Exception e) {
                runOnUiThread(() -> {
                    Toast.makeText(MainActivity.this, "Ошибка запуска штатного стола: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                });
            }
        }).start();
    }

    private void setFullscreenMode() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    private void stopTimeUpdate() {
        timeUpdateHandler.removeCallbacks(timeUpdateRunnable);
    }

    public void stopWallpaperCarousel() {
        taskManager.stopWallpaperCarousel();
    }

    public void restartWallpaperCarousel() {
        startWallpaperCarousel();
    }

    private void stopMusicCheck() {
        taskManager.stopMusicPlaybackCheck();
    }

    private void cancelDelayedStartupTasks() {
        taskManager.cancelDelayedStartupTasks();
    }

    private void unbindServices() {
        serviceManager.unbindAllServices();
    }

    private void unregisterReceivers() {
        if (musicPlaybackReceiver != null) {
            try {
                unregisterReceiver(musicPlaybackReceiver);
            } catch (Exception e) {
            }
        }

        if (wallpaperSettingsChangedReceiver != null) {
            try {
                unregisterReceiver(wallpaperSettingsChangedReceiver);
            } catch (Exception e) {
            }
        }
    }

    public void rescheduleDelayedStartupTasks() {
        if (delayedStartHandler != null) {
            if (bydAutoStartRunnable != null) {
                delayedStartHandler.removeCallbacks(bydAutoStartRunnable);
            }
            if (bootGreetingRunnable != null) {
                delayedStartHandler.removeCallbacks(bootGreetingRunnable);
            }
        }
        scheduleDelayedStartupTasks();
    }

    public void sendWallpaperSettingsChangedBroadcast() {
        try {
            Intent intent = new Intent(ACTION_WALLPAPER_SETTINGS_CHANGED);
            sendBroadcast(intent);
        } catch (Exception e) {
        }
    }

    private String getWeekDay(java.util.Date date) {
        String[] weekdays = { "Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота" };
        java.util.Calendar cal = java.util.Calendar.getInstance();
        cal.setTime(date);
        int weekIndex = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1;
        return weekdays[weekIndex];
    }

    private String getSystemProperty(String key) {
        try {
            Class<?> clazz = Class.forName("android.os.SystemProperties");
            Method method = clazz.getMethod("get", String.class);
            return (String) method.invoke(null, key);
        } catch (Exception e) {
            return "";
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private void initAppListToDatabase() {
        new Thread(() -> {
            try {
                List apps = AppUtils.getInstalledApps(MainActivity.this);
                dbHelper.clearApps();
                dbHelper.bulkInsertOrUpdateApps(apps);
            } catch (Exception e) {
            }
        }).start();
    }

    public boolean triggerUsbDebugAuthorization() {
        if (usbDebugConnection != null) {
            return usbDebugConnection.triggerUsbDebugAuthorization();
        }
        return false;
    }

    public ServiceConnection mediaSessionServiceConnection = new ServiceConnection() {
        @Override
        public void onServiceConnected(ComponentName name, IBinder service) {
            MediaSessionService.LocalBinder binder = (MediaSessionService.LocalBinder) service;
            mediaSessionService = binder.getService();
            isMediaSessionServiceBound = true;
            webViewBridge.setMediaSessionService(mediaSessionService, true);
        }

        @Override
        public void onServiceDisconnected(ComponentName name) {
            isMediaSessionServiceBound = false;
            webViewBridge.setMediaSessionService(null, false);
        }
    };

    public class MusicPlaybackReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            checkMusicPlaybackState();
        }
    }

    public static class AppChangeReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (instance != null) {
                instance.runOnUiThread(() -> {
                    Toast.makeText(context, "Список приложений обновлён", Toast.LENGTH_SHORT).show();
                });
            }
        }
    }

    public class WallpaperSettingsChangedReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (instance != null) {
                instance.restartWallpaperCarousel();
                instance.rescheduleDelayedStartupTasks();
            }
        }
    }

    public class RestartAppReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            if ("com.dipartner.desktop.RESTART_APP".equals(intent.getAction())) {
                Intent restartIntent = new Intent(context, MainActivity.class);
                restartIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                context.startActivity(restartIntent);
                android.os.Process.killProcess(android.os.Process.myPid());
            }
        }
    }

    public class AndroidInterface {
        Context mContext;

        private final Map<String, String> appIconCache = new java.util.concurrent.ConcurrentHashMap<>();
        private final Map<String, Long> cacheTimestamps = new java.util.concurrent.ConcurrentHashMap<>();
        private static final long CACHE_EXPIRATION_TIME = 5 * 60 * 1000;

        private String cachedAppList = null;
        private long cachedAppListTime = 0;
        private static final long CACHE_DURATION = 30 * 1000;

        public AndroidInterface(Context c) {
            mContext = c;
        }

        public String getAppList() {
            if (cachedAppList != null && (System.currentTimeMillis() - cachedAppListTime) < CACHE_DURATION) {
                return cachedAppList;
            }
            JSONArray resultArray = new JSONArray();
            try {
                PackageManager pm = mContext.getPackageManager();
                Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
                mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);

                List<ResolveInfo> resolveInfos;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    resolveInfos = pm.queryIntentActivities(mainIntent, PackageManager.ResolveInfoFlags.of(0));
                } else {
                    resolveInfos = pm.queryIntentActivities(mainIntent, 0);
                }

                for (ResolveInfo info : resolveInfos) {
                    if (info == null || info.activityInfo == null) continue;
                    String pkg = info.activityInfo.packageName;
                    if (pkg == null || pkg.isEmpty() || pkg.equals(mContext.getPackageName())) continue;

                    JSONObject obj = new JSONObject();
                    obj.put("packageName", pkg);
                    obj.put("appName", info.loadLabel(pm).toString());
                    obj.put("firstLetter", getFirstLetter(info.loadLabel(pm).toString()));
                    resultArray.put(obj);
                }
                cachedAppList = resultArray.toString();
                cachedAppListTime = System.currentTimeMillis();
            } catch (Exception e) {
                Log.e("MainActivity", "Ошибка формирования списка приложений", e);
            }
            return cachedAppList != null ? cachedAppList : "[]";
        }

        private String getCachedAppIconBase64(String packageName) {
            if (appIconCache.containsKey(packageName)) {
                long currentTime = System.currentTimeMillis();
                long cacheTime = cacheTimestamps.getOrDefault(packageName, 0L);
                if (currentTime - cacheTime < CACHE_EXPIRATION_TIME) {
                    return appIconCache.get(packageName);
                } else {
                    appIconCache.remove(packageName);
                    cacheTimestamps.remove(packageName);
                }
            }
            return null;
        }

        private void cacheAppIconBase64(String packageName, String iconBase64) {
            appIconCache.put(packageName, iconBase64);
            cacheTimestamps.put(packageName, System.currentTimeMillis());
        }

        @SuppressWarnings("rawtypes")
        private void cleanExpiredCache() {
            long currentTime = System.currentTimeMillis();
            Iterator iterator = cacheTimestamps.entrySet().iterator();
            while (iterator.hasNext()) {
                Map.Entry entry = (Map.Entry) iterator.next();
                Long ts = (Long) entry.getValue();
                if (currentTime - ts >= CACHE_EXPIRATION_TIME) {
                    iterator.remove();
                    appIconCache.remove(entry.getKey());
                }
            }
        }

        private void clearAppIconCache() {
            appIconCache.clear();
            cacheTimestamps.clear();
        }

        @SuppressWarnings("rawtypes")
        private String getRandomLocalWallpaper() {
            try {
                Map settings = wallpaperSettingsDbHelper.getAllSettings();
                boolean isRandomMode = (boolean) settings.get("random_mode");
                boolean isSpecifiedMode = (boolean) settings.get("specified_mode");

                if (isRandomMode) {
                    return getRandomWallpaperFromFstartExcept00();
                }

                if (isSpecifiedMode) {
                    return getRandomWallpaperFromFstart00();
                }

                List enabledCategories = wallpaperDbHelper.getAllCategories();
                List filteredCategories = new ArrayList();
                for (Object obj : enabledCategories) {
                    Map category = (Map) obj;
                    if ((boolean) category.get("enabled")) {
                        filteredCategories.add(category);
                    }
                }

                if (filteredCategories.isEmpty()) {
                    return null;
                }

                Random random = new Random();
                Map selectedCategory = (Map) filteredCategories.get(random.nextInt(filteredCategories.size()));
                String categoryId = (String) selectedCategory.get("id");

                return WallpaperDownloadUtils.getRandomLocalWallpaper(MainActivity.this, categoryId);
            } catch (Exception e) {
                return null;
            }
        }

        private String getRandomWallpaperFromFstartExcept00() {
            try {
                File rootDir = Environment.getExternalStorageDirectory();
                File fstartDir = new File(rootDir, "dipartner");

                if (!fstartDir.exists() || !fstartDir.isDirectory()) {
                    return null;
                }

                File[] subDirs = fstartDir.listFiles(File::isDirectory);
                List<File> validDirs = new ArrayList<>();

                if (subDirs != null) {
                    for (File dir : subDirs) {
                        if (!"00".equals(dir.getName())) {
                            validDirs.add(dir);
                        }
                    }
                }

                if (validDirs.isEmpty()) {
                    return null;
                }

                List<String> wallpaperPaths = new ArrayList<>();

                for (File dir : validDirs) {
                    File[] files = dir.listFiles((fileDir, name) -> name.toLowerCase().endsWith(".jpg")
                            || name.toLowerCase().endsWith(".png") || name.toLowerCase().endsWith(".jpeg"));

                    if (files != null) {
                        for (File file : files) {
                            wallpaperPaths.add(file.getAbsolutePath());
                        }
                    }
                }

                if (wallpaperPaths.isEmpty()) {
                    return null;
                }

                Random random = new Random();
                return wallpaperPaths.get(random.nextInt(wallpaperPaths.size()));
            } catch (Exception e) {
                return null;
            }
        }

        private String getRandomWallpaperFromFstart00() {
            try {
                File rootDir = Environment.getExternalStorageDirectory();
                File fstartDir = new File(rootDir, "dipartner");
                File zeroDir = new File(fstartDir, "00");

                if (!zeroDir.exists() || !zeroDir.isDirectory()) {
                    return null;
                }

                File[] files = zeroDir.listFiles(
                        (fileDir, name) -> name.toLowerCase().endsWith(".jpg") || name.toLowerCase().endsWith(".png")
                                || name.toLowerCase().endsWith(".jpeg") || name.toLowerCase().endsWith(".png_bak"));

                if (files == null || files.length == 0) {
                    return null;
                }

                Random random = new Random();
                File selectedFile = files[random.nextInt(files.length)];
                String filePath = selectedFile.getAbsolutePath();

                if (filePath.toLowerCase().endsWith(".png_bak")) {
                    filePath = filePath.replace(".png_bak", ".png");
                }

                return filePath;
            } catch (Exception e) {
                return null;
            }
        }

        @SuppressWarnings("rawtypes")
        private String getRandomOnlineWallpaper() {
            try {
                List enabledCategories = wallpaperDbHelper.getAllCategories();
                List filteredCategories = new ArrayList();

                for (Object obj : enabledCategories) {
                    Map category = (Map) obj;
                    if ((boolean) category.get("enabled")) {
                        filteredCategories.add(category);
                    }
                }

                if (filteredCategories.isEmpty()) {
                    return "";
                }

                Random random = new Random();
                Map selectedCategory = (Map) filteredCategories.get(random.nextInt(filteredCategories.size()));
                String categoryId = (String) selectedCategory.get("id");
                int count = (int) selectedCategory.get("count");
                int start = random.nextInt(count) + 1;

                String wallpaperUrl = getRandomWallpaperUrl(categoryId, start);

                if (wallpaperUrl != null && !wallpaperUrl.isEmpty()) {
                    String savedPath = WallpaperDownloadUtils.downloadAndSaveWallpaper(MainActivity.this, wallpaperUrl,
                            categoryId);

                    if (savedPath != null) {
                        return "file://" + savedPath;
                    }
                }

                return wallpaperUrl;
            } catch (Exception e) {
                return "";
            }
        }

        @SuppressWarnings("rawtypes")
        private String getRandomOnlineWallpaperBase64() {
            try {
                List enabledCategories = wallpaperDbHelper.getAllCategories();
                List filteredCategories = new ArrayList();

                for (Object obj : enabledCategories) {
                    Map category = (Map) obj;
                    if ((boolean) category.get("enabled")) {
                        filteredCategories.add(category);
                    }
                }

                if (filteredCategories.isEmpty()) {
                    return "";
                }

                Random random = new Random();
                Map selectedCategory = (Map) filteredCategories.get(random.nextInt(filteredCategories.size()));
                String categoryId = (String) selectedCategory.get("id");
                int count = (int) selectedCategory.get("count");
                int start = random.nextInt(count) + 1;

                String wallpaperUrl = getRandomWallpaperUrl(categoryId, start);

                if (wallpaperUrl != null && !wallpaperUrl.isEmpty()) {
                    String base64Data = WallpaperDownloadUtils.downloadAndEncodeWallpaper(wallpaperUrl);
                    if (base64Data != null) {
                        new Thread(() -> {
                            WallpaperDownloadUtils.downloadAndSaveWallpaper(MainActivity.this,
                                    wallpaperUrl, categoryId);
                        }).start();

                        return base64Data;
                    }
                }
            } catch (Exception e) {
            }
            return "";
        }

        private String encodeImageToBase64(String imagePath) {
            try {
                if (imagePath.startsWith("file://")) {
                    imagePath = imagePath.substring(7);
                }

                File imageFile = new File(imagePath);
                if (!imageFile.exists()) {
                    return "";
                }

                Bitmap bitmap = BitmapFactory.decodeFile(imagePath);
                if (bitmap == null) {
                    return "";
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.JPEG, 80, baos);
                byte[] imageBytes = baos.toByteArray();
                return Base64.encodeToString(imageBytes, Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        private String getRandomWallpaperUrl(String categoryId, int start) {
            try {
                String apiUrl = "http://wallpaper.apc.360.cn/index.php?c=WallPaperAndroid&a=getAppsByCategory&cid="
                        + categoryId + "&start=" + start + "&count=1";

                URL url = new URL(apiUrl);
                HttpURLConnection connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);

                int responseCode = connection.getResponseCode();
                if (responseCode == HttpURLConnection.HTTP_OK) {
                    BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream()));
                    StringBuilder response = new StringBuilder();
                    String line;

                    while ((line = reader.readLine()) != null) {
                        response.append(line);
                    }

                    reader.close();

                    JSONObject jsonResponse = new JSONObject(response.toString());
                    if ("0".equals(jsonResponse.optString("errno"))) {
                        JSONArray dataArray = jsonResponse.getJSONArray("data");
                        if (dataArray.length() > 0) {
                            JSONObject wallpaperObj = dataArray.getJSONObject(0);
                            return wallpaperObj.getString("url");
                        }
                    }
                }

                connection.disconnect();
            } catch (Exception e) {
            }

            return "";
        }

        private String drawableToBase64(Drawable drawable) {
            if (drawable == null) {
                return "";
            }

            Bitmap bitmap = drawableToBitmap(drawable);

            if (bitmap != null) {
                bitmap = scaleBitmap(bitmap, 96, 96);
            }

            return bitmapToBase64(bitmap);
        }

        private Bitmap drawableToBitmap(Drawable drawable) {
            if (drawable == null) {
                return null;
            }

            if (drawable instanceof android.graphics.drawable.BitmapDrawable) {
                return ((android.graphics.drawable.BitmapDrawable) drawable).getBitmap();
            }

            int width = drawable.getIntrinsicWidth();
            int height = drawable.getIntrinsicHeight();

            if (width <= 0 || height <= 0) {
                width = 96;
                height = 96;
            }

            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
            drawable.draw(canvas);

            return bitmap;
        }

        private Bitmap scaleBitmap(Bitmap original, int targetWidth, int targetHeight) {
            if (original == null) {
                return null;
            }

            if (original.getWidth() <= targetWidth && original.getHeight() <= targetHeight) {
                return original;
            }

            return Bitmap.createScaledBitmap(original, targetWidth, targetHeight, true);
        }

        private String bitmapToBase64(Bitmap bitmap) {
            if (bitmap == null) {
                return "";
            }

            android.graphics.Bitmap.CompressFormat format = android.graphics.Bitmap.CompressFormat.PNG;
            int quality = 80;
            java.io.ByteArrayOutputStream byteArrayOutputStream = new java.io.ByteArrayOutputStream();
            bitmap.compress(format, quality, byteArrayOutputStream);

            byte[] byteArray = byteArrayOutputStream.toByteArray();
            return Base64.encodeToString(byteArray, Base64.NO_WRAP);
        }

        private String getFirstLetter(String str) {
            if (str == null || str.isEmpty()) {
                return "#";
            }

            char firstChar = str.charAt(0);
            if ((firstChar >= 'A' && firstChar <= 'Z') || (firstChar >= 'a' && firstChar <= 'z')
                    || (firstChar >= 'А' && firstChar <= 'Я') || (firstChar >= 'а' && firstChar <= 'я')
                    || firstChar == 'Ё' || firstChar == 'ё') {
                return String.valueOf(Character.toUpperCase(firstChar));
            } else if (isChineseChar(firstChar)) {
                return getChineseFirstLetter(firstChar);
            } else {
                return "#";
            }
        }

        private boolean isChineseChar(char c) {
            return (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF) || (c >= 0x20000 && c <= 0x2A6DF)
                    || (c >= 0x2A700 && c <= 0x2B73F) || (c >= 0x2B740 && c <= 0x2B81F)
                    || (c >= 0x2B820 && c <= 0x2CEAF);
        }

        private String getChineseFirstLetter(char ch) {
            HanyuPinyinOutputFormat format = new HanyuPinyinOutputFormat();
            format.setCaseType(HanyuPinyinCaseType.UPPERCASE);
            format.setToneType(HanyuPinyinToneType.WITHOUT_TONE);
            format.setVCharType(HanyuPinyinVCharType.WITH_V);

            try {
                String[] pinyinArray = PinyinHelper.toHanyuPinyinStringArray(ch, format);

                if (pinyinArray != null && pinyinArray.length > 0) {
                    String pinyin = pinyinArray[0];
                    if (pinyin != null && pinyin.length() > 0) {
                        return String.valueOf(pinyin.charAt(0));
                    }
                }
            } catch (BadHanyuPinyinOutputFormatCombination e) {
            }

            return "#";
        }
    }
}