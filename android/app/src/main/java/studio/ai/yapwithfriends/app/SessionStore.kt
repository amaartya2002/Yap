package studio.ai.yapwithfriends.app

import android.content.Context

object SessionStore {
    private const val PREFS_NAME = "yap_native_session"
    private const val KEY_TOKEN = "session_token"
    private const val KEY_BATTERY_PROMPTED = "battery_prompted"

    @Volatile
    var isForeground: Boolean = false

    fun saveToken(context: Context, token: String?) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (token.isNullOrBlank()) {
            prefs.edit().remove(KEY_TOKEN).apply()
        } else {
            prefs.edit().putString(KEY_TOKEN, token).apply()
        }
    }

    fun getToken(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_TOKEN, null)?.takeIf { it.isNotBlank() }
    }

    fun shouldPromptBattery(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return !prefs.getBoolean(KEY_BATTERY_PROMPTED, false)
    }

    fun markBatteryPrompted(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_BATTERY_PROMPTED, true).apply()
    }
}
