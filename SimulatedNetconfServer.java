package com.netconf.nexus.service;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;

@Component
public class SimulatedNetconfServer {

    private static final String DEVICE_NAME = "core-router-01.lab.local";
    private final AtomicLong uptimeSeconds = new AtomicLong(1_036_800);

    public String getDeviceXml() {
        simulateNetworkDelay();
        long currentUptime = uptimeSeconds.addAndGet(ThreadLocalRandom.current().nextLong(3, 12));

        return """
                <rpc-reply message-id="101" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
                  <data>
                    <system-info>
                      <device-name>core-router-01.lab.local</device-name>
                      <hostname>core-router-01</hostname>
                      <os>IOS XE</os>
                      <version>17.9.3</version>
                      <management-ip>192.168.1.1</management-ip>
                      <uptime-seconds>%d</uptime-seconds>
                      <timestamp>%s</timestamp>
                    </system-info>
                    <interfaces>
                      <interface><name>GigabitEthernet0/0/0</name><ip>203.0.113.1</ip><subnet>/30</subnet><status>UP</status><type>WAN</type><description>Primary WAN Uplink</description></interface>
                      <interface><name>GigabitEthernet0/0/1</name><ip>10.0.1.1</ip><subnet>/24</subnet><status>UP</status><type>LAN</type><description>Corporate LAN Gateway</description></interface>
                      <interface><name>GigabitEthernet0/0/2</name><ip>172.16.0.1</ip><subnet>/24</subnet><status>UP</status><type>DMZ</type><description>DMZ Firewall Edge</description></interface>
                      <interface><name>GigabitEthernet0/0/3</name><ip>198.51.100.1</ip><subnet>/30</subnet><status>DOWN</status><type>WAN</type><description>Backup WAN Link</description></interface>
                      <interface><name>Loopback0</name><ip>192.168.255.1</ip><subnet>/32</subnet><status>UP</status><type>LOOPBACK</type><description>Router-ID Loopback</description></interface>
                    </interfaces>
                  </data>
                  <hello>
                    <capabilities>
                      <capability>urn:ietf:params:netconf:base:1.0</capability>
                      <capability>urn:ietf:params:netconf:capability:writable-running:1.0</capability>
                      <capability>urn:ietf:params:netconf:capability:candidate:1.0</capability>
                      <capability>urn:ietf:params:netconf:capability:validate:1.1</capability>
                      <capability>http://cisco.com/ns/yang/Cisco-IOS-XE-native?revision=2023-07-01</capability>
                    </capabilities>
                  </hello>
                </rpc-reply>
                """.formatted(currentUptime, Instant.now().toString());
    }

    public String applyEditConfig(String xml) {
        simulateNetworkDelay();
        return """
                <rpc-reply message-id="201" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
                  <ok/>
                  <details>Configuration applied on %s for %s</details>
                </rpc-reply>
                """.formatted(DEVICE_NAME, Instant.now());
    }

    public String runCustomRpc(String rpcXml) {
        simulateNetworkDelay();
        return """
                <rpc-reply message-id="301" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
                  <ok/>
                  <echo>%s</echo>
                </rpc-reply>
                """.formatted(escapeXml(rpcXml));
    }

    private void simulateNetworkDelay() {
        try {
            Thread.sleep(ThreadLocalRandom.current().nextLong(80, 121));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    private String escapeXml(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
