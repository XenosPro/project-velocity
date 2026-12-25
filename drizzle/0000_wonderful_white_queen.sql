CREATE TABLE `runs` (
	`course` integer NOT NULL,
	`runner` text NOT NULL,
	`ticks` integer NOT NULL,
	`points` integer NOT NULL,
	`posted` integer NOT NULL,
	PRIMARY KEY(`course`, `runner`)
);
--> statement-breakpoint
CREATE INDEX `course_times` ON `runs` (`course`,`ticks`,`points`);