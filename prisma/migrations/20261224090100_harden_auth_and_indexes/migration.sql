-- Les codes, liens et refresh tokens étaient stockés en clair : ils sont désormais hachés.
-- Les anciennes lignes sont inutilisables, donc supprimées. Les utilisateurs devront se reconnecter.
DELETE FROM "OtpModel";
DELETE FROM "Session";

-- DropForeignKey
ALTER TABLE "Task" DROP CONSTRAINT "Task_projectId_fkey";

-- DropIndex
DROP INDEX "OtpModel_email_key";

-- AlterTable
ALTER TABLE "OtpModel" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "type" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "OAuth_userId_idx" ON "OAuth"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OtpModel_email_type_key" ON "OtpModel"("email", "type");

-- CreateIndex
CREATE INDEX "WorkSpace_ownerId_idx" ON "WorkSpace"("ownerId");

-- CreateIndex
CREATE INDEX "WorkSpaceMembers_workSpaceId_idx" ON "WorkSpaceMembers"("workSpaceId");

-- CreateIndex
CREATE INDEX "Invitation_workspaceId_idx" ON "Invitation"("workspaceId");

-- CreateIndex
CREATE INDEX "AuditLog_workspaceId_idx" ON "AuditLog"("workspaceId");

-- CreateIndex
CREATE INDEX "Project_workspaceId_idx" ON "Project"("workspaceId");

-- CreateIndex
CREATE INDEX "ProjectTag_projectId_idx" ON "ProjectTag"("projectId");

-- CreateIndex
CREATE INDEX "Sprint_projectId_idx" ON "Sprint"("projectId");

-- CreateIndex
CREATE INDEX "Task_projectId_idx" ON "Task"("projectId");

-- CreateIndex
CREATE INDEX "Task_sprintId_idx" ON "Task"("sprintId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

