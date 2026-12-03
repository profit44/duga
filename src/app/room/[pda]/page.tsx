import RoomDetail from "@/components/RoomDetail";
export default async function Page({ params }: { params: Promise<{ pda: string }> }) {
  const { pda } = await params;
  return <RoomDetail pda={pda} />;
}
