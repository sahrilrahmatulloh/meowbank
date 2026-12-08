import { formatRupiah, formatTanggalPendek } from "@/lib/format";

export interface TransactionView {
  id: string;
  reference: string;
  type: "credit" | "debit";
  amount: number;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

/**
 * Tabel transaksi untuk Beranda akun dan Mutasi (FR-04, FR-06).
 * `testIdPrefix` membedakan selector, mis. `mutasi-row` dan `recent-row`.
 */
export default function TransactionTable({
  transactions,
  caption,
  testIdPrefix,
}: {
  transactions: TransactionView[];
  caption: string;
  testIdPrefix: string;
}) {
  return (
    // Bisa difokus agar tabel yang digeser horizontal tetap bisa dipakai dengan keyboard.
    <div role="region" aria-label={caption} tabIndex={0} className="relative overflow-x-auto rounded-xl border border-border bg-card">
      <table data-testid={`${testIdPrefix}-table`} className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-muted">
            <th scope="col" className="px-4 py-2 font-semibold">Tanggal</th>
            <th scope="col" className="px-4 py-2 font-semibold">Keterangan</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">Nominal</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">Saldo akhir</th>
            <th scope="col" className="px-4 py-2 font-semibold">Referensi</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => (
            <tr key={tx.id} data-testid={`${testIdPrefix}-row`} data-type={tx.type} className="border-b border-border last:border-0">
              <td data-testid={`${testIdPrefix}-date`} className="whitespace-nowrap px-4 py-2">
                {formatTanggalPendek(tx.createdAt)}
              </td>
              <td data-testid={`${testIdPrefix}-description`} className="px-4 py-2">
                {tx.description}
              </td>
              <td
                data-testid={`${testIdPrefix}-amount`}
                className={`whitespace-nowrap px-4 py-2 text-right font-semibold ${tx.type === "credit" ? "text-success" : "text-danger"}`}
              >
                <span className="sr-only">{tx.type === "credit" ? "Masuk " : "Keluar "}</span>
                {tx.type === "credit" ? "+" : "-"}
                {formatRupiah(tx.amount)}
              </td>
              <td data-testid={`${testIdPrefix}-balance`} className="whitespace-nowrap px-4 py-2 text-right">
                {formatRupiah(tx.balanceAfter)}
              </td>
              <td data-testid={`${testIdPrefix}-reference`} className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                {tx.reference}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
