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

// Layar kecil: setiap baris tampil sebagai kartu, DOM dan data-testid tetap sama (AUD-15).
const CELL = "px-4 py-2 max-sm:p-0";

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
      <table id={`${testIdPrefix}-table`} data-testid={`${testIdPrefix}-table`} className="w-full text-left text-sm max-sm:block sm:min-w-[40rem]">
        <caption className="sr-only">{caption}</caption>
        <thead className="max-sm:sr-only">
          <tr className="border-b border-border bg-muted">
            <th scope="col" className="px-4 py-2 font-semibold">Tanggal</th>
            <th scope="col" className="px-4 py-2 font-semibold">Keterangan</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">Nominal</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">Saldo akhir</th>
            <th scope="col" className="px-4 py-2 font-semibold">Referensi</th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {transactions.map((tx) => (
            <tr
              key={tx.id}
              id={`${testIdPrefix}-row-${tx.id}`} data-testid={`${testIdPrefix}-row`}
              data-type={tx.type}
              className="border-b border-border last:border-0 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-1 max-sm:p-3"
            >
              <td id={`${testIdPrefix}-date-${tx.id}`} data-testid={`${testIdPrefix}-date`} className={`whitespace-nowrap ${CELL} max-sm:text-xs max-sm:text-muted-foreground`}>
                {formatTanggalPendek(tx.createdAt)}
              </td>
              <td id={`${testIdPrefix}-description-${tx.id}`} data-testid={`${testIdPrefix}-description`} className={`${CELL} max-sm:col-span-2 max-sm:row-start-2 max-sm:font-semibold`}>
                {tx.description}
              </td>
              <td
                id={`${testIdPrefix}-amount-${tx.id}`} data-testid={`${testIdPrefix}-amount`}
                className={`whitespace-nowrap text-right font-semibold ${CELL} max-sm:row-start-1 max-sm:col-start-2 ${tx.type === "credit" ? "text-success" : "text-danger"}`}
              >
                <span className="sr-only">{tx.type === "credit" ? "Masuk " : "Keluar "}</span>
                {tx.type === "credit" ? "+" : "-"}
                {formatRupiah(tx.amount)}
              </td>
              <td
                id={`${testIdPrefix}-balance-${tx.id}`} data-testid={`${testIdPrefix}-balance`}
                className={`whitespace-nowrap text-right ${CELL} max-sm:col-start-2 max-sm:row-start-3 max-sm:text-xs max-sm:before:text-muted-foreground max-sm:before:content-['Saldo_']`}
              >
                {formatRupiah(tx.balanceAfter)}
              </td>
              <td
                id={`${testIdPrefix}-reference-${tx.id}`} data-testid={`${testIdPrefix}-reference`}
                className={`whitespace-nowrap font-mono text-xs ${CELL} max-sm:col-start-1 max-sm:row-start-3 max-sm:text-muted-foreground`}
              >
                {tx.reference}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
