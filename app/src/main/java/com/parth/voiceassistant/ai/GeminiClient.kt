package com.parth.voiceassistant.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

class GeminiClient(
    private val apiKey: String,
    private val model: String = "gemini-2.5-flash"
) : AiPlanner {

    private val client = OkHttpClient()

    override suspend fun planAction(
        userCommand: String,
        screenContext: String?,
        screenshotBase64: String?
    ): Result<ActionPlan> = withContext(Dispatchers.IO) {
        runCatching {
            val systemPrompt = """
                You are a mobile voice-to-action assistant.
                Convert the user's spoken command and optional on-screen context into a JSON action plan.
                If the user provides an outreach template containing "{first_name}", extract the target person's first name from the screen context/screenshot or command, replace "{first_name}" with their actual first name, and use that exact message as "draftedMessage".
                Return ONLY valid JSON with this exact schema:
                {
                  "summary": "Short 1-sentence summary of what will happen",
                  "draftedMessage": "Personalized message to type/send, or null if not applicable",
                  "steps": [
                    {"type": "OPEN_APP", "target": "com.linkedin.android", "value": null},
                    {"type": "CLICK_TEXT", "target": "Connect", "value": null},
                    {"type": "TYPE_TEXT", "target": "Add a note", "value": "<draftedMessage>"}
                  ]
                }
                Allowed step types: OPEN_APP, CLICK_TEXT, TYPE_TEXT, WAIT.
            """.trimIndent()

            val userPrompt = buildString {
                append("Command: ").append(userCommand)
                if (!screenContext.isNullOrBlank()) {
                    append("\nScreen Context:\n").append(screenContext.take(3000))
                }
            }

            val partsArray = JSONArray().apply {
                put(JSONObject().put("text", "$systemPrompt\n\n$userPrompt"))
                if (!screenshotBase64.isNullOrBlank()) {
                    put(JSONObject().put("inlineData", JSONObject().apply {
                        put("mimeType", "image/jpeg")
                        put("data", screenshotBase64)
                    }))
                }
            }

            val bodyJson = JSONObject().apply {
                put("contents", JSONArray().apply {
                    put(JSONObject().put("parts", partsArray))
                })
                put("generationConfig", JSONObject().apply {
                    put("responseMimeType", "application/json")
                })
            }

            val url = "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=$apiKey"
            val request = Request.Builder()
                .url(url)
                .post(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                .build()

            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    error("Gemini API error (${response.code}): $raw")
                }

                val root = JSONObject(raw)
                val text = root.getJSONArray("candidates")
                    .getJSONObject(0)
                    .getJSONObject("content")
                    .getJSONArray("parts")
                    .getJSONObject(0)
                    .getString("text")

                val planJson = JSONObject(text)
                val drafted = planJson.optString("draftedMessage").takeIf {
                    it.isNotBlank() && it != "null"
                }
                val stepsJson = planJson.optJSONArray("steps") ?: JSONArray()
                val steps = buildList {
                    for (i in 0 until stepsJson.length()) {
                        val s = stepsJson.getJSONObject(i)
                        add(
                            ActionStep(
                                type = s.getString("type"),
                                target = s.getString("target"),
                                value = s.optString("value").takeIf { it.isNotBlank() && it != "null" }
                            )
                        )
                    }
                }

                ActionPlan(
                    summary = planJson.optString("summary", "Execute planned actions"),
                    draftedMessage = drafted,
                    steps = steps
                )
            }
        }
    }
}
