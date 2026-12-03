package app.vidaamuyarchi.watch

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import kotlinx.coroutines.*

/** Keeps Health Connect -> website latency to about a minute while the phone is on. Runs as a quiet foreground service. */
class LiveSyncService : Service() {
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private var job: Job? = null

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("live", "Live sync", NotificationManager.IMPORTANCE_MIN))
        val n = Notification.Builder(this, "live").setContentTitle("Vidaamuyarchi live sync").setContentText("Sending watch data every minute")
            .setSmallIcon(android.R.drawable.ic_popup_sync).setOngoing(true).build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC) else startForeground(1, n)
        if (job?.isActive != true) job = scope.launch {
            while (isActive) {
                try {
                    if (Supabase.signedIn(this@LiveSyncService)) {
                        val c = SyncWorker.run(this@LiveSyncService, 2)
                        Status.set(this@LiveSyncService, "Live: synced $c days at " + java.text.SimpleDateFormat("HH:mm:ss").format(java.util.Date()))
                    }
                } catch (e: Exception) { Status.set(this@LiveSyncService, "Live sync problem: " + e.message) }
                delay(60_000)
            }
        }
        return START_STICKY
    }

    override fun onDestroy() { scope.cancel(); super.onDestroy() }

    companion object {
        fun start(ctx: Context) {
            try { ctx.startForegroundService(Intent(ctx, LiveSyncService::class.java)) } catch (e: Exception) { /* not allowed from background */ }
        }
    }
}
