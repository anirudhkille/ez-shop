import { serverFetch } from "@/lib/server-api";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import ProfileForm from "./profile-form";

export const metadata = {
  title: "Profile | Dashboard - EZ Shop Admin",
};

export default async function ProfilePage() {
  let admin = { name: "", email: "", phone: "" };

  try {
    const res = await serverFetch("/api/admin/profile", { cache: "no-store" });
    const data = await res.json();
    if (data.success && data.user) {
      admin = {
        name: data.user.name || "",
        email: data.user.email || "",
        phone: data.user.phone || "",
      };
    }
  } catch (error) {
    if (
      (error as { digest?: unknown } | null)?.digest ===
      "DYNAMIC_SERVER_USAGE"
    ) {
      throw error;
    }
    console.error("Admin profile failed to load", error);
  }

  return (
    <div className="space-y-5">
      <PageHeading title="Profile" description="Manage your profile" />

      <Separator />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Profile Picture</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Avatar className="h-24 w-24">
              <AvatarImage src="" />
              <AvatarFallback className="text-2xl">
                {admin.name?.charAt(0)?.toUpperCase() || "A"}
              </AvatarFallback>
            </Avatar>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm admin={admin} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
