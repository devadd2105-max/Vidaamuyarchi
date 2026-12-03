package app.vidaamuyarchi.watch

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.widget.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : AppCompatActivity() {
    private lateinit var status: TextView
    private lateinit var email: EditText
    private lateinit var pass: EditText
    private lateinit var signBtn: Button

    private val perm = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
        status.text = "Health permissions granted: ${granted.size} of ${HealthReader.PERMISSIONS.size}"
    }

    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(32), dp(20), dp(20)) }
        fun title(t: String) = TextView(this).apply { text = t; textSize = 20f; setPadding(0, 0, 0, dp(8)) }.also(root::addView)
        fun btn(t: String, f: () -> Unit) = Button(this).apply { text = t; setOnClickListener { f() } }.also(root::addView)

        title("Vidaamuyarchi Watch Sync")
        root.addView(TextView(this).apply { text = "Sends steps, calories, sleep, heart rate, weight and body fat from Samsung Health (via Health Connect) to your Vidaamuyarchi account. Use the same email and password as Cloud sync on the website."; setPadding(0, 0, 0, dp(12)) })
        email = EditText(this).apply { hint = "Email"; inputType = InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS or InputType.TYPE_CLASS_TEXT; setSingleLine() }.also(root::addView)
        pass = EditText(this).apply { hint = "Password"; inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD; setSingleLine() }.also(root::addView)
        signBtn = btn("Sign in") { toggleSignIn() }
        btn("1. Allow Health Connect access") {
            if (!HealthReader.available(this)) { status.text = "Health Connect is not available. Install or update it from the Play Store."; startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata"))) }
            else perm.launch(HealthReader.PERMISSIONS)
        }
        btn("2. Sync now (last 14 days)") { syncNow() }
        btn("Open Samsung Health to refresh watch data") { packageManager.getLaunchIntentForPackage("com.sec.android.app.shealth")?.let(::startActivity) }
        status = TextView(this).apply { setPadding(0, dp(16), 0, 0); text = Status.get(this@MainActivity) }.also(root::addView)
        root.addView(TextView(this).apply { text = "\nStress is not available through Health Connect or Samsung's SDK. Use the screenshot import or the weekly data download on the website for stress."; textSize = 12f })
        setContentView(ScrollView(this).apply { addView(root) })
        refreshSignIn()
        if (Supabase.signedIn(this)) { SyncWorker.schedule(this); startLive() }
    }

    private fun startLive() {
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7)
        LiveSyncService.start(this)
        try {
            val pm = getSystemService(android.os.PowerManager::class.java)
            if (!pm.isIgnoringBatteryOptimizations(packageName))
                startActivity(Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        } catch (e: Exception) { }
    }

    private fun refreshSignIn() {
        val inn = Supabase.signedIn(this)
        email.visibility = if (inn) View.GONE else View.VISIBLE; pass.visibility = email.visibility
        signBtn.text = if (inn) "Signed in as ${Supabase.email(this)} (tap to sign out)" else "Sign in"
    }

    private fun toggleSignIn() {
        if (Supabase.signedIn(this)) { Supabase.signOut(this); refreshSignIn(); return }
        status.text = "Signing in..."
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) { Supabase.signIn(this@MainActivity, email.text.toString().trim(), pass.text.toString()) }
                SyncWorker.schedule(this@MainActivity); startLive(); status.text = "Signed in. Now allow Health Connect access, then sync."
            } catch (e: Exception) { status.text = e.message }
            refreshSignIn()
        }
    }

    private fun syncNow() {
        if (!Supabase.signedIn(this)) { status.text = "Sign in first."; return }
        status.text = "Syncing..."
        lifecycleScope.launch {
            try {
                val n = withContext(Dispatchers.IO) { SyncWorker.run(this@MainActivity, 14) }
                status.text = "Synced $n days. Open the website and tap Sync now."
                Status.set(this@MainActivity, status.text.toString())
            } catch (e: Exception) { status.text = "Sync problem: " + e.message }
        }
    }
}
