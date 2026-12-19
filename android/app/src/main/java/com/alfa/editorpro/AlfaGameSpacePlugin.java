package com.alfa.editorpro;

import android.app.ActivityManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.opengl.GLES20;
import android.os.BatteryManager;
import android.os.Build;
import android.provider.Settings;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "AlfaGameSpace")
public class AlfaGameSpacePlugin extends Plugin {

    private static final String EIGHT_BALL_POOL_PKG = "com.miniclip.eightballpool";

    @PluginMethod
    public void getDeviceTelemetry(PluginCall call) {
        Context ctx = getContext();
        JSObject res = new JSObject();

        // RAM usage
        ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
        if (am != null) {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            long totalMb = mi.totalMem / (1024L * 1024L);
            long availMb = mi.availMem / (1024L * 1024L);
            long usedMb = Math.max(0L, totalMb - availMb);
            res.put("ramTotalMb", totalMb);
            res.put("ramUsedMb", usedMb);
            res.put("ramFreeMb", availMb);
            res.put("ramPercent", totalMb > 0 ? Math.round((usedMb * 100f) / totalMb) : 0);
            res.put("lowMemory", mi.lowMemory);
        }

        // CPU info
        res.put("cpuCores", Runtime.getRuntime().availableProcessors());
        res.put("cpuAbi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "arm64-v8a");
        res.put("hardware", Build.HARDWARE != null ? Build.HARDWARE : "Android SoC");
        res.put("deviceModel", (Build.MANUFACTURER + " " + Build.MODEL).trim());
        res.put("androidVersion", Build.VERSION.RELEASE);
        res.put("androidSdk", Build.VERSION.SDK_INT);

        // GPU / OpenGL ES info (never requires Vulkan 1.3)
        String glRenderer = "OpenGL ES 3.x Compatible";
        try {
            String raw = GLES20.glGetString(GLES20.GL_RENDERER);
            if (raw != null && !raw.trim().isEmpty()) {
                glRenderer = raw.trim();
            }
        } catch (Exception ignored) {
            // Safe fallback when called off GL thread
        }
        if (glRenderer.contains("OpenGL ES") && Build.HARDWARE != null) {
            String hw = Build.HARDWARE.toLowerCase(Locale.US);
            if (hw.contains("mt6768") || hw.contains("mt6769") || hw.contains("mt6833") || hw.contains("mt6853") || hw.contains("mt6789")) {
                glRenderer = "ARM Mali-G57 MC2 (OpenGL ES 3.2)";
            }
        }
        res.put("gpuRenderer", glRenderer);
        res.put("openglSupported", true);
        res.put("vulkanRequired", false);

        // Battery & temperature
        IntentFilter batFilter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
        Intent batIntent = ctx.registerReceiver(null, batFilter);
        if (batIntent != null) {
            int level = batIntent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
            int scale = batIntent.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            int status = batIntent.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            int tempTenths = batIntent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0);
            int pct = (level >= 0 && scale > 0) ? Math.round((level * 100f) / scale) : -1;
            boolean charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL;
            res.put("batteryPercent", pct);
            res.put("batteryCharging", charging);
            if (tempTenths > 0) {
                res.put("temperatureC", Math.round(tempTenths / 10f * 10f) / 10f);
            }
        }

        // Network state & link speed
        String netType = "Offline";
        int downKbps = 0;
        ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Network active = cm.getActiveNetwork();
            if (active != null) {
                NetworkCapabilities caps = cm.getNetworkCapabilities(active);
                if (caps != null) {
                    if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                        netType = "Wi-Fi";
                    } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) {
                        netType = "Mobile Data";
                    } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) {
                        netType = "Ethernet";
                    } else {
                        netType = "Connected";
                    }
                    downKbps = caps.getLinkDownstreamBandwidthKbps();
                }
            }
        }
        res.put("networkType", netType);
        res.put("downlinkMbps", downKbps > 0 ? Math.round((downKbps / 1000f) * 10f) / 10f : 0);

        // Current volume & DND policy state
        AudioManager audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        if (audio != null) {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int cur = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
            res.put("volumePercent", max > 0 ? Math.round((cur * 100f) / max) : 50);
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            res.put("dndAccessGranted", nm.isNotificationPolicyAccessGranted());
            res.put("dndActive", nm.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL);
        } else {
            res.put("dndAccessGranted", false);
            res.put("dndActive", false);
        }

        call.resolve(res);
    }

    @PluginMethod
    public void detectGames(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        JSObject result = new JSObject();
        boolean eightBallInstalled = false;
        String eightBallVersion = "";

        try {
            PackageInfo pi = pm.getPackageInfo(EIGHT_BALL_POOL_PKG, 0);
            eightBallInstalled = true;
            eightBallVersion = pi.versionName != null ? pi.versionName : "Installed";
        } catch (PackageManager.NameNotFoundException ignored) {
            eightBallInstalled = false;
        }

        JSArray installedApps = new JSArray();
        try {
            Intent launchIntent = new Intent(Intent.ACTION_MAIN, null);
            launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> list = pm.queryIntentActivities(launchIntent, 0);
            String selfPkg = getContext().getPackageName();

            for (ResolveInfo ri : list) {
                if (ri.activityInfo == null) continue;
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(selfPkg)) continue;

                ApplicationInfo appInfo = ri.activityInfo.applicationInfo;
                boolean isGame = false;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    isGame = appInfo.category == ApplicationInfo.CATEGORY_GAME;
                }
                if (pkg.equals(EIGHT_BALL_POOL_PKG) || isGame || pkg.contains("pool") || pkg.contains("game")) {
                    JSObject item = new JSObject();
                    item.put("packageName", pkg);
                    item.put("name", String.valueOf(ri.loadLabel(pm)));
                    item.put("isEightBallPool", pkg.equals(EIGHT_BALL_POOL_PKG));
                    installedApps.put(item);
                }
                if (installedApps.length() >= 30) break;
            }
        } catch (Exception ignored) {
            // Safe fallback on restricted Android profiles
        }

        result.put("eightBallInstalled", eightBallInstalled);
        result.put("eightBallPackage", EIGHT_BALL_POOL_PKG);
        result.put("eightBallVersion", eightBallVersion);
        result.put("detectedGames", installedApps);
        call.resolve(result);
    }

    @PluginMethod
    public void launchGame(PluginCall call) {
        String pkg = call.getString("packageName", EIGHT_BALL_POOL_PKG);
        if (pkg == null || pkg.trim().isEmpty()) {
            pkg = EIGHT_BALL_POOL_PKG;
        }
        PackageManager pm = getContext().getPackageManager();
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        JSObject res = new JSObject();

        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launch);
            res.put("launched", true);
            res.put("openedStore", false);
            call.resolve(res);
            return;
        }

        // Not installed — safely open Google Play Store listing
        try {
            Intent storeIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
            storeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(storeIntent);
            res.put("launched", false);
            res.put("openedStore", true);
            call.resolve(res);
        } catch (Exception e) {
            Intent webStore = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
            webStore.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(webStore);
            res.put("launched", false);
            res.put("openedStore", true);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void toggleDnd(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        JSObject res = new JSObject();
        if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (!nm.isNotificationPolicyAccessGranted()) {
                Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
                res.put("needsPermission", true);
                res.put("dndActive", false);
                call.resolve(res);
                return;
            }
            boolean currentlyOn = nm.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL;
            nm.setInterruptionFilter(
                currentlyOn
                    ? NotificationManager.INTERRUPTION_FILTER_ALL
                    : NotificationManager.INTERRUPTION_FILTER_PRIORITY
            );
            res.put("needsPermission", false);
            res.put("dndActive", !currentlyOn);
            call.resolve(res);
            return;
        }
        res.put("needsPermission", false);
        res.put("dndActive", false);
        call.resolve(res);
    }

    @PluginMethod
    public void setWindowBrightness(PluginCall call) {
        final float level = Math.max(0.08f, Math.min(1.0f, call.getDouble("level", 0.85).floatValue()));
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getActivity().getWindow().getAttributes();
                lp.screenBrightness = level;
                getActivity().getWindow().setAttributes(lp);
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void setMediaVolume(PluginCall call) {
        int pct = Math.max(0, Math.min(100, call.getInt("level", 70)));
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (audio != null) {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int target = Math.round((pct / 100f) * max);
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, AudioManager.FLAG_SHOW_UI);
        }
        call.resolve();
    }

    @PluginMethod
    public void setOrientationMode(PluginCall call) {
        String mode = call.getString("mode", "auto");
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if ("landscape".equals(mode)) {
                    getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                } else if ("portrait".equals(mode)) {
                    getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                } else {
                    getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void openSystemSettings(PluginCall call) {
        String target = call.getString("target", "wifi");
        Intent intent;
        switch (target) {
            case "display":
                intent = new Intent(Settings.ACTION_DISPLAY_SETTINGS);
                break;
            case "sound":
                intent = new Intent(Settings.ACTION_SOUND_SETTINGS);
                break;
            case "dnd":
                intent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    : new Intent(Settings.ACTION_SOUND_SETTINGS);
                break;
            case "battery":
                intent = new Intent(Intent.ACTION_POWER_USAGE_SUMMARY);
                break;
            default:
                intent = new Intent(Settings.ACTION_WIFI_SETTINGS);
                break;
        }
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open Android settings: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void setKeepScreenOn(PluginCall call) {
        final boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if (active) {
                    getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }
        call.resolve();
    }
}
