package com.netconf.nexus.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "netconf_events")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NetconfEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Instant timestamp;
    private String severity;
    private String operation;

    @Column(length = 4000)
    private String details;

    private String eventType;
}
