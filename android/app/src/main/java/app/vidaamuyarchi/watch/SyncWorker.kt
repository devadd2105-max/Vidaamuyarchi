package app.vidaamuyarchi.watch

import android.content.Context
import androidx.work.*
import java.util.concurrent.TimeUnit

class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = try {
        val n = run(applicationContext, 3); Status.set(applicationContext, "Synced $n days at " + java.text.SimpleDateFormat("HH:mm").format(java.util.Date())); Result.success()
    } catch (e: Exception) { Status.set(applicationContext, "Sync problem: " + e.message); Result.retry() }

    companion object {
        suspend fun run(ctx: Context, days: Int): Int {
            val rows = HealthReader.readDays(ctx, days)
            Supabase.upsertDays(ctx, rows)
            return rows.size
        }
        fun schedule(ctx: Context) {
            val req = PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("watch-sync", ExistingPeriodicWorkPolicy.UPDATE, req)
        }
    }
}

object Status {
    fun set(ctx: Context, s: String) { ctx.getSharedPreferences("status", Context.MODE_PRIVATE).edit().putString("s", s).apply() }
    fun get(ctx: Context): String = ctx.getSharedPreferences("status", Context.MODE_PRIVATE).getString("s", "Not synced yet") ?: ""
}
