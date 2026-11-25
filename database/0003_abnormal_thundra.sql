CREATE TABLE `damage_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`recordedAt` timestamp NOT NULL DEFAULT (now()),
	`heart` float NOT NULL,
	`lungs` float NOT NULL,
	`brain` float NOT NULL,
	`liver` float NOT NULL,
	`kidneys` float NOT NULL,
	`vessels` float NOT NULL,
	CONSTRAINT `damage_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ml_predictions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`predictedAt` timestamp NOT NULL DEFAULT (now()),
	`riskScore` float NOT NULL,
	`features` text,
	`modelInfo` text,
	CONSTRAINT `ml_predictions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organ_damage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patientId` varchar(32) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`heart` float NOT NULL DEFAULT 0,
	`lungs` float NOT NULL DEFAULT 0,
	`brain` float NOT NULL DEFAULT 0,
	`liver` float NOT NULL DEFAULT 0,
	`kidneys` float NOT NULL DEFAULT 0,
	`vessels` float NOT NULL DEFAULT 0,
	CONSTRAINT `organ_damage_id` PRIMARY KEY(`id`),
	CONSTRAINT `organ_damage_patientId_unique` UNIQUE(`patientId`)
);
