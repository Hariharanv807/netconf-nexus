package com.netconf.nexus.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class DashboardController {

    @GetMapping("/")
    public String dashboard() {
        return "dashboard";
    }

    @GetMapping("/topology")
    public String topology() {
        return "topology";
    }

    @GetMapping("/builder")
    public String builder() {
        return "builder";
    }
}
