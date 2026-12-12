import { StationBoard } from "@/components/station/StationBoard";
import { StaffGate } from "@/components/auth/StaffGate";

export default function KitchenPage() {
  return (
    <StaffGate allowedRoles={["kitchen"]}>
      <StationBoard station="kitchen" />
    </StaffGate>
  );
}
