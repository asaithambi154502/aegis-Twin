CREATE TABLE `ai_predictions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`predictedAt` timestamp NOT NULL DEFAULT (now()),
	`riskScore` float NOT NULL,
	`riskLevel` enum('Low','Medium','High') NOT NULL,
	`factors` text,
	`summary` text,
	CONSTRAINT `ai_predictions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clinical_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`severity` enum('info','warning','critical') NOT NULL,
	`title` varchar(200) NOT NULL,
	`detail` text,
	`recommendation` text,
	`source` enum('ai_risk','vitals','simulation','organ') NOT NULL,
	`resolved` enum('yes','no') NOT NULL DEFAULT 'no',
	CONSTRAINT `clinical_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `digital_twin_state` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`lastSyncAt` timestamp NOT NULL DEFAULT (now()),
	`heartRate` float,
	`systolic` float,
	`diastolic` float,
	`spo2` float,
	`temperature` float,
	`respRate` float,
	`glucose` float,
	`status` enum('stable','warning','critical') NOT NULL DEFAULT 'stable',
	CONSTRAINT `digital_twin_state_id` PRIMARY KEY(`id`),
	CONSTRAINT `digital_twin_state_patientId_unique` UNIQUE(`patientId`)
);
--> statement-breakpoint
CREATE TABLE `organ_health` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`heart` float NOT NULL DEFAULT 90,
	`lungs` float NOT NULL DEFAULT 90,
	`brain` float NOT NULL DEFAULT 90,
	`liver` float NOT NULL DEFAULT 90,
	`kidneys` float NOT NULL DEFAULT 90,
	CONSTRAINT `organ_health_id` PRIMARY KEY(`id`),
	CONSTRAINT `organ_health_patientId_unique` UNIQUE(`patientId`)
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`name` varchar(128) NOT NULL,
	`age` int NOT NULL,
	`sex` enum('Male','Female') NOT NULL,
	`weight` float,
	`height` float,
	`medicalHistory` text,
	`diseases` text,
	`currentMedications` text,
	`avatarSeed` int DEFAULT 0,
	`active` enum('active','discharged') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `patients_id` PRIMARY KEY(`id`),
	CONSTRAINT `patients_patientId_unique` UNIQUE(`patientId`)
);
--> statement-breakpoint
CREATE TABLE `simulations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`runAt` timestamp NOT NULL DEFAULT (now()),
	`drugName` varchar(128) NOT NULL,
	`dose` float NOT NULL,
	`doseUnit` varchar(16) NOT NULL DEFAULT 'mg',
	`beforeState` json,
	`afterState` json,
	`organRisks` json,
	`alerts` json,
	`classification` enum('appropriate','adverse','unknown') NOT NULL DEFAULT 'unknown',
	`riskLevel` enum('Low','Medium','High') NOT NULL DEFAULT 'Low',
	CONSTRAINT `simulations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vital_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`recordedAt` timestamp NOT NULL DEFAULT (now()),
	`heartRate` float,
	`systolic` float,
	`diastolic` float,
	`spo2` float,
	`temperature` float,
	`respRate` float,
	`glucose` float,
	CONSTRAINT `vital_records_id` PRIMARY KEY(`id`)
);
