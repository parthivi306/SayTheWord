package com.parth.voiceassistant.ai

data class ActionStep(
    val type: String, // "OPEN_APP", "CLICK_TEXT", "TYPE_TEXT", "WAIT"
    val target: String,
    val value: String? = null
)

data class ActionPlan(
    val summary: String,
    val draftedMessage: String?,
    val steps: List<ActionStep>
)

interface AiPlanner {
    suspend fun planAction(
        userCommand: String,
        screenContext: String? = null,
        screenshotBase64: String? = null
    ): Result<ActionPlan>
}
