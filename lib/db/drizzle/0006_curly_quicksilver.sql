ALTER TABLE "app_users" ALTER COLUMN "username" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app_users" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app_users" ALTER COLUMN "password_salt" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app_users" ADD COLUMN "telegram_user_id" text;--> statement-breakpoint
ALTER TABLE "app_users" ADD COLUMN "telegram_username" text;--> statement-breakpoint
CREATE UNIQUE INDEX "app_users_telegram_user_id_idx" ON "app_users" USING btree ("telegram_user_id");