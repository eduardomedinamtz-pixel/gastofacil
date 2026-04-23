CREATE TABLE `expenses` (
	`id` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`amount` text NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'MXN',
	`amountMXN` text NOT NULL,
	`exchangeRate` text,
	`description` varchar(255) NOT NULL,
	`categoryId` varchar(32) NOT NULL,
	`date` varchar(10) NOT NULL,
	`paymentMethod` varchar(16) NOT NULL DEFAULT 'cash',
	`receiptImageUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`)
);
