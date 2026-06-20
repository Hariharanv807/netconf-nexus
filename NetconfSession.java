package com.netconf.nexus.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NetconfSession {
    private String sessionId;
    private String transport;
    private int port;
    private String operation;
    private String status;
}
