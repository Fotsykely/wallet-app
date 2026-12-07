CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`initial_balance` integer DEFAULT 0 NOT NULL,
	`currency` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	CONSTRAINT "accounts_integer_balance" CHECK(typeof(initial_balance) = 'integer')
);
--> statement-breakpoint
CREATE TABLE `allocations` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`from_envelope_id` text NOT NULL,
	`to_envelope_id` text NOT NULL,
	`amount` integer NOT NULL,
	`occurred_at` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`from_envelope_id`) REFERENCES `envelopes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_envelope_id`) REFERENCES `envelopes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "allocations_valid_amount" CHECK(typeof(amount) = 'integer' AND amount > 0),
	CONSTRAINT "allocations_distinct_envelopes" CHECK(from_envelope_id <> to_envelope_id)
);
--> statement-breakpoint
CREATE INDEX `allocations_from_idx` ON `allocations` (`from_envelope_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `allocations_to_idx` ON `allocations` (`to_envelope_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `allocations_occurred_at_idx` ON `allocations` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`action` text NOT NULL,
	`entity_id` text,
	`details` text DEFAULT '' NOT NULL,
	`occurred_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_log_occurred_at_idx` ON `audit_log` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`parent_id` text,
	FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `envelopes` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`monthly_target` integer DEFAULT 0 NOT NULL,
	`is_locked` integer DEFAULT false NOT NULL,
	`goal_amount` integer,
	`goal_date` text,
	`rollover` integer DEFAULT true NOT NULL,
	`notify_threshold` integer DEFAULT true NOT NULL,
	`is_system` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	CONSTRAINT "envelopes_valid_amounts" CHECK(typeof(monthly_target) = 'integer' AND monthly_target >= 0
        AND (goal_amount IS NULL OR (typeof(goal_amount) = 'integer' AND goal_amount > 0)))
);
--> statement-breakpoint
CREATE TABLE `planned_expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`amount` integer NOT NULL,
	`envelope_id` text NOT NULL,
	`account_id` text,
	`due_date` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`recurring_id` text,
	FOREIGN KEY (`envelope_id`) REFERENCES `envelopes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recurring_id`) REFERENCES `recurring_rules`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "planned_expenses_valid_amount" CHECK(typeof(amount) = 'integer' AND amount > 0),
	CONSTRAINT "planned_expenses_valid_due_date" CHECK(due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE INDEX `planned_expenses_status_due_date_idx` ON `planned_expenses` (`status`,`due_date`);--> statement-breakpoint
CREATE INDEX `planned_expenses_envelope_idx` ON `planned_expenses` (`envelope_id`);--> statement-breakpoint
CREATE TABLE `recurring_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`envelope_id` text,
	`account_id` text,
	`frequency` text NOT NULL,
	`interval` integer DEFAULT 1 NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text,
	`next_date` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`envelope_id`) REFERENCES `envelopes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recurring_rules_valid_amount" CHECK(typeof(amount) = 'integer' AND amount > 0),
	CONSTRAINT "recurring_rules_valid_interval" CHECK(interval > 0)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`key` text NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_key_idx` ON `settings` (`key`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`account_id` text NOT NULL,
	`to_account_id` text,
	`envelope_id` text,
	`category_id` text,
	`occurred_at` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`planned_id` text,
	`recurring_id` text,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`envelope_id`) REFERENCES `envelopes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`planned_id`) REFERENCES `planned_expenses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recurring_id`) REFERENCES `recurring_rules`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_valid_amount" CHECK(typeof(amount) = 'integer' AND amount > 0),
	CONSTRAINT "transactions_valid_shape" CHECK((type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id
          AND envelope_id IS NULL)
        OR (type IN ('expense', 'income', 'adjustment_in', 'adjustment_out')
          AND to_account_id IS NULL AND envelope_id IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `transactions_occurred_at_idx` ON `transactions` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_envelope_idx` ON `transactions` (`envelope_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `transactions_account_idx` ON `transactions` (`account_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `transactions_to_account_idx` ON `transactions` (`to_account_id`);