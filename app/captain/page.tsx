import { CaptainBoard } from "@/components/captain/CaptainBoard";
import { StaffGate } from "@/components/auth/StaffGate";

export default function CaptainPage() {
  return (
    <StaffGate allowedRoles={["captain"]}>
      <CaptainBoard />
    </StaffGate>
  );
}
