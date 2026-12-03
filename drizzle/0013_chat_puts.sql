-- Every put so far came from DEGIRO's Transactions export.
ALTER TABLE `option_trades` ADD `source` text NOT NULL DEFAULT 'degiro';--> statement-breakpoint
ALTER TABLE `option_trades` ADD `superseded_by` text;--> statement-breakpoint
ALTER TABLE `option_trades` ADD `voided_at` text;