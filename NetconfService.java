package com.netconf.nexus.service;

import com.netconf.nexus.exception.NetconfException;
import com.netconf.nexus.model.NetconfDevice;
import com.netconf.nexus.model.NetconfSession;
import lombok.RequiredArgsConstructor;
import org.dom4j.Document;
import org.dom4j.DocumentException;
import org.dom4j.Element;
import org.dom4j.io.SAXReader;
import org.springframework.stereotype.Service;

import java.io.StringReader;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@Service
@RequiredArgsConstructor
public class NetconfService {

    private final SimulatedNetconfServer simulatedServer;
    private final NetconfEventService eventService;
    private final AiAnalysisService aiAnalysisService;

    private final Map<String, Deque<String>> xmlHistory = new HashMap<>();
    private final Executor executor = Executors.newFixedThreadPool(8);

    public NetconfDevice performGetOperation(String host, int port, String username, String password) {
        long start = System.currentTimeMillis();
        String rawXml = simulatedServer.getDeviceXml();
        long duration = System.currentTimeMillis() - start;
        NetconfDevice device = parseDeviceFromXml(rawXml);
        device.setResponseTimeMs(duration);
        device.setSession(NetconfSession.builder()
                .sessionId("sid-" + UUID.randomUUID().toString().substring(0, 8))
                .transport("SSH")
                .port(port)
                .operation("GET")
                .status("CONNECTED")
                .build());
        saveHistory(device.getDeviceName(), rawXml);
        List<String> anomalies = aiAnalysisService.analyze(device);
        eventService.publish("SUCCESS", "GET", "GET completed for " + host + " in " + duration + " ms", "OPERATION");
        if (!anomalies.isEmpty()) {
            eventService.publish("WARN", "GET", "Anomalies found: " + anomalies.size(), "OPERATION");
        }
        return device;
    }

    public boolean performEditConfig(String host, int port, String username, String password, String xml) {
        validateXml(xml);
        String reply = simulatedServer.applyEditConfig(xml);
        eventService.publish("INFO", "EDIT_CONFIG", "Config edit on " + host + " acknowledged", "OPERATION");
        return reply.contains("<ok/>");
    }

    public String performCustomRpc(String host, int port, String username, String password, String rpcXml) {
        validateXml(rpcXml);
        String response = simulatedServer.runCustomRpc(rpcXml);
        eventService.publish("INFO", "CUSTOM_RPC", "RPC executed against " + host, "OPERATION");
        return response;
    }

    public List<NetconfDevice> pollAll(List<DeviceTarget> targets) {
        List<CompletableFuture<NetconfDevice>> futures = targets.stream()
                .map(t -> CompletableFuture.supplyAsync(
                        () -> performGetOperation(t.host(), t.port(), t.username(), t.password()), executor))
                .toList();
        return futures.stream().map(CompletableFuture::join).toList();
    }

    public Map<String, Object> health() {
        Map<String, Object> health = new HashMap<>();
        health.put("status", "UP");
        health.put("service", "netconf-nexus");
        health.put("time", Instant.now().toString());
        health.put("recentEvents", eventService.recentEvents().size());
        health.put("recentAnomalies", eventService.recentAnomalies().size());
        return health;
    }

    public List<String> history(String deviceName) {
        return new ArrayList<>(xmlHistory.getOrDefault(deviceName, new ArrayDeque<>()));
    }

    private void saveHistory(String deviceName, String xml) {
        Deque<String> deque = xmlHistory.computeIfAbsent(deviceName, key -> new ArrayDeque<>());
        deque.addFirst(xml);
        while (deque.size() > 5) {
            deque.removeLast();
        }
    }

    public NetconfDevice parseDeviceFromXml(String xml) {
        try {
            SAXReader reader = new SAXReader();
            Document document = reader.read(new StringReader(xml));
            Element root = document.getRootElement();
            Element systemInfo = root.element("data").element("system-info");
            Element interfaces = root.element("data").element("interfaces");
            Element capabilities = root.element("hello").element("capabilities");

            NetconfDevice device = NetconfDevice.builder()
                    .deviceName(systemInfo.elementText("device-name"))
                    .hostname(systemInfo.elementText("hostname"))
                    .operatingSystem(systemInfo.elementText("os"))
                    .version(systemInfo.elementText("version"))
                    .managementIp(systemInfo.elementText("management-ip"))
                    .uptimeSeconds(Long.parseLong(systemInfo.elementText("uptime-seconds")))
                    .rawXml(xml)
                    .build();

            List<String> caps = new ArrayList<>();
            for (Element capability : capabilities.elements("capability")) {
                caps.add(capability.getTextTrim());
            }
            device.setCapabilities(caps);

            List<NetconfDevice.InterfaceInfo> ifs = new ArrayList<>();
            for (Element intf : interfaces.elements("interface")) {
                ifs.add(NetconfDevice.InterfaceInfo.builder()
                        .name(intf.elementText("name"))
                        .ipAddress(intf.elementText("ip"))
                        .subnet(intf.elementText("subnet"))
                        .status(intf.elementText("status"))
                        .type(intf.elementText("type"))
                        .description(intf.elementText("description"))
                        .build());
            }
            device.setInterfaces(ifs);
            return device;
        } catch (DocumentException ex) {
            throw new NetconfException("Unable to parse NETCONF XML response", ex);
        }
    }

    public void validateXml(String xml) {
        try {
            SAXReader reader = new SAXReader();
            reader.read(new StringReader(xml));
        } catch (DocumentException ex) {
            throw new NetconfException("Invalid XML payload", ex);
        }
    }

    public record DeviceTarget(String host, int port, String username, String password) {
    }
}
