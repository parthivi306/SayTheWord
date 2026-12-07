package com.parth.voiceassistant.automation

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Bitmap
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.parth.voiceassistant.ai.ActionPlan
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.ByteArrayOutputStream
import kotlin.coroutines.resume

class VoiceAccessibilityService : AccessibilityService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var hudManager: FloatingHudManager? = null
    private var currentJob: Job? = null

    companion object {
        @Volatile
        var instance: VoiceAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        hudManager = FloatingHudManager(this)
    }

    override fun onDestroy() {
        super.onDestroy()
        currentJob?.cancel()
        hudManager?.hide()
        if (instance === this) instance = null
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Passive listener; active inspection happens on demand.
    }

    override fun onInterrupt() {}

    fun captureScreenText(): String {
        val root = rootInActiveWindow ?: return ""
        val sb = StringBuilder()
        collectText(root, sb)
        return sb.toString()
    }

    /**
     * Extracts the likely first name from the visible profile screen text.
     */
    fun extractFirstNameFromScreen(): String? {
        val lines = captureScreenText()
            .lines()
            .map { it.trim() }
            .filter { it.length in 2..40 }
        val skipWords = setOf("linkedin", "connect", "message", "follow", "more", "search", "home", "posts")
        for (line in lines) {
            val lower = line.lowercase()
            if (skipWords.any { lower.contains(it) }) continue
            val candidate = line.split(" ", ",", "|").firstOrNull()?.trim().orEmpty()
            if (candidate.length >= 2 && candidate[0].isUpperCase() && candidate.all { it.isLetter() }) {
                return candidate
            }
        }
        return null
    }

    suspend fun captureScreenshotBase64(): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        return suspendCancellableCoroutine { cont ->
            takeScreenshot(
                Display.DEFAULT_DISPLAY,
                mainExecutor,
                object : TakeScreenshotCallback {
                    override fun onSuccess(screenshot: ScreenshotResult) {
                        val base64 = runCatching {
                            val hwBitmap = Bitmap.wrapHardwareBuffer(
                                screenshot.hardwareBuffer,
                                screenshot.colorSpace
                            )
                            screenshot.hardwareBuffer.close()
                            val softBitmap = hwBitmap?.copy(Bitmap.Config.ARGB_8888, false)
                            hwBitmap?.recycle()
                            if (softBitmap == null) return@runCatching null
                            val out = ByteArrayOutputStream()
                            softBitmap.compress(Bitmap.CompressFormat.JPEG, 70, out)
                            softBitmap.recycle()
                            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                        }.getOrNull()
                        if (cont.isActive) cont.resume(base64)
                    }

                    override fun onFailure(errorCode: Int) {
                        if (cont.isActive) cont.resume(null)
                    }
                }
            )
        }
    }

    fun executePlan(plan: ActionPlan, onStatus: (String) -> Unit) {
        currentJob?.cancel()
        hudManager?.show("Starting...") {
            currentJob?.cancel()
            onStatus("Stopped by user")
        }
        currentJob = scope.launch {
            try {
                for (step in plan.steps) {
                    val msg = "${step.type}: ${step.target}"
                    onStatus(msg)
                    hudManager?.updateStatus(msg)
                    when (step.type) {
                        "OPEN_APP" -> {
                            val launchIntent = packageManager.getLaunchIntentForPackage(step.target)
                            if (launchIntent != null) {
                                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                startActivity(launchIntent)
                            }
                            delay(1500)
                        }
                        "CLICK_TEXT" -> {
                            var node = findNodeByText(rootInActiveWindow, step.target)
                            if (node == null) {
                                delay(700)
                                node = findNodeByText(rootInActiveWindow, step.target)
                            }
                            node?.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                            delay(900)
                        }
                        "TYPE_TEXT" -> {
                            var node = findNodeByText(rootInActiveWindow, step.target)
                                ?: findEditableNode(rootInActiveWindow)
                            if (node == null) {
                                delay(600)
                                node = findEditableNode(rootInActiveWindow)
                            }
                            if (node != null && step.value != null) {
                                val args = Bundle().apply {
                                    putCharSequence(
                                        AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                                        step.value
                                    )
                                }
                                node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                            }
                            delay(700)
                        }
                        "WAIT" -> delay(1000)
                    }
                }
                onStatus("Completed")
            } finally {
                hudManager?.hide()
            }
        }
    }

    private fun collectText(node: AccessibilityNodeInfo?, sb: StringBuilder) {
        if (node == null) return
        val text = node.text?.toString()?.trim()
        if (!text.isNullOrEmpty()) sb.appendLine(text)
        for (i in 0 until node.childCount) {
            collectText(node.getChild(i), sb)
        }
    }

    private fun findNodeByText(node: AccessibilityNodeInfo?, query: String): AccessibilityNodeInfo? {
        if (node == null) return null
        val text = node.text?.toString().orEmpty()
        val desc = node.contentDescription?.toString().orEmpty()
        if (text.contains(query, ignoreCase = true) || desc.contains(query, ignoreCase = true)) {
            return node
        }
        for (i in 0 until node.childCount) {
            val found = findNodeByText(node.getChild(i), query)
            if (found != null) return found
        }
        return null
    }

    private fun findEditableNode(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (node == null) return null
        if (node.isEditable) return node
        for (i in 0 until node.childCount) {
            val found = findEditableNode(node.getChild(i))
            if (found != null) return found
        }
        return null
    }
}
