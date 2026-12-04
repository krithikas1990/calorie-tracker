package com.example.calorietracker;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugin (not from npm): reads sleep from Health Connect.
        registerPlugin(HealthSleepPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
