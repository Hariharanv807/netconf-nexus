package com.netconf.nexus.service;

import com.netconf.nexus.model.NetconfDevice;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
public class AiAnalysisService {

    private final NetconfEventService eventService;
    private volatile NetconfDevice previousState;
    private final AtomicLong previousUptime = new AtomicLong(-1);

    public List<String> analyze(NetconfDevice currentDevice) {
        List<String> anomalies = new ArrayList<>();

        if (previousState != null) {
            currentDevice.getInterfaces().forEach(currentIf -> previousState.getInterfaces().stream()
                    .filter(p -> p.getName().equals(currentIf.getName()))
                    .findFirst()
                    .ifPresent(prevIf -> {
                        if ("UP".equalsIgnoreCase(prevIf.getStatus()) && "DOWN".equalsIgnoreCase(currentIf.getStatus())) {
                            anomalies.add("⚠️ Link Failure Detected on " + currentIf.getName());
                        }
                    }));
        }

        if (currentDevice.getResponseTimeMs() > 200) {
            anomalies.add("🐌 High Latency Warning (" + currentDevice.getResponseTimeMs() + " ms)");
        }

        long downCount = currentDevice.getInterfaces().stream().filter(i -> "DOWN".equalsIgnoreCase(i.getStatus())).count();
        if (downCount >= 2) {
            anomalies.add("🚨 Network Degradation (" + downCount + " interfaces down)");
        }

        long previous = previousUptime.getAndSet(currentDevice.getUptimeSeconds());
        if (previous != -1 && currentDevice.getUptimeSeconds() < previous) {
            anomalies.add("🔄 Device Reboot Detected");
        }

        for (String anomaly : anomalies) {
            eventService.publish("WARN", "AI_ANALYSIS", anomaly, "ANOMALY");
        }
        previousState = currentDevice;
        return anomalies;
    }
}
