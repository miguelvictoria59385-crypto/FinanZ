package com.finanz.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FinanzApplication {

    public static void main(String[] args) {
        SpringApplication.run(FinanzApplication.class, args);
    }
}

