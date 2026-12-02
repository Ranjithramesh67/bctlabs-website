import { AdminSection, Paginator } from "@/components/admin/ui";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { deleteConsultApplication } from "./actions";

export const instant = false;

// CareerApplicationController::consult_index -> `paginate(10)`.
const PER_PAGE = 10;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Carbon `->format('d M Y, h:i A')`. */
function formatDateTime(date: Date | null): string {
  if (!date) {
    return "";
  }
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  let hours = date.getUTCHours();
  const meridiem = hours >= 12 ? "PM" : "AM";
  hours %= 12;
  if (hours === 0) {
    hours = 12;
  }
  const hh = String(hours).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hh}:${mm} ${meridiem}`;
}

export default async function ConsultIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  // Session/DB-backed page: render at request time (Cache Components).
  await connection();
  await getCurrentUser();

  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const [applications, total] = await Promise.all([
    prisma.consultations.findMany({
      orderBy: { created_at: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.consultations.count(),
  ]);

  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <AdminSection
      title="Consultations"
      subtitle={`${total} consultation${total === 1 ? "" : "s"} received`}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .cc-consult .table:not(.table-sm):not(.table-md):not(.dataTable) th,
            .cc-consult .table:not(.table-sm):not(.table-md):not(.dataTable) td {
              padding-left: 10px;
              padding-right: 10px;
            }
          `,
        }}
      />
      <div className="card cc-consult">
        <div className="table-responsive">
          <table className="table admin-table table-hover" id="applicationsTable">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Designation</th>
                <th>School | Institution</th>
                <th>City &amp; State</th>
                <th>Applied At</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {applications.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-5">
                    No applications found
                  </td>
                </tr>
              ) : (
                applications.map((application, index) => (
                  <tr key={application.id}>
                    <td>{(page - 1) * PER_PAGE + index + 1}</td>
                    <td className="font-weight-bold">{application.name}</td>
                    <td>{application.email}</td>
                    <td>{application.mobile}</td>
                    <td>{application.designation}</td>
                    <td>{application.school}</td>
                    <td>{application.city}</td>
                    <td className="text-nowrap">
                      {formatDateTime(application.created_at)}
                    </td>
                    <td className="text-right text-nowrap">
                      <a
                        href={`/admin/admin/consult/${application.id}`}
                        className="btn btn-sm btn-primary"
                        title="View"
                      >
                        <i className="fas fa-eye"></i>
                      </a>
                      <form
                        action={deleteConsultApplication}
                        className="d-inline-block ml-1"
                      >
                        <input
                          type="hidden"
                          name="id"
                          value={application.id}
                        />
                        <button
                          type="submit"
                          className="btn btn-sm btn-danger"
                          title="Delete"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="d-flex justify-content-center py-3">
          <Paginator
            currentPage={page}
            lastPage={lastPage}
            basePath="/admin/admin/consult"
          />
        </div>
      </div>
    </AdminSection>
  );
}
