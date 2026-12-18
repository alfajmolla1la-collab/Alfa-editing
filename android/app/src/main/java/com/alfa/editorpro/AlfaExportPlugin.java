package com.alfa.editorpro;

import android.app.PictureInPictureParams;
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
import android.util.Rational;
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

    private static final String GALLERY_ALBUM = "ALFA Video Pro";
    private final Map<String, ExportSession> sessions = new ConcurrentHashMap<>();

    private static class ExportSession {
        final File tempFile;
        final FileOutputStream stream;
        final String mediaKind;

        ExportSession(File tempFile, FileOutputStream stream, String mediaKind) {
            this.tempFile = tempFile;
            this.stream = stream;
            this.mediaKind = mediaKind;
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
                if (info.isEncoder()) continue;
                for (String type : info.getSupportedTypes()) {
                    if ("video/hevc".equalsIgnoreCase(type)) supportsH265 = true;
                    if ("video/avc".equalsIgnoreCase(type) || "video/hevc".equalsIgnoreCase(type)) {
                        try {
                            MediaCodecInfo.CodecCapabilities caps = info.getCapabilitiesForType(type);
                            MediaCodecInfo.VideoCapabilities vCaps = caps.getVideoCapabilities();
                            if (vCaps != null) {
                                if (vCaps.getSupportedWidths().getUpper() >= 3840) supports4k = true;
                                if (vCaps.getSupportedWidths().getUpper() >= 2560) supports2k = true;
                                if (vCaps.isSizeSupported(1920, 1080) &&
                                    vCaps.getAchievableFrameRatesFor(1920, 1080) != null &&
                                    vCaps.getAchievableFrameRatesFor(1920, 1080).getUpper() >= 55.0) {
                                    supports60fps = true;
                                }
                            }
                        } catch (Exception ignored) {
                            // continue scanning codecs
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
        ret.put("supportsPip", Build.VERSION.SDK_INT >= Build.VERSION_CODES.O);
        ret.put("androidApi", Build.VERSION.SDK_INT);
        ret.put("galleryFolder", "Movies/" + GALLERY_ALBUM);
        call.resolve(ret);
    }

    @PluginMethod
    public void enterPictureInPicture(PluginCall call) {
        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getActivity().runOnUiThread(() -> {
                try {
                    PictureInPictureParams params = new PictureInPictureParams.Builder()
                        .setAspectRatio(new Rational(16, 9))
                        .build();
                    boolean entered = getActivity().enterPictureInPictureMode(params);
                    JSObject ret = new JSObject();
                    ret.put("entered", entered);
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject("Picture-in-Picture failed: " + e.getMessage(), e);
                }
            });
        } else {
            JSObject ret = new JSObject();
            ret.put("entered", false);
            call.resolve(ret);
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

    @PluginMethod
    public void beginTempExport(PluginCall call) {
        try {
            String mediaKind = call.getString("mediaKind", "video");
            String sessionId = UUID.randomUUID().toString();
            File tempDir = new File(getContext().getCacheDir(), "alfa_downloads");
            if (!tempDir.exists() && !tempDir.mkdirs()) {
                call.reject("Could not create temporary download directory.");
                return;
            }
            File tempFile = new File(tempDir, sessionId + ".media.tmp");
            FileOutputStream fos = new FileOutputStream(tempFile, false);
            sessions.put(sessionId, new ExportSession(tempFile, fos, mediaKind));

            JSObject ret = new JSObject();
            ret.put("sessionId", sessionId);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to initialize media write buffer: " + e.getMessage(), e);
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
            call.reject("Invalid or closed download session.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            session.stream.write(bytes);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to write download chunk: " + e.getMessage(), e);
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
        String rawName = call.getString("fileName", "ALFA-Media.mp4");
        String mimeType = call.getString("mimeType", "video/mp4");

        if (sessionId == null) {
            call.reject("Missing sessionId.");
            return;
        }
        ExportSession session = sessions.remove(sessionId);
        if (session == null) {
            call.reject("Download session not found.");
            return;
        }

        try {
            session.stream.flush();
            session.stream.close();
        } catch (IOException e) {
            cleanupTempFileOnly(session.tempFile);
            call.reject("Failed to finalize downloaded media: " + e.getMessage(), e);
            return;
        }

        if (!session.tempFile.exists() || session.tempFile.length() < 64) {
            cleanupTempFileOnly(session.tempFile);
            call.reject("Downloaded file is empty or corrupted.");
            return;
        }

        try {
            boolean isAudio = "audio".equalsIgnoreCase(session.mediaKind) ||
                (mimeType != null && mimeType.toLowerCase(Locale.US).startsWith("audio/"));
            JSObject saved = isAudio
                ? publishAudioToLibrary(session.tempFile, sanitizeUniqueFileName(rawName, ".mp3"), mimeType)
                : publishVideoToGallery(session.tempFile, sanitizeUniqueFileName(rawName, ".mp4"), mimeType);
            call.resolve(saved);
        } catch (Exception e) {
            call.reject("Could not save media to device storage: " + e.getMessage(), e);
        } finally {
            cleanupTempFileOnly(session.tempFile);
        }
    }

    @PluginMethod
    public void saveBase64Video(PluginCall call) {
        String base64Data = call.getString("base64Data");
        String rawName = call.getString("fileName", "ALFA-Video.mp4");
        String mimeType = call.getString("mimeType", "video/mp4");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing base64 video payload.");
            return;
        }

        File tempFile = null;
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            if (bytes.length < 128) {
                call.reject("Video payload is too small.");
                return;
            }
            File tempDir = new File(getContext().getCacheDir(), "alfa_downloads");
            if (!tempDir.exists()) tempDir.mkdirs();
            tempFile = new File(tempDir, UUID.randomUUID().toString() + ".mp4.tmp");
            try (FileOutputStream fos = new FileOutputStream(tempFile, false)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject saved = publishVideoToGallery(tempFile, sanitizeUniqueFileName(rawName, ".mp4"), mimeType);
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
        String rawName = call.getString("fileName", "ALFA-Cover.jpg");
        String mimeType = call.getString("mimeType", "image/jpeg");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing base64 image payload.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            String ext = mimeType != null && mimeType.contains("png") ? ".png" : ".jpg";
            String uniqueName = sanitizeUniqueFileName(rawName, ext);

            ContentResolver resolver = getContext().getContentResolver();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, uniqueName);
                values.put(MediaStore.Images.Media.MIME_TYPE, mimeType);
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + File.separator + GALLERY_ALBUM);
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
                res.put("relativePath", "Pictures/" + GALLERY_ALBUM + "/" + uniqueName);
                res.put("sizeBytes", bytes.length);
                call.resolve(res);
            } else {
                File picsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
                File albumDir = new File(picsDir, GALLERY_ALBUM);
                if (!albumDir.exists() && !albumDir.mkdirs()) {
                    call.reject("Cannot create Pictures/" + GALLERY_ALBUM);
                    return;
                }
                File outFile = new File(albumDir, uniqueName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                MediaScannerConnection.scanFile(getContext(), new String[]{outFile.getAbsolutePath()}, new String[]{mimeType}, null);
                JSObject res = new JSObject();
                res.put("contentUri", Uri.fromFile(outFile).toString());
                res.put("fileName", uniqueName);
                res.put("relativePath", "Pictures/" + GALLERY_ALBUM + "/" + uniqueName);
                res.put("sizeBytes", bytes.length);
                call.resolve(res);
            }
        } catch (Exception e) {
            call.reject("Image save error: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void playExportedVideo(PluginCall call) {
        String uriStr = call.getString("contentUri");
        String mime = call.getString("mimeType", "video/mp4");
        if (uriStr == null || uriStr.isEmpty()) {
            call.reject("Missing contentUri.");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, mime);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No player available for URI: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void shareExportedVideo(PluginCall call) {
        String uriStr = call.getString("contentUri");
        String title = call.getString("title", "ALFA VIDEO PRO Media");
        String mime = call.getString("mimeType", "video/mp4");
        if (uriStr == null || uriStr.isEmpty()) {
            call.reject("Missing contentUri.");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType(mime);
            share.putExtra(Intent.EXTRA_STREAM, uri);
            share.putExtra(Intent.EXTRA_SUBJECT, title);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(share, "Share media");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not share media: " + e.getMessage(), e);
        }
    }

    private JSObject publishVideoToGallery(File sourceFile, String uniqueName, String mimeType) throws IOException {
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
            if (itemUri == null) throw new IOException("MediaStore failed to allocate gallery entry.");

            try (OutputStream out = new BufferedOutputStream(resolver.openOutputStream(itemUri));
                 InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.flush();
            }

            ContentValues publishValues = new ContentValues();
            publishValues.put(MediaStore.Video.Media.IS_PENDING, 0);
            resolver.update(itemUri, publishValues, null, null);

            JSObject res = new JSObject();
            res.put("contentUri", itemUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Movies/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        } else {
            File moviesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES);
            File albumDir = new File(moviesDir, GALLERY_ALBUM);
            if (!albumDir.exists() && !albumDir.mkdirs()) throw new IOException("Cannot create Movies/" + GALLERY_ALBUM);
            File finalTarget = new File(albumDir, uniqueName);
            try (OutputStream out = new BufferedOutputStream(new FileOutputStream(finalTarget));
                 InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.flush();
            }
            MediaScannerConnection.scanFile(getContext(), new String[]{finalTarget.getAbsolutePath()}, new String[]{mimeType}, null);
            Uri shareUri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", finalTarget);
            JSObject res = new JSObject();
            res.put("contentUri", shareUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Movies/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        }
    }

    private JSObject publishAudioToLibrary(File sourceFile, String uniqueName, String mimeType) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        long sizeBytes = sourceFile.length();
        String relativePath = Environment.DIRECTORY_MUSIC + File.separator + GALLERY_ALBUM;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Audio.Media.DISPLAY_NAME, uniqueName);
            values.put(MediaStore.Audio.Media.MIME_TYPE, mimeType);
            values.put(MediaStore.Audio.Media.RELATIVE_PATH, relativePath);
            values.put(MediaStore.Audio.Media.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.Audio.Media.IS_PENDING, 1);

            Uri collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            Uri itemUri = resolver.insert(collection, values);
            if (itemUri == null) throw new IOException("MediaStore failed to allocate audio entry.");

            try (OutputStream out = new BufferedOutputStream(resolver.openOutputStream(itemUri));
                 InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.flush();
            }

            ContentValues publishValues = new ContentValues();
            publishValues.put(MediaStore.Audio.Media.IS_PENDING, 0);
            resolver.update(itemUri, publishValues, null, null);

            JSObject res = new JSObject();
            res.put("contentUri", itemUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Music/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        } else {
            File musicDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC);
            File albumDir = new File(musicDir, GALLERY_ALBUM);
            if (!albumDir.exists() && !albumDir.mkdirs()) throw new IOException("Cannot create Music/" + GALLERY_ALBUM);
            File finalTarget = new File(albumDir, uniqueName);
            try (OutputStream out = new BufferedOutputStream(new FileOutputStream(finalTarget));
                 InputStream in = new BufferedInputStream(new FileInputStream(sourceFile))) {
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.flush();
            }
            MediaScannerConnection.scanFile(getContext(), new String[]{finalTarget.getAbsolutePath()}, new String[]{mimeType}, null);
            Uri shareUri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", finalTarget);
            JSObject res = new JSObject();
            res.put("contentUri", shareUri.toString());
            res.put("fileName", uniqueName);
            res.put("relativePath", "Music/" + GALLERY_ALBUM + "/" + uniqueName);
            res.put("sizeBytes", sizeBytes);
            return res;
        }
    }

    private String sanitizeUniqueFileName(String rawName, String defaultExt) {
        String base = rawName == null ? "ALFA-Media" : rawName.trim();
        base = base.replaceAll("\\.(mp4|webm|mp3|m4a|jpg|jpeg|png|webp)$", "");
        base = base.replaceAll("[^a-zA-Z0-9._ -]", "-").trim();
        if (base.isEmpty()) base = "ALFA-Media";
        String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
        return base + "-" + stamp + defaultExt;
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
