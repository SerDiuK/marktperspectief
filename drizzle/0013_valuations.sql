CREATE TABLE `valuations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`external_key` text NOT NULL,
	`raw_import_id` integer NOT NULL,
	`instrument_id` text NOT NULL,
	`date` text NOT NULL,
	`method` text NOT NULL,
	`discount_rate` real NOT NULL,
	`cases` text NOT NULL,
	`actions` text NOT NULL,
	FOREIGN KEY (`raw_import_id`) REFERENCES `raw_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`instrument_id`) REFERENCES `instruments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `valuations_external_key_unique` ON `valuations` (`external_key`);