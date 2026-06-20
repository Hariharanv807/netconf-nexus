package com.netconf.nexus.repository;

import com.netconf.nexus.model.NetconfEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NetconfEventRepository extends JpaRepository<NetconfEvent, Long> {
    List<NetconfEvent> findTop100ByOrderByTimestampDesc();
    List<NetconfEvent> findTop10ByEventTypeOrderByTimestampDesc(String eventType);
}
