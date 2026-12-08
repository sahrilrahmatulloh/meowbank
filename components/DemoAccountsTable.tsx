import { DEMO_PASSWORD } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";

/** Daftar akun demo beserta password (FR-01, FR-02). */
export default function DemoAccountsTable({ caption = "Akun demo" }: { caption?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table data-testid="demo-accounts" className="w-full text-left text-sm">
        <caption className="px-4 pt-3 text-left font-semibold">
          {caption} — semua memakai password <code data-testid="demo-password" className="rounded bg-muted px-1.5 py-0.5">{DEMO_PASSWORD}</code>
        </caption>
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="px-4 py-2">Username</th>
            <th scope="col" className="px-4 py-2">Perilaku</th>
          </tr>
        </thead>
        <tbody>
          {DEMO_ACCOUNTS.map((account) => (
            <tr key={account.username} data-testid={`demo-account-${account.username}`} className="border-b border-border last:border-0">
              <td className="px-4 py-2 font-mono font-semibold">{account.username}</td>
              <td className="px-4 py-2">{account.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
