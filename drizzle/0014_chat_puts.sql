ALTER TABLE `option_trades` ADD `source` text NOT NULL DEFAULT 'degiro';--> statement-breakpoint
ALTER TABLE `option_trades` ADD `order_ref` text;--> statement-breakpoint
ALTER TABLE `option_trades` ADD `superseded_by` text;--> statement-breakpoint
ALTER TABLE `option_trades` ADD `voided_at` text;--> statement-breakpoint
UPDATE `option_trades` SET `order_ref` = nullif(substr(`external_key`, 1, instr(`external_key`, '|') - 1), '');