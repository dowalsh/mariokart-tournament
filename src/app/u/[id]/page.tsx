import { ProfilePage } from "@/components/ProfilePage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProfilePage userId={(await params).id} />;
}
