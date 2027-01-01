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
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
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
        const val ACTION_REFRESH = "studio.ai.yapwithfriends.app.REFRESH"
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

        fun refreshSession(context: Context) {
            if (SessionStore.getToken(context) == null) {
                stop(context)
                return
            }
            val intent = Intent(context, WalkieTalkieService::class.java).apply {
                action = ACTION_REFRESH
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
            try {
                context.startService(intent)
            } catch (_: Exception) {
                // ignore if service was not running
            }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val audioLock = Any()
    private val client = OkHttpClient.Builder()
        .pingInterval(25, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    @Volatile
    private var webSocket: WebSocket? = null
    @Volatile
    private var socketGeneration: Long = 0L
    private var connectedToken: String? = null
    private var audioTrack: AudioTrack? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private var currentCodec: String = "adpcm"
    private var currentSampleRate: Int = 16000
    @Volatile
    private var playingBackgroundStream: Boolean = false
    private var wakeLock: PowerManager.WakeLock? = null
    private var reconnectAttempt: Int = 0
    private var stoppedByUser: Boolean = false

    private val reconnectRunnable = Runnable {
        if (!stoppedByUser) connectSocket(forceReconnect = false)
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        startForegroundSafely(buildListeningNotification("Connecting..."))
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
        val token = SessionStore.getToken(this)
        if (token == null) {
            teardownStream()
            closeSocket()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        val tokenChanged = connectedToken != null && connectedToken != token
        val forceReconnect = intent?.action == ACTION_REFRESH && tokenChanged
        if (webSocket == null || forceReconnect) {
            startForegroundSafely(buildListeningNotification("Connecting..."))
        }
        connectSocket(forceReconnect = forceReconnect)
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Keep background listener alive when the user swipes Yap out of Recent Apps
        if (!stoppedByUser && SessionStore.getToken(this) != null) {
            connectSocket(forceReconnect = false)
        }
        super.onTaskRemoved(rootIntent)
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

    private fun updateListeningStatus(status: String) {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIF_ID_LISTEN, buildListeningNotification(status))
        } catch (_: Exception) {
            // ignore notification update failure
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
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(NOTIF_ID_LIVE)
        } catch (_: Exception) {
            // ignore
        }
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

    private fun connectSocket(forceReconnect: Boolean) {
        if (forceReconnect) {
            closeSocket()
        }
        if (webSocket != null) return
        val token = SessionStore.getToken(this) ?: return
        connectedToken = token
        val gen = ++socketGeneration

        val request = Request.Builder()
            .url(BuildConfig.YAP_WS_URL)
            .build()

        val socket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                if (gen != socketGeneration) return
                reconnectAttempt = 0
                val auth = JSONObject()
                    .put("type", "auth")
                    .put("token", token)
                ws.send(auth.toString())

                val vis = JSONObject()
                    .put("type", "visibility")
                    .put("hidden", true)
                ws.send(vis.toString())
            }

            override fun onMessage(ws: WebSocket, text: String) {
                if (gen != socketGeneration) return
                handleJsonEvent(text)
            }

            override fun onMessage(ws: WebSocket, bytes: ByteString) {
                if (gen != socketGeneration) return
                if (!playingBackgroundStream || SessionStore.isForeground) return
                val raw = bytes.toByteArray()
                val samples = if (currentCodec == "adpcm") {
                    ImaAdpcmDecoder.decode(raw)
                } else {
                    ImaAdpcmDecoder.decodeRawPcm(raw)
                }
                if (samples.isEmpty()) return
                synchronized(audioLock) {
                    val track = audioTrack ?: return
                    try {
                        track.write(samples, 0, samples.size)
                    } catch (_: Exception) {
                        // ignore write race during teardown
                    }
                }
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                if (gen != socketGeneration) return
                webSocket = null
                teardownStream()
                updateListeningStatus("Reconnecting...")
                scheduleReconnect()
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                if (gen != socketGeneration) return
                webSocket = null
                teardownStream()
                if (code == 4001) {
                    SessionStore.saveToken(this@WalkieTalkieService, null)
                    connectedToken = null
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                    return
                }
                updateListeningStatus("Reconnecting...")
                scheduleReconnect()
            }
        })
        if (gen == socketGeneration) {
            webSocket = socket
        } else {
            socket.close(1000, "Superseded")
        }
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
        socketGeneration++
        val old = webSocket
        webSocket = null
        connectedToken = null
        old?.close(1000, "Stopped")
    }

    private fun handleJsonEvent(text: String) {
        val json = try {
            JSONObject(text)
        } catch (_: Exception) {
            return
        }

        when (json.optString("type")) {
            "init" -> {
                updateListeningStatus("Connected · listening live")
            }

            "live:start" -> {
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

    private fun requestAudioFocus() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attrs)
                .setWillPauseWhenDucked(false)
                .build()
            audioFocusRequest = req
            am.requestAudioFocus(req)
        } catch (_: Exception) {
            // ignore focus failure
        }
    }

    private fun abandonAudioFocus() {
        try {
            val req = audioFocusRequest ?: return
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            am.abandonAudioFocusRequest(req)
            audioFocusRequest = null
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun beginBackgroundPlayback(sampleRate: Int) {
        teardownStream()
        acquireWakeLock()
        requestAudioFocus()

        synchronized(audioLock) {
            try {
                val minBuf = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                val bufferBytes = if (minBuf > 0) minBuf * 2 else sampleRate / 2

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
                    .setBufferSizeInBytes(bufferBytes)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()

                track.setVolume(AudioTrack.getMaxVolume())
                track.play()
                audioTrack = track
                playingBackgroundStream = true
            } catch (_: Exception) {
                playingBackgroundStream = false
                abandonAudioFocus()
                releaseWakeLock()
            }
        }
    }

    private fun teardownStream() {
        playingBackgroundStream = false
        clearIncomingAlert()
        synchronized(audioLock) {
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
        }
        abandonAudioFocus()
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
