CREATE TABLE "youtube_post_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"video_id" uuid NOT NULL,
	"channel_id" text NOT NULL,
	"channel_name" text NOT NULL,
	"video_url" text NOT NULL,
	"publish_status" text NOT NULL,
	"privacy_status" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "youtube_post_history" ADD CONSTRAINT "youtube_post_history_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "youtube_post_history" ADD CONSTRAINT "youtube_post_history_video_id_rendered_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."rendered_videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "youtube_post_history_user_video_idx" ON "youtube_post_history" USING btree ("user_id","video_id");--> statement-breakpoint
CREATE INDEX "youtube_post_history_user_published_idx" ON "youtube_post_history" USING btree ("user_id","published_at");