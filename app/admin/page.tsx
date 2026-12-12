import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { StaffGate } from "@/components/auth/StaffGate";

export default function AdminPage() {
  return (
    <StaffGate allowedRoles={["admin"]}>
      <AdminDashboard />
    </StaffGate>
  );
}
