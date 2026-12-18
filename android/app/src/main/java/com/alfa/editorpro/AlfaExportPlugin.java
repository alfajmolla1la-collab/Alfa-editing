package com.alfa.editorpro;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "AlfaExport")
public class AlfaExportPlugin extends Plugin {

    private static final String GALLERY_ALBUM = "ALFA Editor";
    private final Map<String, ExportSession> sessions = new ConcurrentHashMap<>();

    private static class ExportSession {
        final File tempFile;
        final FileOutputStream stream;

        ExportSession(File tempFile, FileOutputStream stream) {
            this.tempFile = tempFile;
            this.stream = stream;
        }
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        boolean supportsH265 = false;
        boolean supports4k = false;
        boolean supports2k = false;
        boolean supports60fps = false;

        try {
            MediaCodecList list = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
            for (MediaCodecInfo info : list.getCodecInfos()) {
                if (!info.isEncoder()) continue;
                for (String type : info.getSupportedTypes()) {
                    if ("video/hevc".equalsIgnoreCase(type)) {
                        supportsH265 = true;
                    }
                    if ("video/avc".equalsIgnoreCase(type) || "video/hevc".equalsIgnoreCase(type)) {
                        try {
                            MediaCodecInfo.CodecCapabilities caps = info.getCapabilitiesForType(type);
                            MediaCodecInfo.VideoCapabilities vCaps = caps.getVideoCapabilities();
                            if (vCaps != null) {
                                if (vCaps.getSupportedWidths().getUpper() >= 3840 ||
                                    vCaps.getSupportedHeights().getUpper() >= 3840) {
                                    supports4k = true;
                                }
                                if (vCaps.getSupportedWidths().getUpper() >= 2560 ||
                                    vCaps.getSupportedHeights().getUpper() >= 2560) {
                                    supports2k = true;
                                }
                                if (vCaps.isSizeSupported(1920, 1080) &&
                                    vCaps.getAchievableFrameRatesFor(1920, 1080) != null &&
                                    vCaps.getAchievableFrameRatesFor(1920, 1080).getUpper() >= 55.0) {
                                    supports60fps = true;
                                }
                            }
                        } catch (Exception ignored) {
                            // Some vendor codecs throw on query; continue scanning
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            supports2k = true;
            supports60fps = true;
        }

        JSObject ret = new JSObject();
        ret.put("supportsH265", supportsH265);
        ret.put("supports4k", supports4k);
        ret.put("supports2k", supports2k || supports4k);
        ret.put("supports60fps", supports60fps || Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
        ret.put("supportsSmartHdr", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
        ret.put("androidApi", Build.VERSION.SDK_INT);
        ret.put("galleryFolder", "Movies/" + GALLERY_ALBUM);
        call.resolve(ret);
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

    @PluginMethod
    public void beginTempExport(PluginCall call) {
        try {
            String sessionId = UUID.randomUUID().toString();
            File tempDir = new File(getContext().getCacheDir(), "alfa_exports");
            if (!tempDir.exists() && !tempDir.mkdirs()) {
                call.reject("Could not create temporary export cache directory.");
                return;
            }
            File tempFile = new File(tempDir, sessionId + ".mp4.tmp");
            FileOutputStream fos = new FileOutputStream(tempFile, false);
            sessions.put(sessionId, new ExportSession(tempFile, fos));

            JSObject ret = new JSObject();
            ret.put("sessionId", sessionId);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to initialize native export buffer: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void appendTempChunk(PluginCall call) {
        String sessionId = call.getString("sessionId");
        String base64Data = call.getString("base64Data");
        if (sessionId == null || base64Data == null) {
            call.reject("Missing sessionId or chunk data.");
            return;
        }
        ExportSession session = sessions.get(sessionId);
        if (session == null) {
            call.reject("Invalid or closed export session.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            session.stream.write(bytes);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to write export chunk: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void abortTempExport(PluginCall call) {
        String sessionId = call.getString("sessionId");
        if (sessionId != null) {
            ExportSession session = sessions.remove(sessionId);
            cleanupSession(session);
        }
        call.resolve();
    }

    @PluginMethod
    public void commitTempExport(PluginCall call) {
        String sessionId = call.getString("sessionId");
        String rawName = call.getString("fileName", "ALFA-Export.mp4");
        String mimeType = call.getString("mimeType", "video/mp4");

        if (sessionId == null) {
            call.reject("Missing sessionId.");
            return;
        }
        ExportSession session = sessions.remove(sessionId);
        if (session == null) {
            call.reject("Export session not found.");
            return;
        }

        try {
            session.stream.flush();
            session.stream.close();
        } catch (IOException e) {
            cleanupTempFileOnly(session.tempFile);
            call.reject("Failed to finalize buffered MP4: " + e.getMessage(), e);
            return;
        }

        if (!session.tempFile.exists() || session.tempFile.length() < 128) {
            cleanupTempFileOnly(session.tempFile);
            call.reject("Exported video buffer is empty or corrupted.");
            return;
        }

        try {
            JSObject saved = publishFileToGallery(session.tempFile, sanitizeUniqueFileName(rawName), mimeType);
            call.resolve(saved);
        } catch (Exception e) {
            call.reject("Could not save video to Gallery: " + e.getMessage(), e);
        } finally {
            cleanupTempFileOnly(session.tempFile);
        }
    }

    @PluginMethod
    public void saveBase64Video(PluginCall call) {
        String base64Data = call.getString("base64Data");
        String rawName = call.getString("fileName", "ALFA-Export.mp4");
        String mimeType = call.getString("mimeType", "video/mp4");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing base64 video payload.");
            return;
        }

        File tempFile = null;
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            if (bytes.length < 128) {
                call.reject("Exported video payload is too small.");
                return;
            }
            File tempDir = new File(getContext().getCacheDir(), "alfa_exports");
            if (!tempDir.exists()) tempDir.mkdirs();
            tempFile = new File(tempDir, UUID.randomUUID().toString() + ".mp4.tmp");
            try (FileOutputStream fos = new FileOutputStream(tempFile, false)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject saved = publishFileToGallery(tempFile, sanitizeUniqueFileName(rawName), mimeType);
            call.resolve(saved);
        } catch (Exception e) {
            call.reject("Gallery save error: " + e.getMessage(), e);
        } finally {
            if (tempFile != null) cleanupTempFileOnly(tempFile);
        }
    }

    @PluginMethod
    public void saveImageToGallery(PluginCall call) {
        String base64Data = call.getString("base64Data");
        String rawName = call.getString("fileName", "ALFA-Wallpaper.jpg");
        String mimeType = call.getString("mimeType", "image/jpeg");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing base64 image payload.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            if (bytes.length < 64) {
                call.reject("Image payload is too small.");
                return;
            }
            String safeBase = (rawName == null ? "ALFA-Wallpaper" : rawName.trim())
                .replaceAll("\\.(jpg|jpeg|png|webp)$", "")
                .replaceAll("[^a-zA-Z0-9._ -]", "-")
                .trim();
            if (safeBase.isEmpty()) safeBase = "ALFA-Wallpaper";
            String ext = mimeType != null && mimeType.contains("png") ? ".png" : ".jpg";
            String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
            String uniqueName = safeBase + "-" + stamp + ext;
            String albumName = "ALFA Gaming Hub";

            ContentResolver resolver = getContext().getContentResolver();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, uniqueName);
                values.put(MediaStore.Images.Media.MIME_TYPE, mimeType);
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + File.separator + albumName);
                values.put(MediaStore.Images.Media.DATE_ADDED, System.currentTimeMillis() / 1000L);
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                Uri itemUri = resolver.insert(collection, values);
                if (itemUri == null) {
                    call.reject("MediaStore failed to create image entry.");
                    return;
                }
                try (OutputStream out = new BufferedOutputStream(resolver.openOutputStream(itemUri))) {
                    out.write(bytes);
                    out.flush();
                }
                ContentValues pub = new ContentValues();
                pub.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(itemUri, pub, null, null);

                JSObject res = new JSObject();
                res.put("contentUri", itemUri.toString());
                res.put("fileName", uniqueName);
                res.put("relativePath", "Pictures/" + albumName + "/" + uniqueName);
                res.put("sizeBytes", bytes.length);
                call.resolve(res);
            } else {
                File picsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
                File albumDir = new File(picsDir, albumName);
                if (!albumDir.exists() && !albumDir.mkdirs()) {
                    call.reject("Cannot create Pictures/" + albumName);
                    return;
                }
                File outFile = new File(albumDir, uniqueName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                MediaScannerConnection.scanFile(
                    getContext(),
                    new String[]{outFile.getAbsolutePath()},
                    new String[]{mimeType},
                    null
                );
                JSObject res = new JSObject();
                res.put("contentUri", Uri.fromFile(outFile).toString());
                res.put("fileName", uniqueName);
                res.put("relativePath", "Pictures/" + albumName + "/" + uniqueName);
                res.put("sizeBytes", bytes.length);
                call.resolve(res);
            }
        } catch (Exception e) {
            call.reject("Wallpaper save error: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void playExportedVideo(PluginCall call) {
        String uriStr = call.getString("contentUri");
        if (uriStr == null || uriStr.isEmpty()) {
            call.reject("Missing contentUri.");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "video/mp4");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No video player available for URI: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void shareExportedVideo(PluginCall call) {
        String uriStr = call.getString("contentUri");
        String title = call.getString("title", "ALFA EDITOR PRO Video");
        if (uriStr == null || uriStr.isEmpty()) {
            call.reject("Missing contentUri.");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType("video/mp4");
            share.putExtra(Intent.EXTRA_STREAM, uri);
            share.putExtra(Intent.EXTRA_SUBJECT, title);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(share, "Share exported video");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not share video: " + e.getMessage(), e);
        }
    }

    private JSObject publishFileToGallery(File sourceFile, String uniqueName, String mimeType) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        long sizeBytes = sourceFile.length();
        String relativePath = Environment.DIRECTORY_MOVIES + File.separator + GALLERY_ALBUM;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Video.Media.DISPLAY_NAME, uniqueName);
            values.put(MediaStore.Video.Media.MIME_TYPE, mimeType);
            values.put(MediaStore.Video.Media.RELATIVE_PATH, relativePath);
            values.put(MediaStore.Video.Media.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.Video.Media.DATE_TAKEN, System.currentTimeMillis());
            values.put(MediaStore.Video.Media.IS_PENDING, 1);

            Uri collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            Uri itemUri = resolver.insert(collection, values);
            if (itemUri == null) {
                throw new IOException("MediaStore failed to allocate gallery entry.");
            }

            try {
                try (OutputStream out = new BufferedOutputStream(resolver.openOutputStream(itemUri));
                     InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                    byte[] buffer = new byte[65536];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                    }
                    out.flush();
                }

                ContentValues publishValues = new ContentValues();
                publishValues.put(MediaStore.Video.Media.IS_PENDING, 0);
                resolver.update(itemUri, publishValues, null, null);
            } catch (Exception writeErr) {
                try {
                    resolver.delete(itemUri, null, null);
                } catch (Exception ignored) {
                    // ignore cleanup failure
                }
                if (writeErr instanceof IOException) throw (IOException) writeErr;
                throw new IOException(writeErr.getMessage(), writeErr);
            }

            JSObject res = new JSObject();
            res.put("contentUri", itemUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Movies/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        } else {
            File moviesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES);
            File albumDir = new File(moviesDir, GALLERY_ALBUM);
            if (!albumDir.exists() && !albumDir.mkdirs()) {
                throw new IOException("Cannot create Movies/" + GALLERY_ALBUM + " directory.");
            }
            File partialTarget = new File(albumDir, "." + uniqueName + ".partial");
            File finalTarget = new File(albumDir, uniqueName);
            try (OutputStream out = new BufferedOutputStream(new FileOutputStream(partialTarget));
                 InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                }
                out.flush();
            }
            if (!partialTarget.renameTo(finalTarget)) {
                partialTarget.delete();
                throw new IOException("Could not finalize MP4 in Movies/" + GALLERY_ALBUM);
            }

            MediaScannerConnection.scanFile(
                getContext(),
                new String[]{finalTarget.getAbsolutePath()},
                new String[]{mimeType},
                null
            );

            Uri shareUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                finalTarget
            );

            JSObject res = new JSObject();
            res.put("contentUri", shareUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Movies/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        }
    }

    private String sanitizeUniqueFileName(String rawName) {
        String base = rawName == null ? "ALFA-Export" : rawName.trim();
        base = base.replaceAll("\\.mp4$", "");
        base = base.replaceAll("[^a-zA-Z0-9._ -]", "-").trim();
        if (base.isEmpty()) base = "ALFA-Export";
        String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
        return base + "-" + stamp + ".mp4";
    }

    private void cleanupSession(ExportSession session) {
        if (session == null) return;
        try {
            session.stream.close();
        } catch (IOException ignored) {
            // ignore
        }
        cleanupTempFileOnly(session.tempFile);
    }

    private void cleanupTempFileOnly(File file) {
        if (file != null && file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
    }
}
