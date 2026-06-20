package com.netconf.nexus.controller;

import com.lowagie.text.Document;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.netconf.nexus.model.NetconfDevice;
import com.netconf.nexus.service.NetconfEventService;
import com.netconf.nexus.service.NetconfService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/netconf")
@RequiredArgsConstructor
public class NetconfController {
    private static final String FIXED_REPORT_RECIPIENT = "ta1722@srmist.edu.in";

    private final NetconfService netconfService;
    private final NetconfEventService eventService;

    @Value("${netconf.default.host}")
    private String defaultHost;
    @Value("${netconf.default.port}")
    private int defaultPort;
    @Value("${netconf.default.username}")
    private String defaultUsername;

    private volatile NetconfDevice latestDevice;

    @GetMapping("/get")
    public NetconfDevice get(
            @RequestParam(defaultValue = "${netconf.default.host}") String host,
            @RequestParam(defaultValue = "${netconf.default.port}") int port,
            @RequestParam(defaultValue = "${netconf.default.username}") String username,
            @RequestParam(defaultValue = "admin") String password
    ) {
        latestDevice = netconfService.performGetOperation(host, port, username, password);
        return latestDevice;
    }

    @PostMapping("/edit-config")
    public Map<String, Object> editConfig(@RequestBody Map<String, String> request) {
        boolean ok = netconfService.performEditConfig(
                request.getOrDefault("host", defaultHost),
                Integer.parseInt(request.getOrDefault("port", String.valueOf(defaultPort))),
                request.getOrDefault("username", defaultUsername),
                request.getOrDefault("password", "admin"),
                request.getOrDefault("xml", "<config/>"));
        return Map.of("success", ok);
    }

    @PostMapping("/rpc")
    public Map<String, String> rpc(@RequestBody Map<String, String> request) {
        String response = netconfService.performCustomRpc(
                request.getOrDefault("host", defaultHost),
                Integer.parseInt(request.getOrDefault("port", String.valueOf(defaultPort))),
                request.getOrDefault("username", defaultUsername),
                request.getOrDefault("password", "admin"),
                request.getOrDefault("rpcXml", "<rpc/>"));
        return Map.of("response", response);
    }

    @GetMapping("/events")
    public Object events() {
        return eventService.recentEvents();
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return netconfService.health();
    }

    @GetMapping("/anomalies")
    public Object anomalies() {
        return eventService.recentAnomalies();
    }

    @GetMapping("/export/json")
    public ResponseEntity<String> exportJson() {
        NetconfDevice device = ensureDeviceLoaded();
        String json = """
                {
                  "deviceName":"%s",
                  "hostname":"%s",
                  "os":"%s",
                  "version":"%s",
                  "responseTimeMs":%d
                }
                """.formatted(device.getDeviceName(), device.getHostname(), device.getOperatingSystem(),
                device.getVersion(), device.getResponseTimeMs());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=device-state.json")
                .contentType(MediaType.APPLICATION_JSON)
                .body(json);
    }

    @GetMapping("/export/xml")
    public ResponseEntity<String> exportXml() {
        NetconfDevice device = ensureDeviceLoaded();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=device-raw.xml")
                .contentType(MediaType.APPLICATION_XML)
                .body(device.getRawXml());
    }

    @GetMapping("/export/csv")
    public ResponseEntity<String> exportCsv() {
        NetconfDevice device = ensureDeviceLoaded();
        StringBuilder csv = new StringBuilder("name,ip,subnet,status,type,description\n");
        device.getInterfaces().forEach(i -> csv.append("%s,%s,%s,%s,%s,%s%n".formatted(
                i.getName(), i.getIpAddress(), i.getSubnet(), i.getStatus(), i.getType(), i.getDescription())));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=interfaces.csv")
                .contentType(MediaType.valueOf("text/csv"))
                .body(csv.toString());
    }

    @GetMapping("/export/pdf")
    public ResponseEntity<byte[]> exportPdf() {
        NetconfDevice device = ensureDeviceLoaded();
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document document = new Document();
            PdfWriter.getInstance(document, out);
            document.open();
            document.add(new Paragraph("NETCONF NEXUS Report"));
            document.add(new Paragraph("Device: " + device.getDeviceName()));
            document.add(new Paragraph("Generated: " + Instant.now()));
            document.add(new Paragraph(" "));
            PdfPTable table = new PdfPTable(3);
            table.addCell("Hostname");
            table.addCell("OS");
            table.addCell("Version");
            table.addCell(device.getHostname());
            table.addCell(device.getOperatingSystem());
            table.addCell(device.getVersion());
            document.add(table);
            document.add(new Paragraph(" "));
            PdfPTable intf = new PdfPTable(4);
            intf.addCell("Interface");
            intf.addCell("IP");
            intf.addCell("Status");
            intf.addCell("Type");
            device.getInterfaces().forEach(i -> {
                intf.addCell(i.getName());
                intf.addCell(i.getIpAddress() + i.getSubnet());
                intf.addCell(i.getStatus());
                intf.addCell(i.getType());
            });
            document.add(intf);
            document.add(new Paragraph(" "));
            document.add(new Paragraph("Anomaly Log"));
            eventService.recentAnomalies().forEach(a -> {
                try {
                    document.add(new Paragraph(a.getTimestamp() + " - " + a.getDetails()));
                } catch (Exception ignored) {
                }
            });
            document.add(new Paragraph(" "));
            document.add(new Paragraph("Raw XML Appendix"));
            document.add(new Paragraph(device.getRawXml()));
            document.close();
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=netconf-report.pdf")
                    .body(out.toByteArray());
        } catch (Exception ex) {
            return ResponseEntity.internalServerError().body(ex.getMessage().getBytes(StandardCharsets.UTF_8));
        }
    }

    @PostMapping("/poll-all")
    public List<NetconfDevice> pollAll(@RequestBody List<Map<String, String>> targets) {
        List<NetconfService.DeviceTarget> requestTargets = targets.stream().map(t -> new NetconfService.DeviceTarget(
                t.getOrDefault("host", defaultHost),
                Integer.parseInt(t.getOrDefault("port", String.valueOf(defaultPort))),
                t.getOrDefault("username", defaultUsername),
                t.getOrDefault("password", "admin")
        )).toList();
        return netconfService.pollAll(requestTargets);
    }

    @GetMapping("/history")
    public List<String> history(@RequestParam(defaultValue = "core-router-01.lab.local") String deviceName) {
        return netconfService.history(deviceName);
    }

    @PostMapping("/schedule-report")
    public Map<String, String> schedule(@RequestBody Map<String, String> request) {
        String time = request.getOrDefault("time", "09:00");
        eventService.publish("INFO", "SCHEDULE_REPORT",
                "Mock report scheduled for " + FIXED_REPORT_RECIPIENT + " at " + time, "OPERATION");
        return new HashMap<>(Map.of(
                "recipient", FIXED_REPORT_RECIPIENT,
                "message", "Report will be emailed to " + FIXED_REPORT_RECIPIENT + " at " + time));
    }

    private NetconfDevice ensureDeviceLoaded() {
        if (latestDevice == null) {
            latestDevice = netconfService.performGetOperation(defaultHost, defaultPort, defaultUsername, "admin");
        }
        return latestDevice;
    }
}
