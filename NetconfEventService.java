package com.netconf.nexus.service;

import com.netconf.nexus.model.NetconfEvent;
import com.netconf.nexus.repository.NetconfEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NetconfEventService {
    private final NetconfEventRepository repository;
    private final SimpMessagingTemplate messagingTemplate;

    public NetconfEvent publish(String severity, String operation, String details, String eventType) {
        NetconfEvent event = NetconfEvent.builder()
                .timestamp(Instant.now())
                .severity(severity)
                .operation(operation)
                .details(details)
                .eventType(eventType)
                .build();
        NetconfEvent saved = repository.save(event);
        messagingTemplate.convertAndSend("/topic/events", saved);
        return saved;
    }

    public List<NetconfEvent> recentEvents() {
        return repository.findTop100ByOrderByTimestampDesc();
    }

    public List<NetconfEvent> recentAnomalies() {
        return repository.findTop10ByEventTypeOrderByTimestampDesc("ANOMALY");
    }
}
