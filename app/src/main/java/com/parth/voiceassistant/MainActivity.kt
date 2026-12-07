package com.parth.voiceassistant

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognizerIntent
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.parth.voiceassistant.ai.ActionPlan
import com.parth.voiceassistant.ai.ActionStep
import com.parth.voiceassistant.ai.GeminiClient
import com.parth.voiceassistant.automation.VoiceAccessibilityService
import com.parth.voiceassistant.storage.EphemeralEntry
import com.parth.voiceassistant.storage.EphemeralStorageManager
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                VoiceAssistantApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VoiceAssistantApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val storage = remember { EphemeralStorageManager(context) }
    val prefs = remember { context.getSharedPreferences("voice_assistant_prefs", Context.MODE_PRIVATE) }

    var selectedTab by remember { mutableIntStateOf(0) }
    var apiKey by remember { mutableStateOf(prefs.getString("gemini_api_key", "") ?: "") }
    var selectedModel by remember { mutableStateOf(prefs.getString("ai_model", "gemini-2.5-flash") ?: "gemini-2.5-flash") }
    var selectedTone by remember { mutableStateOf(prefs.getString("message_tone", "Professional & Warm") ?: "Professional & Warm") }
    var requireConfirm by remember { mutableStateOf(prefs.getBoolean("require_confirm", true)) }
    val defaultTemplate = "Hi {first_name}, I’m Parthivi, Influencer & Creator Partnerships Associate at RiseUpp.com, an IIT & IIM alumni-founded EdTech platform. We’re expanding our network of 250+ Creator Partners and exploring exciting collaborations with content creators. Would be delighted to connect!!"
    var outreachTemplate by remember {
        mutableStateOf(prefs.getString("outreach_template", defaultTemplate) ?: defaultTemplate)
    }
    var targetAppPackage by remember {
        mutableStateOf(prefs.getString("target_app_package", "com.linkedin.android") ?: "com.linkedin.android")
    }

    var commandText by remember { mutableStateOf("") }
    var statusText by remember { mutableStateOf("Ready") }
    var pendingPlan by remember { mutableStateOf<ActionPlan?>(null) }
    var editableDraft by remember { mutableStateOf("") }
    var history by remember { mutableStateOf(storage.loadValidEntries()) }
    var isPlanning by remember { mutableStateOf(false) }

    val voiceLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = matches?.firstOrNull().orEmpty()
            if (spoken.isNotBlank()) commandText = spoken
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("SayTheWord (24h Ephemeral)") },
                actions = {
                    IconButton(onClick = {
                        storage.purgeAll()
                        history = emptyList()
                        statusText = "All local data purged"
                    }) {
                        Icon(Icons.Default.Delete, contentDescription = "Purge all data")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.Mic, contentDescription = null) },
                    label = { Text("Voice") }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.AutoAwesome, contentDescription = null) },
                    label = { Text("Workflows") }
                )
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.Settings, contentDescription = null) },
                    label = { Text("Settings") }
                )
            }
        }
    ) { padding ->
        when (selectedTab) {
            0 -> Column(
                modifier = Modifier
                    .padding(padding)
                    .padding(16.dp)
                    .fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                val serviceConnected = VoiceAccessibilityService.instance != null
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = if (serviceConnected) {
                            MaterialTheme.colorScheme.primaryContainer
                        } else {
                            MaterialTheme.colorScheme.errorContainer
                        }
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = if (serviceConnected) "Accessibility: Active" else "Accessibility: Off",
                            modifier = Modifier.weight(1f)
                        )
                        if (!serviceConnected) {
                            TextButton(onClick = {
                                context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                            }) { Text("Enable") }
                        }
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = commandText,
                        onValueChange = { commandText = it },
                        label = { Text("Speak or type a command") },
                        modifier = Modifier.weight(1f)
                    )
                    FilledIconButton(onClick = {
                        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak your instruction")
                        }
                        voiceLauncher.launch(intent)
                    }) {
                        Icon(Icons.Default.Mic, contentDescription = "Voice Input")
                    }
                }

                Button(
                    onClick = {
                        if (apiKey.isBlank() || commandText.isBlank()) {
                            statusText = "Add Gemini API key in Settings and enter a command"
                            return@Button
                        }
                        isPlanning = true
                        statusText = "Planning with $selectedModel ($selectedTone)..."
                        scope.launch {
                            val svc = VoiceAccessibilityService.instance
                            val screenCtx = svc?.captureScreenText()
                            val detectedFirstName = svc?.extractFirstNameFromScreen()
                            val screenshotBase64 = svc?.captureScreenshotBase64()
                            val prompt = "[Target App Package: $targetAppPackage]\n[Tone: $selectedTone]\n[Outreach Template: $outreachTemplate]\n[Detected First Name: ${detectedFirstName ?: "unknown"}]\nCommand: $commandText"
                            val result = GeminiClient(apiKey.trim(), selectedModel).planAction(
                                userCommand = prompt,
                                screenContext = screenCtx,
                                screenshotBase64 = screenshotBase64
                            )
                            isPlanning = false
                            result.onSuccess { plan ->
                                val personalizedDraft = plan.draftedMessage?.let { msg ->
                                    if (detectedFirstName != null) msg.replace("{first_name}", detectedFirstName) else msg
                                }
                                val finalPlan = plan.copy(
                                    draftedMessage = personalizedDraft,
                                    steps = plan.steps.map { step ->
                                        if (step.type == "TYPE_TEXT" && personalizedDraft != null) {
                                            step.copy(value = personalizedDraft)
                                        } else {
                                            step
                                        }
                                    }
                                )
                                if (!requireConfirm && svc != null) {
                                    svc.executePlan(finalPlan) { msg -> statusText = msg }
                                    storage.addEntry(commandText, personalizedDraft, "Executed")
                                    history = storage.loadValidEntries()
                                } else {
                                    pendingPlan = finalPlan
                                    editableDraft = personalizedDraft.orEmpty()
                                    statusText = "Review and confirm before running"
                                }
                            }.onFailure { err ->
                                statusText = "Error: ${err.message}"
                            }
                        }
                    },
                    enabled = !isPlanning,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (isPlanning) "Planning..." else "Draft & Plan Action")
                }

                OutlinedButton(
                    onClick = {
                        val svc = VoiceAccessibilityService.instance
                        if (svc == null) {
                            statusText = "Enable Accessibility Service first"
                            return@OutlinedButton
                        }
                        isPlanning = true
                        statusText = "Reading screen + Gemini Vision for RiseUpp Connect..."
                        scope.launch {
                            val screenCtx = svc.captureScreenText()
                            val screenshotBase64 = svc.captureScreenshotBase64()
                            val detectedFirst = svc.extractFirstNameFromScreen()
                            var personalized = outreachTemplate.replace("{first_name}", detectedFirst ?: "there")

                            if (apiKey.isNotBlank()) {
                                val aiRes = GeminiClient(apiKey.trim(), selectedModel).planAction(
                                    userCommand = "Extract the LinkedIn profile's first name from this screen and replace {first_name} in: $outreachTemplate",
                                    screenContext = screenCtx,
                                    screenshotBase64 = screenshotBase64
                                )
                                aiRes.onSuccess { p ->
                                    if (!p.draftedMessage.isNullOrBlank()) {
                                        personalized = p.draftedMessage
                                    }
                                }
                            }

                            val autoSteps = buildList {
                                add(ActionStep("CLICK_TEXT", "Connect"))
                                add(ActionStep("CLICK_TEXT", "Add a note"))
                                add(ActionStep("TYPE_TEXT", "Add a note", personalized))
                                if (!requireConfirm) {
                                    add(ActionStep("CLICK_TEXT", "Send"))
                                }
                            }
                            val autoPlan = ActionPlan(
                                summary = "Auto-Connect (${detectedFirst ?: "Profile"}) with RiseUpp note",
                                draftedMessage = personalized,
                                steps = autoSteps
                            )
                            isPlanning = false
                            if (!requireConfirm) {
                                svc.executePlan(autoPlan) { msg -> statusText = msg }
                                storage.addEntry("Auto-Connect (${detectedFirst ?: "Profile"})", personalized, "Executed")
                                history = storage.loadValidEntries()
                            } else {
                                pendingPlan = autoPlan
                                editableDraft = personalized
                                statusText = "Ready to run personalized RiseUpp invite"
                            }
                        }
                    },
                    enabled = !isPlanning,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("1-Tap Auto-Connect (RiseUpp + Vision)")
                }

                pendingPlan?.let { plan ->
                    ElevatedCard(modifier = Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text("Confirm Action", style = MaterialTheme.typography.titleMedium)
                            Text(plan.summary, style = MaterialTheme.typography.bodyMedium)
                            if (plan.draftedMessage != null) {
                                OutlinedTextField(
                                    value = editableDraft,
                                    onValueChange = { editableDraft = it },
                                    label = { Text("Drafted Message (editable)") },
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = {
                                    val updatedPlan = plan.copy(
                                        draftedMessage = editableDraft.takeIf { it.isNotBlank() },
                                        steps = plan.steps.map { step ->
                                            if (step.type == "TYPE_TEXT") step.copy(value = editableDraft) else step
                                        }
                                    )
                                    val svc = VoiceAccessibilityService.instance
                                    if (svc == null) {
                                        statusText = "Enable Accessibility Service first"
                                    } else {
                                        svc.executePlan(updatedPlan) { msg -> statusText = msg }
                                        storage.addEntry(commandText, editableDraft, "Executed")
                                        history = storage.loadValidEntries()
                                        pendingPlan = null
                                    }
                                }) {
                                    Icon(Icons.Default.PlayArrow, contentDescription = null)
                                    Spacer(Modifier.width(4.dp))
                                    Text("Confirm & Run")
                                }
                                OutlinedButton(onClick = {
                                    pendingPlan = null
                                    statusText = "Cancelled"
                                }) { Text("Cancel") }
                            }
                        }
                    }
                }

                Text("Status: $statusText", style = MaterialTheme.typography.labelLarge)
                HorizontalDivider()
                Text("Session History (Auto-deletes after 24h)", style = MaterialTheme.typography.titleSmall)

                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    items(history, key = { it.id }) { entry: EphemeralEntry ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(entry.command, style = MaterialTheme.typography.bodyMedium)
                                if (!entry.draftedMessage.isNullOrBlank()) {
                                    Text("Draft: ${entry.draftedMessage}", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
            }

            1 -> Column(
                modifier = Modifier
                    .padding(padding)
                    .padding(16.dp)
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Quick Workflows", style = MaterialTheme.typography.titleLarge)
                val presets = listOf(
                    "LinkedIn Connect" to "Send a LinkedIn connection request to the person on screen with a personalized note",
                    "WhatsApp Reply" to "Open WhatsApp and reply saying I'll be 10 minutes late",
                    "Gmail Follow-Up" to "Draft a polite follow-up email about our last meeting"
                )
                presets.forEach { (title, cmd) ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(title, style = MaterialTheme.typography.titleMedium)
                                Text(cmd, style = MaterialTheme.typography.bodySmall)
                            }
                            Button(onClick = {
                                commandText = cmd
                                selectedTab = 0
                            }) { Text("Use") }
                        }
                    }
                }
            }

            2 -> Column(
                modifier = Modifier
                    .padding(padding)
                    .padding(16.dp)
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text("Settings & Privacy", style = MaterialTheme.typography.titleLarge)
                Text(
                    "Get a free Gemini API key at aistudio.google.com/apikey (looks like AIzaSy...). Saved locally on your phone.",
                    style = MaterialTheme.typography.bodySmall
                )
                OutlinedTextField(
                    value = apiKey,
                    onValueChange = {
                        apiKey = it
                        prefs.edit().putString("gemini_api_key", it.trim()).apply()
                    },
                    label = { Text("Gemini API Key (e.g. AIzaSy...)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = outreachTemplate,
                    onValueChange = {
                        outreachTemplate = it
                        prefs.edit().putString("outreach_template", it).apply()
                    },
                    label = { Text("LinkedIn Note Template (uses {first_name})") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                Text("AI Model: $selectedModel", style = MaterialTheme.typography.labelLarge)
                val presetModels = listOf("gemini-2.5-flash", "gemini-2.5-pro")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    presetModels.forEach { model ->
                        FilterChip(
                            selected = selectedModel == model,
                            onClick = {
                                selectedModel = model
                                prefs.edit().putString("ai_model", model).apply()
                            },
                            label = { Text(model) }
                        )
                    }
                    FilterChip(
                        selected = selectedModel !in presetModels,
                        onClick = {
                            if (selectedModel in presetModels) selectedModel = ""
                        },
                        label = { Text("Custom") }
                    )
                }
                if (selectedModel !in presetModels) {
                    OutlinedTextField(
                        value = selectedModel,
                        onValueChange = {
                            selectedModel = it
                            prefs.edit().putString("ai_model", it.trim()).apply()
                        },
                        label = { Text("Custom Model Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Text("Message Tone: $selectedTone", style = MaterialTheme.typography.labelLarge)
                val presetTones = listOf("Professional & Warm", "Casual", "Concise")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    presetTones.forEach { tone ->
                        FilterChip(
                            selected = selectedTone == tone,
                            onClick = {
                                selectedTone = tone
                                prefs.edit().putString("message_tone", tone).apply()
                            },
                            label = { Text(tone) }
                        )
                    }
                    FilterChip(
                        selected = selectedTone !in presetTones,
                        onClick = {
                            if (selectedTone in presetTones) selectedTone = ""
                        },
                        label = { Text("Custom") }
                    )
                }
                if (selectedTone !in presetTones) {
                    OutlinedTextField(
                        value = selectedTone,
                        onValueChange = {
                            selectedTone = it
                            prefs.edit().putString("message_tone", it).apply()
                        },
                        label = { Text("Custom Tone Instructions") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                Text("Connected App: $targetAppPackage", style = MaterialTheme.typography.labelLarge)
                val presetApps = listOf(
                    "LinkedIn" to "com.linkedin.android",
                    "WhatsApp" to "com.whatsapp",
                    "Gmail" to "com.google.android.gm"
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    presetApps.forEach { (label, pkg) ->
                        FilterChip(
                            selected = targetAppPackage == pkg,
                            onClick = {
                                targetAppPackage = pkg
                                prefs.edit().putString("target_app_package", pkg).apply()
                            },
                            label = { Text(label) }
                        )
                    }
                    FilterChip(
                        selected = presetApps.none { it.second == targetAppPackage },
                        onClick = {
                            if (presetApps.any { it.second == targetAppPackage }) targetAppPackage = ""
                        },
                        label = { Text("Custom") }
                    )
                }
                if (presetApps.none { it.second == targetAppPackage }) {
                    OutlinedTextField(
                        value = targetAppPackage,
                        onValueChange = {
                            targetAppPackage = it
                            prefs.edit().putString("target_app_package", it.trim()).apply()
                        },
                        label = { Text("Custom App Package (e.g. com.instagram.android)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Always Confirm Before Sending")
                    Switch(
                        checked = requireConfirm,
                        onCheckedChange = {
                            requireConfirm = it
                            prefs.edit().putBoolean("require_confirm", it).apply()
                        }
                    )
                }
                HorizontalDivider()
                Text("24-Hour Ephemeral Storage: Enabled", style = MaterialTheme.typography.bodyMedium)
                Button(
                    onClick = {
                        storage.purgeAll()
                        history = emptyList()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) {
                    Text("Purge All Session Data Now")
                }
            }
        }
    }
}
