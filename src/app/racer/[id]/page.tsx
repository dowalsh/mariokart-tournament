import { ProfilePage } from "@/components/ProfilePage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProfilePage racerId={(await params).id} />;
}
