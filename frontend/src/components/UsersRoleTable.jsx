import { useCallback, useEffect, useState } from 'react';
import { getUsers, updateUserRole } from '../api/staffApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROLE_OPTIONS = [
  { value: 'CLIENT', label: 'Client' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'ADMIN', label: 'Admin' },
];

const ROLE_BADGE_CLASSES = {
  CLIENT: 'bg-gray-100 text-gray-800',
  MANAGER: 'bg-blue-100 text-blue-800',
  ADMIN: 'bg-purple-100 text-purple-800',
};

export default function UsersRoleTable() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadUsers = useCallback(
    async (query) => {
      setLoading(true);
      try {
        const data = await getUsers(query);
        setUsers(data);
      } catch (err) {
        showToast(err.response?.data?.detail || 'Не вдалося завантажити користувачів', 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadUsers]);

  const handleRoleChange = async (targetUser, newRole) => {
    if (targetUser.role === newRole) return;

    setUpdatingId(targetUser.id);
    try {
      const updated = await updateUserRole(targetUser.id, newRole);
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? updated : u)));
      showToast(`Роль користувача ${targetUser.full_name} змінено на ${newRole}`, 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Не вдалося змінити роль користувача', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук користувача за ім'ям або email..."
          className="w-full sm:max-w-md px-4 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <span className="text-xs text-gray-500">Всього знайдено: {users.length}</span>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div className="p-6 text-center text-gray-500">Завантаження списку користувачів...</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-center text-gray-500">Користувачів не знайдено.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <th className="py-3 px-4">Ім&apos;я</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Поточна роль</th>
                <th className="py-3 px-4 text-right">Змінити роль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium text-gray-900">
                      {u.full_name}
                      {isSelf && <span className="ml-2 text-xs text-gray-400">(Ви)</span>}
                    </td>
                    <td className="py-3 px-4 text-gray-600">{u.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          ROLE_BADGE_CLASSES[u.role] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={u.role}
                        disabled={isSelf || updatingId === u.id}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 bg-white disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
