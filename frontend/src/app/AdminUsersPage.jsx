import { useCallback, useEffect, useState } from "react";
import { apiFetch, responseError } from "../shared/api";
import "./AdminUsersPage.css";

async function fetchUsers() {
  const response = await apiFetch("/admin/users");
  if (!response.ok) {
    throw await responseError(response, "Could not load user accounts.");
  }
  return response.json();
}

export default function AdminUsersPage({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await fetchUsers());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchUsers()
      .then((accountList) => {
        if (active) setUsers(accountList);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function updateUser(path, method = "POST", body) {
    setError("");
    setMessage("");
    try {
      const response = await apiFetch(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        throw await responseError(response, "Could not update this account.");
      }
      setMessage("Account updated.");
      await loadUsers();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="page-content admin-users-page">
      <div className="page-heading">
        <div>
          <h1>User management</h1>
          <p className="page-description">Review registrations and manage account access.</p>
        </div>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div className="data-card">
        <h2>Registered accounts</h2>
        {loading ? (
          <p>Loading accounts…</p>
        ) : users.length === 0 ? (
          <p>No accounts are available.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>State</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((account) => (
                  <tr key={account.id}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td>{account.role}</td>
                    <td>
                      {!account.is_verified
                        ? "Email not verified"
                        : !account.is_active
                          ? "Suspended"
                        : account.is_invited && !account.is_approved
                          ? "Invited — access granted"
                        : !account.is_approved
                          ? "Awaiting approval"
                          : account.is_active
                            ? "Active"
                            : "Suspended"}
                    </td>
                    <td className="admin-user-actions">
                      {account.role === "USER" &&
                        account.is_verified &&
                        !account.is_approved &&
                        !account.is_invited && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                updateUser(`/admin/users/${account.id}/approve`)
                              }
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateUser(`/admin/users/${account.id}/reject`)
                              }
                            >
                              Reject
                            </button>
                          </>
                        )}
                      {(account.is_approved || account.is_invited) && (
                        <button
                          type="button"
                          onClick={() =>
                            updateUser(
                              `/admin/users/${account.id}/status`,
                              "PATCH",
                              { is_active: !account.is_active }
                            )
                          }
                        >
                          {account.is_active ? "Suspend" : "Reactivate"}
                        </button>
                      )}
                      {account.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() =>
                            updateUser(`/admin/users/${account.id}`, "DELETE")
                          }
                        >
                          Delete profile
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
