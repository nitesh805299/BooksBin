"use client";

import { useState } from "react";
import { AdminTitle, Pager, Panel, SearchBox, Table } from "@/components/admin/AdminShell";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useDebounced, usePagedApi } from "@/hooks/useApi";
import type { AdminCustomer } from "@/types/api";
import { formatDate } from "@/utils/format";

export default function AdminCustomersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const { data, error } = usePagedApi<AdminCustomer>(`/admin/customers?limit=25&page=${page}${term ? `&search=${encodeURIComponent(term)}` : ""}`);

  return (
    <>
      <AdminTitle title="Customers" description="Contact details for order support. Addresses are shown on each order." />
      <div className="mb-4">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Name or email" />
      </div>
      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">No customers found.</p>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Joined</th>
                  <th className="text-right">Orders</th>
                  <th>Account</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((customer) => (
                  <tr key={customer.id}>
                    <td className="font-medium text-navy">{customer.fullName}</td>
                    <td>{customer.email}</td>
                    <td className="text-slate">{customer.phone ?? "Not given"}</td>
                    <td className="text-slate">{formatDate(customer.createdAt)}</td>
                    <td className="text-right tabular-nums">{customer.orderCount}</td>
                    <td className={customer.accountStatus === "ACTIVE" ? "text-success" : "text-danger"}>{customer.accountStatus === "ACTIVE" ? "Active" : customer.accountStatus === "BLOCKED" ? "Blocked" : "Deactivated"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={data.meta.page} totalPages={data.meta.totalPages} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
