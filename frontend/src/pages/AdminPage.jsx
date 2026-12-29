import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { StatusBadge } from '../components/CyberVisuals';
import AnalyticsPanel from '../components/AnalyticsPanel.jsx';

const STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Доступно' },
  { value: 'RENTED', label: 'В оренді' },
  { value: 'MAINTENANCE', label: 'На обслуговуванні' },
];

const ROLE_OPTIONS = [
  { value: 'CLIENT', label: 'Client' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'ADMIN', label: 'Admin' },
];

const EQUIPMENT_SORT_OPTIONS = [
  { value: 'newest', label: 'Спочатку нові' },
  { value: 'price_asc', label: 'Ціна: дешевші' },
  { value: 'price_desc', label: 'Ціна: дорожчі' },
  { value: 'name_asc', label: 'Назва (А → Я)' },
  { value: 'name_desc', label: 'Назва (Я → А)' },
];

const USER_SORT_OPTIONS = [
  { value: 'name_asc', label: "Ім'я (А → Я)" },
  { value: 'name_desc', label: "Ім'я (Я → А)" },
  { value: 'email_asc', label: 'Email (A → Z)' },
  { value: 'role_asc', label: 'За роллю' },
];

const ROLE_BADGE_STYLES = {
  CLIENT: 'border-slate-500/40 bg-slate-500/10 text-slate-300',
  MANAGER: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200',
  ADMIN: 'border-violet-400/50 bg-violet-500/15 text-violet-200',
};

const ROLE_ORDER = { ADMIN: 0, MANAGER: 1, CLIENT: 2 };

const normalizeSpecs = (specsList) =>
  (Array.isArray(specsList) ? specsList : [])
    .map((s) => ({
      label: String(s?.label ?? '').trim(),
      value: String(s?.value ?? '').trim(),
    }))
    .filter((s) => s.label && s.value);

const isValidImageUrl = (rawValue) => {
  const value = String(rawValue ?? '').trim();
  if (!value) return true;

  if (value.includes('..') || value.includes('\\')) return false;

  if (value.startsWith('/')) {
    return !value.startsWith('//') && value.length > 1;
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname)
      );
    } catch {
      return false;
    }
  }

  return false;
};

const SpecsEditor = ({ specs = [], onChange }) => {
  const handleAdd = () => onChange([...specs, { label: '', value: '' }]);

  const handleFieldChange = (idx, field, val) => {
    onChange(specs.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  };

  const handleRemove = (idx) => {
    onChange(specs.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
          Характеристики (необов&apos;язково)
        </label>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-[#B8FF29]/60 hover:text-[#B8FF29]"
        >
          <Plus className="h-3 w-3" />
          Додати параметр
        </button>
      </div>

      {specs.length === 0 ? (
        <p className="text-xs text-slate-500">
          Наприклад: Пам&apos;ять — 1 TB, Частота — 120 Hz, Комплект — 2 геймпади.
        </p>
      ) : (
        <div className="space-y-2">
          {specs.map((spec, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={spec.label}
                onChange={(e) => handleFieldChange(idx, 'label', e.target.value)}
                placeholder="Параметр (напр. Пам'ять)"
                className="min-w-0 flex-1 rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
              />
              <input
                type="text"
                value={spec.value}
                onChange={(e) => handleFieldChange(idx, 'value', e.target.value)}
                placeholder="Значення (напр. 1 TB SSD)"
                className="min-w-0 flex-1 rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label="Видалити характеристику"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AdminPage = () => {
  const [activeTab, setActiveTab] = useState('catalog');

  const [categories, setCategories] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [catName, setCatName] = useState('');
  const [catError, setCatError] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState(null);
  const [deletingCatId, setDeletingCatId] = useState(null);

  const [eqSearch, setEqSearch] = useState('');
  const [eqCategoryFilter, setEqCategoryFilter] = useState('');
  const [eqStatusFilter, setEqStatusFilter] = useState('');
  const [eqSortBy, setEqSortBy] = useState('newest');

  const [form, setForm] = useState({
    name: '',
    category_id: '',
    daily_price: '',
    description: '',
    image_url: '',
    specs: [],
  });
  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    category_id: '',
    daily_price: '',
    status: 'AVAILABLE',
    description: '',
    image_url: '',
    specs: [],
  });
  const [editErrors, setEditErrors] = useState({});
  const [editServerError, setEditServerError] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userSortBy, setUserSortBy] = useState('name_asc');
  const [usersRefreshing, setUsersRefreshing] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState(null);
  const [userError, setUserError] = useState('');
  const [userSuccess, setUserSuccess] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const [cats, items, usersList, me] = await Promise.all([
          apiRequest('/categories'),
          apiRequest('/equipment'),
          apiRequest('/auth/users'),
          apiRequest('/auth/me'),
        ]);
        setCategories(cats);
        setEquipment(items);
        setUsers(usersList);
        setCurrentUser(me);

        if (cats.length > 0) {
          setForm((prev) => (prev.category_id ? prev : { ...prev, category_id: cats[0].id }));
        }
      } catch (err) {
        setServerError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    if (!confirmDeleteId && !confirmDeleteCatId) return;
    const handleEsc = (e) => {
      if (e.key !== 'Escape') return;
      if (confirmDeleteId && !deletingId) {
        setConfirmDeleteId(null);
      }
      if (confirmDeleteCatId && !deletingCatId) {
        setConfirmDeleteCatId(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [confirmDeleteId, deletingId, confirmDeleteCatId, deletingCatId]);

  useEffect(() => {
    if (!editingItem) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !editSubmitting) {
        setEditingItem(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [editingItem, editSubmitting]);

  const filteredEquipment = useMemo(() => {
    const q = eqSearch.trim().toLowerCase();
    const idQ = q.replace(/^#/, '').trim();
    const list = equipment.filter((item) => {
      if (eqCategoryFilter && item.category_id !== eqCategoryFilter) return false;
      if (eqStatusFilter && item.status !== eqStatusFilter) return false;
      if (q) {
        const matchesId =
          Boolean(idQ) &&
          (String(item.id || '')
            .toLowerCase()
            .includes(idQ) ||
            String(item.category_id || '')
              .toLowerCase()
              .includes(idQ));
        const matchesName = (item.name || '').toLowerCase().includes(q);
        const matchesCat = (item.category_name || '').toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesSpecs = Array.isArray(item.specs)
          ? item.specs.some(
              (s) =>
                String(s?.label || '')
                  .toLowerCase()
                  .includes(q) ||
                String(s?.value || '')
                  .toLowerCase()
                  .includes(q),
            )
          : false;
        if (!matchesId && !matchesName && !matchesCat && !matchesDesc && !matchesSpecs) {
          return false;
        }
      }
      return true;
    });

    if (eqSortBy === 'price_asc') {
      return [...list].sort((a, b) => Number(a.daily_price || 0) - Number(b.daily_price || 0));
    }
    if (eqSortBy === 'price_desc') {
      return [...list].sort((a, b) => Number(b.daily_price || 0) - Number(a.daily_price || 0));
    }
    if (eqSortBy === 'name_asc') {
      return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk'));
    }
    if (eqSortBy === 'name_desc') {
      return [...list].sort((a, b) => (b.name || '').localeCompare(a.name || '', 'uk'));
    }
    return list;
  }, [equipment, eqSearch, eqCategoryFilter, eqStatusFilter, eqSortBy]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const idQ = q.replace(/^#/, '').trim();
    const list = users.filter((u) => {
      if (userRoleFilter && u.role !== userRoleFilter) return false;
      if (q) {
        const matchesId =
          Boolean(idQ) &&
          String(u.id || '')
            .toLowerCase()
            .includes(idQ);
        return (
          matchesId ||
          (u.full_name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (userSortBy === 'name_desc') {
      return [...list].sort((a, b) => (b.full_name || '').localeCompare(a.full_name || '', 'uk'));
    }
    if (userSortBy === 'email_asc') {
      return [...list].sort((a, b) => (a.email || '').localeCompare(b.email || ''));
    }
    if (userSortBy === 'role_asc') {
      return [...list].sort(
        (a, b) =>
          (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99) ||
          (a.full_name || '').localeCompare(b.full_name || '', 'uk'),
      );
    }
    return [...list].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'uk'));
  }, [users, userSearch, userRoleFilter, userSortBy]);

  const validateEquipmentFields = (values) => {
    const errors = {};
    if (values.name.trim().length < 2) {
      errors.name = 'Введіть назву позиції (мін. 2 символи)';
    }
    if (!values.category_id) {
      errors.category_id = 'Оберіть категорію';
    }
    const price = Number(values.daily_price);
    if (!values.daily_price || Number.isNaN(price) || price <= 0) {
      errors.daily_price = 'Вкажіть коректну ціну більше 0';
    }
    if (values.image_url.trim() && !isValidImageUrl(values.image_url)) {
      errors.image_url =
        'Вкажіть http(s)://... або локальний шлях із / (наприклад, /equipment/photo.jpg)';
    }
    return errors;
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setCatError('');

    if (catName.trim().length < 2) {
      setCatError('Назва категорії має містити мінімум 2 символи');
      return;
    }

    try {
      const created = await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim() }),
      });
      setCategories((prev) => [...prev, created]);
      setCatName('');
      setForm((prev) => (prev.category_id ? prev : { ...prev, category_id: created.id }));
    } catch (err) {
      setCatError(err.message);
    }
  };

  const handleRequestDeleteCategory = (catId, catTitle) => {
    setCatError('');

    const linkedCount = equipment.filter((item) => item.category_id === catId).length;
    if (linkedCount > 0) {
      setCatError(
        `Неможливо видалити "${catTitle}", поки до неї прив'язані девайси (${linkedCount} од.)`,
      );
      return;
    }

    setConfirmDeleteCatId(catId);
  };

  const handleConfirmDeleteCategory = async (catId) => {
    setCatError('');
    setDeletingCatId(catId);
    try {
      await apiRequest(`/categories/${catId}`, { method: 'DELETE' });

      const updatedCategories = categories.filter((c) => c.id !== catId);
      setCategories(updatedCategories);
      setConfirmDeleteCatId(null);

      if (form.category_id === catId) {
        setForm((prev) => ({
          ...prev,
          category_id: updatedCategories[0]?.id || '',
        }));
      }
    } catch (err) {
      setCatError(err.message);
    } finally {
      setDeletingCatId(null);
    }
  };

  const handleCreateEquipment = async (e) => {
    e.preventDefault();
    setServerError('');
    setSuccessMsg('');

    const errors = validateEquipmentFields(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const created = await apiRequest('/equipment', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          category_id: form.category_id,
          daily_price: Number(form.daily_price),
          description: form.description.trim() || null,
          image_url: form.image_url.trim() || null,
          specs: normalizeSpecs(form.specs),
        }),
      });

      const matchedCategory = categories.find((c) => c.id === created.category_id);
      const normalizedCreated = {
        ...created,
        category_name: created.category_name || matchedCategory?.name || 'Без категорії',
      };

      setEquipment((prev) => [normalizedCreated, ...prev]);
      setForm((prev) => ({
        ...prev,
        name: '',
        daily_price: '',
        description: '',
        image_url: '',
        specs: [],
      }));
      setSuccessMsg(`Позицію "${normalizedCreated.name}" додано до каталогу.`);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (item) => {
    setConfirmDeleteId(null);
    setEditErrors({});
    setEditServerError('');
    setEditingItem(item);
    setEditForm({
      name: item.name || '',
      category_id: item.category_id || categories[0]?.id || '',
      daily_price: String(item.daily_price ?? ''),
      status: item.status || 'AVAILABLE',
      description: item.description || '',
      image_url: item.image_url || '',
      specs: Array.isArray(item.specs)
        ? item.specs.map((s) => ({ label: s.label || '', value: s.value || '' }))
        : [],
    });
  };

  const handleCloseEdit = () => {
    if (editSubmitting) return;
    setEditingItem(null);
  };

  const handleUpdateEquipment = async (e) => {
    e.preventDefault();
    if (!editingItem) return;

    setEditServerError('');
    const errors = validateEquipmentFields(editForm);
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setEditSubmitting(true);
    try {
      const payload = {
        name: editForm.name.trim(),
        category_id: editForm.category_id,
        daily_price: Number(editForm.daily_price),
        status: editForm.status,
        description: editForm.description.trim() || null,
        image_url: editForm.image_url.trim() || null,
        specs: normalizeSpecs(editForm.specs),
      };

      const updated = await apiRequest(`/equipment/${editingItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      const matchedCategory = categories.find(
        (c) => c.id === (updated.category_id || payload.category_id),
      );

      setEquipment((prev) =>
        prev.map((item) =>
          item.id === editingItem.id
            ? {
                ...item,
                ...payload,
                ...updated,
                category_name: updated.category_name || matchedCategory?.name || item.category_name,
              }
            : item,
        ),
      );

      setSuccessMsg(`Позицію "${payload.name}" оновлено.`);
      setEditingItem(null);
    } catch (err) {
      setEditServerError(err.message);
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleConfirmDeleteEquipment = async (item) => {
    setServerError('');
    setSuccessMsg('');
    setDeletingId(item.id);
    try {
      await apiRequest(`/equipment/${item.id}`, { method: 'DELETE' });
      setEquipment((prev) => prev.filter((eq) => eq.id !== item.id));
      if (editingItem?.id === item.id) {
        setEditingItem(null);
      }
      setConfirmDeleteId(null);
      setSuccessMsg(`Позицію "${item.name}" видалено з каталогу.`);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleRefreshUsers = async () => {
    setUsersRefreshing(true);
    setUserError('');
    try {
      const freshUsers = await apiRequest('/auth/users');
      setUsers(freshUsers);
    } catch (err) {
      setUserError(err.message);
    } finally {
      setUsersRefreshing(false);
    }
  };

  const handleChangeUserRole = async (targetUser, newRole) => {
    if (targetUser.role === newRole) return;

    setUserError('');
    setUserSuccess('');
    setUpdatingRoleId(targetUser.id);

    try {
      const updated = await apiRequest(`/auth/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: newRole }),
      });

      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, ...updated } : u)));
      setUserSuccess(`Роль користувача "${targetUser.full_name}" змінено на ${newRole}.`);
    } catch (err) {
      setUserError(err.message);
    } finally {
      setUpdatingRoleId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
        Ініціалізація панелі управління...
      </div>
    );
  }

  const availableCount = equipment.filter((item) => item.status === 'AVAILABLE').length;
  const hasEqFilters = Boolean(
    eqSearch || eqCategoryFilter || eqStatusFilter || eqSortBy !== 'newest',
  );

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/85 p-6 backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-600/25 blur-[80px]" />

        <div className="relative z-10 flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
          <div>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
              Панель адміністратора
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Керування категоріями, парком техніки та ролями доступу користувачів
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="min-w-[132px] rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-slate-500">
                Позицій
              </p>
              <p className="font-display text-2xl font-extrabold text-white">{equipment.length}</p>
            </div>
            <div className="min-w-[132px] rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-slate-500">
                Вільні
              </p>
              <p className="font-display text-2xl font-extrabold text-[#B8FF29]">
                {availableCount}
              </p>
            </div>
            <div className="min-w-[132px] rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-slate-500">
                Категорій
              </p>
              <p className="font-display text-2xl font-extrabold text-cyan-300">
                {categories.length}
              </p>
            </div>
            <div className="min-w-[132px] rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-slate-500">
                Користувачів
              </p>
              <p className="font-display text-2xl font-extrabold text-violet-300">{users.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('catalog');
              setConfirmDeleteId(null);
              setConfirmDeleteCatId(null);
            }}
            className={`flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] transition ${
              activeTab === 'catalog'
                ? 'border-[#B8FF29] bg-[#B8FF29] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.28)]'
                : 'border-white/15 bg-[#111322]/90 text-slate-300 hover:border-white/35 hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" />
            Каталог і категорії
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setConfirmDeleteId(null);
              setConfirmDeleteCatId(null);
            }}
            className={`flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] transition ${
              activeTab === 'users'
                ? 'border-[#B8FF29] bg-[#B8FF29] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.28)]'
                : 'border-white/15 bg-[#111322]/90 text-slate-300 hover:border-white/35 hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" />
            Користувачі та ролі ({users.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('analytics');
              setConfirmDeleteId(null);
              setConfirmDeleteCatId(null);
            }}
            className={`flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] transition ${
              activeTab === 'analytics'
                ? 'border-[#B8FF29] bg-[#B8FF29] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.28)]'
                : 'border-white/15 bg-[#111322]/90 text-slate-300 hover:border-white/35 hover:text-white'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Аналітика та звіти
          </button>
        </div>

        <Link
          to="/manager"
          className="inline-flex items-center gap-1.5 rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/20"
        >
          Панель менеджера
        </Link>
      </div>

      {activeTab === 'catalog' && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 p-6 backdrop-blur-md lg:col-span-2 sm:p-8">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500" />
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                Додати девайс
              </h2>

              {serverError && (
                <div className="mt-4 rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {serverError}
                </div>
              )}
              {successMsg && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#B8FF29]/40 bg-[#B8FF29]/10 px-4 py-3 text-sm text-[#B8FF29]">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {successMsg}
                  </span>
                  <Link
                    to="/#equipment-grid"
                    className="text-xs font-bold uppercase tracking-wider transition hover:opacity-80"
                  >
                    До каталогу →
                  </Link>
                </div>
              )}

              <form onSubmit={handleCreateEquipment} className="mt-6 space-y-5">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    Назва
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Наприклад, PlayStation 5 Pro + 2 геймпади"
                    className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                  />
                  {formErrors.name && (
                    <p className="mt-1.5 text-xs text-rose-400">{formErrors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                      Категорія
                    </label>
                    <select
                      value={form.category_id}
                      onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                      className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
                    >
                      <option value="">Оберіть категорію</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.category_id && (
                      <p className="mt-1.5 text-xs text-rose-400">{formErrors.category_id}</p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                      Ціна за добу (грн)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.daily_price}
                      onChange={(e) => setForm({ ...form, daily_price: e.target.value })}
                      placeholder="650"
                      className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                    />
                    {formErrors.daily_price && (
                      <p className="mt-1.5 text-xs text-rose-400">{formErrors.daily_price}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    Посилання на фото (необов&apos;язково)
                  </label>
                  <input
                    type="text"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="https://... або /equipment/photo.jpg"
                    className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                  />
                  {formErrors.image_url && (
                    <p className="mt-1.5 text-xs text-rose-400">{formErrors.image_url}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    Опис (необов&apos;язково)
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Характеристики, комплектація (геймпади, кабелі, кейс)..."
                    className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                  />
                </div>

                <SpecsEditor
                  specs={form.specs}
                  onChange={(nextSpecs) => setForm((prev) => ({ ...prev, specs: nextSpecs }))}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex cursor-pointer items-center gap-2 rounded-sm bg-[#B8FF29] px-7 py-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57] hover:shadow-[0_0_34px_rgba(184,255,41,0.5)] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {submitting ? 'Збереження...' : 'Додати в каталог'}
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-6 backdrop-blur-md sm:p-8">
              <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                <Layers className="h-5 w-5 text-cyan-300" />
                Категорії ({categories.length})
              </h2>

              <form onSubmit={handleCreateCategory} className="mt-5 space-y-3">
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Консолі, VR, Сімрейсинг..."
                  className="w-full rounded-sm border border-white/15 bg-[#090B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-cyan-400 focus:outline-none"
                />
                {catError && <p className="text-xs text-rose-400">{catError}</p>}
                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-sm border border-cyan-400/40 bg-cyan-400/10 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/20"
                >
                  + Створити категорію
                </button>
              </form>

              {categories.length === 0 ? (
                <p className="mt-6 text-xs uppercase tracking-[0.14em] text-slate-500">
                  Категорій поки немає
                </p>
              ) : (
                <ul className="mt-6 divide-y divide-white/10">
                  {categories.map((cat) => {
                    const isConfirmingCat = confirmDeleteCatId === cat.id;
                    const isDeletingCatCurrent = deletingCatId === cat.id;

                    return (
                      <li
                        key={cat.id}
                        className="group relative flex items-center justify-between gap-2 py-2.5 text-sm text-slate-300"
                      >
                        <div
                          className={`flex min-w-0 items-center gap-2.5 truncate ${
                            isConfirmingCat ? 'invisible pointer-events-none' : ''
                          }`}
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
                          <span className="truncate">{cat.name}</span>
                        </div>
                        <button
                          type="button"
                          tabIndex={isConfirmingCat ? -1 : 0}
                          aria-hidden={isConfirmingCat}
                          onClick={() => handleRequestDeleteCategory(cat.id, cat.name)}
                          disabled={Boolean(deletingCatId) || isConfirmingCat}
                          title={`Видалити категорію "${cat.name}"`}
                          aria-label={`Видалити категорію ${cat.name}`}
                          className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-transparent text-slate-500 transition hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50 ${
                            isConfirmingCat ? 'invisible pointer-events-none' : ''
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>

                        {isConfirmingCat && (
                          <div className="absolute inset-x-0 inset-y-1 z-10 flex items-center justify-between gap-2 rounded-sm border border-rose-500/50 bg-rose-500/15 px-3 shadow-[0_0_18px_rgba(244,63,94,0.18)]">
                            <span className="truncate text-[11px] font-bold text-rose-200">
                              Видалити?
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isDeletingCatCurrent}
                                onClick={() => handleConfirmDeleteCategory(cat.id)}
                                className="cursor-pointer rounded-sm bg-rose-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-rose-400 disabled:opacity-50"
                              >
                                {isDeletingCatCurrent ? '...' : 'Так'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingCatCurrent}
                                onClick={() => setConfirmDeleteCatId(null)}
                                className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-white/35 hover:text-white disabled:opacity-50"
                              >
                                Ні
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 backdrop-blur-md">
            <div className="flex flex-col gap-4 border-b border-white/10 p-6 xl:flex-row xl:items-center xl:justify-between">
              <h2 className="shrink-0 whitespace-nowrap font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                Наявні девайси ({filteredEquipment.length})
              </h2>

              <div className="flex min-w-0 flex-wrap items-center gap-2 lg:flex-nowrap xl:flex-1 xl:justify-end">
                <div className="relative min-w-[180px] flex-1 xl:max-w-[260px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={eqSearch}
                    onChange={(e) => setEqSearch(e.target.value)}
                    placeholder="Пошук за назвою, категорією або ID..."
                    className="w-full rounded-sm border border-white/15 bg-[#090B14] py-2 pl-9 pr-8 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                  />
                  {eqSearch && (
                    <button
                      type="button"
                      onClick={() => setEqSearch('')}
                      aria-label="Очистити пошук"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={eqCategoryFilter}
                  onChange={(e) => setEqCategoryFilter(e.target.value)}
                  aria-label="Фільтр за категорією"
                  className="w-[155px] shrink-0 truncate rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
                >
                  <option value="">Усі категорії</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={eqStatusFilter}
                  onChange={(e) => setEqStatusFilter(e.target.value)}
                  aria-label="Фільтр за статусом"
                  className="w-[140px] shrink-0 truncate rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
                >
                  <option value="">Усі статуси</option>
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-white/15 bg-[#090B14] px-3 py-2">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <select
                    value={eqSortBy}
                    onChange={(e) => setEqSortBy(e.target.value)}
                    aria-label="Сортування девайсів"
                    className="bg-transparent text-xs font-semibold text-white focus:outline-none"
                  >
                    {EQUIPMENT_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#090B14]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {hasEqFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setEqSearch('');
                      setEqCategoryFilter('');
                      setEqStatusFilter('');
                      setEqSortBy('newest');
                    }}
                    title="Скинути фільтри"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-[#B8FF29]/60 hover:text-[#B8FF29]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Скинути
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              {filteredEquipment.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                  Девайсів за обраними фільтрами не знайдено
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/[0.03] text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                    <tr>
                      <th className="px-6 py-3.5">Назва</th>
                      <th className="px-6 py-3.5">Категорія</th>
                      <th className="px-6 py-3.5">Ціна / доба</th>
                      <th className="px-6 py-3.5">Статус</th>
                      <th className="px-6 py-3.5 text-right">Дії</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredEquipment.map((item) => {
                      const isConfirmingDelete = confirmDeleteId === item.id;
                      const isDeletingCurrent = deletingId === item.id;

                      return (
                        <tr key={item.id} className="transition hover:bg-white/[0.02]">
                          <td className="px-6 py-4 font-semibold text-white">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/equipment/${item.id}`}
                                className="transition hover:text-[#B8FF29]"
                              >
                                {item.name}
                              </Link>
                              <span
                                title={String(item.id)}
                                className="rounded-sm border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-slate-400"
                              >
                                #{String(item.id || '').slice(-4)}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-cyan-300">{item.category_name}</td>
                          <td className="px-6 py-4 font-display text-lg font-bold text-white whitespace-nowrap">
                            {item.daily_price} ₴
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center justify-end">
                              <div className="relative inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  tabIndex={isConfirmingDelete ? -1 : 0}
                                  aria-hidden={isConfirmingDelete}
                                  disabled={isConfirmingDelete}
                                  onClick={() => handleOpenEdit(item)}
                                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-[#B8FF29]/60 hover:bg-[#B8FF29]/15 hover:text-[#B8FF29] ${
                                    isConfirmingDelete ? 'invisible pointer-events-none' : ''
                                  }`}
                                >
                                  <Pencil className="h-3.5 w-3.5 shrink-0" />
                                  Редагувати
                                </button>
                                <button
                                  type="button"
                                  tabIndex={isConfirmingDelete ? -1 : 0}
                                  aria-hidden={isConfirmingDelete}
                                  disabled={Boolean(deletingId) || isConfirmingDelete}
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-rose-500/30 bg-rose-500/10 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/20 hover:text-white disabled:opacity-50 ${
                                    isConfirmingDelete ? 'invisible pointer-events-none' : ''
                                  }`}
                                >
                                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                  Видалити
                                </button>

                                {isConfirmingDelete && (
                                  <div className="absolute inset-0 z-10 flex items-center justify-between gap-2 rounded-sm border border-rose-500/50 bg-rose-500/15 px-3 shadow-[0_0_18px_rgba(244,63,94,0.18)]">
                                    <span className="text-[11px] font-bold text-rose-200">
                                      Видалити?
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isDeletingCurrent}
                                        onClick={() => handleConfirmDeleteEquipment(item)}
                                        className="cursor-pointer rounded-sm bg-rose-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-rose-400 disabled:opacity-50"
                                      >
                                        {isDeletingCurrent ? '...' : 'Так'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isDeletingCurrent}
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-white/35 hover:text-white disabled:opacity-50"
                                      >
                                        Ні
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 backdrop-blur-md">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#B8FF29] via-cyan-400 to-violet-500" />

          <div className="flex flex-col gap-4 border-b border-white/10 p-6 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                Користувачі та ролі ({filteredUsers.length})
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Призначення ролей доступу Client / Manager / Admin (власну роль змінити не можна)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Пошук за ім'ям, email або ID..."
                  className="w-full rounded-sm border border-white/15 bg-[#090B14] py-2 pl-9 pr-8 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    aria-label="Очистити пошук користувача"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                aria-label="Фільтр за роллю"
                className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
              >
                <option value="">Усі ролі</option>
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-1.5 rounded-sm border border-white/15 bg-[#090B14] px-3 py-2">
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={userSortBy}
                  onChange={(e) => setUserSortBy(e.target.value)}
                  aria-label="Сортування користувачів"
                  className="bg-transparent text-xs font-semibold text-white focus:outline-none"
                >
                  {USER_SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#090B14]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleRefreshUsers}
                disabled={usersRefreshing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-300 transition hover:border-white/35 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${usersRefreshing ? 'animate-spin' : ''}`} />
                Оновити
              </button>
            </div>
          </div>

          {(userError || userSuccess) && (
            <div className="space-y-2 px-6 pt-4">
              {userError && (
                <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {userError}
                </div>
              )}
              {userSuccess && (
                <div className="flex items-center gap-2 rounded-sm border border-[#B8FF29]/40 bg-[#B8FF29]/10 px-4 py-3 text-sm text-[#B8FF29]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {userSuccess}
                </div>
              )}
            </div>
          )}

          <div className="overflow-x-auto pt-2">
            {filteredUsers.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                Користувачів за запитом не знайдено
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.03] text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5">Користувач</th>
                    <th className="px-6 py-3.5">Email</th>
                    <th className="px-6 py-3.5">Поточна роль</th>
                    <th className="px-6 py-3.5 text-right">Призначити роль</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredUsers.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const isUpdating = updatingRoleId === u.id;
                    return (
                      <tr key={u.id} className="transition hover:bg-white/[0.02]">
                        <td className="px-6 py-4 font-semibold text-white">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{u.full_name}</span>
                            <span
                              title={String(u.id)}
                              className="rounded-sm border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-slate-400"
                            >
                              #{String(u.id || '').slice(-6)}
                            </span>
                            {isSelf && (
                              <span className="rounded-sm border border-[#B8FF29]/30 bg-[#B8FF29]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B8FF29]">
                                Ви
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-300">{u.email}</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex w-24 items-center justify-center rounded-sm border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${
                              ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.CLIENT
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <select
                            value={u.role}
                            disabled={isSelf || isUpdating}
                            onChange={(e) => handleChangeUserRole(u, e.target.value)}
                            className="cursor-pointer rounded-sm border border-white/15 bg-[#090B14] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-white transition focus:border-[#B8FF29] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45"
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
      )}

      {activeTab === 'analytics' && <AnalyticsPanel />}

      {editingItem &&
        createPortal(
          <div
            onClick={handleCloseEdit}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#05060B]/80 p-4 backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-white/15 bg-[#111322] p-6 shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8FF29] via-cyan-400 to-violet-500" />

              <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex min-w-0 items-center gap-3">
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white sm:text-3xl">
                    Оновити картку
                  </h3>
                  <span
                    title={String(editingItem.id)}
                    className="shrink-0 rounded-sm border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-slate-400"
                  >
                    #{String(editingItem.id || '').slice(-4)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCloseEdit}
                  aria-label="Закрити"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/5 text-slate-300 transition hover:border-white/40 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {editServerError && (
                <div className="mt-4 rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                  {editServerError}
                </div>
              )}

              <form onSubmit={handleUpdateEquipment} className="mt-5">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr]">
                  <div className="space-y-3.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                        Назва
                      </label>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                      />
                      {editErrors.name && (
                        <p className="mt-1 text-xs text-rose-400">{editErrors.name}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                          Категорія
                        </label>
                        <select
                          value={editForm.category_id}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              category_id: e.target.value,
                            })
                          }
                          className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
                        >
                          <option value="">Оберіть категорію</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        {editErrors.category_id && (
                          <p className="mt-1 text-xs text-rose-400">{editErrors.category_id}</p>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                          Статус
                        </label>
                        <select
                          value={editForm.status}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              status: e.target.value,
                            })
                          }
                          className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                      <div className="sm:col-span-1">
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                          Ціна за добу (грн)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editForm.daily_price}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              daily_price: e.target.value,
                            })
                          }
                          className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                        />
                        {editErrors.daily_price && (
                          <p className="mt-1 text-xs text-rose-400">{editErrors.daily_price}</p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                          Посилання на фото
                        </label>
                        <input
                          type="text"
                          value={editForm.image_url}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              image_url: e.target.value,
                            })
                          }
                          placeholder="https://... або /equipment/photo.jpg"
                          className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                        />
                        {editErrors.image_url && (
                          <p className="mt-1 text-xs text-rose-400">{editErrors.image_url}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                        Опис
                      </label>
                      <textarea
                        rows={3}
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            description: e.target.value,
                          })
                        }
                        placeholder="Характеристики, комплектація (геймпади, кабелі, кейс)..."
                        className="w-full resize-none rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0A0C16]/75 p-4 lg:max-h-[320px] lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <SpecsEditor
                      specs={editForm.specs}
                      onChange={(nextSpecs) =>
                        setEditForm((prev) => ({ ...prev, specs: nextSpecs }))
                      }
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseEdit}
                    disabled={editSubmitting}
                    className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-5 py-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 transition hover:border-white/40 hover:text-white disabled:opacity-50"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="flex cursor-pointer items-center gap-2 rounded-sm bg-[#B8FF29] px-6 py-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57] hover:shadow-[0_0_34px_rgba(184,255,41,0.5)] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {editSubmitting ? 'Збереження...' : 'Зберегти зміни'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default AdminPage;
