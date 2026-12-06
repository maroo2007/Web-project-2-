-- CreateIndex
CREATE INDEX "activity_events_user_id_created_at_idx" ON "activity_events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "certificates_quest_id_idx" ON "certificates"("quest_id");

-- CreateIndex
CREATE INDEX "reports_requested_by_idx" ON "reports"("requested_by");

-- CreateIndex
CREATE INDEX "user_badges_badge_id_idx" ON "user_badges"("badge_id");
