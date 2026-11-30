package com.dipartner.desktop.bridge;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import com.dipartner.desktop.MainActivity;
import com.dipartner.desktop.overlay.NavigatorPipController;
import com.dipartner.desktop.service.MediaSessionService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.lang.reflect.Method;
import java.util.List;

public class WebViewBridge {
    private static final String TAG = "WebViewBridge";

    private final Context context;
    private WebView webView;
    private MainActivity mainActivity;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private MediaSessionService mediaSessionService;
    private boolean isMediaSessionServiceBound = false;

    public WebViewBridge(Context context, WebView webView) {
        this.context = context;
        this.webView = webView;
        if (context instanceof MainActivity) {
            this.mainActivity = (MainActivity) context;
        }
    }

    public WebViewBridge(Context context, MainActivity activity) {
        this.context = context;
        this.mainActivity = activity;
        this.webView = (activity != null) ? activity.webView : null;
    }

    private WebView resolveWebView() {
        if (webView != null) {
            return webView;
        }
        if (mainActivity != null && mainActivity.webView != null) {
            webView = mainActivity.webView;
            return webView;
        }
        if (MainActivity.instance != null && MainActivity.instance.webView != null) {
            webView = MainActivity.instance.webView;
            return webView;
        }
        return null;
    }

    public void setMediaSessionService(MediaSessionService service, boolean bound) {
        this.mediaSessionService = service;
        this.isMediaSessionServiceBound = bound;
    }

    public void notifyWallpaperUpdate() {
        WebView wv = resolveWebView();
        if (wv == null) return;
        mainHandler.post(() -> {
            try {
                String js = "javascript:if(typeof window.updateWallpaper === 'function') { window.updateWallpaper(); } "
                        + "else if(typeof window.switchWallpaper === 'function') { window.switchWallpaper(); }";
                wv.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.e(TAG, "Ошибка уведомления об обновлении обоев в WebView", e);
            }
        });
    }

    public void updateTimeDisplay(String time, String date, String lunarDate) {
        WebView wv = resolveWebView();
        if (wv == null) return;
        mainHandler.post(() -> {
            try {
                JSONObject obj = new JSONObject();
                obj.put("time", time != null ? time : "");
                obj.put("date", date != null ? date : "");
                obj.put("lunarDate", lunarDate != null ? lunarDate : "");
                String js = "javascript:if(typeof window.updateTimeDisplay === 'function') { window.updateTimeDisplay(" + obj.toString() + "); }";
                wv.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.e(TAG, "Ошибка обновления времени в WebView", e);
            }
        });
    }

    public void initializeAcStatus() {
        WebView wv = resolveWebView();
        if (wv == null) return;
        mainHandler.post(() -> {
            try {
                String js = "javascript:if(typeof window.initializeAcStatus === 'function') { window.initializeAcStatus('{}'); }";
                wv.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.e(TAG, "Ошибка инициализации статуса климата в WebView", e);
            }
        });
    }

    @JavascriptInterface
    public void openNavigatorPip(String packageName) {
        Log.d(TAG, "openNavigatorPip called with packageName=" + packageName);
        NavigatorPipController controller = NavigatorPipController.getInstance(context);
        if (!controller.hasOverlayPermission()) {
            mainHandler.post(() -> controller.requestOverlayPermission(context));
            return;
        }
        controller.openNavigatorPip(packageName);
    }

    @JavascriptInterface
    public void expandNavigatorPip() {
        Log.d(TAG, "expandNavigatorPip called");
        NavigatorPipController.getInstance(context).expandNavigatorFullscreen();
    }

    @JavascriptInterface
    public void closeNavigatorPip() {
        Log.d(TAG, "closeNavigatorPip called");
        NavigatorPipController.getInstance(context).hidePip();
    }

    @JavascriptInterface
    public boolean isNavigatorPipShowing() {
        return NavigatorPipController.getInstance(context).isPipShowing();
    }

    @JavascriptInterface
    public void showToast(String message) {
        if (message == null) return;
        mainHandler.post(() -> Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
    }

    @JavascriptInterface
    public void launchApp(String packageName) {
        if (TextUtils.isEmpty(packageName)) return;
        mainHandler.post(() -> {
            try {
                Intent intent = context.getPackageManager().getLaunchIntentForPackage(packageName);
                if (intent != null) {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                } else {
                    Toast.makeText(context, "Приложение не найдено: " + packageName, Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                Log.e(TAG, "Ошибка запуска приложения " + packageName, e);
                Toast.makeText(context, "Ошибка запуска приложения", Toast.LENGTH_SHORT).show();
            }
        });
    }

    @JavascriptInterface
    public String getInstalledApps() {
        JSONArray resultArray = new JSONArray();
        try {
            PackageManager pm = context.getPackageManager();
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
                if (TextUtils.isEmpty(pkg) || pkg.equals(context.getPackageName())) continue;

                JSONObject obj = new JSONObject();
                obj.put("packageName", pkg);
                obj.put("appName", info.loadLabel(pm).toString());
                obj.put("iconBase64", drawableToBase64(info.loadIcon(pm)));
                resultArray.put(obj);
            }
        } catch (Exception e) {
            Log.e(TAG, "Ошибка получения списка приложений", e);
        }
        return resultArray.toString();
    }

    public String getAppList() {
        return getInstalledApps();
    }

    @JavascriptInterface
    public void saveConfigApp(String key, String packageName) {
        if (TextUtils.isEmpty(key)) return;
        try {
            Class<?> helperClass = Class.forName("com.dipartner.desktop.database.ConfigAppDatabaseHelper");
            Method getInstanceMethod = helperClass.getMethod("getInstance", Context.class);
            Object helper = getInstanceMethod.invoke(null, context);
            if (helper != null) {
                for (Method m : helperClass.getMethods()) {
                    if (m.getName().equals("saveConfigApp") && m.getParameterTypes().length == 2) {
                        m.invoke(helper, key, packageName);
                        return;
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Не удалось сохранить конфигурацию приложения " + key, e);
        }
    }

    @JavascriptInterface
    public String getConfigApp(String key) {
        if (TextUtils.isEmpty(key)) return "";
        try {
            Class<?> helperClass = Class.forName("com.dipartner.desktop.database.ConfigAppDatabaseHelper");
            Method getInstanceMethod = helperClass.getMethod("getInstance", Context.class);
            Object helper = getInstanceMethod.invoke(null, context);
            if (helper != null) {
                for (Method m : helperClass.getMethods()) {
                    if (m.getName().equals("getConfigApp") && m.getParameterTypes().length == 1) {
                        Object res = m.invoke(helper, key);
                        return res != null ? res.toString() : "";
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Не удалось прочитать конфигурацию приложения " + key, e);
        }
        return "";
    }

    @JavascriptInterface
    public void saveComponentConfig(String componentKey, boolean visible) {
        if (TextUtils.isEmpty(componentKey)) return;
        try {
            Class<?> helperClass = Class.forName("com.dipartner.desktop.database.ComponentConfigDatabaseHelper");
            Method getInstanceMethod = helperClass.getMethod("getInstance", Context.class);
            Object helper = getInstanceMethod.invoke(null, context);
            if (helper != null) {
                for (Method m : helperClass.getMethods()) {
                    if (m.getName().equals("saveComponentConfig") && m.getParameterTypes().length == 2) {
                        m.invoke(helper, componentKey, visible);
                        return;
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Не удалось сохранить конфигурацию компонента " + componentKey, e);
        }
    }

    @JavascriptInterface
    public String getComponentConfigs() {
        try {
            Class<?> helperClass = Class.forName("com.dipartner.desktop.database.ComponentConfigDatabaseHelper");
            Method getInstanceMethod = helperClass.getMethod("getInstance", Context.class);
            Object helper = getInstanceMethod.invoke(null, context);
            if (helper != null) {
                for (Method m : helperClass.getMethods()) {
                    if (m.getName().equals("getAllComponentConfigsJson") && m.getParameterTypes().length == 0) {
                        Object res = m.invoke(helper);
                        return res != null ? res.toString() : "{}";
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Не удалось прочитать конфигурации компонентов", e);
        }
        return "{}";
    }

    @JavascriptInterface
    public void navigateToHome() {
        mainHandler.post(() -> {
            String pkg = NavigatorPipController.getInstance(context).resolveNavigatorPackage();
            openGeoUri(pkg, "geo:53.9006,27.5590?q=53.9006,27.5590(Home)");
        });
    }

    @JavascriptInterface
    public void navigateToCompany() {
        mainHandler.post(() -> {
            String pkg = NavigatorPipController.getInstance(context).resolveNavigatorPackage();
            openGeoUri(pkg, "geo:53.9006,27.5590?q=53.9006,27.5590(Work)");
        });
    }

    private void openGeoUri(String packageName, String uriString) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uriString));
            if (!TextUtils.isEmpty(packageName)) {
                intent.setPackage(packageName);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception e) {
            Log.e(TAG, "Ошибка открытия маршрута", e);
            if (!TextUtils.isEmpty(packageName)) {
                launchApp(packageName);
            }
        }
    }

    private String drawableToBase64(Drawable drawable) {
        if (drawable == null) return "";
        try {
            Bitmap bitmap;
            if (drawable instanceof BitmapDrawable) {
                bitmap = ((BitmapDrawable) drawable).getBitmap();
            } else {
                int w = Math.max(1, drawable.getIntrinsicWidth());
                int h = Math.max(1, drawable.getIntrinsicHeight());
                bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                Canvas canvas = new Canvas(bitmap);
                drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
                drawable.draw(canvas);
            }
            if (bitmap == null) return "";
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 85, baos);
            return Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public String getVersionName() {
        try {
            PackageInfo pInfo = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return pInfo.versionName != null ? pInfo.versionName : "1.0";
        } catch (Exception e) {
            return "1.0";
        }
    }

    @JavascriptInterface
    public void openRecentTasks() {
        mainHandler.post(() -> {
            if (context instanceof MainActivity) {
                ((MainActivity) context).triggerRecentApps();
            }
        });
    }

    @JavascriptInterface
    public void executeAdbCommand(String command) {
        Log.d(TAG, "executeAdbCommand requested: " + command);
        try {
            Class<?> clazz = Class.forName("com.dipartner.desktop.adb.AdbCommandExecutor");
            Method m = clazz.getMethod("execute", Context.class, String.class);
            m.invoke(null, context, command);
        } catch (Exception e) {
            Log.w(TAG, "AdbCommandExecutor недоступен или вызван с ошибкой", e);
        }
    }
}