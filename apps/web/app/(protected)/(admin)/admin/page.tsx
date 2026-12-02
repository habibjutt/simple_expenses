import { getAdminStats } from "@/app/api/admin-action";
import BackupDownloadButton from "@/components/BackupDownloadButton";
import { AdminSectionCards } from "@/components/admin-section-cards";

export default async function AdminPage() {
  const stats = await getAdminStats();

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <AdminSectionCards stats={stats} />
          <div className="flex flex-col items-start gap-2 px-4 lg:px-6">
            <BackupDownloadButton />
            <p className="text-sm text-muted-foreground">
              Downloads every user&apos;s data. Needs a sign-in from the last 10
              minutes, and each download is recorded in the audit log.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
