ALTER TABLE `allocations` ADD `transaction_id` text REFERENCES transactions(id);--> statement-breakpoint
CREATE INDEX `allocations_transaction_idx` ON `allocations` (`transaction_id`);