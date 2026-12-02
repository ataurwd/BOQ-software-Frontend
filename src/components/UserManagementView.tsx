import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  Mail,
  Shield,
  ShieldCheck,
  KeyRound,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  Search,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  PauseCircle,
  X,
  Users as UsersIcon,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { canAssignRole, getRoleRank, RoleDefinition } from '../utils/rbac';
import { TableSkeleton } from './Skeleton';

export interface ManagedUserRow {
  membershipId: string;
  userId: string;
  email: string;
  username: string;
  fullName: string;
  phone: string;
  roleCode: string;
  department: string;
  status: 'active' | 'inactive' | 'suspended';
  isActive: boolean;
  twoFactorEnabled: boolean;
  isLocked: boolean;
  lockedUntil: string | null;
  hasPassword: boolean;
  lastLoginAt: string | null;
  joinedAt: string | null;
  isSelf: boolean;
  canManage: boolean;
}

interface PermissionItem {
  code: string;
  module: string;
  action: string;
  description: string;
}

function generateStrongPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_';
  const all = upper + lower + digits + symbols;
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Fisher-Yates shuffle using crypto randomness
  const shuffleBytes = new Uint32Array(chars.length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

interface NativeModalDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}

const NativeModalDialog: React.FC<NativeModalDialogProps> = ({
  open,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  // Fallback for browsers without native <dialog closedby="any">
  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    pressedOutsideRef.current = isPointerOutside(e, dialog);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pressedOutsideRef.current && isPointerOutside(e, dialog)) {
      dialog.close();
    }
    pressedOutsideRef.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      {...({ closedby: 'any' } as any)}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 p-0 shadow-2xl`}
    >
      {open && (
        <div className="flex flex-col max-h-[85vh]">
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h1 id={titleId} className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
};

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  autoComplete: 'new-password' | 'current-password';
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  allowGenerate?: boolean;
  autoFocus?: boolean;
}

export const PasswordField: React.FC<PasswordFieldProps> = ({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  required = true,
  placeholder = 'Minimum 10 characters',
  helperText,
  allowGenerate = false,
  autoFocus = false,
}) => {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const warningId = useId();
  const hintId = useId();
  const minLength = autoComplete === 'new-password' ? 10 : undefined;

  const handleGenerate = () => {
    const pw = generateStrongPassword(14);
    onChange(pw);
    setVisible(true);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard API failure
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label} {required && <span aria-hidden="true" className="text-red-500">*</span>}
        </label>
        {allowGenerate && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Generate</span>
            </button>
            {value && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-describedby={helperText ? hintId : undefined}
          className="w-full px-3 py-2 pr-10 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-describedby={warningId}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
        <span id={warningId} className="visually-hidden">
          Warning: showing the password displays it on the screen.
        </span>
      </div>

      {helperText && (
        <p id={hintId} className="text-[11px] text-slate-500 dark:text-slate-400">
          {helperText}
        </p>
      )}
    </div>
  );
};

interface UsersViewProps {
  currentUser?: {
    id?: string;
    roleCode?: string;
  } | null;
}

export const UsersView: React.FC<UsersViewProps> = ({ currentUser }) => {
  const [members, setMembers] = useState<ManagedUserRow[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [rolesTab, setRolesTab] = useState<'summary' | 'matrix'>('summary');

  // Feedback
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [issuedCreds, setIssuedCreds] = useState<{ label: string; email: string; username?: string; password: string } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Modals state
  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUserRow | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<ManagedUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUserRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create user form
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    username: '',
    phone: '',
    department: 'Architecture & Estimation',
    roleCode: 'estimator',
    status: 'active' as 'active' | 'inactive' | 'suspended',
    password: '',
    confirmPassword: '',
  });
  const [createErr, setCreateErr] = useState('');

  // Invite form
  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    roleCode: 'estimator',
    department: 'Architecture & Estimation',
  });
  const [inviteErr, setInviteErr] = useState('');

  // Edit user form
  const [editForm, setEditForm] = useState({
    fullName: '',
    username: '',
    phone: '',
    department: '',
    roleCode: '',
    status: 'active' as 'active' | 'inactive' | 'suspended',
    unlockAccount: false,
  });
  const [editErr, setEditErr] = useState('');

  // Reset password form
  const [pwForm, setPwForm] = useState({
    newPassword: '',
    confirmPassword: '',
    revokeSessions: true,
  });
  const [pwErr, setPwErr] = useState('');

  const actorRoleCode = currentUser?.roleCode;
  const tableHeadingId = useId();

  const assignableRoles = useMemo(() => {
    if (!actorRoleCode) return roles;
    return roles.filter((r) => canAssignRole(actorRoleCode, r.code));
  }, [roles, actorRoleCode]);

  const roleNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of roles) map.set(r.code, r.name);
    return map;
  }, [roles]);

  const loadData = async () => {
    try {
      const [userRows, roleRows, inviteRows, permRows] = await Promise.all([
        apiFetch('/api/users'),
        apiFetch('/api/roles'),
        apiFetch('/api/users/invites').catch(() => []),
        apiFetch('/api/permissions').catch(() => []),
      ]);
      setMembers(userRows || []);
      setRoles(roleRows || []);
      setInvites(inviteRows || []);
      setPermissions(permRows || []);

      if (roleRows?.length) {
        const defaultRole =
          roleRows.find((r: any) => r.code === 'estimator')?.code || roleRows[roleRows.length - 1].code;
        setCreateForm((prev) => (prev.roleCode ? prev : { ...prev, roleCode: defaultRole }));
        setInviteForm((prev) => (prev.roleCode ? prev : { ...prev, roleCode: defaultRole }));
      }
    } catch (e: any) {
      setErr(e.message || 'Failed to load team directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.roleCode !== roleFilter) return false;
      if (statusFilter === 'locked' && !m.isLocked) return false;
      if (statusFilter !== 'all' && statusFilter !== 'locked' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.username || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.department || '').toLowerCase().includes(q) ||
        (roleNameMap.get(m.roleCode) || m.roleCode).toLowerCase().includes(q)
      );
    });
  }, [members, searchTerm, roleFilter, statusFilter, roleNameMap]);

  const stats = useMemo(() => {
    const active = members.filter((m) => m.status === 'active' && !m.isLocked).length;
    const restricted = members.filter((m) => m.status !== 'active' || m.isLocked).length;
    return {
      total: members.length,
      active,
      restricted,
      pendingInvites: invites.length,
    };
  }, [members, invites]);

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const p of permissions) {
      const mod = p.module || 'general';
      if (!map.has(mod)) map.set(mod, []);
      map.get(mod)!.push(p);
    }
    return Array.from(map.entries());
  }, [permissions]);

  const openCreateModal = () => {
    setCreateErr('');
    const defaultRole =
      assignableRoles.find((r) => r.code === 'estimator')?.code || assignableRoles[0]?.code || 'estimator';
    setCreateForm({
      fullName: '',
      email: '',
      username: '',
      phone: '',
      department: 'Architecture & Estimation',
      roleCode: defaultRole,
      status: 'active',
      password: '',
      confirmPassword: '',
    });
    setCreateOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr('');
    if (createForm.password.length < 10) {
      setCreateErr('Password must be at least 10 characters.');
      return;
    }
    if (createForm.password !== createForm.confirmPassword) {
      setCreateErr('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: createForm.fullName,
          email: createForm.email,
          username: createForm.username || undefined,
          phone: createForm.phone,
          department: createForm.department,
          roleCode: createForm.roleCode,
          status: createForm.status,
          password: createForm.password,
        }),
      });
      setCreateOpen(false);
      setErr('');
      setMsg(`User account created for ${created.fullName} (${created.email}).`);
      setIssuedCreds({
        label: `New credentials for ${created.fullName}`,
        email: created.email,
        username: created.username,
        password: createForm.password,
      });
      setCopiedCreds(false);
      await loadData();
    } catch (e: any) {
      setCreateErr(e.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteErr('');
    setSubmitting(true);
    try {
      await apiFetch('/api/users/invite', {
        method: 'POST',
        body: JSON.stringify(inviteForm),
      });
      setInviteOpen(false);
      setErr('');
      setMsg(`Invitation dispatched to ${inviteForm.email}. They will join once they accept.`);
      const defaultRole =
        assignableRoles.find((r) => r.code === 'estimator')?.code || assignableRoles[0]?.code || 'estimator';
      setInviteForm({ fullName: '', email: '', roleCode: defaultRole, department: 'Architecture & Estimation' });
      await loadData();
    } catch (e: any) {
      setInviteErr(e.message || 'Failed to send invitation');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (m: ManagedUserRow) => {
    setEditErr('');
    setEditTarget(m);
    setEditForm({
      fullName: m.fullName,
      username: m.username || '',
      phone: m.phone || '',
      department: m.department || 'General',
      roleCode: m.roleCode,
      status: m.status,
      unlockAccount: false,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditErr('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/users/${editTarget.membershipId}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setEditTarget(null);
      setErr('');
      setMsg(`Updated user details and role for ${editForm.fullName}.`);
      await loadData();
    } catch (e: any) {
      setEditErr(e.message || 'Failed to update user');
    } finally {
      setSubmitting(false);
    }
  };

  const openPasswordModal = (m: ManagedUserRow) => {
    setPwErr('');
    setPasswordTarget(m);
    setPwForm({
      newPassword: '',
      confirmPassword: '',
      revokeSessions: true,
    });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    setPwErr('');
    if (pwForm.newPassword.length < 10) {
      setPwErr('Password must be at least 10 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwErr('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch(`/api/users/${passwordTarget.membershipId}/password`, {
        method: 'PATCH',
        body: JSON.stringify({
          newPassword: pwForm.newPassword,
          revokeSessions: pwForm.revokeSessions,
        }),
      });
      const target = passwordTarget;
      setPasswordTarget(null);
      setErr('');
      setMsg(
        `Password updated for ${target.fullName}${
          pwForm.revokeSessions ? ' and active sessions were signed out.' : '.'
        }`
      );
      setIssuedCreds({
        label: `Updated password for ${target.fullName}`,
        email: target.email,
        username: target.username,
        password: pwForm.newPassword,
      });
      setCopiedCreds(false);
      await loadData();
    } catch (e: any) {
      setPwErr(e.message || 'Failed to update password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRoleChange = async (m: ManagedUserRow, nextRoleCode: string) => {
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/users/${m.membershipId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ roleCode: nextRoleCode }),
      });
      setMsg(`Changed ${m.fullName}'s role to ${roleNameMap.get(nextRoleCode) || nextRoleCode}.`);
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to update role');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/users/${deleteTarget.membershipId}`, { method: 'DELETE' });
      const removedName = deleteTarget.fullName;
      setDeleteTarget(null);
      setMsg(`Removed ${removedName} from this company workspace.`);
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to remove team member');
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeInvite = async (inviteId: string, email: string) => {
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/users/invites/${inviteId}`, { method: 'DELETE' });
      setMsg(`Revoked pending invitation for ${email}.`);
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to revoke invitation');
    }
  };

  const copyIssuedCreds = async () => {
    if (!issuedCreds) return;
    const text = `BOQ WIZ Login\nEmail: ${issuedCreds.email}${
      issuedCreds.username ? `\nUsername: ${issuedCreds.username}` : ''
    }\nPassword: ${issuedCreds.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderStatusBadge = (m: ManagedUserRow) => {
    if (m.isLocked) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          <Lock className="w-3 h-3" />
          <span>Locked</span>
        </span>
      );
    }
    if (m.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          <span>Active</span>
        </span>
      );
    }
    if (m.status === 'suspended') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
          <XCircle className="w-3 h-3" />
          <span>Suspended</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
        <PauseCircle className="w-3 h-3" />
        <span>Inactive</span>
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            User Management &amp; Role-Based Access Control
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create user accounts, assign RBAC roles, reset passwords, and manage active workspace access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setInviteErr('');
              setInviteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
          >
            <Mail className="w-4 h-4" />
            <span>Invite via Email</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500">Total Users</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-1 text-[#0F172A] dark:text-white">
            {stats.total}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500">Active Accounts</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-1 text-[#10B981]">{stats.active}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500">Suspended / Locked</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {stats.restricted}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500">Pending Invites</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-1 text-[#2563EB]">{stats.pendingInvites}</div>
        </div>
      </div>

      {/* Status & Issued Credentials Banners */}
      <div role="status" aria-live="polite" className="space-y-2">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
            <span>{msg}</span>
            <button
              type="button"
              onClick={() => setMsg('')}
              aria-label="Dismiss notification"
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-70"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {issuedCreds && (
          <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-semibold">{issuedCreds.label} (shown once — share securely)</div>
              <div className="font-mono text-[11px] flex flex-wrap gap-x-4 gap-y-1">
                <span>Email: {issuedCreds.email}</span>
                {issuedCreds.username && <span>Username: {issuedCreds.username}</span>}
                <span>Password: {issuedCreds.password}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={copyIssuedCreds}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold"
              >
                {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCreds ? 'Copied' : 'Copy Credentials'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIssuedCreds(null)}
                className="px-2.5 py-1.5 rounded-lg border border-blue-300 dark:border-blue-700 font-medium"
              >
                Hide
              </button>
            </div>
          </div>
        )}
      </div>

      {err && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
        >
          <span>{err}</span>
          <button type="button" onClick={() => setErr('')} aria-label="Dismiss error">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <search className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center gap-2.5 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            name="userSearch"
            aria-label="Search users by name, email, username, phone, or department"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, username, phone, or department..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="all">All Roles</option>
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
            <option value="locked">Locked Out</option>
          </select>
        </div>
      </search>

      {/* Pending Invitations */}
      {invites.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            Pending Workspace Invitations ({invites.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {invites.map((inv) => (
              <div key={inv.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">{inv.fullName}</span>{' '}
                  <span className="text-slate-500">({inv.email})</span> ·{' '}
                  <span className="font-mono text-[#2563EB]">{roleNameMap.get(inv.roleCode) || inv.roleCode}</span>
                  {inv.expiresAt && (
                    <span className="text-slate-400">
                      {' · '}Expires {new Date(inv.expiresAt).toLocaleDateString('en-GB')}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeInvite(inv.id, inv.email)}
                  className="px-2.5 py-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Team Directory Table */}
      {loading && members.length === 0 ? (
        <TableSkeleton rows={5} cols={6} />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 id={tableHeadingId} className="font-display text-sm font-bold flex items-center gap-2">
              <UsersIcon className="w-4 h-4 text-[#2563EB]" />
              <span>Team Directory ({filteredMembers.length})</span>
            </h2>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={tableHeadingId}
            className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                  <th scope="col" className="py-3 px-4 font-semibold">User</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Department</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Assigned Role</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Status &amp; Security</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Last Login</th>
                  <th scope="col" className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                      No users match the current search or filters.
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => {
                    const rowAssignableRoles = assignableRoles.some((r) => r.code === m.roleCode)
                      ? assignableRoles
                      : [...assignableRoles, ...roles.filter((r) => r.code === m.roleCode)];
                    return (
                      <tr key={m.membershipId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <th scope="row" className="py-3 px-4 font-normal text-left">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[#0F172A] dark:text-white">{m.fullName}</span>
                            {m.isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] text-[10px] font-semibold">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.email}</div>
                          <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-2">
                            {m.username && <span className="font-mono">@{m.username}</span>}
                            {m.phone && <span>{m.phone}</span>}
                          </div>
                        </th>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{m.department}</td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Change role for ${m.fullName}`}
                            value={m.roleCode}
                            disabled={!m.canManage}
                            onChange={(e) => handleQuickRoleChange(m, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-60"
                          >
                            {rowAssignableRoles.map((r) => (
                              <option
                                key={r.code}
                                value={r.code}
                                disabled={Boolean(actorRoleCode && !canAssignRole(actorRoleCode, r.code))}
                              >
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {renderStatusBadge(m)}
                            {m.twoFactorEnabled && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] border border-blue-200 dark:border-blue-800">
                                <ShieldCheck className="w-3 h-3" />
                                <span>2FA</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-500 whitespace-nowrap">
                          {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString('en-GB') : 'Never'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={!m.canManage}
                              onClick={() => openEditModal(m)}
                              title={`Edit ${m.fullName}`}
                              aria-label={`Edit ${m.fullName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={!m.canManage}
                              onClick={() => openPasswordModal(m)}
                              title={`Reset password for ${m.fullName}`}
                              aria-label={`Reset password for ${m.fullName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-40"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">Password</span>
                            </button>
                            <button
                              type="button"
                              disabled={!m.canManage || m.isSelf}
                              onClick={() => setDeleteTarget(m)}
                              title={m.isSelf ? 'You cannot remove your own account' : `Remove ${m.fullName}`}
                              aria-label={`Remove ${m.fullName}`}
                              className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-35"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Roles Summary & Interactive Permissions Matrix */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#2563EB]" />
            <span>RBAC Roles &amp; Permissions ({roles.length} Roles)</span>
          </h2>
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setRolesTab('summary')}
              className={`px-3 py-1.5 font-semibold ${
                rolesTab === 'summary' ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Role Cards
            </button>
            <button
              type="button"
              onClick={() => setRolesTab('matrix')}
              className={`px-3 py-1.5 font-semibold ${
                rolesTab === 'matrix' ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Permissions Matrix
            </button>
          </div>
        </div>

        {rolesTab === 'summary' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {roles.map((r) => {
              const count = members.filter((m) => m.roleCode === r.code).length;
              return (
                <div key={r.code} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-[#0F172A] dark:text-white">{r.name}</div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {count} {count === 1 ? 'user' : 'users'}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">{r.description}</div>
                  <div className="text-[11px] font-mono text-[#2563EB] pt-1">
                    {r.permissions.length} permissions · Rank {r.rank ?? getRoleRank(r.code)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <th scope="col" className="py-2.5 px-3 font-semibold sticky left-0 bg-slate-50 dark:bg-slate-800">
                    Permission
                  </th>
                  {roles.map((r) => (
                    <th key={r.code} scope="col" className="py-2.5 px-2 font-semibold text-center whitespace-nowrap">
                      {r.name.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {groupedPermissions.map(([mod, items]) => (
                  <React.Fragment key={mod}>
                    <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                      <td
                        colSpan={roles.length + 1}
                        className="py-1.5 px-3 font-bold uppercase tracking-wider text-[10px] text-slate-500"
                      >
                        {mod}
                      </td>
                    </tr>
                    {items.map((p) => (
                      <tr key={p.code}>
                        <th scope="row" className="py-2 px-3 font-mono font-medium text-slate-700 dark:text-slate-300 sticky left-0 bg-white dark:bg-slate-900">
                          {p.code}
                        </th>
                        {roles.map((r) => {
                          const allowed =
                            r.code === 'super_admin' ||
                            r.code === 'owner' ||
                            r.code === 'md' ||
                            r.permissions.includes(p.code);
                          return (
                            <td key={r.code} className="py-2 px-2 text-center">
                              {allowed ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 mx-auto" aria-label="Allowed" />
                              ) : (
                                <span className="text-slate-300 dark:text-slate-700" aria-label="Not allowed">
                                  —
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 1. CREATE USER DIALOG */}
      <NativeModalDialog
        open={createOpen}
        title="Add New User Account"
        subtitle="Create a team member directly with an assigned role and login password."
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          {createErr && (
            <div role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
              {createErr}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="create-fullname" className="block font-semibold text-slate-700 dark:text-slate-300">
                Full Name <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <input
                id="create-fullname"
                name="fullName"
                type="text"
                required
                minLength={2}
                maxLength={100}
                autoFocus
                autoComplete="name"
                value={createForm.fullName}
                onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                placeholder="e.g. Ar. Farhana Rahman"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="create-email" className="block font-semibold text-slate-700 dark:text-slate-300">
                Work Email <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <input
                id="create-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="name@company.bd"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="create-username" className="block font-semibold text-slate-700 dark:text-slate-300">
                Username (optional)
              </label>
              <input
                id="create-username"
                name="username"
                type="text"
                maxLength={64}
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                placeholder="Auto-generated from email if blank"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="create-phone" className="block font-semibold text-slate-700 dark:text-slate-300">
                Phone
              </label>
              <input
                id="create-phone"
                name="phone"
                type="tel"
                maxLength={40}
                autoComplete="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                placeholder="+880 17..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="create-role" className="block font-semibold text-slate-700 dark:text-slate-300">
                Assigned Role <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <select
                id="create-role"
                name="roleCode"
                required
                value={createForm.roleCode}
                onChange={(e) => setCreateForm({ ...createForm, roleCode: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {assignableRoles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="create-dept" className="block font-semibold text-slate-700 dark:text-slate-300">
                Department
              </label>
              <input
                id="create-dept"
                name="department"
                type="text"
                maxLength={100}
                value={createForm.department}
                onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
                placeholder="e.g. Estimation, Finance, Projects"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <PasswordField
              id="create-password"
              name="password"
              label="Initial Password"
              value={createForm.password}
              onChange={(val) => setCreateForm({ ...createForm, password: val })}
              autoComplete="new-password"
              allowGenerate
              helperText="10–128 characters. Avoid common passwords."
            />
            <PasswordField
              id="create-confirm-password"
              name="confirmPassword"
              label="Confirm Password"
              value={createForm.confirmPassword}
              onChange={(val) => setCreateForm({ ...createForm, confirmPassword: val })}
              autoComplete="new-password"
              placeholder="Re-enter password"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
            >
              {submitting ? 'Creating User...' : 'Create User'}
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 2. INVITE VIA EMAIL DIALOG */}
      <NativeModalDialog
        open={inviteOpen}
        title="Invite Employee via Email"
        subtitle="Sends a secure 7-day invitation link so the user can join with their own password."
        onClose={() => setInviteOpen(false)}
      >
        <form onSubmit={handleInvite} className="space-y-3.5 text-xs">
          {inviteErr && (
            <div role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
              {inviteErr}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="invite-fullname" className="block font-semibold text-slate-700 dark:text-slate-300">
              Full Name <span aria-hidden="true" className="text-red-500">*</span>
            </label>
            <input
              id="invite-fullname"
              name="fullName"
              required
              autoFocus
              autoComplete="name"
              value={inviteForm.fullName}
              onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="invite-email" className="block font-semibold text-slate-700 dark:text-slate-300">
              Work Email <span aria-hidden="true" className="text-red-500">*</span>
            </label>
            <input
              id="invite-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="invite-role" className="block font-semibold text-slate-700 dark:text-slate-300">
                Assigned Role <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <select
                id="invite-role"
                name="roleCode"
                value={inviteForm.roleCode}
                onChange={(e) => setInviteForm({ ...inviteForm, roleCode: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {assignableRoles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="invite-dept" className="block font-semibold text-slate-700 dark:text-slate-300">
                Department
              </label>
              <input
                id="invite-dept"
                name="department"
                value={inviteForm.department}
                onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white font-semibold disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 3. EDIT USER DIALOG */}
      <NativeModalDialog
        open={Boolean(editTarget)}
        title={editTarget ? `Edit User — ${editTarget.fullName}` : 'Edit User'}
        subtitle={editTarget?.email}
        onClose={() => setEditTarget(null)}
        maxWidthClass="max-w-lg"
      >
        {editTarget && (
          <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
            {editErr && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
                {editErr}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="edit-fullname" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Full Name <span aria-hidden="true" className="text-red-500">*</span>
                </label>
                <input
                  id="edit-fullname"
                  name="fullName"
                  required
                  minLength={2}
                  maxLength={100}
                  autoFocus
                  autoComplete="name"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-username" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Username <span aria-hidden="true" className="text-red-500">*</span>
                </label>
                <input
                  id="edit-username"
                  name="username"
                  required
                  minLength={2}
                  maxLength={64}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-phone" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Phone
                </label>
                <input
                  id="edit-phone"
                  name="phone"
                  type="tel"
                  maxLength={40}
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-dept" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Department
                </label>
                <input
                  id="edit-dept"
                  name="department"
                  maxLength={100}
                  value={editForm.department}
                  onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-role" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Role <span aria-hidden="true" className="text-red-500">*</span>
                </label>
                <select
                  id="edit-role"
                  name="roleCode"
                  value={editForm.roleCode}
                  onChange={(e) => setEditForm({ ...editForm, roleCode: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {assignableRoles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-status" className="block font-semibold text-slate-700 dark:text-slate-300">
                  Account Status <span aria-hidden="true" className="text-red-500">*</span>
                </label>
                <select
                  id="edit-status"
                  name="status"
                  disabled={editTarget.isSelf}
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({ ...editForm, status: e.target.value as 'active' | 'inactive' | 'suspended' })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-60"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended (Signs out immediately)</option>
                </select>
              </div>
            </div>

            {editTarget.isLocked && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2">
                <input
                  id="edit-unlock"
                  type="checkbox"
                  checked={editForm.unlockAccount}
                  onChange={(e) => setEditForm({ ...editForm, unlockAccount: e.target.checked })}
                  className="rounded border-amber-400 text-[#2563EB]"
                />
                <label htmlFor="edit-unlock" className="font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock login lockout (reset failed login attempts)</span>
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </NativeModalDialog>

      {/* 4. RESET / SET PASSWORD DIALOG */}
      <NativeModalDialog
        open={Boolean(passwordTarget)}
        title={passwordTarget ? `Manage Password — ${passwordTarget.fullName}` : 'Manage Password'}
        subtitle={passwordTarget ? `${passwordTarget.email} · ${roleNameMap.get(passwordTarget.roleCode) || passwordTarget.roleCode}` : undefined}
        onClose={() => setPasswordTarget(null)}
      >
        {passwordTarget && (
          <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
            {pwErr && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
                {pwErr}
              </div>
            )}

            <PasswordField
              id="reset-pw-new"
              name="newPassword"
              label="New Password"
              value={pwForm.newPassword}
              onChange={(val) => setPwForm({ ...pwForm, newPassword: val })}
              autoComplete="new-password"
              allowGenerate
              autoFocus
              helperText="10–128 characters. Unlocks any failed-login lockout automatically."
            />

            <PasswordField
              id="reset-pw-confirm"
              name="confirmPassword"
              label="Confirm New Password"
              value={pwForm.confirmPassword}
              onChange={(val) => setPwForm({ ...pwForm, confirmPassword: val })}
              autoComplete="new-password"
              placeholder="Re-enter new password"
            />

            <div className="flex items-start gap-2 pt-1">
              <input
                id="reset-pw-revoke"
                type="checkbox"
                checked={pwForm.revokeSessions}
                onChange={(e) => setPwForm({ ...pwForm, revokeSessions: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-[#2563EB]"
              />
              <label htmlFor="reset-pw-revoke" className="text-slate-600 dark:text-slate-300">
                {passwordTarget.isSelf
                  ? 'Sign out all other active devices (keeps your current session logged in)'
                  : 'Immediately sign out all active sessions for this user'}
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </NativeModalDialog>

      {/* 5. CONFIRM REMOVE MEMBER DIALOG (autoFocus on safe Cancel action) */}
      <NativeModalDialog
        open={Boolean(deleteTarget)}
        title="Remove Team Member?"
        subtitle="This immediately revokes their workspace access and active sessions."
        onClose={() => setDeleteTarget(null)}
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove <strong className="text-[#0F172A] dark:text-white">{deleteTarget.fullName}</strong>{' '}
              (<span className="font-mono">{deleteTarget.email}</span>) from this company workspace?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60"
              >
                {submitting ? 'Removing...' : 'Remove User'}
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>
    </div>
  );
};
