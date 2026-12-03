package app.vidaamuyarchi.watch

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Minimal Supabase client (REST only). Uses the public publishable key; Row Level Security limits access to your own rows. */
object Supabase {
    init { System.setProperty("http.keepAlive", "false") }
    private const val URL_ = "https://quglfqdjdkmhdwauwzvq.supabase.co"
    private const val KEY = "sb_publishable_hnYYrf4P07pEMLL7GO181g_IF6549H9"
    private const val PREFS = "session"

    private fun call(method: String, path: String, token: String?, body: String?, extra: Map<String, String> = emptyMap()): Pair<Int, String> {
        var last: Exception? = null
        repeat(3) { attempt ->
            try { return once(method, path, token, body, extra) }
            catch (e: java.io.IOException) { last = e; Thread.sleep(400L * (attempt + 1)) }
        }
        throw RuntimeException("Network problem: " + (last?.message ?: "unknown"))
    }

    private fun once(method: String, path: String, token: String?, body: String?, extra: Map<String, String>): Pair<Int, String> {
        val c = URL(URL_ + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method; c.connectTimeout = 20000; c.readTimeout = 30000
            c.useCaches = false
            c.setRequestProperty("Connection", "close")
            c.setRequestProperty("Accept", "application/json")
            c.setRequestProperty("apikey", KEY)
            if (token != null) c.setRequestProperty("Authorization", "Bearer $token")
            c.setRequestProperty("Content-Type", "application/json")
            extra.forEach { (k, v) -> c.setRequestProperty(k, v) }
            if (body != null) {
                val bytes = body.toByteArray(Charsets.UTF_8)
                c.doOutput = true; c.setFixedLengthStreamingMode(bytes.size)
                c.outputStream.use { it.write(bytes) }
            }
            val code = c.responseCode
            val text = (if (code < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            return code to text
        } finally { c.disconnect() }
    }

    private fun save(ctx: Context, j: JSONObject) {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        p.edit()
            .putString("access", j.getString("access_token"))
            .putString("refresh", j.getString("refresh_token"))
            .putLong("expires", System.currentTimeMillis() + (j.optLong("expires_in", 3600) - 60) * 1000)
            .apply {
                val u = j.optJSONObject("user")
                if (u != null) { putString("uid", u.getString("id")); putString("email", u.optString("email")) }
            }.apply()
    }

    fun email(ctx: Context): String? = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("email", null)
    fun signedIn(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("refresh", null) != null
    fun signOut(ctx: Context) { ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply() }

    fun signIn(ctx: Context, email: String, password: String) {
        val (code, text) = call("POST", "/auth/v1/token?grant_type=password", null, JSONObject().put("email", email).put("password", password).toString())
        if (code >= 400) throw RuntimeException(try { JSONObject(text).optString("error_description", "Sign-in failed ($code)") } catch (e: Exception) { "Sign-in failed ($code)" })
        save(ctx, JSONObject(text))
    }

    private fun token(ctx: Context): Pair<String, String> {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val uid = p.getString("uid", null) ?: throw RuntimeException("Not signed in")
        if (System.currentTimeMillis() > p.getLong("expires", 0)) {
            val refresh = p.getString("refresh", null) ?: throw RuntimeException("Not signed in")
            val (code, text) = call("POST", "/auth/v1/token?grant_type=refresh_token", null, JSONObject().put("refresh_token", refresh).toString())
            if (code >= 400) throw RuntimeException("Session expired, sign in again")
            save(ctx, JSONObject(text))
        }
        return p.getString("access", "")!! to uid
    }

    /** rows: day (yyyy-MM-dd) -> metrics. Replaces each day's metrics. */
    fun upsertDays(ctx: Context, rows: Map<String, JSONObject>) {
        if (rows.isEmpty()) return
        val (tok, uid) = token(ctx)
        val now = java.time.Instant.now().toString()
        val arr = JSONArray()
        rows.forEach { (day, m) -> arr.put(JSONObject().put("user_id", uid).put("day", day).put("metrics", m).put("updated_at", now)) }
        val (code, text) = call("POST", "/rest/v1/watch_days?on_conflict=user_id,day", tok, arr.toString(), mapOf("Prefer" to "resolution=merge-duplicates,return=minimal"))
        if (code >= 400) throw RuntimeException("Upload failed ($code) $text")
    }
}
