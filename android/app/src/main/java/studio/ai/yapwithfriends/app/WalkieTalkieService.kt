package studio.ai.yapwithfriends.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import kotlin.math.min

class WalkieTalkieService : Service() {

    companion object {
        const val ACTION_START = "studio.ai.yapwithfriends.app.START"
        const val ACTION_STOP = "studio.ai.yapwithfriends.app.STOP"

        private const val CHANNEL_LISTEN = "yap_listening"
        private const val CHANNEL_LIVE = "yap_live_incoming"
        private const val NOTIF_ID_LISTEN = 1001
        private const val NOTIF_ID_LIVE = 1002

        fun startIfSignedIn(context: Context) {
            if (SessionStore.getToken(context) == null) return
            val intent = Intent(context, WalkieTalkieService::class.java).apply {
                action = ACTION_START
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, WalkieTalkieService::class.java).apply {
                action = ACTION_STOP
            }
            context.startService(intent)
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val client = OkHttpClient.Builder()
        .pingInterval(25, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private var webSocket: WebSocket? = null
    private var audioTrack: AudioTrack? = null
    private var currentCodec: String = "adpcm"
    private var currentSampleRate: Int = 16000
    private var playingBackgroundStream: Boolean = false
    private var wakeLock: PowerManager.WakeLock? = null
    private var reconnectAttempt: Int = 0
    private var stoppedByUser: Boolean = false

    private val reconnectRunnable = Runnable {
        if (!stoppedByUser) connectSocket()
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        startForegroundSafely(buildListeningNotification("Listening for friends"))
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stoppedByUser = true
            teardownStream()
            closeSocket()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        stoppedByUser = false
        startForegroundSafely(buildListeningNotification("Listening for friends"))
        if (SessionStore.getToken(this) == null) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        connectSocket()
        return START_STICKY
    }

    override fun onDestroy() {
        stoppedByUser = true
        handler.removeCallbacksAndMessages(null)
        teardownStream()
        closeSocket()
        client.dispatcher.executorService.shutdown()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundSafely(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIF_ID_LISTEN,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(NOTIF_ID_LISTEN, notification)
        }
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val listenChannel = NotificationChannel(
            CHANNEL_LISTEN,
            "Live listening status",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Keeps Yap ready to play incoming live voice while closed."
            setShowBadge(false)
        }
        nm.createNotificationChannel(listenChannel)

        val liveChannel = NotificationChannel(
            CHANNEL_LIVE,
            "Incoming live voice",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Alerts and vibrates when a friend starts talking."
            enableVibration(true)
        }
        nm.createNotificationChannel(liveChannel)
    }

    private fun buildListeningNotification(status: String): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, WalkieTalkieService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_LISTEN)
            .setSmallIcon(R.drawable.ic_yap_launcher)
            .setContentTitle("Yap")
            .setContentText(status)
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openIntent)
            .addAction(0, "Stop", stopIntent)
            .build()
    }

    private fun showIncomingAlert(senderName: String) {
        val openIntent = PendingIntent.getActivity(
            this,
            2,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notif = NotificationCompat.Builder(this, CHANNEL_LIVE)
            .setSmallIcon(R.drawable.ic_yap_launcher)
            .setContentTitle("$senderName is speaking")
            .setContentText("Playing live")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openIntent)
            .build()
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIF_ID_LIVE, notif)
    }

    private fun clearIncomingAlert() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(NOTIF_ID_LIVE)
    }

    private fun vibrateIncoming() {
        try {
            val pattern = longArrayOf(0, 180, 90, 180)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
            } else {
                @Suppress("DEPRECATION")
                val v = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                v.vibrate(VibrationEffect.createWaveform(pattern, -1))
            }
        } catch (_: Exception) {
            // ignore on devices without vibrator
        }
    }

    private fun connectSocket() {
        if (webSocket != null) return
        val token = SessionStore.getToken(this) ?: return

        val request = Request.Builder()
            .url(BuildConfig.YAP_WS_URL)
            .build()

        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                reconnectAttempt = 0
                val auth = JSONObject()
                    .put("type", "auth")
                    .put("token", token)
                webSocket.send(auth.toString())

                // Report hidden so server knows push alerts remain accurate
                val vis = JSONObject()
                    .put("type", "visibility")
                    .put("hidden", true)
                webSocket.send(vis.toString())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                handleJsonEvent(text)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                if (!playingBackgroundStream || SessionStore.isForeground) return
                val raw = bytes.toByteArray()
                val samples = if (currentCodec == "adpcm") {
                    ImaAdpcmDecoder.decode(raw)
                } else {
                    ImaAdpcmDecoder.decodeRawPcm(raw)
                }
                if (samples.isEmpty()) return
                audioTrack?.write(samples, 0, samples.size)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                this@WalkieTalkieService.webSocket = null
                teardownStream()
                scheduleReconnect()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                this@WalkieTalkieService.webSocket = null
                teardownStream()
                if (code == 4001) {
                    // Invalid or signed-out session — stop cleanly
                    SessionStore.saveToken(this@WalkieTalkieService, null)
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                    return
                }
                scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        if (stoppedByUser || SessionStore.getToken(this) == null) return
        handler.removeCallbacks(reconnectRunnable)
        reconnectAttempt = min(reconnectAttempt + 1, 6)
        val delayMs = min(1000L shl reconnectAttempt, 15_000L)
        handler.postDelayed(reconnectRunnable, delayMs)
    }

    private fun closeSocket() {
        handler.removeCallbacks(reconnectRunnable)
        webSocket?.close(1000, "Stopped")
        webSocket = null
    }

    private fun handleJsonEvent(text: String) {
        val json = try {
            JSONObject(text)
        } catch (_: Exception) {
            return
        }

        when (json.optString("type")) {
            "live:start" -> {
                // Skip native speaker playback while WebView is visible so there is zero echo
                if (SessionStore.isForeground) {
                    playingBackgroundStream = false
                    return
                }
                currentSampleRate = json.optInt("sampleRate", 16000).coerceIn(8000, 48000)
                currentCodec = json.optString("codec", "pcm")
                val senderName = json.optString("fromDisplayName", "A friend")
                beginBackgroundPlayback(currentSampleRate)
                vibrateIncoming()
                showIncomingAlert(senderName)
            }

            "live:end" -> {
                teardownStream()
            }
        }
    }

    private fun beginBackgroundPlayback(sampleRate: Int) {
        teardownStream()
        acquireWakeLock()

        val minBuf = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(sampleRate / 5 * 2)

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBuf * 2)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        track.play()
        audioTrack = track
        playingBackgroundStream = true
    }

    private fun teardownStream() {
        playingBackgroundStream = false
        clearIncomingAlert()
        audioTrack?.let { track ->
            try {
                track.pause()
                track.flush()
                track.stop()
                track.release()
            } catch (_: Exception) {
                // ignore release race
            }
        }
        audioTrack = null
        releaseWakeLock()
    }

    private fun acquireWakeLock() {
        try {
            if (wakeLock == null) {
                val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Yap:LiveVoice")
            }
            if (wakeLock?.isHeld == false) {
                wakeLock?.acquire(65_000L)
            }
        } catch (_: Exception) {
            // ignore wake lock failure
        }
    }

    private fun releaseWakeLock() {
        try {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (_: Exception) {
            // ignore
        }
    }
}
