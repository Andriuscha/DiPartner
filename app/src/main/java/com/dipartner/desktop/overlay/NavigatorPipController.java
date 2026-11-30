package com.dipartner.desktop.overlay;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Log;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.lang.reflect.Method;

public class NavigatorPipController {
    private static final String TAG = "NavigatorPipController";
    public static final String DEFAULT_NAV_PACKAGE = "ru.yandex.yandexnavi";

    private static NavigatorPipController instance;

    private final Context appContext;
    private final WindowManager windowManager;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private View pipView;
    private WindowManager.LayoutParams pipParams;
    private boolean isShowing = false;
    private String activePackageName = DEFAULT_NAV_PACKAGE;
    private String pendingPackageName = null;

    private NavigatorPipController(Context context) {
        this.appContext = context.getApplicationContext();
        this.windowManager = (WindowManager) this.appContext.getSystemService(Context.WINDOW_SERVICE);
    }

    public static synchronized NavigatorPipController getInstance(Context context) {
        if (instance == null) {
            instance = new NavigatorPipController(context);
        }
        return instance;
    }

    public boolean hasOverlayPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return Settings.canDrawOverlays(appContext);
        }
        return true;
    }

    public void requestOverlayPermission(Context activityContext) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(appContext)) {
            try {
                Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + appContext.getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activityContext.startActivity(intent);
                Toast.makeText(appContext, "Разрешите отображение поверх других окон для PiP навигатора", Toast.LENGTH_LONG).show();
            } catch (Exception e) {
                Log.e(TAG, "Ошибка открытия настроек разрешений оверлея", e);
            }
        }
    }

    public void onOverlayPermissionGranted() {
        if (!TextUtils.isEmpty(pendingPackageName)) {
            String pkg = pendingPackageName;
            pendingPackageName = null;
            openNavigatorPip(pkg);
        }
    }

    public void onLauncherResumed() {
        if (isShowing && pipView != null && windowManager != null && pipParams != null) {
            try {
                windowManager.updateViewLayout(pipView, pipParams);
            } catch (Exception e) {
                Log.w(TAG, "Не удалось обновить положение PiP-окна при возврате в лаунчер", e);
            }
        }
    }

    private String readConfigAppFromDb(String key) {
        try {
            Class<?> helperClass = Class.forName("com.dipartner.desktop.database.ConfigAppDatabaseHelper");
            Method getInstanceMethod = helperClass.getMethod("getInstance", Context.class);
            Object helperInstance = getInstanceMethod.invoke(null, appContext);
            if (helperInstance != null) {
                Method getConfigMethod = helperClass.getMethod("getConfigApp", String.class);
                Object res = getConfigMethod.invoke(helperInstance, key);
                if (res != null) {
                    return res.toString();
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Не удалось прочитать ключ " + key + " из ConfigAppDatabaseHelper", e);
        }
        return "";
    }

    public String resolveNavigatorPackage() {
        String[] keys = {"map_app", "goHomeBtn", "goCompanyBtn"};
        for (String key : keys) {
            String savedPkg = readConfigAppFromDb(key);
            if (!TextUtils.isEmpty(savedPkg) && isPackageInstalled(savedPkg)) {
                return savedPkg;
            }
        }

        if (isPackageInstalled(DEFAULT_NAV_PACKAGE)) {
            return DEFAULT_NAV_PACKAGE;
        }
        if (isPackageInstalled("ru.dublgis.dgismobile")) {
            return "ru.dublgis.dgismobile";
        }
        if (isPackageInstalled("com.google.android.apps.maps")) {
            return "com.google.android.apps.maps";
        }
        return DEFAULT_NAV_PACKAGE;
    }

    public boolean isPackageInstalled(String packageName) {
        if (TextUtils.isEmpty(packageName)) {
            return false;
        }
        try {
            appContext.getPackageManager().getPackageInfo(packageName, 0);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public String getAppLabel(String packageName) {
        try {
            PackageManager pm = appContext.getPackageManager();
            CharSequence label = pm.getApplicationLabel(pm.getApplicationInfo(packageName, 0));
            return label != null ? label.toString() : packageName;
        } catch (Exception e) {
            return packageName;
        }
    }

    public void openNavigatorPip(String requestedPackage) {
        mainHandler.post(() -> {
            String targetPkg = !TextUtils.isEmpty(requestedPackage)
                    ? requestedPackage
                    : resolveNavigatorPackage();

            if (!hasOverlayPermission()) {
                this.pendingPackageName = targetPkg;
                requestOverlayPermission(appContext);
                return;
            }

            if (!isPackageInstalled(targetPkg)) {
                Toast.makeText(appContext, "Навигатор не установлен: " + targetPkg, Toast.LENGTH_SHORT).show();
                return;
            }

            this.activePackageName = targetPkg;
            showOrUpdatePipWindow(targetPkg);
            launchNavigatorForPip(targetPkg);
        });
    }

    public void expandNavigatorFullscreen() {
        mainHandler.post(() -> {
            String pkg = !TextUtils.isEmpty(activePackageName) ? activePackageName : resolveNavigatorPackage();
            hidePip();
            launchNavigatorFullscreen(pkg);
        });
    }

    public void hidePip() {
        mainHandler.post(() -> {
            if (!isShowing || pipView == null || windowManager == null) {
                isShowing = false;
                return;
            }
            try {
                windowManager.removeView(pipView);
            } catch (Exception e) {
                Log.w(TAG, "Ошибка при удалении PiP-окна", e);
            } finally {
                pipView = null;
                pipParams = null;
                isShowing = false;
            }
        });
    }

    public boolean isPipShowing() {
        return isShowing;
    }

    @SuppressLint("ClickableViewAccessibility")
    private void showOrUpdatePipWindow(String packageName) {
        String titleText = "PiP · " + getAppLabel(packageName);

        if (isShowing && pipView != null) {
            TextView titleView = pipView.findViewWithTag("pip_title");
            if (titleView != null) {
                titleView.setText(titleText);
            }
            return;
        }

        int widthPx = dpToPx(360);
        int heightPx = dpToPx(220);

        int layoutType;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            layoutType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
        } else {
            layoutType = WindowManager.LayoutParams.TYPE_PHONE;
        }

        pipParams = new WindowManager.LayoutParams(
                widthPx,
                heightPx,
                layoutType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );
        pipParams.gravity = Gravity.TOP | Gravity.END;
        pipParams.x = dpToPx(24);
        pipParams.y = dpToPx(70);

        FrameLayout container = new FrameLayout(appContext);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#E6141824"));
        bg.setCornerRadius(dpToPx(14));
        bg.setStroke(dpToPx(2), Color.parseColor("#4DABF7"));
        container.setBackground(bg);

        LinearLayout header = new LinearLayout(appContext);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setBackgroundColor(Color.parseColor("#CC1E2433"));
        header.setPadding(dpToPx(12), dpToPx(6), dpToPx(8), dpToPx(6));

        TextView titleView = new TextView(appContext);
        titleView.setTag("pip_title");
        titleView.setText(titleText);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(13f);
        titleView.setMaxLines(1);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        header.addView(titleView, titleLp);

        Button expandBtn = new Button(appContext);
        expandBtn.setText("⛶");
        expandBtn.setTextColor(Color.WHITE);
        expandBtn.setTextSize(13f);
        expandBtn.setBackgroundColor(Color.TRANSPARENT);
        expandBtn.setMinimumWidth(0);
        expandBtn.setMinimumHeight(0);
        expandBtn.setPadding(dpToPx(8), dpToPx(2), dpToPx(8), dpToPx(2));
        expandBtn.setOnClickListener(v -> expandNavigatorFullscreen());
        header.addView(expandBtn);

        Button closeBtn = new Button(appContext);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor("#FF6B6B"));
        closeBtn.setTextSize(13f);
        closeBtn.setBackgroundColor(Color.TRANSPARENT);
        closeBtn.setMinimumWidth(0);
        closeBtn.setMinimumHeight(0);
        closeBtn.setPadding(dpToPx(8), dpToPx(2), dpToPx(4), dpToPx(2));
        closeBtn.setOnClickListener(v -> hidePip());
        header.addView(closeBtn);

        FrameLayout.LayoutParams headerLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                dpToPx(38),
                Gravity.TOP
        );
        container.addView(header, headerLp);

        LinearLayout body = new LinearLayout(appContext);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setGravity(Gravity.CENTER);
        body.setPadding(dpToPx(16), dpToPx(44), dpToPx(16), dpToPx(12));
        body.setOnClickListener(v -> expandNavigatorFullscreen());

        TextView hintView = new TextView(appContext);
        hintView.setText("Навигатор активен в фоне / окне PiP");
        hintView.setTextColor(Color.parseColor("#DCE6F2"));
        hintView.setTextSize(14f);
        hintView.setGravity(Gravity.CENTER);
        body.addView(hintView);

        TextView subHintView = new TextView(appContext);
        subHintView.setText("Нажмите на окно или ⛶ чтобы развернуть");
        subHintView.setTextColor(Color.parseColor("#90A4AE"));
        subHintView.setTextSize(12f);
        subHintView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dpToPx(6);
        body.addView(subHintView, subLp);

        FrameLayout.LayoutParams bodyLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        );
        container.addView(body, bodyLp);

        View.OnTouchListener dragListener = new View.OnTouchListener() {
            private int initialX;
            private int initialY;
            private float initialTouchX;
            private float initialTouchY;
            private boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (pipParams == null || pipView == null) {
                    return false;
                }
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        initialX = pipParams.x;
                        initialY = pipParams.y;
                        initialTouchX = event.getRawX();
                        initialTouchY = event.getRawY();
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (event.getRawX() - initialTouchX);
                        int dy = (int) (event.getRawY() - initialTouchY);
                        if (Math.abs(dx) > dpToPx(6) || Math.abs(dy) > dpToPx(6)) {
                            moved = true;
                        }
                        pipParams.x = Math.max(0, initialX - dx);
                        pipParams.y = Math.max(0, initialY + dy);
                        try {
                            windowManager.updateViewLayout(pipView, pipParams);
                        } catch (Exception e) {
                            Log.w(TAG, "Ошибка перемещения PiP-окна", e);
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            v.performClick();
                        }
                        return true;
                    default:
                        return false;
                }
            }
        };

        header.setOnTouchListener(dragListener);

        try {
            windowManager.addView(container, pipParams);
            pipView = container;
            isShowing = true;
        } catch (Exception e) {
            Log.e(TAG, "Ошибка добавления PiP-окна в WindowManager", e);
            Toast.makeText(appContext, "Не удалось открыть PiP-окно: " + e.getMessage(), Toast.LENGTH_SHORT).show();
            isShowing = false;
        }
    }

    private void launchNavigatorForPip(String packageName) {
        try {
            Intent launchIntent = appContext.getPackageManager().getLaunchIntentForPackage(packageName);
            if (launchIntent == null) {
                launchIntent = new Intent(Intent.ACTION_MAIN);
                launchIntent.setPackage(packageName);
            }
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            appContext.startActivity(launchIntent);
        } catch (Exception e) {
            Log.e(TAG, "Ошибка запуска навигатора для PiP: " + packageName, e);
        }
    }

    private void launchNavigatorFullscreen(String packageName) {
        try {
            Intent launchIntent = appContext.getPackageManager().getLaunchIntentForPackage(packageName);
            if (launchIntent == null) {
                launchIntent = new Intent(Intent.ACTION_MAIN);
                launchIntent.setPackage(packageName);
            }
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            appContext.startActivity(launchIntent);
        } catch (Exception e) {
            Log.e(TAG, "Ошибка разворачивания навигатора: " + packageName, e);
            Toast.makeText(appContext, "Не удалось открыть навигатор", Toast.LENGTH_SHORT).show();
        }
    }

    private int dpToPx(int dp) {
        float density = appContext.getResources().getDisplayMetrics().density;
        return Math.round(dp * density);
    }
}