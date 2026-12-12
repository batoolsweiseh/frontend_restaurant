import { StationBoard } from "@/components/station/StationBoard";
import { StaffGate } from "@/components/auth/StaffGate";

export default function BarPage() {
  return (
    <StaffGate allowedRoles={["bar"]}>
      <StationBoard station="bar" />
    </StaffGate>
  );
}
