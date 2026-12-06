-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'CURATOR', 'VISITOR');

-- CreateEnum
CREATE TYPE "QuestStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('RIDDLE_OPENED', 'HINT_USED', 'ANSWER_WRONG', 'ANSWER_CLOSE', 'STEP_SOLVED', 'QUEST_COMPLETED');

-- CreateEnum
CREATE TYPE "ReportType" AS ENUM ('DAILY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('QUEUED', 'RUNNING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('EN', 'AR');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "display_name" VARCHAR(40) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VISITOR',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "replaced_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "museums" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "city" VARCHAR(80) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "cover_url" TEXT,
    "cover_public_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "museums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "museum_curators" (
    "museum_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "museum_curators_pkey" PRIMARY KEY ("museum_id","user_id")
);

-- CreateTable
CREATE TABLE "artifacts" (
    "id" TEXT NOT NULL,
    "museum_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "zone" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000),
    "facts" VARCHAR(2000),
    "period" VARCHAR(120),
    "material" VARCHAR(120),
    "sources_note" VARCHAR(2000),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "artifacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_photos" (
    "id" TEXT NOT NULL,
    "artifact_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "public_id" TEXT NOT NULL,
    "alt_text" VARCHAR(200) NOT NULL,
    "is_cover" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artifact_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_answers" (
    "id" TEXT NOT NULL,
    "artifact_id" TEXT NOT NULL,
    "text" VARCHAR(80) NOT NULL,
    "normalized" VARCHAR(80) NOT NULL,
    "lang" "Lang" NOT NULL,

    CONSTRAINT "artifact_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quests" (
    "id" TEXT NOT NULL,
    "museum_id" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "status" "QuestStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quest_steps" (
    "id" TEXT NOT NULL,
    "quest_id" TEXT NOT NULL,
    "artifact_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "riddle" VARCHAR(600) NOT NULL,
    "hint" VARCHAR(200) NOT NULL,
    "next_clue" VARCHAR(300),

    CONSTRAINT "quest_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quest_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "quest_id" TEXT NOT NULL,
    "status" "ProgressStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "points" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quest_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "step_completions" (
    "id" TEXT NOT NULL,
    "progress_id" TEXT NOT NULL,
    "step_id" TEXT NOT NULL,
    "used_hint" BOOLEAN NOT NULL,
    "points_awarded" INTEGER NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "step_completions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hint_uses" (
    "progress_id" TEXT NOT NULL,
    "step_id" TEXT NOT NULL,
    "used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hint_uses_pkey" PRIMARY KEY ("progress_id","step_id")
);

-- CreateTable
CREATE TABLE "activity_events" (
    "id" BIGSERIAL NOT NULL,
    "museum_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "step_id" TEXT,
    "type" "EventType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badges" (
    "id" TEXT NOT NULL,
    "quest_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "image_url" TEXT,
    "image_public_id" TEXT,

    CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_badges" (
    "user_id" TEXT NOT NULL,
    "badge_id" TEXT NOT NULL,
    "awarded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_badges_pkey" PRIMARY KEY ("user_id","badge_id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "user_id" TEXT NOT NULL,
    "quest_id" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "museum_id" TEXT NOT NULL,
    "requested_by" TEXT,
    "type" "ReportType" NOT NULL,
    "range_from" TIMESTAMP(3) NOT NULL,
    "range_to" TIMESTAMP(3) NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'QUEUED',
    "result" JSONB,
    "job_id" TEXT,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");

-- CreateIndex
CREATE INDEX "users_created_at_idx" ON "users"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "museums_slug_key" ON "museums"("slug");

-- CreateIndex
CREATE INDEX "museums_city_idx" ON "museums"("city");

-- CreateIndex
CREATE INDEX "museums_is_active_name_idx" ON "museums"("is_active", "name");

-- CreateIndex
CREATE INDEX "museum_curators_user_id_idx" ON "museum_curators"("user_id");

-- CreateIndex
CREATE INDEX "artifacts_museum_id_zone_idx" ON "artifacts"("museum_id", "zone");

-- CreateIndex
CREATE UNIQUE INDEX "artifacts_museum_id_name_key" ON "artifacts"("museum_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "artifact_photos_public_id_key" ON "artifact_photos"("public_id");

-- CreateIndex
CREATE INDEX "artifact_photos_artifact_id_idx" ON "artifact_photos"("artifact_id");

-- CreateIndex
CREATE UNIQUE INDEX "artifact_answers_artifact_id_normalized_key" ON "artifact_answers"("artifact_id", "normalized");

-- CreateIndex
CREATE INDEX "quests_museum_id_status_idx" ON "quests"("museum_id", "status");

-- CreateIndex
CREATE INDEX "quest_steps_artifact_id_idx" ON "quest_steps"("artifact_id");

-- CreateIndex
CREATE UNIQUE INDEX "quest_steps_quest_id_position_key" ON "quest_steps"("quest_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "quest_steps_quest_id_artifact_id_key" ON "quest_steps"("quest_id", "artifact_id");

-- CreateIndex
CREATE INDEX "quest_progress_quest_id_status_idx" ON "quest_progress"("quest_id", "status");

-- CreateIndex
CREATE INDEX "quest_progress_last_activity_at_idx" ON "quest_progress"("last_activity_at");

-- CreateIndex
CREATE UNIQUE INDEX "quest_progress_user_id_quest_id_key" ON "quest_progress"("user_id", "quest_id");

-- CreateIndex
CREATE INDEX "step_completions_step_id_idx" ON "step_completions"("step_id");

-- CreateIndex
CREATE INDEX "step_completions_completed_at_idx" ON "step_completions"("completed_at");

-- CreateIndex
CREATE UNIQUE INDEX "step_completions_progress_id_step_id_key" ON "step_completions"("progress_id", "step_id");

-- CreateIndex
CREATE INDEX "hint_uses_step_id_idx" ON "hint_uses"("step_id");

-- CreateIndex
CREATE INDEX "activity_events_museum_id_created_at_idx" ON "activity_events"("museum_id", "created_at");

-- CreateIndex
CREATE INDEX "activity_events_step_id_type_idx" ON "activity_events"("step_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "badges_quest_id_key" ON "badges"("quest_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_code_key" ON "certificates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_user_id_quest_id_key" ON "certificates"("user_id", "quest_id");

-- CreateIndex
CREATE INDEX "reports_museum_id_created_at_idx" ON "reports"("museum_id", "created_at");

-- CreateIndex
CREATE INDEX "reports_museum_id_type_idx" ON "reports"("museum_id", "type");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "museum_curators" ADD CONSTRAINT "museum_curators_museum_id_fkey" FOREIGN KEY ("museum_id") REFERENCES "museums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "museum_curators" ADD CONSTRAINT "museum_curators_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_museum_id_fkey" FOREIGN KEY ("museum_id") REFERENCES "museums"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_photos" ADD CONSTRAINT "artifact_photos_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_answers" ADD CONSTRAINT "artifact_answers_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_museum_id_fkey" FOREIGN KEY ("museum_id") REFERENCES "museums"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_steps" ADD CONSTRAINT "quest_steps_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_steps" ADD CONSTRAINT "quest_steps_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_progress" ADD CONSTRAINT "quest_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_progress" ADD CONSTRAINT "quest_progress_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "step_completions" ADD CONSTRAINT "step_completions_progress_id_fkey" FOREIGN KEY ("progress_id") REFERENCES "quest_progress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "step_completions" ADD CONSTRAINT "step_completions_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "quest_steps"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hint_uses" ADD CONSTRAINT "hint_uses_progress_id_fkey" FOREIGN KEY ("progress_id") REFERENCES "quest_progress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hint_uses" ADD CONSTRAINT "hint_uses_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "quest_steps"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_museum_id_fkey" FOREIGN KEY ("museum_id") REFERENCES "museums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "quest_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badges" ADD CONSTRAINT "badges_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_museum_id_fkey" FOREIGN KEY ("museum_id") REFERENCES "museums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
