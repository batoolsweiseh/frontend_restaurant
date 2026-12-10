import { Suspense } from "react";
import { CustomerExperience } from "@/components/customer/CustomerExperience";
import { LoadingState } from "@/components/ui/StateViews";

async function TablePageContent({
  params,
}: {
  params: Promise<{ tableCode: string }>;
}) {
  const { tableCode } = await params;
  const decodedTable = decodeURIComponent(tableCode);
  return <CustomerExperience tableCode={decodedTable} />;
}

export default function TablePage({
  params,
}: {
  params: Promise<{ tableCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen w-full max-w-xl items-center justify-center p-4">
          <LoadingState message="جاري فتح صفحة الطاولة..." />
        </div>
      }
    >
      <TablePageContent params={params} />
    </Suspense>
  );
}
