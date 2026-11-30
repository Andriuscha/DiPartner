package com.dipartner.desktop.utils;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.util.Log;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class AppUtils {

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List getInstalledApps(Context context) {
        List appList = new ArrayList();
        PackageManager pm = context.getPackageManager();

        Set<String> processedPackages = new HashSet<>();
        Intent launcherIntent = new Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER);

        List<ResolveInfo> resolveInfos = pm.queryIntentActivities(launcherIntent,
                PackageManager.MATCH_ALL);

        for (ResolveInfo info : resolveInfos) {
            try {
                String packageName = info.activityInfo.packageName;

                if (processedPackages.contains(packageName)) {
                    continue;
                }
                processedPackages.add(packageName);

                if ("com.dipartner.desktop".equals(packageName)) {
                    continue;
                }

                ApplicationInfo appInfo = info.activityInfo.applicationInfo;
                if (pm.getLaunchIntentForPackage(packageName) == null) {
                    continue;
                }

                Map appData = new HashMap();
                appData.put("name", appInfo.loadLabel(pm).toString());
                appData.put("packageName", packageName);
                appData.put("icon", appInfo.loadIcon(pm));
                appList.add(appData);
            } catch (Exception e) {
                Log.w("AppUtils", "Ошибка обработки приложения: " + info.activityInfo.packageName, e);
            }
        }

        sortByLocaleName(appList);
        return appList;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void sortByLocaleName(List appList) {
        final Collator collator = Collator.getInstance(new Locale("ru", "RU"));
        Collections.sort(appList, new Comparator() {
            @Override
            public int compare(Object o1, Object o2) {
                Map app1 = (Map) o1;
                Map app2 = (Map) o2;
                String name1 = String.valueOf(app1.get("name"));
                String name2 = String.valueOf(app2.get("name"));
                return collator.compare(name1, name2);
            }
        });
    }
}