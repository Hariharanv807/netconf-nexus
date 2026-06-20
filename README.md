# NETCONF NEXUS

NETCONF NEXUS is a full-stack NETCONF network management platform built for hackathon-grade demos with production-oriented architecture. It combines Spring Boot APIs, simulated IOS XE device responses, WebSocket live streaming, AI anomaly analysis, rich exports, and a modern glassmorphism command-center UI.

## Tech Stack
- Java 17, Spring Boot 3.2, Maven
- Thymeleaf + Vanilla JS + D3.js + SockJS/STOMP
- H2 in-memory database for event/audit/anomaly log
- dom4j XML parsing and validation
- iText PDF report generation

## Setup
1. Ensure Java 17 and Maven are installed.
2. Open terminal in `netconf-nexus`.
3. Run: `mvn spring-boot:run`
4. Open: `http://localhost:8080`
5. Optional: place local NETCONF stub jar at `lib/netconf4j-stub.jar` to activate `netconf4j` local profile.

## Feature List
- NETCONF GET / EDIT-CONFIG / CUSTOM RPC API operations
- Cisco IOS XE 17.9.3 simulated NETCONF server with realistic interface inventory
- AI anomaly detection (link failure, high latency, degradation, reboot detection)
- WebSocket mission log with severity color coding
- Interactive force-directed network topology map (`/topology`)
- Visual NETCONF RPC builder (`/builder`) with local template storage
- Multi-device inventory with parallel polling and quick comparison
- Config history storage and diff support using js-diff
- Export options: JSON, XML, CSV, PDF
- Dark/Light theme toggle with persisted preference

## API Endpoints
- `GET /api/netconf/get`
- `POST /api/netconf/edit-config`
- `POST /api/netconf/rpc`
- `GET /api/netconf/events`
- `GET /api/netconf/health`
- `GET /api/netconf/anomalies`
- `GET /api/netconf/export/json`
- `GET /api/netconf/export/xml`
- `GET /api/netconf/export/csv`
- `GET /api/netconf/export/pdf`
- `POST /api/netconf/poll-all`
- `GET /api/netconf/history`
- `POST /api/netconf/schedule-report`

## Screenshots
- `docs/screenshots/dashboard.png` (placeholder)
- `docs/screenshots/topology.png` (placeholder)
- `docs/screenshots/builder.png` (placeholder)
