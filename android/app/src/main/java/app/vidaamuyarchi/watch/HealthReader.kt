package app.vidaamuyarchi.watch

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

/** Reads Health Connect (which Samsung Health writes into) and builds one metrics object per day, in the same field names the web app uses. */
object HealthReader {
    val PERMISSIONS: Set<String> = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BodyFatRecord::class),
        HealthPermission.getReadPermission(LeanBodyMassRecord::class),
        "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
    )

    fun available(ctx: Context) = HealthConnectClient.getSdkStatus(ctx) == HealthConnectClient.SDK_AVAILABLE
    fun client(ctx: Context) = HealthConnectClient.getOrCreate(ctx)
    suspend fun granted(ctx: Context): Set<String> = client(ctx).permissionController.getGrantedPermissions()

    private fun r1(v: Double) = Math.round(v * 10.0) / 10.0

    suspend fun readDays(ctx: Context, days: Int): Map<String, JSONObject> {
        val hc = client(ctx); val zone = ZoneId.systemDefault(); val g = granted(ctx)
        fun has(c: kotlin.reflect.KClass<out Record>) = HealthPermission.getReadPermission(c) in g
        val out = LinkedHashMap<String, JSONObject>()
        val today = LocalDate.now(zone)
        for (i in 0 until days) {
            val d = today.minusDays(i.toLong())
            val range = TimeRangeFilter.between(d.atStartOfDay(zone).toInstant(), d.plusDays(1).atStartOfDay(zone).toInstant())
            val m = JSONObject()
            val metrics = HashSet<androidx.health.connect.client.aggregate.AggregateMetric<*>>()
            if (has(StepsRecord::class)) metrics += StepsRecord.COUNT_TOTAL
            if (has(TotalCaloriesBurnedRecord::class)) metrics += TotalCaloriesBurnedRecord.ENERGY_TOTAL
            if (has(ActiveCaloriesBurnedRecord::class)) metrics += ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL
            if (has(SleepSessionRecord::class)) metrics += SleepSessionRecord.SLEEP_DURATION_TOTAL
            if (has(ExerciseSessionRecord::class)) metrics += ExerciseSessionRecord.EXERCISE_DURATION_TOTAL
            if (has(RestingHeartRateRecord::class)) metrics += RestingHeartRateRecord.BPM_AVG
            if (has(HeartRateRecord::class)) metrics += HeartRateRecord.BPM_MIN
            if (metrics.isNotEmpty()) {
                val a = hc.aggregate(AggregateRequest(metrics, range))
                var steps = a[StepsRecord.COUNT_TOTAL] ?: 0L
                if (has(StepsRecord::class)) {
                    // Health Connect's aggregate keeps one source only; if Samsung Health and another app both write steps, take the biggest single source.
                    val per = HashMap<String, Long>(); var token: String? = null
                    do {
                        val r = hc.readRecords(ReadRecordsRequest(StepsRecord::class, range, pageSize = 1000, pageToken = token))
                        r.records.forEach { per[it.metadata.dataOrigin.packageName] = (per[it.metadata.dataOrigin.packageName] ?: 0L) + it.count }
                        token = r.pageToken
                    } while (token != null)
                    per.maxByOrNull { it.value }?.let { if (it.value > steps) { steps = it.value; m.put("stepsSrc", it.key) } }
                }
                if (steps > 0 || a[StepsRecord.COUNT_TOTAL] != null) m.put("steps", steps)
                a[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.let { m.put("totalKcal", Math.round(it.inKilocalories)) }
                a[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let { m.put("kcal", Math.round(it.inKilocalories)) }
                a[SleepSessionRecord.SLEEP_DURATION_TOTAL]?.let { m.put("sleepH", r1(it.seconds / 3600.0)) }
                a[ExerciseSessionRecord.EXERCISE_DURATION_TOTAL]?.let { m.put("exerciseMin", Math.round(it.seconds / 60.0)) }
                val rhr = a[RestingHeartRateRecord.BPM_AVG] ?: a[HeartRateRecord.BPM_MIN]
                rhr?.let { m.put("rhr", it) }
            }
            if (has(WeightRecord::class)) hc.readRecords(ReadRecordsRequest(WeightRecord::class, range)).records.maxByOrNull { it.time }?.let { m.put("weight", r1(it.weight.inKilograms)) }
            if (has(BodyFatRecord::class)) hc.readRecords(ReadRecordsRequest(BodyFatRecord::class, range)).records.maxByOrNull { it.time }?.let { m.put("bf", r1(it.percentage.value)) }
            if (has(LeanBodyMassRecord::class)) hc.readRecords(ReadRecordsRequest(LeanBodyMassRecord::class, range)).records.maxByOrNull { it.time }?.let { m.put("lean", r1(it.mass.inKilograms)) }
            if (m.length() > 0) out[d.toString()] = m
        }
        return out
    }
}
