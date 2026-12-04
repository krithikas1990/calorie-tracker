package com.example.calorietracker

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant

// Reads sleep sessions from Health Connect. The capacitor-health add-on
// (workouts) has no sleep support in the version that fits Capacitor 6,
// so the app carries this small plugin of its own.
@CapacitorPlugin(name = "HealthSleep")
class HealthSleepPlugin : Plugin() {

    private val readSleepPermission = "android.permission.health.READ_SLEEP"
    private var pendingCall: PluginCall? = null
    private lateinit var permissionLauncher: ActivityResultLauncher<Set<String>>

    override fun load() {
        super.load()
        permissionLauncher = activity.registerForActivityResult(
            PermissionController.createRequestPermissionResultContract()
        ) { granted ->
            val call = pendingCall
            pendingCall = null
            if (call != null) {
                val result = JSObject()
                result.put("granted", granted.contains(readSleepPermission))
                call.resolve(result)
            }
        }
    }

    private fun client(): HealthConnectClient = HealthConnectClient.getOrCreate(context)

    @PluginMethod
    fun checkSleepPermission(call: PluginCall) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                val result = JSObject()
                result.put("granted", granted.contains(readSleepPermission))
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Couldn't check the sleep permission: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun requestSleepPermission(call: PluginCall) {
        pendingCall = call
        activity.runOnUiThread {
            try {
                permissionLauncher.launch(setOf(readSleepPermission))
            } catch (e: Exception) {
                pendingCall = null
                call.reject("Permission request failed: ${e.message}")
            }
        }
    }

    // startDate / endDate: ISO times. Returns { sessions: [{ id, startDate, endDate, title, source, awakeMinutes }] }
    @PluginMethod
    fun readSleep(call: PluginCall) {
        val start = call.getString("startDate")
        val end = call.getString("endDate")
        if (start == null || end == null) {
            call.reject("startDate and endDate are required")
            return
        }
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val request = ReadRecordsRequest(
                    SleepSessionRecord::class,
                    TimeRangeFilter.between(Instant.parse(start), Instant.parse(end))
                )
                val response = client().readRecords(request)
                val sessions = JSArray()
                for (s in response.records) {
                    var awakeMs = 0L
                    for (stage in s.stages) {
                        if (stage.stage == SleepSessionRecord.STAGE_TYPE_AWAKE ||
                            stage.stage == SleepSessionRecord.STAGE_TYPE_OUT_OF_BED) {
                            awakeMs += Duration.between(stage.startTime, stage.endTime).toMillis()
                        }
                    }
                    val o = JSObject()
                    o.put("id", s.metadata.id)
                    o.put("startDate", s.startTime.toString())
                    o.put("endDate", s.endTime.toString())
                    o.put("title", s.title ?: "")
                    o.put("source", s.metadata.dataOrigin.packageName)
                    o.put("awakeMinutes", awakeMs / 60000)
                    sessions.put(o)
                }
                val result = JSObject()
                result.put("sessions", sessions)
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Couldn't read sleep: ${e.message}")
            }
        }
    }
}
