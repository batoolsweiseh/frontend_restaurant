import { StationBoard } from "@/components/station/StationBoard";
import { StaffGate } from "@/components/auth/StaffGate";

export default function ShishaPage() {
  return (
    <StaffGate allowedRoles={["shisha"]}>
      <StationBoard station="shisha" />
    </StaffGate>
  );
}
