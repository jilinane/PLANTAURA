package com.jilinane.plantaura;

import android.Manifest;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import android.content.pm.PackageManager;

import android.graphics.Insets;

import android.net.Uri;

import android.os.Build;
import android.os.Bundle;

import android.util.AtomicFile;

import android.view.WindowInsets;

import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;

import java.nio.charset.StandardCharsets;

import java.text.SimpleDateFormat;

import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity {

    private WebView web;

    private ValueCallback<Uri[]> fileCallback;

    private static final int FILE_REQUEST = 101;

    private static final String CHANNEL =
        "plantaura_watering";

    private static final String ACTION =
        "com.jilinane.plantaura.REMINDER";

    @Override
    protected void onCreate(Bundle bundle) {

        super.onCreate(bundle);

        FrameLayout root = new FrameLayout(this);

        web = new WebView(this);

        root.addView(
            web,
            new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        );

        setContentView(root);

        if (Build.VERSION.SDK_INT >= 30) {

            getWindow().setDecorFitsSystemWindows(false);

            root.setOnApplyWindowInsetsListener(
                (view, windowInsets) -> {

                    Insets insets =
                        windowInsets.getInsets(
                            WindowInsets.Type.systemBars()
                            | WindowInsets.Type.displayCutout()
                            | WindowInsets.Type.ime()
                        );

                    view.setPadding(
                        insets.left,
                        insets.top,
                        insets.right,
                        insets.bottom
                    );

                    return windowInsets;
                }
            );

            root.requestApplyInsets();
        }

        WebSettings settings = web.getSettings();

        settings.setJavaScriptEnabled(true);

        settings.setDomStorageEnabled(true);

        settings.setAllowFileAccess(true);

        settings.setAllowContentAccess(true);

        settings.setAllowFileAccessFromFileURLs(false);

        settings.setAllowUniversalAccessFromFileURLs(false);

        settings.setBlockNetworkLoads(true);

        settings.setTextZoom(100);

        web.addJavascriptInterface(
            new Bridge(),
            "Android"
        );

        web.setWebViewClient(new WebViewClient() {

            @Override
            public boolean shouldOverrideUrlLoading(
                WebView view,
                WebResourceRequest request
            ) {
                return true;
            }

        });

        web.setWebChromeClient(new WebChromeClient() {

            @Override
            public boolean onShowFileChooser(
                WebView view,
                ValueCallback<Uri[]> callback,
                FileChooserParams params
            ) {

                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }

                fileCallback = callback;

                Intent intent =
                    new Intent(Intent.ACTION_GET_CONTENT);

                intent.addCategory(
                    Intent.CATEGORY_OPENABLE
                );

                intent.setType("image/*");

                try {

                    startActivityForResult(
                        Intent.createChooser(
                            intent,
                            "Выберите фотографию"
                        ),
                        FILE_REQUEST
                    );

                } catch (Exception e) {

                    fileCallback.onReceiveValue(null);

                    fileCallback = null;
                }

                return true;
            }

        });

        web.loadUrl(
            "file:///android_asset/index.html"
        );

        createChannel(this);

        if (Build.VERSION.SDK_INT >= 33) {

            if (checkSelfPermission(
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED) {

                requestPermissions(
                    new String[]{
                        Manifest.permission.POST_NOTIFICATIONS
                    },
                    200
                );
            }

            getOnBackInvokedDispatcher()
                .registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher
                    .PRIORITY_DEFAULT,
                    this::handleBack
                );
        }

        scheduleReminder(this);
    }

    private void handleBack() {

        web.evaluateJavascript(
            "handleBack()",
            result -> {

                if (!"true".equals(result)) {
                    moveTaskToBack(true);
                }

            }
        );
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onActivityResult(
        int requestCode,
        int resultCode,
        Intent data
    ) {

        super.onActivityResult(
            requestCode,
            resultCode,
            data
        );

        if (requestCode == FILE_REQUEST &&
            fileCallback != null) {

            Uri[] results =
                WebChromeClient.FileChooserParams
                .parseResult(resultCode, data);

            fileCallback.onReceiveValue(results);

            fileCallback = null;
        }
    }

    @Override
    protected void onDestroy() {

        if (fileCallback != null) {

            fileCallback.onReceiveValue(null);

            fileCallback = null;
        }

        if (web != null) {

            web.removeJavascriptInterface("Android");

            web.destroy();
        }

        super.onDestroy();
    }

    public class Bridge {

        @JavascriptInterface
        public String load() {

            return readData(MainActivity.this);
        }

        @JavascriptInterface
        public boolean save(String json) {

            try {

                JSONObject data =
                    new JSONObject(json);

                JSONArray plants =
                    data.getJSONArray("plants");

                JSONObject settings =
                    data.getJSONObject("settings");

                JSONArray reminders =
                    new JSONArray();

                for (int i = 0;
                     i < plants.length();
                     i++) {

                    JSONObject p =
                        plants.getJSONObject(i);

                    if (!p.optBoolean(
                        "notify", true
                    )) {
                        continue;
                    }

                    JSONObject item =
                        new JSONObject();

                    item.put(
                        "id",
                        p.optInt("id")
                    );

                    item.put(
                        "name",
                        p.optString("name")
                    );

                    item.put(
                        "next",
                        p.optString("next")
                    );

                    reminders.put(item);
                }

                if (!writeData(
                    MainActivity.this,
                    json
                )) {
                    return false;
                }

                getSharedPreferences(
                    "reminders",
                    MODE_PRIVATE
                )
                .edit()
                .putString(
                    "plants",
                    reminders.toString()
                )
                .putString(
                    "time",
                    settings.optString(
                        "time","09:00"
                    )
                )
                .putBoolean(
                    "enabled",
                    settings.optBoolean(
                        "notifications",true
                    )
                )
                .apply();

                scheduleReminder(
                    MainActivity.this
                );

                return true;

            } catch (Exception e) {

                e.printStackTrace();

                return false;
            }
        }

        @JavascriptInterface
        public void testNotification() {

            showNotification(
                MainActivity.this,
                "PlantAura",
                "Уведомления работают"
            );
        }
    }

    private static synchronized boolean writeData(
        Context context,
        String json
    ) {

        AtomicFile file = new AtomicFile(
            new File(
                context.getFilesDir(),
                "plants.json"
            )
        );

        FileOutputStream output = null;

        try {

            output = file.startWrite();

            output.write(
                json.getBytes(
                    StandardCharsets.UTF_8
                )
            );

            file.finishWrite(output);

            return true;

        } catch (Exception e) {

            if (output != null) {
                file.failWrite(output);
            }

            return false;
        }
    }

    private static synchronized String readData(
        Context context
    ) {

        AtomicFile file = new AtomicFile(
            new File(
                context.getFilesDir(),
                "plants.json"
            )
        );

        try {

            return new String(
                file.readFully(),
                StandardCharsets.UTF_8
            );

        } catch (Exception e) {

            return "";
        }
    }

    private static void createChannel(
        Context context
    ) {

        NotificationChannel channel =
            new NotificationChannel(
                CHANNEL,
                "Полив растений",
                NotificationManager.IMPORTANCE_HIGH
            );

        channel.setDescription(
            "Напоминания PlantAura"
        );

        channel.enableVibration(true);

        NotificationManager manager =
            context.getSystemService(
                NotificationManager.class
            );

        manager.createNotificationChannel(
            channel
        );
    }

    private static void scheduleReminder(
        Context context
    ) {

        try {

            SharedPreferences prefs =
                context.getSharedPreferences(
                    "reminders",
                    Context.MODE_PRIVATE
                );

            AlarmManager alarm =
                context.getSystemService(
                    AlarmManager.class
                );

            Intent intent = new Intent(
                context,
                ReminderReceiver.class
            );

            intent.setAction(ACTION);

            PendingIntent pending =
                PendingIntent.getBroadcast(
                    context,
                    100,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT |
                    PendingIntent.FLAG_IMMUTABLE
                );

            alarm.cancel(pending);

            if (!prefs.getBoolean(
                "enabled",true
            )) {
                return;
            }

            String time = prefs.getString(
                "time","09:00"
            );

            String[] parts = time.split(":");

            Calendar calendar =
                Calendar.getInstance();

            calendar.set(
                Calendar.HOUR_OF_DAY,
                Integer.parseInt(parts[0])
            );

            calendar.set(
                Calendar.MINUTE,
                Integer.parseInt(parts[1])
            );

            calendar.set(Calendar.SECOND,0);

            calendar.set(Calendar.MILLISECOND,0);

            if (calendar.getTimeInMillis()
                <= System.currentTimeMillis()) {

                calendar.add(
                    Calendar.DAY_OF_YEAR,1
                );
            }

            alarm.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                calendar.getTimeInMillis(),
                pending
            );

        } catch (Exception e) {

            e.printStackTrace();
        }
    }

    private static void showNotification(
        Context context,
        String title,
        String text
    ) {

        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED) {

            return;
        }

        createChannel(context);

        Intent open = new Intent(
            context,
            MainActivity.class
        );

        open.addFlags(
            Intent.FLAG_ACTIVITY_CLEAR_TOP |
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        );

        PendingIntent pending =
            PendingIntent.getActivity(
                context,
                101,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT |
                PendingIntent.FLAG_IMMUTABLE
            );

        Notification notification =
            new Notification.Builder(
                context,
                CHANNEL
            )
            .setSmallIcon(
                android.R.drawable.ic_popup_reminder
            )
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(
                new Notification.BigTextStyle()
                .bigText(text)
            )
            .setContentIntent(pending)
            .setAutoCancel(true)
            .build();

        NotificationManager manager =
            context.getSystemService(
                NotificationManager.class
            );

        manager.notify(1001,notification);
    }

    public static class ReminderReceiver
        extends BroadcastReceiver {

        @Override
        public void onReceive(
            Context context,
            Intent intent
        ) {

            try {

                if (!ACTION.equals(
                    intent.getAction()
                )) {
                    return;
                }

                SharedPreferences prefs =
                    context.getSharedPreferences(
                        "reminders",
                        Context.MODE_PRIVATE
                    );

                if (!prefs.getBoolean(
                    "enabled",true
                )) {
                    return;
                }

                JSONArray plants =
                    new JSONArray(
                        prefs.getString(
                            "plants","[]"
                        )
                    );

                String today =
                    new SimpleDateFormat(
                        "yyyy-MM-dd",
                        Locale.US
                    ).format(new Date());

                StringBuilder text =
                    new StringBuilder();

                int count = 0;

                for (int i = 0;
                     i < plants.length();
                     i++) {

                    JSONObject p =
                        plants.getJSONObject(i);

                    String next =
                        p.optString("next");

                    if (!next.isEmpty() &&
                        next.compareTo(today)<=0) {

                        count++;

                        if (count<=12) {

                            text.append("№")
                            .append(p.optInt("id"))
                            .append(" — ")
                            .append(
                                p.optString("name")
                            )
                            .append("\n");
                        }
                    }
                }

                if (count>12) {

                    text.append("И ещё ")
                    .append(count-12)
                    .append(" растений");
                }

                if (count>0) {

                    showNotification(
                        context,
                        "Проверить растения: "+count,
                        text.toString()
                    );
                }

            } catch (Exception e) {

                e.printStackTrace();

            } finally {

                scheduleReminder(context);
            }
        }
    }
}
