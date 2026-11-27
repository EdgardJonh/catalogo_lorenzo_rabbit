import { inter } from "../fonts";
import { AdminProviders } from "./providers";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProviders>
      <div className={inter.className}>
        {children}
      </div>
    </AdminProviders>
  );
}
