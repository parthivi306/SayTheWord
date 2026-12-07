package com.parth.voiceassistant.automation

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Lightweight floating overlay pill showing live automation status with a Stop/Take Over button.
 */
class FloatingHudManager(private val context: Context) {

    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var hudView: LinearLayout? = null
    private var statusTextView: TextView? = null

    fun show(initialStatus: String, onStopClicked: () -> Unit) {
        if (!Settings.canDrawOverlays(context)) return
        if (hudView != null) {
            updateStatus(initialStatus)
            return
        }

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(28, 16, 20, 16)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#E61E1E2E"))
                cornerRadius = 48f
            }
        }

        val statusTv = TextView(context).apply {
            text = initialStatus
            setTextColor(Color.WHITE)
            textSize = 13f
            setPadding(0, 0, 20, 0)
        }

        val stopBtn = Button(context).apply {
            text = "Stop"
            setTextColor(Color.WHITE)
            textSize = 12f
            setBackgroundColor(Color.parseColor("#D9383A"))
            setPadding(20, 8, 20, 8)
            setOnClickListener {
                onStopClicked()
                hide()
            }
        }

        container.addView(statusTv)
        container.addView(stopBtn)

        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = 120
        }

        runCatching {
            windowManager.addView(container, params)
            hudView = container
            statusTextView = statusTv
        }
    }

    fun updateStatus(status: String) {
        statusTextView?.text = status
    }

    fun hide() {
        hudView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        hudView = null
        statusTextView = null
    }
}
