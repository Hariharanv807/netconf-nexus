package com.netconf.nexus.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NetconfDevice {
    private String deviceName;
    private String hostname;
    private String operatingSystem;
    private String version;
    private String managementIp;
    private long uptimeSeconds;
    private long responseTimeMs;
    private String rawXml;
    private List<String> capabilities = new ArrayList<>();
    private List<InterfaceInfo> interfaces = new ArrayList<>();
    private NetconfSession session;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterfaceInfo {
        private String name;
        private String ipAddress;
        private String subnet;
        private String status;
        private String type;
        private String description;
    }
}
