import MarketDetail from "@/components/MarketDetail";
export default async function Page({ params }: { params: Promise<{ pda: string }> }) {
  const { pda } = await params;
  return <MarketDetail pda={pda} />;
}
