package com.parth.voiceassistant.storage

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class EphemeralEntry(
    val id: String,
    val timestampMs: Long,
    val command: String,
    val draftedMessage: String?,
    val status: String
)

/**
 * Stores session history locally and automatically purges any entry older than 24 hours.
 */
class EphemeralStorageManager(context: Context) {

    private val file = File(context.filesDir, "ephemeral_session_log.json")
    private val ttlMs = 24L * 60L * 60L * 1000L // 24 hours

    fun addEntry(command: String, draftedMessage: String?, status: String) {
        val entries = loadValidEntries().toMutableList()
        entries.add(
            0,
            EphemeralEntry(
                id = System.nanoTime().toString(),
                timestampMs = System.currentTimeMillis(),
                command = command,
                draftedMessage = draftedMessage,
                status = status
            )
        )
        saveEntries(entries)
    }

    fun loadValidEntries(): List<EphemeralEntry> {
        if (!file.exists()) return emptyList()
        val now = System.currentTimeMillis()
        val raw = runCatching { file.readText() }.getOrNull() ?: return emptyList()
        val array = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()

        val valid = mutableListOf<EphemeralEntry>()
        for (i in 0 until array.length()) {
            val obj = array.optJSONObject(i) ?: continue
            val ts = obj.optLong("timestampMs", 0L)
            if (now - ts <= ttlMs) {
                valid.add(
                    EphemeralEntry(
                        id = obj.optString("id"),
                        timestampMs = ts,
                        command = obj.optString("command"),
                        draftedMessage = obj.optString("draftedMessage").takeIf { it.isNotEmpty() },
                        status = obj.optString("status")
                    )
                )
            }
        }
        // Persist pruned list if expired items were removed
        if (valid.size != array.length()) {
            saveEntries(valid)
        }
        return valid
    }

    fun purgeAll() {
        if (file.exists()) file.delete()
    }

    private fun saveEntries(entries: List<EphemeralEntry>) {
        val array = JSONArray()
        entries.forEach { entry ->
            array.put(
                JSONObject().apply {
                    put("id", entry.id)
                    put("timestampMs", entry.timestampMs)
                    put("command", entry.command)
                    put("draftedMessage", entry.draftedMessage ?: "")
                    put("status", entry.status)
                }
            )
        }
        file.writeText(array.toString())
    }
}
