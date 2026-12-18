import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { normalizeRole } from "@/lib/permissions";
import { RoleSetting } from "@/models/RoleSetting";
import { SettingPageClient } from "@/modules/setting/components/SettingPageClient";

export const dynamic = "force-dynamic";

export default async function SettingPage() {
  const session = await getCurrentSession();
  if (normalizeRole(session?.user?.role) !== "admin") {
    redirect("/");
  }

  await connectDB();
  const docs = await RoleSetting.find({}).lean();

  const initialPermissions = {
    moderator: [] as string[],
    staff: [] as string[],
  };

  for (const doc of docs) {
    if (doc.role === "moderator") {
      initialPermissions.moderator = doc.permissions ?? [];
    } else if (doc.role === "staff") {
      initialPermissions.staff = doc.permissions ?? [];
    }
  }

  return <SettingPageClient initialPermissions={initialPermissions} />;
}
